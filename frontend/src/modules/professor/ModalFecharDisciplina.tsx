import { useEffect, useState } from 'react'

interface ModalFecharDisciplinaProps {
  isOpen: boolean
  nomeDisciplina: string
  totalAlunos: number
  avisos?: string[]
  erro?: string | null
  onClose: () => void
  onConfirmarFechamento: () => void
  isLoading?: boolean
}

export function ModalFecharDisciplina({
  isOpen,
  nomeDisciplina,
  totalAlunos,
  avisos = [],
  erro = null,
  onClose,
  onConfirmarFechamento,
  isLoading = false,
}: ModalFecharDisciplinaProps) {
  const [cienteRegras, setCienteRegras] = useState(false)

  // Cada abertura exige uma nova confirmação explícita.
  useEffect(() => {
    if (isOpen) setCienteRegras(false)
  }, [isOpen])

  if (!isOpen) return null
  const podeConfirmar = cienteRegras

  const handleConfirmar = () => {
    if (podeConfirmar && !isLoading) {
      onConfirmarFechamento()
    }
  }

  const handleClose = () => {
    setCienteRegras(false)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="w-full max-w-lg rounded-2xl border border-slate-100 bg-white p-6 font-sans shadow-xl">
        {/* Cabeçalho do Modal */}
        <div className="mb-4 flex items-start gap-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FEE2E2] text-[#DC2626]">
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Fechar Disciplina</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Esta ação é irreversível e bloqueará possíveis alterações.
            </p>
          </div>
        </div>

        {/* Resumo dos Dados */}
        <div className="mb-5 space-y-1.5 rounded-xl border border-[#FEE2E2] bg-[#FEE2E2]/40 p-4 text-xs text-slate-600">
          <p>
            <strong className="text-slate-800">Disciplina:</strong> {nomeDisciplina}
          </p>
          <p>
            <strong className="text-slate-800">Total de Alunos:</strong> {totalAlunos} alunos
          </p>
          <p className="pt-1 font-semibold text-[#DC2626]">
            Após o fechamento, notas e faltas não poderão mais ser lançadas ou editadas.
          </p>
        </div>

        {/* Avisos calculados a partir dos dados da API */}
        {avisos.length > 0 && (
          <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
            <p className="mb-1.5 font-bold uppercase tracking-wider">Atenção antes de fechar</p>
            <ul className="list-inside list-disc space-y-1">
              {avisos.map((aviso) => (
                <li key={aviso}>{aviso}</li>
              ))}
            </ul>
          </div>
        )}

        {erro !== null && erro.trim() !== '' && (
          <p
            role="alert"
            className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-700"
          >
            {erro}
          </p>
        )}

        {/* Passo de Confirmação (Apenas Checkbox) */}
        <div className="mb-6">
          <label className="flex cursor-pointer select-none items-start gap-3">
            <input
              type="checkbox"
              checked={cienteRegras}
              onChange={(e) => setCienteRegras(e.target.checked)}
              disabled={isLoading}
              className="mt-0.5 h-4 w-4 cursor-pointer rounded border-slate-300 accent-[#DC2626] focus:ring-[#DC2626] disabled:cursor-not-allowed"
            />
            <span className="text-xs leading-relaxed text-slate-700">
              Estou ciente de que revisei todas as notas e faltas da turma e confirmo o encerramento da disciplina.
            </span>
          </label>
        </div>

        {/* Botões de Ação */}
        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-2">
          <button
            type="button"
            onClick={handleClose}
            disabled={isLoading}
            className="cursor-pointer rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirmar}
            disabled={!podeConfirmar || isLoading}
            className="flex cursor-pointer items-center gap-2 rounded-xl bg-[#DC2626] px-5 py-2.5 text-xs font-medium text-white transition-colors hover:bg-[#B91C1C] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isLoading ? 'Encerrando...' : 'Confirmar Encerramento'}
          </button>
        </div>
      </div>
    </div>
  )
}
