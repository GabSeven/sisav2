import { useEffect, useState } from 'react'

export interface ContatoAlunoForm {
  telefone: string
  email_alternativo: string
}

interface ModalEditarPerfilProps {
  isOpen: boolean
  dadosAtuais: ContatoAlunoForm
  onClose: () => void
  onSalvar: (novosDados: ContatoAlunoForm) => Promise<void>
  enviando?: boolean
  erro?: string | null
}

export function ModalEditarPerfil({
  isOpen,
  dadosAtuais,
  onClose,
  onSalvar,
  enviando = false,
  erro,
}: ModalEditarPerfilProps) {
  const [telefone, setTelefone] = useState(dadosAtuais.telefone)
  const [emailAlternativo, setEmailAlternativo] = useState(dadosAtuais.email_alternativo)

  useEffect(() => {
    if (isOpen) {
      setTelefone(dadosAtuais.telefone)
      setEmailAlternativo(dadosAtuais.email_alternativo)
    }
  }, [isOpen, dadosAtuais])

  if (!isOpen) return null

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()

    try {
      await onSalvar({
        telefone: telefone.trim(),
        email_alternativo: emailAlternativo.trim(),
      })
      onClose()
    } catch {
      // O erro é exibido pelo componente pai.
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-100 bg-white p-6 shadow-xl">
        <div className="mb-4 border-b border-slate-100 pb-3">
          <h3 className="font-display text-lg font-bold text-slate-900">
            Editar dados de contato
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Apenas telefone e e-mail alternativo podem ser alterados. Nome, matrícula e curso
            são gerenciados pela secretaria.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-600">
              Telefone
            </label>
            <input
              type="tel"
              maxLength={20}
              value={telefone}
              onChange={(e) => setTelefone(e.target.value)}
              placeholder="(00) 00000-0000"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-700 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-600">
              E-mail alternativo
            </label>
            <input
              type="email"
              maxLength={150}
              value={emailAlternativo}
              onChange={(e) => setEmailAlternativo(e.target.value)}
              placeholder="contato@exemplo.com"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-700 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
            />
            <p className="mt-1.5 text-[11px] text-slate-400">
              Não use o e-mail institucional nem o e-mail de outra conta SISAV.
            </p>
          </div>

          {erro && (
            <p role="alert" className="text-xs font-medium text-[#DC2626]">
              {erro}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={enviando}
              className="w-full cursor-pointer rounded-xl border border-slate-200 bg-white py-2.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={enviando}
              className="w-full cursor-pointer rounded-xl bg-[#1D4ED8] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {enviando ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
