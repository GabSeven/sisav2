import { apiFetch } from '@/lib/api'

export type Perfil = 'aluno' | 'professor' | 'gestor'

export type Credenciais = {
  nomeDeUsuario: string
  senha: string
}

export type Sessao = {
  accessToken: string
  perfil: Perfil
  usuarioId: number
}

type RespostaLogin = {
  access_token: string
  token_type: 'bearer'
  perfil: Perfil
}

export async function login({ nomeDeUsuario, senha }: Credenciais): Promise<Sessao> {
  const resposta = await apiFetch<RespostaLogin>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ nome_de_usuario: nomeDeUsuario, senha }),
  })

  const partes = resposta.access_token.split('.')
  const payload = JSON.parse(
    decodeURIComponent(
      window
        .atob(partes[1].replace(/-/g, '+').replace(/_/g, '/'))
        .split('')
        .map((caractere) => `%${caractere.charCodeAt(0).toString(16).padStart(2, '0')}`)
        .join(''),
    ),
  ) as { sub: string }

  return {
    accessToken: resposta.access_token,
    perfil: resposta.perfil,
    usuarioId: Number(payload.sub),
  }
}

export async function solicitarRecuperacaoSenha(identificador: string): Promise<void> {
  await apiFetch<void>('/auth/recuperar-senha', {
    method: 'POST',
    body: JSON.stringify({ identificador }),
  })
}

export async function redefinirSenha(token: string, novaSenha: string): Promise<void> {
  await apiFetch<void>('/auth/redefinir-senha', {
    method: 'POST',
    body: JSON.stringify({ token, nova_senha: novaSenha }),
  })
}
