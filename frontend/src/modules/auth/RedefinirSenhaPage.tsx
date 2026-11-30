import { AlertTriangle, ArrowLeft, CheckCircle2, Eye, EyeOff, GraduationCap } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ApiError } from '@/lib/api'

type RedefinirSenhaPageProps = {
  onSubmit: (token: string, novaSenha: string) => Promise<void> | void
}

type ErrosValidacao = {
  novaSenha?: string
  confirmarSenha?: string
}

function lerTokenDaUrl(): string {
  const hash = window.location.hash.replace(/^#/, '')
  const tokenDoHash = new URLSearchParams(hash).get('token')?.trim()
  if (tokenDoHash !== undefined && tokenDoHash !== '') {
    return tokenDoHash
  }

  const tokenDaQuery = new URLSearchParams(window.location.search).get('token')?.trim()
  if (tokenDaQuery !== undefined && tokenDaQuery !== '') {
    return tokenDaQuery
  }

  if (hash !== '' && !hash.includes('=')) {
    return hash.trim()
  }

  return ''
}

function validarSenhas(novaSenha: string, confirmarSenha: string): ErrosValidacao {
  const erros: ErrosValidacao = {}

  if (novaSenha === '') {
    erros.novaSenha = 'Informe a nova senha (mínimo de 8 caracteres).'
  } else if (Array.from(novaSenha).length < 8) {
    erros.novaSenha = 'A nova senha deve ter no mínimo 8 caracteres.'
  } else if (new TextEncoder().encode(novaSenha).length > 72) {
    erros.novaSenha = 'A nova senha deve ter no máximo 72 bytes em UTF-8.'
  }

  if (confirmarSenha === '') {
    erros.confirmarSenha = 'Confirme a nova senha.'
  } else if (novaSenha !== confirmarSenha) {
    erros.confirmarSenha = 'As senhas informadas não coincidem.'
  }

  return erros
}

export function RedefinirSenhaPage({ onSubmit }: RedefinirSenhaPageProps) {
  const [token] = useState(lerTokenDaUrl)
  const [tokenInvalido, setTokenInvalido] = useState(
    () => token === '' || !/^[A-Za-z0-9_.-]+$/.test(token),
  )
  const [mensagemTokenInvalido, setMensagemTokenInvalido] = useState(
    'O link de redefinição não contém um token válido. Solicite um novo e-mail de recuperação.',
  )
  const [novaSenha, setNovaSenha] = useState('')
  const [confirmarSenha, setConfirmarSenha] = useState('')
  const [senhaVisivel, setSenhaVisivel] = useState(false)
  const [confirmacaoVisivel, setConfirmacaoVisivel] = useState(false)
  const [errosValidacao, setErrosValidacao] = useState<ErrosValidacao>({})
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [redefinido, setRedefinido] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (tokenInvalido || enviando) {
      return
    }

    const erros = validarSenhas(novaSenha, confirmarSenha)
    setErrosValidacao(erros)
    setErro(null)

    if (Object.keys(erros).length > 0) {
      return
    }

    try {
      setEnviando(true)
      await onSubmit(token, novaSenha)
      setRedefinido(true)
    } catch (erro) {
      if (erro instanceof ApiError && erro.status === 401) {
        setMensagemTokenInvalido(
          erro.message.trim() === ''
            ? 'O link de redefinição expirou ou já foi usado. Solicite um novo e-mail de recuperação.'
            : erro.message,
        )
        setTokenInvalido(true)
        return
      }

      setErro(
        erro instanceof Error
          ? erro.message
          : 'Não foi possível redefinir a senha. Tente novamente.',
      )
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="flex min-h-screen bg-slate-100">
      <aside className="hidden w-1/2 flex-col justify-between bg-slate-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-700">
            <GraduationCap className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="font-display text-lg font-bold">SISAV 2</p>
            <p className="text-[11px] text-slate-500">Universidade Estadual de Maringá</p>
          </div>
        </div>

        <div>
          <h1 className="font-display text-4xl font-bold leading-tight">
            SECRETARIA ACADÊMICA
            <br />
            VIRTUAL - UEM
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-400">
            O sistema Secretaria Acadêmica Virtual (SAV), da Diretoria de Assuntos Acadêmicos
            (DAA), é o portal onde o acadêmico pode consultar as disciplinas cursadas e os
            conceitos finais obtidos, obter declarações de matrícula e outros documentos.
          </p>
        </div>

        <p className="text-[11px] text-slate-700">
          © 2026 UEM · Departamento de Informática · SISAV 2
        </p>
      </aside>

      <div className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
            {redefinido ? (
              <div className="space-y-5">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                </div>

                <div>
                  <h2 className="font-display text-2xl font-bold text-slate-900">
                    Senha redefinida
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">
                    Sua nova senha foi salva. Acesse o portal usando a senha recém-cadastrada.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-500">
                  Por segurança, não compartilhe sua senha e procure um novo link caso precise
                  alterá-la novamente.
                </div>

                <Link
                  to="/login"
                  className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
                >
                  Ir para o login
                </Link>
              </div>
            ) : tokenInvalido ? (
              <div className="space-y-5" role="alert">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-50 text-red-600">
                  <AlertTriangle className="h-6 w-6" aria-hidden="true" />
                </div>

                <div>
                  <h2 className="font-display text-2xl font-bold text-slate-900">
                    Link inválido ou expirado
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">
                    {mensagemTokenInvalido}
                  </p>
                </div>

                <div className="space-y-2.5 pt-1">
                  <Link
                    to="/esqueceu-senha"
                    className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
                  >
                    Solicitar um novo link
                  </Link>
                  <Link
                    to="/login"
                    className="block w-full py-2 text-center text-xs font-semibold text-slate-500 hover:text-slate-700"
                  >
                    Voltar para o login
                  </Link>
                </div>
              </div>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 transition-colors hover:text-slate-800"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Voltar para o login
                </Link>

                <h2 className="mt-4 font-display text-2xl font-bold text-slate-900">
                  Redefinir senha
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Escolha uma nova senha para acessar o portal.
                </p>

                <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
                  <div className="space-y-1.5">
                    <Label htmlFor="nova-senha">Nova senha</Label>
                    <div className="relative">
                      <Input
                        id="nova-senha"
                        name="novaSenha"
                        type={senhaVisivel ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="••••••••"
                        className="pr-10"
                        value={novaSenha}
                        onChange={(event) => {
                          setNovaSenha(event.target.value)
                          setErrosValidacao((atuais) => ({ ...atuais, novaSenha: undefined }))
                        }}
                        aria-invalid={errosValidacao.novaSenha !== undefined}
                        aria-describedby={
                          errosValidacao.novaSenha
                            ? 'dica-nova-senha erro-nova-senha'
                            : 'dica-nova-senha'
                        }
                        disabled={enviando}
                      />
                      <button
                        type="button"
                        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400 hover:text-slate-600"
                        onClick={() => setSenhaVisivel((visivel) => !visivel)}
                        aria-label={senhaVisivel ? 'Ocultar nova senha' : 'Mostrar nova senha'}
                        tabIndex={-1}
                      >
                        {senhaVisivel ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    <p id="dica-nova-senha" className="text-[11px] text-slate-400">
                      Use no mínimo 8 caracteres e no máximo 72 bytes em UTF-8.
                    </p>
                    {errosValidacao.novaSenha !== undefined && (
                      <p id="erro-nova-senha" role="alert" className="text-xs text-red-600">
                        {errosValidacao.novaSenha}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="confirmar-senha">Confirmar senha</Label>
                    <div className="relative">
                      <Input
                        id="confirmar-senha"
                        name="confirmarSenha"
                        type={confirmacaoVisivel ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="••••••••"
                        className="pr-10"
                        value={confirmarSenha}
                        onChange={(event) => {
                          setConfirmarSenha(event.target.value)
                          setErrosValidacao((atuais) => ({ ...atuais, confirmarSenha: undefined }))
                        }}
                        aria-invalid={errosValidacao.confirmarSenha !== undefined}
                        aria-describedby={
                          errosValidacao.confirmarSenha
                            ? 'erro-confirmar-senha'
                            : undefined
                        }
                        disabled={enviando}
                      />
                      <button
                        type="button"
                        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400 hover:text-slate-600"
                        onClick={() => setConfirmacaoVisivel((visivel) => !visivel)}
                        aria-label={
                          confirmacaoVisivel ? 'Ocultar confirmação' : 'Mostrar confirmação'
                        }
                        tabIndex={-1}
                      >
                        {confirmacaoVisivel ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {errosValidacao.confirmarSenha !== undefined && (
                      <p id="erro-confirmar-senha" role="alert" className="text-xs text-red-600">
                        {errosValidacao.confirmarSenha}
                      </p>
                    )}
                  </div>

                  {erro !== null && (
                    <p role="alert" className="text-sm text-red-600">
                      {erro}
                    </p>
                  )}

                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    className="w-full"
                    disabled={enviando}
                  >
                    {enviando ? 'Salvando…' : 'Redefinir senha'}
                  </Button>
                </form>
              </>
            )}
          </div>

          <p className="mt-4 text-center text-xs text-slate-400">
            Problemas com o acesso? Contate a secretaria acadêmica.
          </p>
        </div>
      </div>
    </div>
  )
}
