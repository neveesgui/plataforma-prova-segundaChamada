"""
Autenticação e controle de acesso por perfil — UNIMAM Segunda Chamada.

Perfis do sistema:
  - secretaria   -> validação inicial, download de atestados para ata, impressão de provas
  - coordenador  -> validação acadêmica, definição de taxa (isento/a pagar), anexo da prova

O aluno não possui login: preenche o requerimento com CPF e acompanha por protocolo.
"""

import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from typing import Any, Callable, Dict, Optional

from fastapi import Depends, Header, HTTPException

AUTH_SECRET = os.getenv(
    "AUTH_SECRET",
    os.getenv("LGPD_SIGNING_SECRET", "unimam-auth-secret-homologacao-2026"),
).encode("utf-8")

TOKEN_TTL_SECONDS = 24 * 60 * 60  # 24 horas
PBKDF2_ITERATIONS = 120_000


def hash_senha(senha: str, salt: Optional[str] = None) -> str:
    salt = salt or secrets.token_hex(16)
    derivada = hashlib.pbkdf2_hmac(
        "sha256", senha.encode("utf-8"), salt.encode("utf-8"), PBKDF2_ITERATIONS
    )
    return f"pbkdf2${salt}${derivada.hex()}"


def verificar_senha(senha: str, armazenado: Optional[str]) -> bool:
    if not armazenado:
        return False
    try:
        _, salt, _ = armazenado.split("$")
    except ValueError:
        return False
    return hmac.compare_digest(hash_senha(senha, salt), armazenado)


def _b64e(dados: bytes) -> str:
    return base64.urlsafe_b64encode(dados).rstrip(b"=").decode("ascii")


def _b64d(texto: str) -> bytes:
    return base64.urlsafe_b64decode(texto + "=" * (-len(texto) % 4))


def _assinar(corpo: str) -> str:
    return _b64e(hmac.new(AUTH_SECRET, corpo.encode("ascii"), hashlib.sha256).digest())


def gerar_token(usuario: Dict[str, Any]) -> str:
    payload = {
        "sub": usuario["id"],
        "nome": usuario["nome"],
        "email": usuario["email"],
        "role": usuario["role"],
        "exp": int(time.time()) + TOKEN_TTL_SECONDS,
    }
    corpo = _b64e(json.dumps(payload, separators=(",", ":")).encode("utf-8"))
    return f"{corpo}.{_assinar(corpo)}"


def decodificar_token(token: str) -> Optional[Dict[str, Any]]:
    try:
        corpo, assinatura = token.split(".")
    except ValueError:
        return None
    if not hmac.compare_digest(_assinar(corpo), assinatura):
        return None
    try:
        payload = json.loads(_b64d(corpo))
    except (ValueError, json.JSONDecodeError):
        return None
    if int(payload.get("exp", 0)) < int(time.time()):
        return None
    return payload


def usuario_atual(authorization: Optional[str] = Header(None)) -> Dict[str, Any]:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Autenticação necessária.")
    payload = decodificar_token(authorization.split(" ", 1)[1].strip())
    if not payload:
        raise HTTPException(status_code=401, detail="Sessão expirada. Entre novamente.")
    return payload


def exigir_perfis(*perfis: str) -> Callable[..., Dict[str, Any]]:
    def dependencia(usuario: Dict[str, Any] = Depends(usuario_atual)) -> Dict[str, Any]:
        if usuario.get("role") not in perfis:
            raise HTTPException(status_code=403, detail="Seu perfil não tem acesso a este recurso.")
        return usuario

    return dependencia
