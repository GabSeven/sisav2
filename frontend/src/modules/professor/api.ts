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

export function listarAlunosTurma(
  turmaId: number,
): Promise<{ turma_id: number; alunos: unknown[] }> {
  return apiFetch<{ turma_id: number; alunos: unknown[] }>(
    `/avaliacao-frequencia/turmas/${turmaId}/alunos`,
  )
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
