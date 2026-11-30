import math
from enum import StrEnum

LIMITE_PERCENTUAL_FALTAS = 0.25
GATILHO_ALERTA_PERCENTUAL = 75


class SituacaoFaltas(StrEnum):
    REGULAR = "regular"
    ALERTA = "alerta"
    EXCEDIDO = "excedido"


def limite_de_faltas(carga_horaria: int) -> int:
    return math.floor(carga_horaria * LIMITE_PERCENTUAL_FALTAS)


def percentual_de_faltas(total_faltas: int, carga_horaria: int) -> float:
    if carga_horaria <= 0:
        return 0.0
    return round(total_faltas / carga_horaria * 100, 2)


def excedeu_limite(total_faltas: int, carga_horaria: int) -> bool:
    return total_faltas > limite_de_faltas(carga_horaria)


def percentual_do_limite(total_faltas: int, limite: int) -> float:
    """Quanto do limite de faltas já foi consumido, em %."""
    if limite <= 0:
        return 100.0 if total_faltas > 0 else 0.0
    return round(total_faltas / limite * 100, 2)


def situacao_faltas(total_faltas: int, limite: int) -> SituacaoFaltas:
    """Excedido acima do limite; alerta a partir do percentual exibido de 75%.

    Classifica com o mesmo percentual arredondado devolvido por
    ``percentual_do_limite`` para não exibir ``75.0`` com situação ``regular``.
    """
    if total_faltas > limite:
        return SituacaoFaltas.EXCEDIDO
    if (
        total_faltas > 0
        and percentual_do_limite(total_faltas, limite) >= GATILHO_ALERTA_PERCENTUAL
    ):
        return SituacaoFaltas.ALERTA
    return SituacaoFaltas.REGULAR