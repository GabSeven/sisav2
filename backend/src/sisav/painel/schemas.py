from pydantic import BaseModel

from sisav.aac.schemas import ResumoAACResponse
from sisav.academico.schemas.grade import GradeHorariaResponse
from sisav.academico.schemas.historico import HistoricoEscolarResponse
from sisav.notificacoes.schemas import LimitesFaltasResponse, ListaNotificacoesResponse
from sisav.solicitacoes.schemas import ListaSolicitacoesResponse
from sisav.usuarios.schemas import PerfilResponse


class ResumoPainelAluno(BaseModel):
    notificacoes_nao_lidas: int
    faltas_em_alerta: int
    faltas_excedidas: int
    solicitacoes_em_analise: int
    aac_percentual_concluido: int


class PainelAlunoResponse(BaseModel):
    perfil: PerfilResponse
    semestre: str
    resumo: ResumoPainelAluno
    horario: GradeHorariaResponse
    historico: HistoricoEscolarResponse
    notificacoes: ListaNotificacoesResponse
    faltas: LimitesFaltasResponse
    solicitacoes: ListaSolicitacoesResponse
    aac: ResumoAACResponse
