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

  const corpo = await resposta.text()
  return corpo === '' ? (undefined as T) : (JSON.parse(corpo) as T)
}

async function lerDetalhe(resposta: Response): Promise<string> {
  try {
    const corpo = (await resposta.json()) as { detail?: unknown }
    if (typeof corpo.detail === 'string' && corpo.detail.trim() !== '') {
      return corpo.detail
    }

    if (Array.isArray(corpo.detail)) {
      const mensagens = corpo.detail
        .map((item: unknown) => {
          if (typeof item === 'string') {
            return item
          }

          if (item !== null && typeof item === 'object') {
            const erro = item as { loc?: unknown; msg?: unknown }
            if (typeof erro.msg !== 'string') {
              return null
            }

            const campos = Array.isArray(erro.loc)
              ? erro.loc
                  .filter(
                    (parte): parte is string | number =>
                      typeof parte === 'string' || typeof parte === 'number',
                  )
                  .filter((parte) => parte !== 'body')
                  .join('.')
              : ''

            return campos === '' ? erro.msg : `${campos}: ${erro.msg}`
          }

          return null
        })
        .filter((mensagem): mensagem is string => mensagem !== null)

      if (mensagens.length > 0) {
        return mensagens.join('; ')
      }
    }
  } catch {
    // corpo de erro não é JSON
  }
  return 'Ocorreu um erro inesperado. Tente novamente.'
}
