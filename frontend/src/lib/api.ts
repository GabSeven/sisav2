import { lerSessao } from '../modules/auth/session'

const API_BASE = '/api/v1'

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, mensagem: string) {
    super(mensagem)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function apiFetch<T>(caminho: string, init?: RequestInit): Promise<T> {
  let resposta: Response

  const headers = new Headers(init?.headers)
  const ehFormData = typeof FormData !== 'undefined' && init?.body instanceof FormData

  if (!ehFormData && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const sessao = lerSessao()
  if (sessao?.accessToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${sessao.accessToken}`)
  }

  try {
    resposta = await fetch(`${API_BASE}${caminho}`, {
      ...init,
      headers,
    })
  } catch {
    throw new ApiError(0, 'Não foi possível conectar ao servidor.')
  }

  if (!resposta.ok) {
    throw new ApiError(resposta.status, await lerDetalhe(resposta))
  }

  if (resposta.status === 204) {
    return undefined as T
  }

  return (await resposta.json()) as T
}

async function lerDetalhe(resposta: Response): Promise<string> {
  try {
    const corpo = (await resposta.json()) as { detail?: unknown }
    if (typeof corpo.detail === 'string') {
      return corpo.detail
    }
  } catch {
    // corpo de erro não é JSON
  }
  return 'Ocorreu um erro inesperado. Tente novamente.'
}
