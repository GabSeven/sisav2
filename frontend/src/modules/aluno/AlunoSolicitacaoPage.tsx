import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Header } from '@/components/header'
import {
  ModalNovaSolicitacao,
  type NovaSolicitacaoDados,
} from './ModalNovaSolicitacao'
import {
  criarSolicitacao,
  formatarData,
  listarSolicitacoes,
  nomeDoAnexo,
  type Solicitacao,
} from './api'

const BADGE_STATUS: Record<Solicitacao['status'], string> = {
  Deferida: 'bg-[#DCFCE7] text-[#16A34A]',
  'Em análise': 'bg-[#FEF3C7] text-[#D97706]',
  Indeferida: 'bg-[#FEE2E2] text-[#DC2626]',
}

export function AlunoSolicitacoesPage() {
  const queryClient = useQueryClient()
  const [buscaLista, setBuscaLista] = useState('')
  const [modalNovaAberto, setModalNovaAberto] = useState(false)
  const [solicitacaoSelecionada, setSolicitacaoSelecionada] = useState<Solicitacao | null>(
    null,
  )
  const [erroEnvio, setErroEnvio] = useState<string | null>(null)

  const { data, isPending, error, refetch } = useQuery({
    queryKey: ['solicitacoes-aluno'],
    queryFn: listarSolicitacoes,
  })

  const envio = useMutation({
    mutationFn: criarSolicitacao,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['solicitacoes-aluno'] }),
        queryClient.invalidateQueries({ queryKey: ['painel-aluno'] }),
      ])
      setErroEnvio(null)
      setModalNovaAberto(false)
    },
    onError: (erro) => {
      setErroEnvio(
        erro instanceof Error
          ? erro.message
          : 'Não foi possível enviar a solicitação. Tente novamente.',
      )
    },
  })

  const solicitacoes = data?.solicitacoes ?? []
  const termo = buscaLista.trim().toLowerCase()
  const solicitacoesFiltradas =
    termo === ''
      ? solicitacoes
      : solicitacoes.filter(
          (item) =>
            item.tipo.toLowerCase().includes(termo) ||
            item.descricao.toLowerCase().includes(termo) ||
            item.status.toLowerCase().includes(termo) ||
            item.protocolo.toLowerCase().includes(termo),
        )

  async function handleCriarSolicitacao(dados: NovaSolicitacaoDados) {
    await envio.mutateAsync(dados)
  }

  function abrirModal() {
    setErroEnvio(null)
    setModalNovaAberto(true)
  }

  return (
    <div className="min-h-screen bg-[#F1F5F9]">
      <Header
        titulo="Solicitações"
        subtitulo="Gerencie suas solicitações acadêmicas"
        perfil="aluno"
        notificacoes={[]}
      />

      {isPending ? (
        <p className="px-8 py-10 text-sm text-slate-500">Carregando solicitações...</p>
      ) : error || !data ? (
        <div className="px-8 py-10 text-sm text-red-600">
          <p>Não foi possível carregar suas solicitações.</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-2 cursor-pointer font-semibold underline"
          >
            Tentar novamente
          </button>
        </div>
      ) : (
        <main className="space-y-6 px-8 py-6">
          {/* Barra Superior: Campo de Busca + Botão Nova Solicitação */}
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="w-full sm:max-w-xs">
              <input
                type="text"
                value={buscaLista}
                onChange={(e) => setBuscaLista(e.target.value)}
                placeholder="Buscar solicitações..."
                className="w-full rounded-xl border border-slate-200/80 bg-white px-4 py-2.5 text-sm text-slate-700 placeholder:text-slate-400 shadow-2xs focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={abrirModal}
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-800"
            >
              <span className="text-base leading-none">+</span>
              <span>Nova Solicitação</span>
            </button>
          </div>

          {/* Cards de Resumo (KPIs) */}
          <section className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                TOTAL
              </p>
              <p className="mt-2 font-display text-3xl font-bold text-[#1D4ED8]">
                {data.total}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                EM ANÁLISE
              </p>
              <p className="mt-2 font-display text-3xl font-bold text-[#D97706]">
                {data.em_analise}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                DEFERIDAS
              </p>
              <p className="mt-2 font-display text-3xl font-bold text-[#16A34A]">
                {data.deferidas}
              </p>
            </div>
          </section>

          {/* Card Principal: Lista de Solicitações */}
          <section className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-6 py-4">
              <h2 className="font-display text-base font-bold text-slate-900">
                Minhas Solicitações
              </h2>
            </div>

            {solicitacoesFiltradas.length === 0 ? (
              <div className="px-6 py-10 text-center text-sm text-slate-400">
                {termo === ''
                  ? 'Você ainda não possui solicitações registradas.'
                  : `Nenhuma solicitação encontrada para "${buscaLista}".`}
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {solicitacoesFiltradas.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-col justify-between gap-4 px-6 py-5 transition-colors hover:bg-slate-50/60 sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold text-slate-800">{item.tipo}</h3>
                      <p className="text-xs text-slate-500">{item.descricao}</p>
                      <p className="pt-0.5 text-[11px] font-medium text-slate-400">
                        {item.protocolo} · Enviada em {formatarData(item.criada_em)}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-row items-center justify-between gap-3 sm:flex-col sm:items-end sm:gap-2">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${BADGE_STATUS[item.status]}`}
                      >
                        {item.status}
                      </span>

                      <button
                        type="button"
                        onClick={() => setSolicitacaoSelecionada(item)}
                        className="cursor-pointer text-xs font-semibold text-[#1D4ED8] transition-colors hover:text-blue-800 hover:underline"
                      >
                        Ver detalhes
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </main>
      )}

      {/* Modal: Nova Solicitação */}
      <ModalNovaSolicitacao
        isOpen={modalNovaAberto}
        onClose={() => setModalNovaAberto(false)}
        onCriar={handleCriarSolicitacao}
        enviando={envio.isPending}
        erro={erroEnvio}
      />

      {/* Modal: Ver Detalhes */}
      {solicitacaoSelecionada && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-100 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  {solicitacaoSelecionada.tipo}
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  {solicitacaoSelecionada.protocolo} · Enviada em{' '}
                  {formatarData(solicitacaoSelecionada.criada_em)}
                </p>
              </div>
              <span
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${BADGE_STATUS[solicitacaoSelecionada.status]}`}
              >
                {solicitacaoSelecionada.status}
              </span>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <p className="font-semibold text-slate-700">Descrição enviada</p>
                <p className="mt-1 rounded-xl bg-slate-50 p-3 text-slate-600">
                  {solicitacaoSelecionada.descricao}
                </p>
              </div>

              {solicitacaoSelecionada.anexos.length > 0 && (
                <div>
                  <p className="font-semibold text-slate-700">Documentos anexados</p>
                  <ul className="mt-1 space-y-1">
                    {solicitacaoSelecionada.anexos.map((caminho) => (
                      <li
                        key={caminho}
                        className="rounded-lg border border-slate-200/80 bg-slate-50 px-3 py-2 font-medium text-slate-700"
                      >
                        <a
                          href={caminho}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#1D4ED8] hover:underline"
                        >
                          {nomeDoAnexo(caminho)}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <p className="font-semibold text-slate-700">Parecer / Andamento</p>
                <p className="mt-1 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-slate-600">
                  {solicitacaoSelecionada.resposta_secretaria ??
                    'Aguardando manifestação da secretaria.'}
                </p>
              </div>
            </div>

            <div className="mt-6 flex justify-end border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setSolicitacaoSelecionada(null)}
                className="cursor-pointer rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
