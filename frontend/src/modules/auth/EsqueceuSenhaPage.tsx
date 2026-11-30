import { ArrowLeft, CheckCircle2, GraduationCap, Mail } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type EsqueceuSenhaPageProps = {
  onSubmit?: (identificador: string) => Promise<void> | void
}

export function EsqueceuSenhaPage({ onSubmit }: EsqueceuSenhaPageProps) {
  const [identificador, setIdentificador] = useState('')
  const [erro, setErro] = useState<string | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [enviado, setEnviado] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErro(null)

    const valorLimpo = identificador.trim()
    if (valorLimpo === '') {
      setErro('Informe seu nome de usuário ou e-mail institucional.')
      return
    }

    try {
      setEnviando(true)
      await onSubmit?.(valorLimpo)
      setEnviado(true)
    } catch (erro) {
      setErro(
        erro instanceof Error
          ? erro.message
          : 'Não foi possível enviar o e-mail de recuperação. Tente novamente.',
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
            {enviado ? (
              <div className="space-y-5">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
                </div>

                <div>
                  <h2 className="font-display text-2xl font-bold text-slate-900">
                    Verifique seu e-mail
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500">
                    Se houver uma conta vinculada a{' '}
                    <span className="font-medium text-slate-700">{identificador.trim()}</span>,
                    enviamos um link para você redefinir sua senha.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs leading-relaxed text-slate-500">
                  Não recebeu o e-mail? Verifique sua caixa de spam ou aguarde alguns minutos
                  antes de solicitar novamente.
                </div>

                <div className="space-y-2.5 pt-1">
                  <Link
                    to="/login"
                    className="inline-flex h-11 w-full items-center justify-center rounded-xl bg-blue-700 px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
                  >
                    Voltar para o login
                  </Link>

                  <button
                    type="button"
                    onClick={() => {
                      setEnviado(false)
                      setIdentificador('')
                    }}
                    className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-700"
                  >
                    Tentar com outro usuário ou e-mail
                  </button>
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
                  Recuperar senha
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Informe seu usuário ou e-mail cadastrado para enviarmos o link de redefinição.
                </p>

                <form className="mt-6 space-y-4" onSubmit={handleSubmit} noValidate>
                  <div className="space-y-1.5">
                    <Label htmlFor="identificador">Usuário ou E-mail</Label>
                    <div className="relative">
                      <Input
                        id="identificador"
                        name="identificador"
                        autoComplete="username"
                        autoCapitalize="none"
                        autoCorrect="off"
                        placeholder="seu.usuario ou nome@uem.br"
                        className="pr-10"
                        value={identificador}
                        onChange={(event) => setIdentificador(event.target.value)}
                        aria-invalid={erro !== null}
                        disabled={enviando}
                      />
                      <span className="pointer-events-none absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400">
                        <Mail className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </div>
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
                    {enviando ? 'Enviando…' : 'Enviar link de recuperação'}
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