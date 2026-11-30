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

export type TipoNotificacao =
  | 'PRAZO'
  | 'INSTITUCIONAL'
  | 'AVISO_PROFESSOR'
  | 'LIMITE_FALTAS'
  | 'MENSAGEM'

export type NotificacaoProfessor = {
  id: number
  titulo: string
  mensagem: string
  tipo: TipoNotificacao
  lida: boolean
  criada_em: string
}

export type ListaNotificacoesProfessor = {
  nao_lidas: number
  notificacoes: NotificacaoProfessor[]
}

export type TurmaProfessor = {
  id: number
  codigo: string
  nome: string
  sala: string
  dia: string
  horario: string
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

export function listarNotificacoesProfessor(): Promise<ListaNotificacoesProfessor> {
  return apiFetch<ListaNotificacoesProfessor>('/notificacoes/professor')
}

export function marcarNotificacoesLidas(
  ids?: number[],
): Promise<{ atualizadas: number }> {
  return apiFetch<{ atualizadas: number }>('/notificacoes/marcar-lidas', {
    method: 'PATCH',
    body: JSON.stringify(ids ? { notificacao_ids: ids } : {}),
  })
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

export function formatarDataHora(valor: string): string {
  const data = new Date(valor)
  if (Number.isNaN(data.getTime())) return valor
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(data)
}

export function tipoParaHeader(
  tipo: TipoNotificacao,
): 'frequencia' | 'aviso' {
  return tipo === 'LIMITE_FALTAS' ? 'frequencia' : 'aviso'
}
