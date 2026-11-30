from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from sisav.usuarios.models import Perfil


class MensagemCreate(BaseModel):
    destinatario_id: int = Field(gt=0)
    assunto: str = Field(min_length=1, max_length=150)
    corpo: str = Field(min_length=1, max_length=5000)


class MensagemResponse(BaseModel):
    id: int
    remetente_id: int
    destinatario_id: int
    assunto: str
    corpo: str
    lida: bool
    criada_em: datetime

    model_config = ConfigDict(from_attributes=True)


class ContatoResumo(BaseModel):
    id: int
    nome: str
    nome_de_usuario: str
    perfil: Perfil


class ConversaResumo(BaseModel):
    contato: ContatoResumo
    ultima_mensagem: MensagemResponse
    total_mensagens: int
    nao_lidas: int


class ListaConversasResponse(BaseModel):
    conversas: list[ConversaResumo]
    total_nao_lidas: int


class ConversaResponse(BaseModel):
    contato: ContatoResumo
    mensagens: list[MensagemResponse]
    nao_lidas: int


class MarcarConversaLidaResponse(BaseModel):
    atualizadas: int
