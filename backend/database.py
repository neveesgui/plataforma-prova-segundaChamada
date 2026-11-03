"""
Camada de persistência relacional — UNIMAM Segunda Chamada.

Perfis:
  - secretaria  -> validação documental, download de atestados para ata, impressão de provas
  - coordenador -> validação acadêmica, definição de taxa (isento / a pagar), anexo de prova
  - aluno       -> acesso público com CPF para solicitar e consultar
"""

from __future__ import annotations

import csv
import io
import os
import sqlite3
import uuid
import zipfile
import xml.etree.ElementTree as ET
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any, Dict, Optional

from auth import hash_senha
from business_days import avaliar_prazo_segunda_chamada
from storage_lgpd import garantir_documentos_exemplo_seed

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "unimam_segunda_chamada.db"
SEED_CSV_PATH = BASE_DIR / "seed_grade_unimam.csv"

SENHA_SECRETARIA = os.getenv("SENHA_INICIAL_SECRETARIA", "secretaria123")
SENHA_COORDENACAO = os.getenv("SENHA_INICIAL_COORDENACAO", "coordenacao123")


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def _migrar_colunas(conn: sqlite3.Connection) -> None:
    """Migra colunas se o banco já existir."""
    colunas_novas = {
        "usuarios": [("cpf", "TEXT")],
        "solicitacoes": [
            ("nome_arquivo_atestado", "TEXT"),
            ("parecer_secretaria", "TEXT"),
            ("motivo_secretaria", "TEXT"),
            ("data_analise_secretaria", "TEXT"),
            ("analista_secretaria", "TEXT"),
            ("parecer_coordenacao", "TEXT"),
            ("justificativa_coordenacao", "TEXT"),
            ("data_analise_coordenacao", "TEXT"),
            ("analista_coordenacao", "TEXT"),
            ("exigencia_pagamento", "TEXT DEFAULT 'a_definir'"),
            ("nome_arquivo_prova", "TEXT"),
            ("data_envio_prova", "TEXT"),
        ],
    }
    for tabela, colunas in colunas_novas.items():
        existentes = {r["name"] for r in conn.execute(f"PRAGMA table_info({tabela})")}
        for nome, tipo in colunas:
            if nome not in existentes:
                conn.execute(f"ALTER TABLE {tabela} ADD COLUMN {nome} {tipo}")


def init_db() -> None:
    garantir_documentos_exemplo_seed()
    conn = get_connection()
    try:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS usuarios (
                id TEXT PRIMARY KEY,
                nome TEXT NOT NULL,
                email TEXT NOT NULL UNIQUE,
                cpf TEXT,
                matricula TEXT,
                role TEXT NOT NULL CHECK (role IN ('aluno', 'secretaria', 'coordenador')),
                senha_hash TEXT
            );

            CREATE TABLE IF NOT EXISTS cursos (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nome TEXT NOT NULL UNIQUE
            );

            CREATE TABLE IF NOT EXISTS disciplinas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nome TEXT NOT NULL,
                curso_id INTEGER NOT NULL REFERENCES cursos(id) ON DELETE CASCADE,
                professor_nome TEXT,
                UNIQUE (nome, curso_id)
            );

            CREATE TABLE IF NOT EXISTS solicitacoes (
                id TEXT PRIMARY KEY,
                protocolo TEXT NOT NULL UNIQUE,
                aluno_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
                disciplina_id INTEGER NOT NULL REFERENCES disciplinas(id) ON DELETE RESTRICT,
                data_prova_informada TEXT NOT NULL,
                justificativa TEXT NOT NULL,
                caminho_atestado_storage TEXT NOT NULL,
                nome_arquivo_atestado TEXT,
                status TEXT NOT NULL DEFAULT 'aguardando_secretaria',
                parecer_secretaria TEXT,
                motivo_secretaria TEXT,
                data_analise_secretaria TEXT,
                analista_secretaria TEXT,
                parecer_coordenacao TEXT,
                justificativa_coordenacao TEXT,
                data_analise_coordenacao TEXT,
                analista_coordenacao TEXT,
                exigencia_pagamento TEXT DEFAULT 'a_definir',
                caminho_prova_storage TEXT,
                nome_arquivo_prova TEXT,
                data_envio_prova TEXT,
                data_criacao TEXT NOT NULL
            );
            """
        )
        _migrar_colunas(conn)
        conn.commit()

        # Seed da grade curricular
        if conn.execute("SELECT COUNT(*) AS t FROM cursos").fetchone()["t"] == 0 and SEED_CSV_PATH.exists():
            importar_grade_csv_texto(SEED_CSV_PATH.read_text(encoding="utf-8"), conn=conn)

        # Usuários institucionais
        _garantir_usuario(
            conn, "Secretaria Acadêmica", "secretaria@unimam.edu.br", "secretaria",
            senha=SENHA_SECRETARIA,
        )
        _garantir_usuario(
            conn, "Coordenação de Graduação", "coordenacao@unimam.edu.br", "coordenador",
            senha=SENHA_COORDENACAO,
        )

        if conn.execute("SELECT COUNT(*) AS t FROM solicitacoes").fetchone()["t"] == 0:
            _popular_solicitacoes_homologacao(conn)

        conn.commit()
    finally:
        conn.close()


def _garantir_usuario(
    conn: sqlite3.Connection,
    nome: str,
    email: str,
    role: str,
    cpf: Optional[str] = None,
    matricula: Optional[str] = None,
    senha: Optional[str] = None,
) -> str:
    email_norm = email.strip().lower()
    row = conn.execute(
        "SELECT id, senha_hash FROM usuarios WHERE lower(email) = ?", (email_norm,)
    ).fetchone()
    if row:
        conn.execute(
            "UPDATE usuarios SET nome = ?, cpf = COALESCE(?, cpf), matricula = COALESCE(?, matricula) WHERE id = ?",
            (nome.strip(), cpf, matricula, row["id"]),
        )
        if senha and not row["senha_hash"]:
            conn.execute("UPDATE usuarios SET senha_hash = ? WHERE id = ?", (hash_senha(senha), row["id"]))
        return str(row["id"])

    novo_id = str(uuid.uuid4())
    conn.execute(
        "INSERT INTO usuarios (id, nome, email, cpf, matricula, role, senha_hash) VALUES (?, ?, ?, ?, ?, ?, ?)",
        (novo_id, nome.strip(), email_norm, cpf, matricula, role, hash_senha(senha) if senha else None),
    )
    return novo_id


def obter_role_por_email(conn: sqlite3.Connection, email: str) -> Optional[str]:
    row = conn.execute("SELECT role FROM usuarios WHERE lower(email) = ?", (email.strip().lower(),)).fetchone()
    return row["role"] if row else None


def parse_planilha_xlsx(conteudo_bytes: bytes) -> list[dict[str, str]]:
    """Extrai linhas de uma planilha Excel (.xlsx) nativamente sem bibliotecas externas."""
    try:
        with zipfile.ZipFile(io.BytesIO(conteudo_bytes)) as z:
            strings: list[str] = []
            if "xl/sharedStrings.xml" in z.namelist():
                root = ET.fromstring(z.read("xl/sharedStrings.xml"))
                for si in root.findall(".//{http://schemas.openxmlformats.org/spreadsheetml/2006/main}si"):
                    text_parts = [t.text or "" for t in si.findall(".//{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t")]
                    strings.append("".join(text_parts))

            sheet_names = [n for n in z.namelist() if n.startswith("xl/worksheets/sheet") and n.endswith(".xml")]
            if not sheet_names:
                return []
            sheet_root = ET.fromstring(z.read(sheet_names[0]))

            rows_raw: list[list[str]] = []
            for r in sheet_root.findall(".//{http://schemas.openxmlformats.org/spreadsheetml/2006/main}row"):
                cell_vals: list[str] = []
                for c in r.findall("{http://schemas.openxmlformats.org/spreadsheetml/2006/main}c"):
                    t = c.get("t")
                    v = c.find("{http://schemas.openxmlformats.org/spreadsheetml/2006/main}v")
                    val = ""
                    if t == "s" and v is not None and v.text is not None:
                        idx = int(v.text)
                        val = strings[idx] if idx < len(strings) else ""
                    elif t == "inlineStr":
                        t_el = c.find(".//{http://schemas.openxmlformats.org/spreadsheetml/2006/main}t")
                        val = t_el.text if t_el is not None and t_el.text else ""
                    elif v is not None and v.text is not None:
                        val = v.text
                    cell_vals.append(val.strip())
                if any(cell_vals):
                    rows_raw.append(cell_vals)

            if not rows_raw:
                return []
            headers = [h.lower() for h in rows_raw[0]]
            resultado: list[dict[str, str]] = []
            for row in rows_raw[1:]:
                d: dict[str, str] = {}
                for i, h in enumerate(headers):
                    d[h] = row[i] if i < len(row) else ""
                resultado.append(d)
            return resultado
    except Exception as exc:
        raise ValueError(f"Não foi possível ler o arquivo Excel (.xlsx): {exc}") from exc


def parse_planilha_csv(conteudo_bytes: bytes) -> list[dict[str, str]]:
    """Extrai linhas de CSV com suporte a UTF-8/Latin-1 e vírgula/ponto-e-vírgula."""
    try:
        texto = conteudo_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        texto = conteudo_bytes.decode("latin-1")

    amostra = texto.strip()
    if not amostra:
        return []
    primeira_linha = amostra.splitlines()[0]
    delimitador = ";" if primeira_linha.count(";") > primeira_linha.count(",") else ","
    leitor = csv.DictReader(io.StringIO(amostra), delimiter=delimitador)
    resultado: list[dict[str, str]] = []
    for linha in leitor:
        resultado.append({(k or "").strip().lower(): (v or "").strip() for k, v in linha.items()})
    return resultado


def gerar_modelo_excel_xlsx() -> bytes:
    """Gera uma planilha modelo Excel (.xlsx) válida nativamente para download pela Coordenação/Secretaria."""
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr(
            "[Content_Types].xml",
            """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>
</Types>""",
        )
        z.writestr(
            "_rels/.rels",
            """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>""",
        )
        z.writestr(
            "xl/_rels/workbook.xml.rels",
            """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>
</Relationships>""",
        )
        z.writestr(
            "xl/workbook.xml",
            """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="Matriz Curricular UNIMAM" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>""",
        )
        strings = [
            "curso", "disciplina", "professor_nome",
            "Direito", "Direito Constitucional II", "Prof. Dr. Ricardo Tavares",
            "Odontologia", "Anatomia Bucomaxilofacial", "Prof. Dr. Marcos Vinicius",
            "Enfermagem", "Semiologia e Semiotécnica", "Profa. Ma. Juliana Paes",
            "Psicologia", "Neuropsicologia Clínica", "Profa. Dra. Camila Barbosa",
            "Engenharia Civil", "Resistência dos Materiais I", "Prof. Me. Rodrigo Santos",
        ]
        ss_xml = ['<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', f'<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="{len(strings)}" uniqueCount="{len(strings)}">']
        for s in strings:
            ss_xml.append(f"<si><t>{s}</t></si>")
        ss_xml.append("</sst>")
        z.writestr("xl/sharedStrings.xml", "".join(ss_xml))

        z.writestr(
            "xl/worksheets/sheet1.xml",
            """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>
    <row r="1">
      <c r="A1" t="s"><v>0</v></c>
      <c r="B1" t="s"><v>1</v></c>
      <c r="C1" t="s"><v>2</v></c>
    </row>
    <row r="2">
      <c r="A2" t="s"><v>3</v></c>
      <c r="B2" t="s"><v>4</v></c>
      <c r="C2" t="s"><v>5</v></c>
    </row>
    <row r="3">
      <c r="A3" t="s"><v>6</v></c>
      <c r="B3" t="s"><v>7</v></c>
      <c r="C3" t="s"><v>8</v></c>
    </row>
    <row r="4">
      <c r="A4" t="s"><v>9</v></c>
      <c r="B4" t="s"><v>10</v></c>
      <c r="C4" t="s"><v>11</v></c>
    </row>
    <row r="5">
      <c r="A5" t="s"><v>12</v></c>
      <c r="B5" t="s"><v>13</v></c>
      <c r="C5" t="s"><v>14</v></c>
    </row>
    <row r="6">
      <c r="A6" t="s"><v>15</v></c>
      <c r="B6" t="s"><v>16</v></c>
      <c r="C6" t="s"><v>17</v></c>
    </row>
  </sheetData>
</worksheet>""",
        )
    return buf.getvalue()


def importar_grade_arquivo(
    conteudo_bytes: bytes,
    nome_arquivo: str,
    conn: Optional[sqlite3.Connection] = None,
) -> Dict[str, int]:
    """Importa matriz curricular a partir de arquivo Excel (.xlsx) ou CSV."""
    nome_lower = nome_arquivo.lower()
    if nome_lower.endswith((".xlsx", ".xlsm")):
        linhas = parse_planilha_xlsx(conteudo_bytes)
    else:
        linhas = parse_planilha_csv(conteudo_bytes)

    if not linhas:
        raise ValueError("O arquivo enviado não contém linhas válidas para importação.")

    fechar = conn is None
    if conn is None:
        conn = get_connection()

    cursos_novos = 0
    disciplinas = 0

    try:
        for linha in linhas:
            curso_nome = linha.get("curso") or linha.get("nome_curso") or ""
            disc_nome = linha.get("disciplina") or linha.get("nome_disciplina") or ""
            prof_nome = linha.get("professor_nome") or linha.get("professor") or "Docente da Disciplina"

            if not (curso_nome and disc_nome):
                continue

            row_curso = conn.execute("SELECT id FROM cursos WHERE lower(nome) = lower(?)", (curso_nome,)).fetchone()
            if row_curso:
                curso_id = int(row_curso["id"])
            else:
                curso_id = int(conn.execute("INSERT INTO cursos (nome) VALUES (?)", (curso_nome,)).lastrowid)
                cursos_novos += 1

            row_disc = conn.execute(
                "SELECT id FROM disciplinas WHERE lower(nome) = lower(?) AND curso_id = ?", (disc_nome, curso_id)
            ).fetchone()
            if row_disc:
                conn.execute("UPDATE disciplinas SET professor_nome = ? WHERE id = ?", (prof_nome, row_disc["id"]))
            else:
                conn.execute(
                    "INSERT INTO disciplinas (nome, curso_id, professor_nome) VALUES (?, ?, ?)",
                    (disc_nome, curso_id, prof_nome),
                )
            disciplinas += 1

        conn.commit()
        return {
            "cursos_novos": cursos_novos,
            "disciplinas_sincronizadas": disciplinas,
        }
    finally:
        if fechar:
            conn.close()


def importar_grade_csv_texto(conteudo_csv: str, conn: Optional[sqlite3.Connection] = None) -> Dict[str, int]:
    return importar_grade_arquivo(conteudo_csv.encode("utf-8"), "grade.csv", conn)


def _popular_solicitacoes_homologacao(conn: sqlite3.Connection) -> None:
    hoje = date.today()
    agora = datetime.now()

    def disc(nome: str) -> int:
        r = conn.execute("SELECT id FROM disciplinas WHERE lower(nome) LIKE lower(?) LIMIT 1", (f"%{nome}%",)).fetchone()
        return int(r["id"]) if r else int(conn.execute("SELECT id FROM disciplinas LIMIT 1").fetchone()["id"])

    alunos = {
        "maria": _garantir_usuario(conn, "Maria Clara Silva de Oliveira", "mariaclara.oliveira@aluno.unimam.edu.br", "aluno", cpf="045.892.115-40"),
        "lucas": _garantir_usuario(conn, "Lucas Gabriel Ferreira dos Santos", "lucas.santos@aluno.unimam.edu.br", "aluno", cpf="119.345.882-90"),
        "ana": _garantir_usuario(conn, "Ana Beatriz Souza Rebouças", "anabeatriz.reboucas@aluno.unimam.edu.br", "aluno", cpf="032.551.495-20"),
        "pedro": _garantir_usuario(conn, "Pedro Henrique Conceição Lima", "pedro.lima@aluno.unimam.edu.br", "aluno", cpf="884.221.735-15"),
    }

    def iso(dt: datetime) -> str:
        return dt.isoformat(timespec="seconds")

    exemplos = [
        # 1. Pendente na Secretaria (no prazo)
        dict(
            protocolo="UNIMAM-2026-8401", aluno="maria", disciplina=disc("Anatomia Bucomaxilofacial"),
            data_prova=(hoje - timedelta(days=2)).isoformat(),
            justificativa="Apresentei quadro febril e sinusite bacteriana aguda comprovada por atestado médico emitido na Santa Casa de Cruz das Almas.",
            atestado="atestados/demo_atestado_maria_silva.svg", nome_atestado="Atestado_Maria_Clara.svg",
            status="aguardando_secretaria",
            parecer_sec=None, motivo_sec=None, dt_sec=None, analista_sec=None,
            parecer_coord=None, just_coord=None, dt_coord=None, analista_coord=None,
            pagamento="a_definir", prova=None, nome_prova=None, dt_prova=None,
            criacao=iso(agora - timedelta(hours=3)),
        ),
        # 2. Pendente na Secretaria (fora do prazo regimental de 3 dias úteis)
        dict(
            protocolo="UNIMAM-2026-8392", aluno="lucas", disciplina=disc("Semiologia e Semiotécnica"),
            data_prova=(hoje - timedelta(days=11)).isoformat(),
            justificativa="Estive em observação na UPA 24h por gastroenterite aguda e só consegui protocolar a solicitação após retorno presencial.",
            atestado="atestados/demo_atestado_lucas_santos.svg", nome_atestado="Atestado_Lucas_Santos.svg",
            status="aguardando_secretaria",
            parecer_sec=None, motivo_sec=None, dt_sec=None, analista_sec=None,
            parecer_coord=None, just_coord=None, dt_coord=None, analista_coord=None,
            pagamento="a_definir", prova=None, nome_prova=None, dt_prova=None,
            criacao=iso(agora - timedelta(hours=6)),
        ),
        # 3. Deferido pela Secretaria -> Aguardando Coordenação (avaliar taxa e anexar prova)
        dict(
            protocolo="UNIMAM-2026-8375", aluno="ana", disciplina=disc("Neuropsicologia Clínica"),
            data_prova=(hoje - timedelta(days=3)).isoformat(),
            justificativa="Afastamento oftalmológico de 4 dias por conjuntivite aguda contagiosa, com laudo de isolamento emitido pela clínica médica.",
            atestado="atestados/demo_atestado_ana_beatriz.svg", nome_atestado="Atestado_Ana_Beatriz.svg",
            status="aguardando_coordenacao",
            parecer_sec="deferido", motivo_sec=None, dt_sec=iso(agora - timedelta(hours=20)), analista_sec="Secretaria Acadêmica",
            parecer_coord=None, just_coord=None, dt_coord=None, analista_coord=None,
            pagamento="a_definir", prova=None, nome_prova=None, dt_prova=None,
            criacao=iso(agora - timedelta(days=1)),
        ),
        # 4. Totalmente Concluído (Coordenação anexou prova, deferiu e definiu ISENTO DE TAXA)
        dict(
            protocolo="UNIMAM-2026-8350", aluno="pedro", disciplina=disc("Direito Constitucional II"),
            data_prova=(hoje - timedelta(days=4)).isoformat(),
            justificativa="Atendimento de urgência comprovado por repouso absoluto devido a crise lombar aguda incapacitante.",
            atestado="atestados/demo_atestado_pedro_henrique.svg", nome_atestado="Atestado_Pedro_Henrique.svg",
            status="deferido",
            parecer_sec="deferido", motivo_sec=None, dt_sec=iso(agora - timedelta(days=2)), analista_sec="Secretaria Acadêmica",
            parecer_coord="deferido", just_coord="Justificativa médica e prazo conferidos pelo colegiado. Aluno amparado por atestado regular.",
            dt_coord=iso(agora - timedelta(days=1, hours=2)), analista_coord="Coordenação de Graduação",
            pagamento="isento",
            prova="provas/demo_prova_direito_constitucional_2ch.svg", nome_prova="Prova_2Chamada_Direito_Constitucional.svg",
            dt_prova=iso(agora - timedelta(days=1, hours=2)),
            criacao=iso(agora - timedelta(days=2)),
        ),
    ]

    for ex in exemplos:
        conn.execute(
            """
            INSERT INTO solicitacoes (
                id, protocolo, aluno_id, disciplina_id, data_prova_informada, justificativa,
                caminho_atestado_storage, nome_arquivo_atestado, status,
                parecer_secretaria, motivo_secretaria, data_analise_secretaria, analista_secretaria,
                parecer_coordenacao, justificativa_coordenacao, data_analise_coordenacao, analista_coordenacao,
                exigencia_pagamento, caminho_prova_storage, nome_arquivo_prova, data_envio_prova, data_criacao
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                str(uuid.uuid4()), ex["protocolo"], alunos[ex["aluno"]], ex["disciplina"], ex["data_prova"],
                ex["justificativa"], ex["atestado"], ex["nome_atestado"], ex["status"],
                ex["parecer_sec"], ex["motivo_sec"], ex["dt_sec"], ex["analista_sec"],
                ex["parecer_coord"], ex["just_coord"], ex["dt_coord"], ex["analista_coord"],
                ex["pagamento"], ex["prova"], ex["nome_prova"], ex["dt_prova"], ex["criacao"],
            ),
        )


def enriquecer_solicitacao(row: sqlite3.Row | Dict[str, Any]) -> Dict[str, Any]:
    d = dict(row)
    prazo = avaliar_prazo_segunda_chamada(
        data_prova_str=d["data_prova_informada"],
        data_referencia_str=d.get("data_criacao"),
    )
    d.update(
        fora_do_prazo=prazo["fora_do_prazo"],
        dias_uteis_decorridos=prazo["dias_uteis_decorridos"],
        prazo_maximo_dias_uteis=prazo["prazo_maximo_dias_uteis"],
        data_limite_prazo=prazo["data_limite_prazo"],
        data_limite_prazo_br=prazo["data_limite_prazo_br"],
        data_prova_br=prazo["data_prova_br"],
        resumo_prazo=prazo["resumo_prazo"],
    )
    return d
