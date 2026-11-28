import { useEffect, useState } from 'react'

export interface DadosPessoaisAluno {
  nomeCompleto: string
  sexo: string
  dataNascimento: string
  email: string
}

interface ModalEditarPerfilProps {
  isOpen: boolean
  dadosAtuais: DadosPessoaisAluno
  onClose: () => void
  onSalvar: (novosDados: DadosPessoaisAluno) => void
}

export function ModalEditarPerfil({
  isOpen,
  dadosAtuais,
  onClose,
  onSalvar,
}: ModalEditarPerfilProps) {
  const [nomeCompleto, setNomeCompleto] = useState(dadosAtuais.nomeCompleto)
  const [sexo, setSexo] = useState(dadosAtuais.sexo)
  const [dataNascimento, setDataNascimento] = useState(dadosAtuais.dataNascimento)
  const [email, setEmail] = useState(dadosAtuais.email)

  useEffect(() => {
    if (isOpen) {
      setNomeCompleto(dadosAtuais.nomeCompleto)
      setSexo(dadosAtuais.sexo)
      setDataNascimento(dadosAtuais.dataNascimento)
      setEmail(dadosAtuais.email)
    }
  }, [isOpen, dadosAtuais])

  if (!isOpen) return null

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!nomeCompleto.trim() || !email.trim()) return

    onSalvar({
      nomeCompleto: nomeCompleto.trim(),
      sexo,
      dataNascimento: dataNascimento.trim(),
      email: email.trim(),
    })
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-100 bg-white p-6 shadow-xl">
        <div className="mb-4 border-b border-slate-100 pb-3">
          <h3 className="font-display text-lg font-bold text-slate-900">
            Editar Dados Pessoais
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Atualize suas informações cadastrais. Os dados acadêmicos são gerenciados pela secretaria.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-600">
              Nome Completo
            </label>
            <input
              type="text"
              required
              value={nomeCompleto}
              onChange={(e) => setNomeCompleto(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                Sexo
              </label>
              <select
                value={sexo}
                onChange={(e) => setSexo(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
              >
                <option value="Masculino">Masculino</option>
                <option value="Feminino">Feminino</option>
                <option value="Outro">Outro</option>
                <option value="Prefiro não informar">Prefiro não informar</option>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                Data de Nascimento
              </label>
              <input
                type="text"
                required
                value={dataNascimento}
                onChange={(e) => setDataNascimento(e.target.value)}
                placeholder="DD/MM/AAAA"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-600">
              E-mail Institucional / Contato
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="w-full cursor-pointer rounded-xl border border-slate-200 bg-white py-2.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="w-full cursor-pointer rounded-xl bg-[#1D4ED8] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
            >
              Salvar Alterações
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}