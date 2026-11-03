"""
Regra de Negócio — Cálculo de Prazo de 3 Dias Úteis (UNIMAM)
Ignora finais de semana (sábado e domingo) e feriados nacionais / estaduais (BA).
"""

from __future__ import annotations
from datetime import date, datetime, timedelta
from typing import Dict, Any, List

try:
    import holidays as pyholidays
    HAS_HOLIDAYS_LIB = True
except ImportError:
    HAS_HOLIDAYS_LIB = False


# Feriados fixos nacionais + Bahia (Recôncavo / Cruz das Almas) como fallback seguro
FIXED_HOLIDAYS_MM_DD = {
    (1, 1): "Confraternização Universal",
    (4, 21): "Tiradentes",
    (5, 1): "Dia do Trabalhador",
    (6, 24): "São João (Feriado Regional BA)",
    (7, 2): "Independência da Bahia",
    (7, 29): "Emancipação de Cruz das Almas - BA",
    (9, 7): "Independência do Brasil",
    (10, 12): "Nossa Senhora Aparecida",
    (11, 2): "Finados",
    (11, 15): "Proclamação da República",
    (11, 20): "Dia Nacional de Zumbi e da Consciência Negra",
    (12, 25): "Natal",
}


def obter_feriados_ano(ano: int) -> Dict[date, str]:
    feriados: Dict[date, str] = {}
    if HAS_HOLIDAYS_LIB:
        try:
            br_ba = pyholidays.country_holidays("BR", subdiv="BA", years=ano)
            for dt, nome in br_ba.items():
                feriados[dt] = str(nome)
        except Exception:
            pass

    for (mes, dia), nome in FIXED_HOLIDAYS_MM_DD.items():
        try:
            dt = date(ano, mes, dia)
            if dt not in feriados:
                feriados[dt] = nome
        except ValueError:
            pass
    return feriados


def eh_dia_util(dt: date) -> bool:
    if dt.weekday() >= 5:  # 5 = Sábado, 6 = Domingo
        return False
    feriados = obter_feriados_ano(dt.year)
    return dt not in feriados


def calcular_data_limite_uteis(data_prova: date, prazo_dias_uteis: int = 3) -> date:
    """
    Retorna a data limite correspondente a `prazo_dias_uteis` dias úteis após a prova.
    """
    atual = data_prova
    contagem = 0
    while contagem < prazo_dias_uteis:
        atual += timedelta(days=1)
        if eh_dia_util(atual):
            contagem += 1
    return atual


def avaliar_prazo_segunda_chamada(
    data_prova_str: str | date,
    data_referencia_str: str | date | datetime | None = None,
    prazo_maximo: int = 3,
) -> Dict[str, Any]:
    """
    Calcula quantos dias úteis se passaram entre a data da prova informada
    e a data de criação do protocolo (ou a data atual).
    Se ultrapassar 3 dias úteis, marca `fora_do_prazo = True`.
    """
    if isinstance(data_prova_str, date) and not isinstance(data_prova_str, datetime):
        data_prova = data_prova_str
    else:
        limpo = str(data_prova_str).strip()[:10]
        data_prova = date.fromisoformat(limpo)

    if data_referencia_str is None:
        data_ref = date.today()
    elif isinstance(data_referencia_str, datetime):
        data_ref = data_referencia_str.date()
    elif isinstance(data_referencia_str, date):
        data_ref = data_referencia_str
    else:
        limpo_ref = str(data_referencia_str).strip()[:10]
        try:
            data_ref = date.fromisoformat(limpo_ref)
        except ValueError:
            data_ref = date.today()

    data_limite = calcular_data_limite_uteis(data_prova, prazo_maximo)

    if data_ref <= data_prova:
        dias_uteis_decorridos = 0
        feriados_no_periodo: List[str] = []
    else:
        dias_uteis_decorridos = 0
        feriados_no_periodo = []
        cursor = data_prova + timedelta(days=1)
        while cursor <= data_ref:
            feriados_ano = obter_feriados_ano(cursor.year)
            if cursor.weekday() < 5 and cursor not in feriados_ano:
                dias_uteis_decorridos += 1
            elif cursor in feriados_ano and cursor.weekday() < 5:
                feriados_no_periodo.append(f"{cursor.strftime('%d/%m')}: {feriados_ano[cursor]}")
            cursor += timedelta(days=1)

    fora_do_prazo = dias_uteis_decorridos > prazo_maximo

    if fora_do_prazo:
        excesso = dias_uteis_decorridos - prazo_maximo
        resumo = (
            f"Fora do prazo ({dias_uteis_decorridos} dias úteis após a prova · "
            f"+{excesso} além do limite de {prazo_maximo} dias úteis)"
        )
    else:
        resumo = (
            f"Dentro do prazo ({dias_uteis_decorridos} de {prazo_maximo} dias úteis · "
            f"limite até {data_limite.strftime('%d/%m/%Y')})"
        )

    return {
        "data_prova": data_prova.isoformat(),
        "data_prova_br": data_prova.strftime("%d/%m/%Y"),
        "data_referencia": data_ref.isoformat(),
        "data_limite_prazo": data_limite.isoformat(),
        "data_limite_prazo_br": data_limite.strftime("%d/%m/%Y"),
        "dias_uteis_decorridos": dias_uteis_decorridos,
        "prazo_maximo_dias_uteis": prazo_maximo,
        "fora_do_prazo": fora_do_prazo,
        "feriados_considerados": feriados_no_periodo,
        "resumo_prazo": resumo,
    }
