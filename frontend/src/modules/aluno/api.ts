import { apiFetch } from '@/lib/api'

export type PerfilAluno = {
  nome: string
  matricula: string
  curso: string | null
  email_institucional: string
  foto_url: string | null
  telefone: string | null
  email_alternativo: string | null
}

export type ContatoAluno = {
  telefone: string | null
  email_alternativo: string | null
}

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

export function buscarPerfil(): Promise<PerfilAluno> {
  return apiFetch<PerfilAluno>('/usuarios/me/perfil')
}

export function salvarContato(contato: ContatoAluno): Promise<PerfilAluno> {
  return apiFetch<PerfilAluno>('/usuarios/me/contato', {
    method: 'PATCH',
    body: JSON.stringify({ ...contato, confirmado: true }),
  })
}

export function enviarFotoPerfil(arquivo: File): Promise<PerfilAluno> {
  const corpo = new FormData()
  corpo.append('arquivo', arquivo)
  return apiFetch<PerfilAluno>('/usuarios/me/foto', {
    method: 'POST',
    body: corpo,
  })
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
