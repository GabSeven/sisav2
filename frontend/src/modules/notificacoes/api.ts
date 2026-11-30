import { apiFetch } from '@/lib/api'

export type PerfilNotificacao = 'aluno' | 'professor'

export type TipoNotificacao =
  | 'PRAZO'
  | 'INSTITUCIONAL'
  | 'AVISO_PROFESSOR'
  | 'LIMITE_FALTAS'
  | 'MENSAGEM'

export type NotificacaoItem = {
  id: number
  titulo: string
  descricao: string
  data: string
  lida: boolean
  tipo?: 'nota' | 'solicitacao' | 'frequencia' | 'aviso'
}

type NotificacaoApi = {
  id: number
  titulo: string
  mensagem: string
  tipo: TipoNotificacao
  lida: boolean
  criada_em: string
}

type ListaNotificacoes = {
  nao_lidas: number
  notificacoes: NotificacaoApi[]
}

export function listarNotificacoes(
  perfil: PerfilNotificacao,
): Promise<ListaNotificacoes> {
  return apiFetch<ListaNotificacoes>(`/notificacoes/${perfil}`)
}

export function marcarNotificacoesLidas(
  ids?: number[],
): Promise<{ atualizadas: number }> {
  return apiFetch<{ atualizadas: number }>('/notificacoes/marcar-lidas', {
    method: 'PATCH',
    body: JSON.stringify(ids ? { notificacao_ids: ids } : {}),
  })
}

export function formatarDataHora(valor: string): string {
  const data = new Date(valor)
  if (Number.isNaN(data.getTime())) return valor
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(data)
}

export function paraItemNotificacao(item: NotificacaoApi): NotificacaoItem {
  return {
    id: item.id,
    titulo: item.titulo,
    descricao: item.mensagem,
    data: formatarDataHora(item.criada_em),
    lida: item.lida,
    tipo: item.tipo === 'LIMITE_FALTAS' ? 'frequencia' : 'aviso',
  }
}
