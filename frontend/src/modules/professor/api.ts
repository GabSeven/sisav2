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
