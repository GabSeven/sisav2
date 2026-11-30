import { apiFetch } from '@/lib/api'

export type ContatoMensagem = {
  id: number
  nome: string
  nome_de_usuario: string
  perfil: 'aluno' | 'professor' | 'gestor'
}

export type Mensagem = {
  id: number
  remetente_id: number
  destinatario_id: number
  assunto: string
  corpo: string
  lida: boolean
  criada_em: string
}

export type ConversaResumo = {
  contato: ContatoMensagem
  ultima_mensagem: Mensagem
  total_mensagens: number
  nao_lidas: number
}

export type ListaConversas = {
  conversas: ConversaResumo[]
  total_nao_lidas: number
}

export type Conversa = {
  contato: ContatoMensagem
  mensagens: Mensagem[]
  nao_lidas: number
}

export function listarConversas(): Promise<ListaConversas> {
  return apiFetch<ListaConversas>('/mensagens/conversas')
}

export function listarConversa(contatoId: number): Promise<Conversa> {
  return apiFetch<Conversa>(`/mensagens/conversas/${contatoId}`)
}

export function marcarConversaLida(
  contatoId: number,
): Promise<{ atualizadas: number }> {
  return apiFetch<{ atualizadas: number }>(
    `/mensagens/conversas/${contatoId}/marcar-lidas`,
    { method: 'PATCH' },
  )
}

export function enviarMensagem(dados: {
  destinatario_id: number
  assunto: string
  corpo: string
}): Promise<Mensagem> {
  return apiFetch<Mensagem>('/mensagens', {
    method: 'POST',
    body: JSON.stringify(dados),
  })
}

export type UsuarioBusca = {
  id: number
  nome: string
  nome_de_usuario: string
  perfil: 'aluno' | 'professor' | 'gestor'
}

export function buscarUsuarios(q: string): Promise<UsuarioBusca[]> {
  return apiFetch<UsuarioBusca[]>(
    `/usuarios/busca?${new URLSearchParams({ q, limit: '20' }).toString()}`,
  )
}
