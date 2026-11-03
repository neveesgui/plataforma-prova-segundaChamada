"""
API Backend (FastAPI) — UNIMAM Segunda Chamada de Provas.

Fluxo simplificado e institucional:
  - Aluno: solicita via formulário com CPF e anexo comprobatório. Acompanha por protocolo e CPF.
  - Secretaria: valida documento, baixa atestado para a ata do aluno, confere taxa e imprime prova.
  - Coordenação: avalia justificativa, define se é ISENTO ou TAXA A PAGAR, anexa a prova e delibera.
"""

from __future__ import annotations

import os
import random
import re
import sqlite3
import uuid
from contextlib import asynccontextmanager
from datetime import date, datetime
from pathlib import Path
from typing import Any, Dict, Optional
from urllib.parse import quote

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, PlainTextResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from auth import TOKEN_TTL_SECONDS, exigir_perfis, gerar_token, usuario_atual, verificar_senha
from business_days import avaliar_prazo_segunda_chamada
from database import (
    SEED_CSV_PATH,
    _garantir_usuario,
    enriquecer_solicitacao,
    gerar_modelo_excel_xlsx,
    get_connection,
    importar_grade_arquivo,
    importar_grade_csv_texto,
    init_db,
    obter_role_por_email,
)
from storage_lgpd import ler_arquivo_privado_local, salvar_arquivo_privado


@asynccontextmanager
async def lifespan(_: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="UNIMAM · Segunda Chamada de Provas",
    description="Sistema integrado para Secretaria e Coordenação — Gestão de segunda chamada com ata e impressão.",
    version="3.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ORIGINS", "*").split(","),
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

SECRETARIA = exigir_perfis("secretaria")
COORDENACAO = exigir_perfis("coordenador")
GESTAO = exigir_perfis("secretaria", "coordenador")

EXT_ATESTADO = {".pdf", ".jpg", ".jpeg", ".png", ".webp", ".svg"}
EXT_PROVA = {".pdf", ".doc", ".docx", ".odt", ".jpg", ".jpeg", ".png", ".svg"}
LIMITE_ATESTADO = 15 * 1024 * 1024
LIMITE_PROVA = 25 * 1024 * 1024

SQL_SOLICITACAO = """
    SELECT s.*,
           u.nome AS aluno_nome, u.email AS aluno_email, u.cpf AS aluno_cpf, u.matricula AS aluno_matricula,
           d.nome AS disciplina_nome, d.curso_id, d.professor_nome,
           c.nome AS curso_nome
    FROM solicitacoes s
    JOIN usuarios u ON u.id = s.aluno_id
    JOIN disciplinas d ON d.id = s.disciplina_id
    JOIN cursos c ON c.id = d.curso_id
"""

ORDEM_PADRAO = """
    ORDER BY CASE s.status
             WHEN 'aguardando_secretaria' THEN 0
             WHEN 'aguardando_coordenacao' THEN 1
             WHEN 'deferido' THEN 2
             ELSE 3 END,
             s.data_criacao DESC
"""


# ----------------------------------------------------------------------
# Utilitários
# ----------------------------------------------------------------------
def _serializar(row: sqlite3.Row) -> Dict[str, Any]:
    d = enriquecer_solicitacao(row)
    d["possui_prova"] = bool(d.get("caminho_prova_storage"))
    d["possui_atestado"] = bool(d.get("caminho_atestado_storage"))
    return d


def _buscar(conn: sqlite3.Connection, solicitacao_id: str) -> sqlite3.Row:
    row = conn.execute(SQL_SOLICITACAO + " WHERE s.id = ?", (solicitacao_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Solicitação não encontrada.")
    return row


def _extensao(nome: Optional[str]) -> str:
    return Path(nome or "").suffix.lower()


def _novo_protocolo(conn: sqlite3.Connection) -> str:
    ano = datetime.now().year
    while True:
        protocolo = f"UNIMAM-{ano}-{random.randint(10000, 99999)}"
        if not conn.execute("SELECT 1 FROM solicitacoes WHERE protocolo = ?", (protocolo,)).fetchone():
            return protocolo


def _limpar_cpf(cpf: str) -> str:
    return re.sub(r"\D", "", cpf or "")


# ----------------------------------------------------------------------
# Autenticação (Secretaria e Coordenação)
# ----------------------------------------------------------------------
class LoginPayload(BaseModel):
    email: str
    senha: str


@app.post("/auth/login")
def login(payload: LoginPayload):
    conn = get_connection()
    try:
        row = conn.execute(
            "SELECT id, nome, email, role, senha_hash FROM usuarios WHERE lower(email) = lower(?)",
            (payload.email.strip(),),
        ).fetchone()
    finally:
        conn.close()

    if not row or row["role"] not in ("secretaria", "coordenador") or not verificar_senha(payload.senha, row["senha_hash"]):
        raise HTTPException(status_code=401, detail="E-mail ou senha incorretos. Acesso exclusivo para Secretaria e Coordenação.")

    usuario = {"id": row["id"], "nome": row["nome"], "email": row["email"], "role": row["role"]}
    return {"token": gerar_token(usuario), "usuario": usuario, "expira_em_segundos": TOKEN_TTL_SECONDS}


@app.get("/auth/me")
def me(usuario: Dict[str, Any] = Depends(usuario_atual)):
    return {"id": usuario["sub"], "nome": usuario["nome"], "email": usuario["email"], "role": usuario["role"]}


# ----------------------------------------------------------------------
# Portal do Aluno (Público, sem login)
# ----------------------------------------------------------------------
@app.get("/cursos")
def listar_cursos():
    conn = get_connection()
    try:
        return [dict(r) for r in conn.execute("SELECT id, nome FROM cursos ORDER BY nome")]
    finally:
        conn.close()


@app.get("/cursos/{curso_id}/disciplinas")
def listar_disciplinas(curso_id: int):
    conn = get_connection()
    try:
        rows = conn.execute(
            "SELECT id, nome, curso_id, professor_nome FROM disciplinas WHERE curso_id = ? ORDER BY nome",
            (curso_id,),
        ).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


@app.get("/solicitacoes/calcular-prazo")
def calcular_prazo(data_prova: str = Query(..., description="AAAA-MM-DD")):
    try:
        return avaliar_prazo_segunda_chamada(data_prova_str=data_prova)
    except ValueError:
        raise HTTPException(status_code=400, detail="Data inválida.")


@app.post("/solicitacoes", status_code=201)
async def criar_solicitacao(
    aluno_nome: str = Form(...),
    aluno_email: str = Form(...),
    aluno_cpf: str = Form(...),
    disciplina_id: int = Form(...),
    data_prova_informada: str = Form(...),
    justificativa: str = Form(...),
    atestado: UploadFile = File(...),
):
    nome = aluno_nome.strip()
    email = aluno_email.strip().lower()
    cpf_limpo = _limpar_cpf(aluno_cpf)

    if len(nome.split()) < 2:
        raise HTTPException(status_code=400, detail="Informe seu nome completo.")
    if "@" not in email or "." not in email.split("@")[-1]:
        raise HTTPException(status_code=400, detail="Informe um e-mail institucional ou de contato válido.")
    if len(cpf_limpo) != 11:
        raise HTTPException(status_code=400, detail="Informe um CPF válido com 11 dígitos.")
    if len(justificativa.strip()) < 10:
        raise HTTPException(status_code=400, detail="Descreva a justificativa com pelo menos 10 caracteres.")

    try:
        data_prova = date.fromisoformat(data_prova_informada[:10])
    except ValueError:
        raise HTTPException(status_code=400, detail="Data da prova inválida.")
    if data_prova > date.today():
        raise HTTPException(status_code=400, detail="A data da avaliação original não pode ser no futuro.")

    if _extensao(atestado.filename) not in EXT_ATESTADO:
        raise HTTPException(status_code=400, detail="Envie o atestado/comprovante em PDF, JPG, PNG, WEBP ou SVG.")

    conteudo = await atestado.read()
    if not conteudo:
        raise HTTPException(status_code=400, detail="O arquivo do atestado não pode estar vazio.")
    if len(conteudo) > LIMITE_ATESTADO:
        raise HTTPException(status_code=400, detail="O arquivo do atestado excede o limite máximo de 15 MB.")

    conn = get_connection()
    try:
        disc = conn.execute(
            """
            SELECT d.id, d.nome AS disciplina_nome, d.professor_nome, c.nome AS curso_nome
            FROM disciplinas d JOIN cursos c ON c.id = d.curso_id
            WHERE d.id = ?
            """,
            (disciplina_id,),
        ).fetchone()
        if not disc:
            raise HTTPException(status_code=404, detail="Disciplina selecionada não encontrada.")

        # Salva o atestado
        cpf_formatado = f"{cpf_limpo[:3]}.{cpf_limpo[3:6]}.{cpf_limpo[6:9]}-{cpf_limpo[9:]}"
        caminho_storage = await salvar_arquivo_privado(
            "atestados",
            atestado.filename or "atestado.pdf",
            conteudo,
            atestado.content_type or "application/octet-stream",
        )

        aluno_id = _garantir_usuario(conn, nome, email, "aluno", cpf=cpf_formatado)
        solicitacao_id = str(uuid.uuid4())
        protocolo = _novo_protocolo(conn)
        agora = datetime.now().isoformat(timespec="seconds")

        conn.execute(
            """
            INSERT INTO solicitacoes (
                id, protocolo, aluno_id, disciplina_id, data_prova_informada,
                justificativa, caminho_atestado_storage, nome_arquivo_atestado,
                status, data_criacao
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'aguardando_secretaria', ?)
            """,
            (
                solicitacao_id, protocolo, aluno_id, disciplina_id,
                data_prova.isoformat(), justificativa.strip(),
                caminho_storage, atestado.filename or "atestado.pdf",
                agora,
            ),
        )
        conn.commit()

        prazo = avaliar_prazo_segunda_chamada(data_prova, agora)
        return {
            "id": solicitacao_id,
            "protocolo": protocolo,
            "status": "aguardando_secretaria",
            "aluno_nome": nome,
            "aluno_email": email,
            "aluno_cpf": cpf_formatado,
            "curso_nome": disc["curso_nome"],
            "disciplina_nome": disc["disciplina_nome"],
            "professor_nome": disc["professor_nome"],
            "data_prova_informada": data_prova.isoformat(),
            "data_criacao": agora,
            **prazo,
        }
    finally:
        conn.close()


@app.get("/solicitacoes/acompanhar")
def acompanhar_solicitacao(protocolo: str = Query(...), termo: str = Query(..., description="CPF ou E-mail")):
    conn = get_connection()
    try:
        termo_limpo = _limpar_cpf(termo)
        row = conn.execute(
            SQL_SOLICITACAO + """
            WHERE upper(s.protocolo) = upper(?)
              AND (
                replace(replace(replace(u.cpf, '.', ''), '-', ''), ' ', '') = ?
                OR lower(u.email) = lower(?)
              )
            """,
            (protocolo.strip(), termo_limpo, termo.strip()),
        ).fetchone()

        if not row:
            raise HTTPException(
                status_code=404,
                detail="Nenhuma solicitação encontrada para o protocolo e CPF/E-mail informados.",
            )

        return _serializar(row)
    finally:
        conn.close()


# ----------------------------------------------------------------------
# Gestão Geral (Secretaria e Coordenação)
# ----------------------------------------------------------------------
@app.get("/solicitacoes/{solicitacao_id}")
def obter_solicitacao(solicitacao_id: str, _: Dict = Depends(GESTAO)):
    """Retorna dados completos para a página dedicada de análise."""
    conn = get_connection()
    try:
        return _serializar(_buscar(conn, solicitacao_id))
    finally:
        conn.close()


@app.get("/secretaria/solicitacoes")
def fila_secretaria(status: Optional[str] = Query(None), _: Dict = Depends(SECRETARIA)):
    conn = get_connection()
    try:
        sql, params = SQL_SOLICITACAO, []
        if status:
            sql += " WHERE s.status = ?"
            params.append(status)
        rows = conn.execute(sql + ORDEM_PADRAO, params).fetchall()
        return [_serializar(r) for r in rows]
    finally:
        conn.close()


@app.get("/coordenacao/solicitacoes")
def fila_coordenacao(status: Optional[str] = Query(None), _: Dict = Depends(COORDENACAO)):
    conn = get_connection()
    try:
        sql, params = SQL_SOLICITACAO, []
        if status:
            sql += " WHERE s.status = ?"
            params.append(status)
        rows = conn.execute(sql + ORDEM_PADRAO, params).fetchall()
        return [_serializar(r) for r in rows]
    finally:
        conn.close()


# ----------------------------------------------------------------------
# Deliberação da Secretaria
# ----------------------------------------------------------------------
class AnaliseSecretariaPayload(BaseModel):
    status: str  # 'deferido' ou 'indeferido'
    motivo_rejeicao: Optional[str] = None


@app.patch("/secretaria/solicitacoes/{solicitacao_id}/analisar")
def analisar_secretaria(
    solicitacao_id: str,
    payload: AnaliseSecretariaPayload,
    usuario: Dict = Depends(SECRETARIA),
):
    decisao = payload.status.strip().lower()
    if decisao not in ("deferido", "indeferido"):
        raise HTTPException(status_code=400, detail="Decisão deve ser 'deferido' ou 'indeferido'.")

    motivo = (payload.motivo_rejeicao or "").strip()
    if decisao == "indeferido" and len(motivo) < 5:
        raise HTTPException(status_code=400, detail="Informe a justificativa do indeferimento pela Secretaria.")

    conn = get_connection()
    try:
        row = _buscar(conn, solicitacao_id)
        agora = datetime.now().isoformat(timespec="seconds")

        if decisao == "deferido":
            # Se a coordenação já tiver deferido com prova anexada, conclui como 'deferido'
            if row["parecer_coordenacao"] == "deferido" and row["caminho_prova_storage"]:
                novo_status = "deferido"
            else:
                novo_status = "aguardando_coordenacao"
        else:
            novo_status = "indeferido"

        conn.execute(
            """
            UPDATE solicitacoes
               SET parecer_secretaria = ?,
                   motivo_secretaria = ?,
                   data_analise_secretaria = ?,
                   analista_secretaria = ?,
                   status = ?
             WHERE id = ?
            """,
            (
                decisao,
                motivo if decisao == "indeferido" else None,
                agora,
                usuario["nome"],
                novo_status,
                solicitacao_id,
            ),
        )
        conn.commit()
        return _serializar(_buscar(conn, solicitacao_id))
    finally:
        conn.close()


# ----------------------------------------------------------------------
# Deliberação da Coordenação (Validação, Definição de Taxa e Upload de Prova)
# ----------------------------------------------------------------------
@app.patch("/coordenacao/solicitacoes/{solicitacao_id}/analisar")
async def analisar_coordenacao(
    solicitacao_id: str,
    status: str = Form(...),  # 'deferido' ou 'indeferido'
    exigencia_pagamento: str = Form("isento"),  # 'isento' ou 'taxa_a_pagar'
    justificativa_coordenacao: Optional[str] = Form(None),
    arquivo_prova: Optional[UploadFile] = File(None),
    usuario: Dict = Depends(COORDENACAO),
):
    decisao = status.strip().lower()
    if decisao not in ("deferido", "indeferido"):
        raise HTTPException(status_code=400, detail="Decisão da Coordenação deve ser 'deferido' ou 'indeferido'.")

    pagamento = exigencia_pagamento.strip().lower()
    if pagamento not in ("isento", "taxa_a_pagar"):
        pagamento = "isento"

    justificativa = (justificativa_coordenacao or "").strip()
    if decisao == "indeferido" and len(justificativa) < 5:
        raise HTTPException(status_code=400, detail="Informe a justificativa do parecer da Coordenação.")

    conn = get_connection()
    try:
        row = _buscar(conn, solicitacao_id)
        agora = datetime.now().isoformat(timespec="seconds")

        caminho_prova = row["caminho_prova_storage"]
        nome_prova = row["nome_arquivo_prova"]
        data_prova = row["data_envio_prova"]

        # Se enviou nova prova
        if arquivo_prova and arquivo_prova.filename:
            if _extensao(arquivo_prova.filename) not in EXT_PROVA:
                raise HTTPException(status_code=400, detail="Envie a prova em PDF, DOCX, ODT ou imagem.")
            conteudo = await arquivo_prova.read()
            if len(conteudo) > LIMITE_PROVA:
                raise HTTPException(status_code=400, detail="O arquivo da prova excede 25 MB.")

            caminho_prova = await salvar_arquivo_privado(
                "provas",
                arquivo_prova.filename,
                conteudo,
                arquivo_prova.content_type or "application/octet-stream",
            )
            nome_prova = arquivo_prova.filename
            data_prova = agora

        if decisao == "deferido":
            # Conclui deferimento geral se a Secretaria também já deferiu
            if row["parecer_secretaria"] == "deferido":
                novo_status = "deferido"
            else:
                novo_status = "aguardando_secretaria"
        else:
            novo_status = "indeferido"

        conn.execute(
            """
            UPDATE solicitacoes
               SET parecer_coordenacao = ?,
                   exigencia_pagamento = ?,
                   justificativa_coordenacao = ?,
                   data_analise_coordenacao = ?,
                   analista_coordenacao = ?,
                   caminho_prova_storage = ?,
                   nome_arquivo_prova = ?,
                   data_envio_prova = ?,
                   status = ?
             WHERE id = ?
            """,
            (
                decisao,
                pagamento,
                justificativa if justificativa else None,
                agora,
                usuario["nome"],
                caminho_prova,
                nome_prova,
                data_prova,
                novo_status,
                solicitacao_id,
            ),
        )
        conn.commit()
        return _serializar(_buscar(conn, solicitacao_id))
    finally:
        conn.close()


def usuario_gestao(
    authorization: Optional[str] = Header(None),
    token: Optional[str] = Query(None),
) -> Dict[str, Any]:
    """Valida token via header Bearer ou query parameter ?token=... para permitir downloads diretos."""
    tk = None
    if authorization and authorization.lower().startswith("bearer "):
        tk = authorization.split(" ", 1)[1].strip()
    elif token:
        tk = token.strip()

    if not tk:
        raise HTTPException(status_code=401, detail="Autenticação necessária.")

    from auth import decodificar_token
    payload = decodificar_token(tk)
    if not payload or payload.get("role") not in ("secretaria", "coordenador"):
        raise HTTPException(status_code=403, detail="Acesso restrito à Secretaria e Coordenação.")
    return payload


# ----------------------------------------------------------------------
# Downloads Diretos e Visualização (Sem limitação de 5 min)
# ----------------------------------------------------------------------
@app.get("/solicitacoes/{solicitacao_id}/download-atestado")
def download_atestado(
    solicitacao_id: str,
    _: Dict = Depends(usuario_gestao),
):
    """Download direto do atestado médico pelo profissional para anexar à ata do aluno."""
    conn = get_connection()
    try:
        row = _buscar(conn, solicitacao_id)
        if not row["caminho_atestado_storage"]:
            raise HTTPException(status_code=404, detail="Atestado não disponível.")

        arquivo, mime = ler_arquivo_privado_local(row["caminho_atestado_storage"])
        ext = _extensao(row["nome_arquivo_atestado"]) or Path(arquivo).suffix or ".pdf"
        nome_aluno_limpo = re.sub(r"[^a-zA-Z0-9]", "_", row["aluno_nome"])[:40]
        nome_download = f"Atestado_Ata_{row['protocolo']}_{nome_aluno_limpo}{ext}"

        return FileResponse(
            str(arquivo),
            media_type=mime,
            headers={
                "Content-Disposition": f'attachment; filename="{nome_download}"',
            },
        )
    finally:
        conn.close()


@app.get("/solicitacoes/{solicitacao_id}/download-prova")
def download_prova(
    solicitacao_id: str,
    _: Dict = Depends(usuario_gestao),
):
    """Download direto da avaliação anexada pela Coordenação para impressão pela Secretaria."""
    conn = get_connection()
    try:
        row = _buscar(conn, solicitacao_id)
        if not row["caminho_prova_storage"]:
            raise HTTPException(status_code=404, detail="A avaliação ainda não foi anexada pela Coordenação.")

        arquivo, mime = ler_arquivo_privado_local(row["caminho_prova_storage"])
        ext = _extensao(row["nome_arquivo_prova"]) or Path(arquivo).suffix or ".pdf"
        disc_limpo = re.sub(r"[^a-zA-Z0-9]", "_", row["disciplina_nome"])[:40]
        nome_download = f"Prova_2Chamada_{row['protocolo']}_{disc_limpo}{ext}"

        return FileResponse(
            str(arquivo),
            media_type=mime,
            headers={
                "Content-Disposition": f'attachment; filename="{nome_download}"',
            },
        )
    finally:
        conn.close()


@app.get("/solicitacoes/{solicitacao_id}/ver-atestado")
def ver_atestado_inline(
    solicitacao_id: str,
    _: Dict = Depends(usuario_gestao),
):
    """Visualização em aba do navegador para análise clara e visual."""
    conn = get_connection()
    try:
        row = _buscar(conn, solicitacao_id)
        if not row["caminho_atestado_storage"]:
            raise HTTPException(status_code=404, detail="Atestado não disponível.")
        arquivo, mime = ler_arquivo_privado_local(row["caminho_atestado_storage"])
        return FileResponse(str(arquivo), media_type=mime)
    finally:
        conn.close()


@app.get("/solicitacoes/{solicitacao_id}/ver-prova")
def ver_prova_inline(
    solicitacao_id: str,
    _: Dict = Depends(usuario_gestao),
):
    """Visualização em aba do navegador da prova anexada."""
    conn = get_connection()
    try:
        row = _buscar(conn, solicitacao_id)
        if not row["caminho_prova_storage"]:
            raise HTTPException(status_code=404, detail="Prova ainda não anexada.")
        arquivo, mime = ler_arquivo_privado_local(row["caminho_prova_storage"])
        return FileResponse(str(arquivo), media_type=mime)
    finally:
        conn.close()


# ----------------------------------------------------------------------
# Administração e Grade Curricular
# ----------------------------------------------------------------------
@app.post("/admin/importar-grade")
async def importar_grade(
    request: Request,
    arquivo: Optional[UploadFile] = File(None),
    arquivo_csv: Optional[UploadFile] = File(None),
    _: Dict = Depends(GESTAO),
):
    up_file = arquivo or arquivo_csv
    if not up_file:
        form = await request.form()
        for v in form.values():
            if isinstance(v, UploadFile):
                up_file = v
                break
    if not up_file:
        raise HTTPException(status_code=400, detail="Envie um arquivo Excel (.xlsx) ou CSV.")

    conteudo = await up_file.read()
    if not conteudo:
        raise HTTPException(status_code=400, detail="O arquivo enviado está vazio.")

    try:
        resultado = importar_grade_arquivo(conteudo, up_file.filename or "grade.xlsx")
    except ValueError as err:
        raise HTTPException(status_code=400, detail=str(err))

    return {"mensagem": "Matriz curricular importada com sucesso.", "resumo": resultado}


@app.get("/admin/modelo-grade.xlsx")
def modelo_grade_xlsx():
    conteudo = gerar_modelo_excel_xlsx()
    return Response(
        content=conteudo,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="modelo_grade_unimam.xlsx"'},
    )


@app.get("/admin/modelo-grade.csv", response_class=PlainTextResponse)
def modelo_grade_csv():
    conteudo = (
        SEED_CSV_PATH.read_text(encoding="utf-8")
        if SEED_CSV_PATH.exists()
        else "curso,disciplina,professor_nome\nDireito,Direito Constitucional II,Prof. Dr. Ricardo Tavares\n"
    )
    return PlainTextResponse(
        conteudo,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="modelo_grade_unimam.csv"'},
    )


@app.get("/admin/resumo")
def resumo(_: Dict = Depends(GESTAO)):
    conn = get_connection()
    try:
        contar = lambda sql: conn.execute(sql).fetchone()[0]  # noqa: E731
        grade = conn.execute(
            """
            SELECT d.id, d.nome AS disciplina_nome, d.professor_nome,
                   c.id AS curso_id, c.nome AS curso_nome
            FROM disciplinas d JOIN cursos c ON c.id = d.curso_id
            ORDER BY c.nome, d.nome
            """
        ).fetchall()
        return {
            "metricas": {
                "cursos": contar("SELECT COUNT(*) FROM cursos"),
                "disciplinas": contar("SELECT COUNT(*) FROM disciplinas"),
                "solicitacoes": contar("SELECT COUNT(*) FROM solicitacoes"),
            },
            "grade": [dict(r) for r in grade],
        }
    finally:
        conn.close()


# ----------------------------------------------------------------------
# Servir Frontend Compilado
# ----------------------------------------------------------------------
FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"
FRONTEND_PUBLIC = Path(__file__).resolve().parent.parent / "frontend" / "public"

if (FRONTEND_DIST / "assets").exists():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIST / "assets")), name="assets")


def _arquivo_publico(nome: str) -> FileResponse:
    for base in (FRONTEND_DIST, FRONTEND_PUBLIC):
        alvo = base / nome
        if alvo.exists():
            return FileResponse(str(alvo))
    raise HTTPException(status_code=404, detail="Arquivo não encontrado.")


@app.get("/logo_unimam.png", include_in_schema=False)
def logo():
    return _arquivo_publico("logo_unimam.png")


@app.get("/favicon.png", include_in_schema=False)
def favicon():
    return _arquivo_publico("favicon.png")


@app.get("/", include_in_schema=False)
def portal():
    index = FRONTEND_DIST / "index.html"
    if index.exists():
        return FileResponse(str(index), media_type="text/html; charset=utf-8")
    return {"status": "online", "docs": "/docs"}
