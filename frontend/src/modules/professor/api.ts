import { apiFetch } from '@/lib/api'

export type AulaProfessor = {
  id_turma: number
  codigo_turma: string
  nome_disciplina: string
  sala: string
  dia_semana: string
  horario_inicio: string
  horario_fim: string
}

export type GradeProfessor = {
  semestre: string
  aulas: AulaProfessor[]
}

export type TurmaProfessor = {
  id: number
  codigo: string
  nome: string
  sala: string
  dia: string
  horario: string
}

export type StatusAfastamento = 'Ativo' | 'Encerrado'

export type TipoAfastamento =
  | 'Atividade Domiciliar'
  | 'Afastamento por COVID'
  | 'Mobilidade Acadêmica'

export type AlunoAfastado = {
  id: number
  aluno_id: number
  nome: string
  matricula: string
  tipo: TipoAfastamento
  status: StatusAfastamento
  data_inicio: string
  data_fim: string
  dias_restantes: number
  disciplinas: string[]
  motivo: string
  observacoes: string | null
  notificado_em: string | null
}

export type ListaAfastados = {
  ativos: number
  encerrados: number
  alunos: AlunoAfastado[]
}

const DIAS_SEMANA: Record<string, string> = {
  segunda: 'Segunda-feira',
  terca: 'Terça-feira',
  quarta: 'Quarta-feira',
  quinta: 'Quinta-feira',
  sexta: 'Sexta-feira',
  sabado: 'Sábado',
  domingo: 'Domingo',
}

export function listarTurmasProfessor(): Promise<GradeProfessor> {
  return apiFetch<GradeProfessor>('/academico/professores/me/turmas')
}

export type AlunoRisco = {
  matricula_id: number
  aluno_id: number
  nome: string
  media_parcial: number | null
  total_faltas: number
  limite_faltas: number
  situacao: 'Regular' | 'Em exame' | 'Reprovado por falta' | 'Reprovado' | 'Sem notas'
  em_risco: boolean
}

export type ListaAlunosRisco = {
  turma_id: number
  disciplina: string
  codigo_turma: string
  total_alunos: number
  em_exame: number
  reprovados_por_falta: number
  alunos: AlunoRisco[]
}

export function listarAlunosRisco(
  turmaId: number,
  somenteRisco = true,
): Promise<ListaAlunosRisco> {
  return apiFetch<ListaAlunosRisco>(
    `/academico/turmas/${turmaId}/alunos-risco?somente_risco=${somenteRisco}`,
  )
}

export type AlunoTurma = {
  matricula_id: number
  aluno_id: number
  nome: string
  nome_de_usuario: string
}

export function listarAlunosTurma(
  turmaId: number,
): Promise<{ turma_id: number; alunos: AlunoTurma[] }> {
  return apiFetch<{ turma_id: number; alunos: AlunoTurma[] }>(
    `/avaliacao-frequencia/turmas/${turmaId}/alunos`,
  )
}

export type AlunoFrequencia = {
  matricula_id: number
  nome_aluno: string
  total_faltas: number
  faltas_no_bloco: number
  limite_faltas: number
  percentual_faltas: number
  excedeu_limite: boolean
}

export type FaltasTurma = {
  turma_id: number
  data: string
  horario_inicio: string
  horario_fim: string
  alunos: AlunoFrequencia[]
}

export type RegistrarFaltasPayload = {
  data: string
  horario_inicio: string
  horario_fim: string
  aulas_no_dia: number
  registros: { matricula_id: number; faltas: number }[]
}

export function consultarFaltas(
  turmaId: number,
  data: string,
  horarioInicio: string,
  horarioFim: string,
): Promise<FaltasTurma> {
  const consulta = new URLSearchParams({
    data,
    horario_inicio: horarioInicio,
    horario_fim: horarioFim,
  })
  return apiFetch<FaltasTurma>(
    `/avaliacao-frequencia/turmas/${turmaId}/faltas?${consulta.toString()}`,
  )
}

export function registrarFaltas(
  turmaId: number,
  corpo: RegistrarFaltasPayload,
): Promise<FaltasTurma> {
  return apiFetch<FaltasTurma>(`/avaliacao-frequencia/turmas/${turmaId}/faltas`, {
    method: 'PUT',
    body: JSON.stringify(corpo),
  })
}

export function agruparTurmas(aulas: AulaProfessor[]): TurmaProfessor[] {
  const turmas = new Map<number, TurmaProfessor>()
  for (const aula of aulas) {
    if (!turmas.has(aula.id_turma)) {
      turmas.set(aula.id_turma, {
        id: aula.id_turma,
        codigo: aula.codigo_turma,
        nome: aula.nome_disciplina,
        sala: aula.sala,
        dia: DIAS_SEMANA[aula.dia_semana] ?? aula.dia_semana,
        horario: `${aula.horario_inicio.slice(0, 5)} - ${aula.horario_fim.slice(0, 5)}`,
      })
    }
  }
  return [...turmas.values()]
}

export function listarAfastados(): Promise<ListaAfastados> {
  return apiFetch<ListaAfastados>('/academico/professores/me/alunos-afastados')
}

export function notificarAfastamento(
  afastamentoId: number,
): Promise<{ afastamento_id: number; notificado_em: string }> {
  return apiFetch<{ afastamento_id: number; notificado_em: string }>(
    `/academico/afastamentos/${afastamentoId}/notificar`,
    { method: 'POST' },
  )
}

export function notificarTodosAfastamentos(): Promise<{ notificados: number }> {
  return apiFetch<{ notificados: number }>('/academico/afastamentos/notificar-todos', {
    method: 'POST',
  })
}

export function formatarDataAfastamento(valor: string): string {
  const [ano, mes, dia] = valor.slice(0, 10).split('-')
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : valor
}

export function iniciaisDoNome(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean)
  const primeira = partes[0]?.[0] ?? ''
  const ultima = partes.length > 1 ? (partes[partes.length - 1]?.[0] ?? '') : ''
  return `${primeira}${ultima}`.toUpperCase()
}
