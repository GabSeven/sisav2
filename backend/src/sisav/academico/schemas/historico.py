from pydantic import BaseModel, field_serializer

from sisav.academico.models import SituacaoAluno
from sisav.academico.services.calculo import de_centesimos


class HistoricoDisciplinaResponse(BaseModel):
    turma_id: int
    codigo_turma: str
    disciplina: str
    ano_letivo: int
    semestre: str
    carga_horaria: int
    media_final: int
    situacao: SituacaoAluno

    @field_serializer("media_final")
    def serializar_media_final(self, valor: int) -> float:
        return de_centesimos(valor)


class HistoricoAnoResponse(BaseModel):
    ano: int
    disciplinas: list[HistoricoDisciplinaResponse]


class HistoricoEscolarResponse(BaseModel):
    aluno_id: int
    media_global: int | None
    total_disciplinas: int
    anos: list[HistoricoAnoResponse]

    @field_serializer("media_global")
    def serializar_media_global(self, valor: int | None) -> float | None:
        return None if valor is None else de_centesimos(valor)
