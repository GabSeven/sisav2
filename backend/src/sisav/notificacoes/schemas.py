from datetime import datetime

from pydantic import BaseModel, ConfigDict

from sisav.academico.services.frequencia import SituacaoFaltas
from sisav.notificacoes.models import TipoNotificacao


class NotificacaoResponse(BaseModel):
    id: int
    titulo: str
    mensagem: str
    tipo: TipoNotificacao
    lida: bool
    criada_em: datetime

    model_config = ConfigDict(from_attributes=True)


class ListaNotificacoesResponse(BaseModel):
    nao_lidas: int
    notificacoes: list[NotificacaoResponse]


class MarcarLidasRequest(BaseModel):
    notificacao_ids: list[int] | None = None


class MarcarLidasResponse(BaseModel):
    atualizadas: int


class LimiteFaltasDisciplina(BaseModel):
    turma_id: int
    codigo_turma: str
    disciplina: str
    semestre: str
    total_faltas: int
    limite_faltas: int
    percentual_do_limite: float
    situacao: SituacaoFaltas


class LimitesFaltasResponse(BaseModel):
    semestre: str
    em_alerta: int
    excedidas: int
    disciplinas: list[LimiteFaltasDisciplina]