import { apiFetch } from '@/lib/api'

export {
  buscarPerfil,
  salvarContato,
  enviarFotoPerfil,
} from '@/modules/usuarios/api'
export type {
  PerfilUsuario as PerfilAluno,
  ContatoUsuario as ContatoAluno,
} from '@/modules/usuarios/api'

export type Solicitacao = {
  id: number
  protocolo: string
  tipo: string
  descricao: string
  status: 'Em análise' | 'Deferida' | 'Indeferida'
  resposta_secretaria: string | null
  anexos: string[]
  criada_em: string
}

export type ListaSolicitacoes = {
  total: number
  em_analise: number
  deferidas: number
  indeferidas: number
  solicitacoes: Solicitacao[]
}

export type AtividadeAAC = {
  id: number
  atividade: string
  tipo: string
  horas: number
  data: string
  situacao: 'Em análise' | 'Aprovado' | 'Indeferido'
  anexos: string[]
  criada_em: string
}

export type ResumoAAC = {
  horas_exigidas: number
  horas_aprovadas: number
  horas_restantes: number
  percentual_concluido: number
  atividades: AtividadeAAC[]
}

export function formatarData(valor: string): string {
  const [ano, mes, dia] = valor.slice(0, 10).split('-')
  return ano && mes && dia ? `${dia}/${mes}/${ano}` : valor
}

export function nomeDoAnexo(caminho: string): string {
  return caminho.split('/').pop() ?? caminho
}

function anexarArquivos(corpo: FormData, arquivos: File[]): void {
  for (const arquivo of arquivos) {
    corpo.append('anexos', arquivo)
  }
}

export function listarSolicitacoes(): Promise<ListaSolicitacoes> {
  return apiFetch<ListaSolicitacoes>('/solicitacoes/me')
}

export function criarSolicitacao(dados: {
  tipo: string
  descricao: string
  arquivos: File[]
}): Promise<Solicitacao> {
  const corpo = new FormData()
  corpo.append('tipo', dados.tipo)
  corpo.append('descricao', dados.descricao)
  anexarArquivos(corpo, dados.arquivos)
  return apiFetch<Solicitacao>('/solicitacoes', { method: 'POST', body: corpo })
}

export function buscarResumoAAC(): Promise<ResumoAAC> {
  return apiFetch<ResumoAAC>('/aac/me')
}

export function criarAtividadeAAC(dados: {
  atividade: string
  tipo: string
  horas: number
  data: string
  arquivos: File[]
}): Promise<AtividadeAAC> {
  const corpo = new FormData()
  corpo.append('atividade', dados.atividade)
  corpo.append('tipo', dados.tipo)
  corpo.append('horas', String(dados.horas))
  corpo.append('data', dados.data)
  anexarArquivos(corpo, dados.arquivos)
  return apiFetch<AtividadeAAC>('/aac', { method: 'POST', body: corpo })
}

export type AulaHorario = {
  id_turma: number
  codigo_turma: string
  nome_disciplina: string
  sala: string
  dia_semana: string
  horario_inicio: string
  horario_fim: string
}

export type GradeHorario = {
  semestre: string
  aulas: AulaHorario[]
}

export function listarHorarioAluno(
  ano: number,
  semestre: number,
): Promise<GradeHorario> {
  return apiFetch<GradeHorario>(
    `/academico/alunos/me/horario?semestre=${ano}.${semestre}`,
  )
}

export type HistoricoDisciplina = {
  turma_id: number
  codigo_turma: string
  disciplina: string
  ano_letivo: number
  semestre: string
  carga_horaria: number
  media_final: number
  situacao: 'Aprovado' | 'Exame Final' | 'Reprovado' | 'Em Curso'
}

export type HistoricoAno = {
  ano: number
  disciplinas: HistoricoDisciplina[]
}

export type HistoricoEscolar = {
  aluno_id: number
  media_global: number | null
  total_disciplinas: number
  anos: HistoricoAno[]
}

export function listarHistoricoAluno(): Promise<HistoricoEscolar> {
  return apiFetch<HistoricoEscolar>('/academico/alunos/me/historico')
}
