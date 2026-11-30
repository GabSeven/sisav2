import { apiFetch } from '@/lib/api'

export type PerfilUsuario = {
  nome: string
  matricula: string
  curso: string | null
  email_institucional: string
  foto_url: string | null
  telefone: string | null
  email_alternativo: string | null
}

export type ContatoUsuario = {
  telefone: string | null
  email_alternativo: string | null
}

export function buscarPerfil(): Promise<PerfilUsuario> {
  return apiFetch<PerfilUsuario>('/usuarios/me/perfil')
}

export function salvarContato(contato: ContatoUsuario): Promise<PerfilUsuario> {
  return apiFetch<PerfilUsuario>('/usuarios/me/contato', {
    method: 'PATCH',
    body: JSON.stringify({ ...contato, confirmado: true }),
  })
}

export function enviarFotoPerfil(arquivo: File): Promise<PerfilUsuario> {
  const corpo = new FormData()
  corpo.append('arquivo', arquivo)
  return apiFetch<PerfilUsuario>('/usuarios/me/foto', {
    method: 'POST',
    body: corpo,
  })
}
