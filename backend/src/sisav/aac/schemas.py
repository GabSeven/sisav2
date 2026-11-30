from datetime import date, datetime

from pydantic import BaseModel, ConfigDict

from sisav.aac.models import SituacaoAAC, TipoAAC


class AACResponse(BaseModel):
    id: int
    atividade: str
    tipo: TipoAAC
    horas: int
    data: date
    situacao: SituacaoAAC
    anexos: list[str]
    criada_em: datetime

    model_config = ConfigDict(from_attributes=True)


class ResumoAACResponse(BaseModel):
    horas_exigidas: int
    horas_aprovadas: int
    horas_restantes: int
    percentual_concluido: int
    atividades: list[AACResponse]