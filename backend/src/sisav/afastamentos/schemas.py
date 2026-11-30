from datetime import date

from pydantic import BaseModel

from sisav.afastamentos.models import StatusAfastamento, TipoAfastamento


class AlunoAfastadoResponse(BaseModel):
    id: int
    aluno_id: int
    nome: str
    tipo: TipoAfastamento
    status: StatusAfastamento
    data_inicio: date
    data_fim: date
    dias_restantes: int
    disciplinas: list[str]
    motivo: str
    observacoes: str | None


class ListaAlunosAfastadosResponse(BaseModel):
    ativos: int
    encerrados: int
    alunos: list[AlunoAfastadoResponse]