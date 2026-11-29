from enum import StrEnum

from pydantic import BaseModel


class SituacaoRisco(StrEnum):
    REGULAR = "Regular"
    EM_EXAME = "Em exame"
    REPROVADO_POR_FALTA = "Reprovado por falta"
    REPROVADO = "Reprovado"
    SEM_NOTAS = "Sem notas"


class AlunoRiscoResponse(BaseModel):
    matricula_id: int
    aluno_id: int
    nome: str
    media_parcial: float | None
    total_faltas: int
    limite_faltas: int
    situacao: SituacaoRisco
    em_risco: bool


class AlunosRiscoResponse(BaseModel):
    turma_id: int
    disciplina: str
    codigo_turma: str
    total_alunos: int
    em_exame: int
    reprovados_por_falta: int
    alunos: list[AlunoRiscoResponse]