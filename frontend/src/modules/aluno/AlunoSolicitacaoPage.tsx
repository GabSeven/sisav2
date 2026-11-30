import { useState } from 'react'
import { AvisoPrototipo } from '@/components/AvisoPrototipo'
import { Header } from '@/components/header'
import {
  ModalNovaSolicitacao,
  type NovaSolicitacaoDados,
} from './ModalNovaSolicitacao'

type StatusSolicitacao = 'Deferida' | 'Em análise' | 'Indeferida'

interface Solicitacao {
  id: number
  titulo: string
  descricao: string
  dataEnvio: string
  status: StatusSolicitacao
  respostaSecretaria?: string
  anexos?: string[]
}

const SOLICITACOES_MOCK: Solicitacao[] = [
  {
    id: 1,
    titulo: 'Atestado de Matrícula',
    descricao: 'Solicitação de atestado para comprovação de vínculo estudantil.',
    dataEnvio: '20/08/2025',
    status: 'Deferida',
    respostaSecretaria: 'Documento emitido e disponível para download no portal.',
  },
  {
    id: 2,
    titulo: 'Dispensa de Disciplina (UEM)',
    descricao: 'Disciplina Lógica de Programação cursada em 2024/10.',
    dataEnvio: '10/08/2025',
    status: 'Em análise',
    respostaSecretaria: 'Encaminhada para análise da coordenação do colegiado.',
    anexos: ['historico_2024.pdf'],
  },
  {
    id: 3,
    titulo: 'Atividade Domiciliar',
    descricao: 'Solicitação de atividade domiciliar por motivo de saúde.',
    dataEnvio: '01/07/2025',
    status: 'Indeferida',
    respostaSecretaria:
      'Atestado médico enviado não atinge o período mínimo de 15 dias previsto em regulamento.',
    anexos: ['atestado_medico.pdf'],
  },
  {
    id: 4,
    titulo: 'AAC - Solicitação',
    descricao: 'Registro de participação em congresso acadêmico.',
    dataEnvio: '15/06/2025',
    status: 'Deferida',
    respostaSecretaria: 'Computadas 20 horas de Atividades Acadêmicas Complementares.',
    anexos: ['certificado_congresso.pdf'],
  },
]

const BADGE_STATUS: Record<StatusSolicitacao, string> = {
  Deferida: 'bg-[#DCFCE7] text-[#16A34A]',
  'Em análise': 'bg-[#FEF3C7] text-[#D97706]',
  Indeferida: 'bg-[#FEE2E2] text-[#DC2626]',
}

export function AlunoSolicitacoesPage() {
  const [buscaLista, setBuscaLista] = useState('')
  const [solicitacoes, setSolicitacoes] = useState<Solicitacao[]>(SOLICITACOES_MOCK)

  // Estados dos modais
  const [modalNovaAberto, setModalNovaAberto] = useState(false)
  const [solicitacaoSelecionada, setSolicitacaoSelecionada] = useState<Solicitacao | null>(null)

  // Filtra a lista principal de solicitações
  const termo = buscaLista.trim().toLowerCase()
  const solicitacoesFiltradas =
    termo === ''
      ? solicitacoes
      : solicitacoes.filter(
          (item) =>
            item.titulo.toLowerCase().includes(termo) ||
            item.descricao.toLowerCase().includes(termo) ||
            item.status.toLowerCase().includes(termo),
        )

  // KPIs calculados dinamicamente
  const total = solicitacoes.length
  const emAnalise = solicitacoes.filter((s) => s.status === 'Em análise').length
  const deferidas = solicitacoes.filter((s) => s.status === 'Deferida').length

  function handleCriarSolicitacao(dados: NovaSolicitacaoDados) {
    const hoje = new Date().toLocaleDateString('pt-BR')
    const nova: Solicitacao = {
      id: Date.now(),
      titulo: dados.titulo,
      descricao: dados.descricao,
      dataEnvio: hoje,
      status: 'Em análise',
      respostaSecretaria: 'Aguardando triagem da secretaria acadêmica.',
      anexos: dados.anexos,
    }

    setSolicitacoes((anteriores) => [nova, ...anteriores])
  }

  return (
    <div className="min-h-screen bg-[#F1F5F9]">
      <Header
        titulo="Solicitações"
        subtitulo="Gerencie suas solicitações acadêmicas"
        perfil='aluno' 
      />

      <main className="space-y-6 px-8 py-6">
        <AvisoPrototipo descricao="As solicitações são de demonstração; enviar ou responder não é registrado no servidor." />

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
            onClick={() => setModalNovaAberto(true)}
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
              {total}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              EM ANÁLISE
            </p>
            <p className="mt-2 font-display text-3xl font-bold text-[#D97706]">
              {emAnalise}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              DEFERIDAS
            </p>
            <p className="mt-2 font-display text-3xl font-bold text-[#16A34A]">
              {deferidas}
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
              Nenhuma solicitação encontrada para "{buscaLista}".
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {solicitacoesFiltradas.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-col justify-between gap-4 px-6 py-5 transition-colors hover:bg-slate-50/60 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-slate-800">{item.titulo}</h3>
                    <p className="text-xs text-slate-500">{item.descricao}</p>
                    <p className="pt-0.5 text-[11px] font-medium text-slate-400">
                      Enviada em {item.dataEnvio}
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

      {/* Modal: Nova Solicitação */}
      <ModalNovaSolicitacao
        isOpen={modalNovaAberto}
        onClose={() => setModalNovaAberto(false)}
        onCriar={handleCriarSolicitacao}
      />

      {/* Modal: Ver Detalhes */}
      {solicitacaoSelecionada && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-100 bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-display text-lg font-bold text-slate-900">
                  {solicitacaoSelecionada.titulo}
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Enviada em {solicitacaoSelecionada.dataEnvio}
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

              {solicitacaoSelecionada.anexos && solicitacaoSelecionada.anexos.length > 0 && (
                <div>
                  <p className="font-semibold text-slate-700">Documentos anexados</p>
                  <ul className="mt-1 space-y-1">
                    {solicitacaoSelecionada.anexos.map((nomeArquivo, idx) => (
                      <li
                        key={idx}
                        className="rounded-lg border border-slate-200/80 bg-slate-50 px-3 py-2 font-medium text-slate-700"
                      >
                        {nomeArquivo}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <p className="font-semibold text-slate-700">Parecer / Andamento</p>
                <p className="mt-1 rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-slate-600">
                  {solicitacaoSelecionada.respostaSecretaria || 'Sem observações registradas.'}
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