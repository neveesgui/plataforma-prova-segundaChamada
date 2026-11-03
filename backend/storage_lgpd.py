"""
Gerenciamento de armazenamento privado — UNIMAM Segunda Chamada.
Arquivos são salvos em cofre privado no servidor (ou bucket privado Supabase).
Downloads diretos para Secretaria e Coordenação anexarem à ata ou imprimirem provas.
"""

from __future__ import annotations

import mimetypes
import os
import re
import uuid
from pathlib import Path
from typing import Dict, Tuple

BASE_DIR = Path(__file__).resolve().parent
PRIVATE_STORAGE_DIR = BASE_DIR / "storage_privado"
PRIVATE_STORAGE_DIR.mkdir(parents=True, exist_ok=True)


def sanitizar_nome_arquivo(nome: str) -> str:
    limpo = re.sub(r"[^a-zA-Z0-9._-]", "_", nome or "documento.pdf")
    return limpo[-80:]


async def salvar_arquivo_privado(
    pasta: str,
    nome_original: str,
    conteudo: bytes,
    content_type: str = "application/pdf",
) -> str:
    """Salva arquivo em diretório isolado e retorna o caminho relativo."""
    nome_seguro = sanitizar_nome_arquivo(nome_original)
    caminho_relativo = f"{pasta}/{uuid.uuid4().hex[:12]}_{nome_seguro}"

    destino_local = PRIVATE_STORAGE_DIR / caminho_relativo
    destino_local.parent.mkdir(parents=True, exist_ok=True)
    destino_local.write_bytes(conteudo)

    return caminho_relativo


def ler_arquivo_privado_local(caminho_storage: str) -> Tuple[Path, str]:
    caminho_limpo = Path(caminho_storage)
    if ".." in caminho_limpo.parts:
        raise PermissionError("Caminho inválido.")
    alvo = (PRIVATE_STORAGE_DIR / caminho_limpo).resolve()
    if not str(alvo).startswith(str(PRIVATE_STORAGE_DIR.resolve())):
        raise PermissionError("Acesso fora do cofre privado bloqueado.")
    if not alvo.exists():
        raise FileNotFoundError("Documento não encontrado no cofre de arquivos.")
    mime, _ = mimetypes.guess_type(str(alvo))
    return alvo, mime or "application/octet-stream"


def garantir_documentos_exemplo_seed() -> Dict[str, str]:
    """Gera arquivos demonstrativos para homologação."""
    exemplos = {
        "atestados/demo_atestado_maria_silva.svg": _svg_atestado_medico(
            paciente="Maria Clara Silva de Oliveira",
            cpf="045.892.115-40",
            cid="J01.9 — Sinusite Aguda / Estado Febril",
            data_atendimento="28/10/2026",
            dias_afastamento="3 (três) dias",
            medico="Dr. Roberto Mendes Almeida · CRM-BA 28.491",
            unidade="Hospital Santa Casa — Cruz das Almas / BA",
            codigo_autenticacao="UNIMAM-DOC-9941A",
        ),
        "atestados/demo_atestado_lucas_santos.svg": _svg_atestado_medico(
            paciente="Lucas Gabriel Ferreira dos Santos",
            cpf="119.345.882-90",
            cid="A09 — Gastroenterite Infecciosa Aguda",
            data_atendimento="20/10/2026",
            dias_afastamento="2 (dois) dias",
            medico="Dra. Helena Costa Peixoto · CRM-BA 31.104",
            unidade="UPA 24h Cruz das Almas — Recôncavo Baiano",
            codigo_autenticacao="UNIMAM-DOC-7812B",
        ),
        "atestados/demo_atestado_ana_beatriz.svg": _svg_atestado_medico(
            paciente="Ana Beatriz Souza Rebouças",
            cpf="032.551.495-20",
            cid="H10.3 — Conjuntivite Aguda Não Especificada",
            data_atendimento="27/10/2026",
            dias_afastamento="4 (quatro) dias",
            medico="Dr. Marcos Vinícius Sampaio · CRM-BA 19.872",
            unidade="Clínica Médica São José — Governador Mangabeira / BA",
            codigo_autenticacao="UNIMAM-DOC-5520C",
        ),
        "atestados/demo_atestado_pedro_henrique.svg": _svg_atestado_medico(
            paciente="Pedro Henrique Conceição Lima",
            cpf="884.221.735-15",
            cid="M54.5 — Dor Lombar Baixa Aguda",
            data_atendimento="26/10/2026",
            dias_afastamento="3 (três) dias",
            medico="Dr. Carlos Eduardo Bastos · CRM-BA 24.300",
            unidade="Centro Médico Recôncavo — Cruz das Almas / BA",
            codigo_autenticacao="UNIMAM-DOC-3319D",
        ),
        "provas/demo_prova_direito_constitucional_2ch.svg": _svg_prova_segunda_chamada(
            curso="Direito",
            disciplina="Direito Constitucional II",
            coordenacao="Coordenação de Graduação em Direito",
            aluno="Pedro Henrique Conceição Lima",
            data_aplicacao="Novembro / 2026",
        ),
    }

    for caminho, conteudo_svg in exemplos.items():
        alvo = PRIVATE_STORAGE_DIR / caminho
        alvo.parent.mkdir(parents=True, exist_ok=True)
        alvo.write_text(conteudo_svg, encoding="utf-8")

    return {k: k for k in exemplos}


def _svg_atestado_medico(
    paciente: str,
    cpf: str,
    cid: str,
    data_atendimento: str,
    dias_afastamento: str,
    medico: str,
    unidade: str,
    codigo_autenticacao: str,
) -> str:
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 560" width="100%" height="100%">
  <defs>
    <linearGradient id="headerGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#008542"/>
      <stop offset="100%" stop-color="#006837"/>
    </linearGradient>
  </defs>
  <rect width="800" height="560" rx="14" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
  <rect width="800" height="86" rx="14" fill="url(#headerGrad)"/>
  <rect y="68" width="800" height="18" fill="url(#headerGrad)"/>
  <text x="36" y="42" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-size="20" font-weight="800">ATESTADO MÉDICO COMPROBATÓRIO</text>
  <text x="36" y="66" fill="#e6f4ed" font-family="Inter, Arial, sans-serif" font-size="13" font-weight="500">{unidade}</text>
  <rect x="580" y="24" width="184" height="36" rx="18" fill="#ffffff" fill-opacity="0.18"/>
  <text x="672" y="47" text-anchor="middle" fill="#ffffff" font-family="monospace" font-size="12" font-weight="700">{codigo_autenticacao}</text>

  <text x="48" y="136" fill="#0f172a" font-family="Inter, Arial, sans-serif" font-size="15">Atesto para fins de justificativa acadêmica junto ao</text>
  <text x="48" y="160" fill="#008542" font-family="Inter, Arial, sans-serif" font-size="15" font-weight="700">Centro Universitário Maria Milza (UNIMAM),</text>
  <text x="385" y="160" fill="#0f172a" font-family="Inter, Arial, sans-serif" font-size="15">que o(a) discente abaixo identificado(a):</text>

  <rect x="48" y="184" width="704" height="176" rx="10" fill="#f8fafc" stroke="#e2e8f0"/>
  <text x="72" y="218" fill="#64748b" font-family="Inter, Arial, sans-serif" font-size="12" font-weight="700">NOME DO(A) PACIENTE</text>
  <text x="72" y="240" fill="#0f172a" font-family="Inter, Arial, sans-serif" font-size="17" font-weight="700">{paciente}</text>

  <text x="520" y="218" fill="#64748b" font-family="Inter, Arial, sans-serif" font-size="12" font-weight="700">CPF DO DISCENTE</text>
  <text x="520" y="240" fill="#006837" font-family="monospace" font-size="16" font-weight="700">{cpf}</text>

  <line x1="72" y1="258" x2="728" y2="258" stroke="#e2e8f0"/>

  <text x="72" y="284" fill="#64748b" font-family="Inter, Arial, sans-serif" font-size="12" font-weight="700">DATA DO ATENDIMENTO</text>
  <text x="72" y="306" fill="#0f172a" font-family="Inter, Arial, sans-serif" font-size="15" font-weight="700">{data_atendimento}</text>

  <text x="280" y="284" fill="#64748b" font-family="Inter, Arial, sans-serif" font-size="12" font-weight="700">PERÍODO DE AFASTAMENTO</text>
  <text x="280" y="306" fill="#008542" font-family="Inter, Arial, sans-serif" font-size="15" font-weight="800">{dias_afastamento}</text>

  <text x="72" y="332" fill="#64748b" font-family="Inter, Arial, sans-serif" font-size="12" font-weight="700">DIAGNÓSTICO / CID-10</text>
  <text x="72" y="350" fill="#0f172a" font-family="Inter, Arial, sans-serif" font-size="14" font-weight="600">{cid}</text>

  <line x1="220" y1="448" x2="580" y2="448" stroke="#0f172a" stroke-width="1.5"/>
  <text x="400" y="472" text-anchor="middle" fill="#0f172a" font-family="Inter, Arial, sans-serif" font-size="15" font-weight="700">{medico}</text>
  <text x="400" y="492" text-anchor="middle" fill="#64748b" font-family="Inter, Arial, sans-serif" font-size="12">Assinatura e Carimbo Médico Oficial</text>

  <rect x="48" y="512" width="704" height="28" rx="6" fill="#e6f4ed"/>
  <text x="400" y="530" text-anchor="middle" fill="#006837" font-family="Inter, Arial, sans-serif" font-size="11" font-weight="600">Documento comprobatório emitido para fins de justificativa de ausência em avaliação na UNIMAM</text>
</svg>"""


def _svg_prova_segunda_chamada(
    curso: str,
    disciplina: str,
    coordenacao: str,
    aluno: str,
    data_aplicacao: str,
) -> str:
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 560" width="100%" height="100%">
  <rect width="800" height="560" rx="14" fill="#ffffff" stroke="#cbd5e1" stroke-width="2"/>
  <rect width="800" height="82" rx="14" fill="#008542"/>
  <rect y="64" width="800" height="18" fill="#008542"/>
  <text x="36" y="38" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-size="19" font-weight="800">UNIMAM · AVALIAÇÃO OFICIAL DE SEGUNDA CHAMADA</text>
  <text x="36" y="62" fill="#e6f4ed" font-family="Inter, Arial, sans-serif" font-size="13" font-weight="600">Curso: {curso} · Disciplina: {disciplina}</text>

  <rect x="44" y="108" width="712" height="94" rx="8" fill="#f8fafc" stroke="#e2e8f0"/>
  <text x="64" y="136" fill="#0f172a" font-family="Inter, Arial, sans-serif" font-size="14" font-weight="700">{coordenacao}</text>
  <text x="64" y="160" fill="#0f172a" font-family="Inter, Arial, sans-serif" font-size="14" font-weight="600">Discente Autorizado(a): {aluno}</text>
  <text x="64" y="184" fill="#008542" font-family="Inter, Arial, sans-serif" font-size="13" font-weight="700">Período de Aplicação: {data_aplicacao} · Avaliação Validada pela Coordenação</text>

  <text x="48" y="242" fill="#0f172a" font-family="Inter, Arial, sans-serif" font-size="15" font-weight="800">QUESTÃO 01 (5,0 Pontos)</text>
  <text x="48" y="268" fill="#334155" font-family="Inter, Arial, sans-serif" font-size="13.5">Discorra sobre o controle de constitucionalidade difuso e concentrado no ordenamento</text>
  <text x="48" y="288" fill="#334155" font-family="Inter, Arial, sans-serif" font-size="13.5">jurídico brasileiro, destacando a atuação dos órgãos jurisdicionais competentes.</text>

  <text x="48" y="346" fill="#0f172a" font-family="Inter, Arial, sans-serif" font-size="15" font-weight="800">QUESTÃO 02 (5,0 Pontos)</text>
  <text x="48" y="372" fill="#334155" font-family="Inter, Arial, sans-serif" font-size="13.5">Analise os preceitos fundamentais da dignidade da pessoa humana e a aplicação</text>
  <text x="48" y="392" fill="#334155" font-family="Inter, Arial, sans-serif" font-size="13.5">imediata dos direitos e garantias expressos na Constituição Federal de 1988.</text>

  <rect x="48" y="486" width="704" height="36" rx="8" fill="#e6f4ed"/>
  <text x="400" y="509" text-anchor="middle" fill="#006837" font-family="Inter, Arial, sans-serif" font-size="12" font-weight="700">Arquivo de Avaliação Anexado pela Coordenação · Pronto para Impressão pela Secretaria</text>
</svg>"""
