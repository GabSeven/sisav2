from typing import Literal

from pydantic import BaseModel


class PerfilPainelAluno(BaseModel):
    nome: str
    matricula: str
    curso: str | None
    serie: str | None = None
    turno: str | None = None


class ResumoPainelAluno(BaseModel):
    media_geral: float | None
    faltas_totais: int
    solicitacoes_em_analise: int
    notificacoes_nao_lidas: int


class DisciplinaPainelAluno(BaseModel):
    id: int
    nome: str
    faltas_atuais: int
    limite_faltas: int
    media: float | None


class SolicitacaoPainelAluno(BaseModel):
    id: int
    titulo: str
    data: str
    status: Literal["Em análise", "Deferida", "Indeferida"]


class NotificacaoPainelAluno(BaseModel):
    id: int
    titulo: str
    descricao: str
    data: str
    lida: bool
    tipo: Literal["frequencia", "aviso"]


class PainelAlunoResponse(BaseModel):
    perfil: PerfilPainelAluno
    semestre: str
    resumo: ResumoPainelAluno
    disciplinas: list[DisciplinaPainelAluno]
    solicitacoes: list[SolicitacaoPainelAluno]
    notificacoes: list[NotificacaoPainelAluno]
