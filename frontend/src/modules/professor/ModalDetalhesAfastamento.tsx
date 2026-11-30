import { Bell, Check } from 'lucide-react'

import {
  formatarDataAfastamento,
  iniciaisDoNome,
  type AlunoAfastado,
  type StatusAfastamento,
  type TipoAfastamento,
} from './api'

const BADGE_TIPO: Record<TipoAfastamento, string> = {
  'Atividade Domiciliar': 'bg-[#FEF3C7] text-[#D97706]',
  'Afastamento por COVID': 'bg-[#FEE2E2] text-[#DC2626]',
  'Mobilidade Acadêmica': 'bg-blue-50 text-[#1D4ED8]',
}

const BADGE_STATUS: Record<StatusAfastamento, string> = {
  Ativo: 'bg-[#DCFCE7] text-[#16A34A]',
  Encerrado: 'bg-slate-100 text-slate-600',
}

interface ModalDetalhesAfastamentoProps {
  aluno: AlunoAfastado | null
  onClose: () => void
  onNotificar: (id: number) => Promise<void>
  enviando?: boolean
  erro?: string | null
}

export function ModalDetalhesAfastamento({
  aluno,
  onClose,
  onNotificar,
  enviando = false,
  erro,
}: ModalDetalhesAfastamentoProps) {
  if (!aluno) return null

  const avisado = aluno.notificado_em !== null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-100 bg-white p-6 shadow-xl">
        {/* Cabeçalho do Modal */}
        <div className="mb-4 flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3.5">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white ${
                aluno.status === 'Ativo' ? 'bg-[#1D4ED8]' : 'bg-slate-400'
              }`}
            >
              {iniciaisDoNome(aluno.nome)}
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900">
                {aluno.nome}
              </h3>
              <p className="text-xs font-medium text-slate-400">
                RA: {aluno.matricula}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${BADGE_TIPO[aluno.tipo]}`}
            >
              {aluno.tipo}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${BADGE_STATUS[aluno.status]}`}
            >
              {aluno.status}
            </span>
          </div>
        </div>

        {/* Corpo com os Detalhes */}
        <div className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Período de Afastamento
              </p>
              <p className="mt-1 font-semibold text-slate-700">
                {formatarDataAfastamento(aluno.data_inicio)} —{' '}
                {formatarDataAfastamento(aluno.data_fim)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                {aluno.status === 'Ativo'
                  ? `${aluno.dias_restantes} dia(s) restante(s)`
                  : 'Período encerrado'}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Status do Aviso
              </p>
              {avisado ? (
                <p className="mt-1 inline-flex items-center gap-1 font-semibold text-[#16A34A]">
                  <Check className="h-3.5 w-3.5" />
                  <span>
                    Notificado em{' '}
                    {formatarDataAfastamento(aluno.notificado_em ?? '')}
                  </span>
                </p>
              ) : (
                <p className="mt-1 font-semibold text-[#D97706]">
                  {aluno.status === 'Ativo'
                    ? 'Aguardando aviso'
                    : 'Não notificado'}
                </p>
              )}
            </div>
          </div>

          <div>
            <p className="font-semibold text-slate-700">Disciplinas Afetadas</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {aluno.disciplinas.map((disc) => (
                <span
                  key={disc}
                  className="rounded-lg border border-slate-200/80 bg-slate-50 px-3 py-1 font-medium text-slate-700"
                >
                  {disc}
                </span>
              ))}
            </div>
          </div>

          <div>
            <p className="font-semibold text-slate-700">Motivo / Justificativa</p>
            <p className="mt-1 rounded-xl bg-slate-50 p-3 text-slate-600">
              {aluno.motivo}
            </p>
          </div>

          {aluno.observacoes && (
            <div>
              <p className="font-semibold text-slate-700">Orientações Acadêmicas</p>
              <p className="mt-1 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-slate-600">
                {aluno.observacoes}
              </p>
            </div>
          )}
        </div>

        {erro && (
          <p role="alert" className="mt-4 text-xs font-medium text-[#DC2626]">
            {erro}
          </p>
        )}

        {/* Rodapé com Ações */}
        <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-100 pt-3">
          {!avisado && aluno.status === 'Ativo' && (
            <button
              type="button"
              onClick={() => void onNotificar(aluno.id)}
              disabled={enviando}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Bell className="h-3.5 w-3.5" />
              <span>{enviando ? 'Enviando...' : 'Avisar Aluno Agora'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  )
}
