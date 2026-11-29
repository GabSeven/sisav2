from datetime import datetime

from pydantic import BaseModel, ConfigDict

from sisav.solicitacoes.models import StatusSolicitacao, TipoSolicitacao


class SolicitacaoResponse(BaseModel):
    id: int
    protocolo: str
    tipo: TipoSolicitacao
    descricao: str
    status: StatusSolicitacao
    resposta_secretaria: str | None
    anexos: list[str]
    criada_em: datetime

    model_config = ConfigDict(from_attributes=True)


class ListaSolicitacoesResponse(BaseModel):
    total: int
    em_analise: int
    deferidas: int
    indeferidas: int
    solicitacoes: list[SolicitacaoResponse]