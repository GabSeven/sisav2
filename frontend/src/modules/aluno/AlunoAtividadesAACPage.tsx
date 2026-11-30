import { useState } from 'react'
import { AvisoPrototipo } from '@/components/AvisoPrototipo'
import { Header } from '@/components/header'
import {
  ModalSolicitarAAC,
  type NovaAtividadeAACDados,
} from './ModalSolicitarAAC'

type SituacaoAAC = 'Aprovado' | 'Em análise' | 'Indeferido'

interface AtividadeAAC {
  id: number
  atividade: string
  tipo: string
  horas: number
  data: string
  situacao: SituacaoAAC
  anexos?: string[]
}

const META_HORAS_FORMATURA = 200

const ATIVIDADES_MOCK: AtividadeAAC[] = [
  {
    id: 1,
    atividade: 'Semana da Computação UEM 2026 - Participação',
    tipo: 'Palestra',
    horas: 8,
    data: '22/09/2026',
    situacao: 'Aprovado',
  },
  {
    id: 2,
    atividade: 'Projeto de Inclusão Digital - Bairro Vila Esperança',
    tipo: 'Extensão',
    horas: 40,
    data: '01/06/2026',
    situacao: 'Aprovado',
  },
  {
    id: 3,
    atividade: 'Monitor de Algoritmos I - 1º Semestre 2025',
    tipo: 'Monitoria',
    horas: 60,
    data: '30/04/2025',
    situacao: 'Aprovado',
  },
  {
    id: 4,
    atividade: 'CSBC 2025 - Apresentação de artigo',
    tipo: 'Congresso',
    horas: 20,
    data: '10/08/2025',
    situacao: 'Em análise',
  },
]

const BADGE_SITUACAO: Record<SituacaoAAC, string> = {
  Aprovado: 'bg-[#DCFCE7] text-[#16A34A]',
  'Em análise': 'bg-[#FEF3C7] text-[#D97706]',
  Indeferido: 'bg-[#FEE2E2] text-[#DC2626]',
}

export function AlunoAtividadesAACPage() {
  const [busca, setBusca] = useState('')
  const [atividades, setAtividades] = useState<AtividadeAAC[]>(ATIVIDADES_MOCK)
  const [modalAberto, setModalAberto] = useState(false)

  // Cálculo dinâmico das horas aprovadas (8 + 40 + 60 = 108h no mock inicial)
  const horasAprovadas = atividades
    .filter((item) => item.situacao === 'Aprovado')
    .reduce((acumulado, item) => acumulado + item.horas, 0)

  const percentualConcluido = Math.min(
    100,
    Math.round((horasAprovadas / META_HORAS_FORMATURA) * 100),
  )
  const horasRestantes = Math.max(0, META_HORAS_FORMATURA - horasAprovadas)

  // Filtro da busca do Header
  const termo = busca.trim().toLowerCase()
  const atividadesFiltradas =
    termo === ''
      ? atividades
      : atividades.filter(
          (item) =>
            item.atividade.toLowerCase().includes(termo) ||
            item.tipo.toLowerCase().includes(termo) ||
            item.situacao.toLowerCase().includes(termo),
        )

  function handleCriarAtividade(dados: NovaAtividadeAACDados) {
    const nova: AtividadeAAC = {
      id: Date.now(),
      atividade: dados.atividade,
      tipo: dados.tipo,
      horas: dados.horas,
      data: dados.data,
      situacao: 'Em análise',
      anexos: dados.anexos,
    }

    setAtividades((anteriores) => [nova, ...anteriores])
  }

  return (
    <div className="min-h-screen bg-[#F1F5F9]">
      <Header
        titulo="Atividades Complementares"
        subtitulo="AAC - registro e acompanhamento de horas"
        perfil="aluno"
        busca={busca}
        onBuscaChange={setBusca}
       />

      <main className="space-y-6 px-8 py-6">
        <AvisoPrototipo descricao="As atividades e horas são de demonstração; novas solicitações não são enviadas ao servidor." />

        {/* Card de Progresso: Horas AAC Aprovadas */}
        <section className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            HORAS AAC APROVADAS
          </p>

          <div className="mt-2 flex items-baseline justify-between gap-4">
            <div className="flex items-baseline gap-1.5">
              <span className="font-display text-3xl font-bold text-[#1D4ED8]">
                {horasAprovadas}
              </span>
              <span className="text-sm font-medium text-slate-400">
                / {META_HORAS_FORMATURA}h
              </span>
            </div>

            <span className="text-sm font-bold text-[#16A34A]">
              {percentualConcluido}% concluído
            </span>
          </div>

          {/* Barra de Progresso */}
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#1D4ED8] to-[#0D9488] transition-all duration-300"
              style={{ width: `${percentualConcluido}%` }}
            />
          </div>

          <p className="mt-2.5 text-xs text-slate-400">
            {horasRestantes > 0
              ? `Faltam ${horasRestantes}h para completar o requisito de formatura.`
              : 'Requisito mínimo de horas AAC concluído!'}
          </p>
        </section>

        {/* Cabeçalho da Lista + Botão Solicitar AAC */}
        <div className="flex items-center justify-between gap-4 pt-1">
          <h2 className="font-display text-lg font-bold text-slate-900">
            Minhas Atividades
          </h2>

          <button
            type="button"
            onClick={() => setModalAberto(true)}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-800"
          >
            <span className="text-base leading-none">+</span>
            <span>Solicitar AAC</span>
          </button>
        </div>

        {/* Tabela de Atividades */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="px-6 py-4">ATIVIDADE</th>
                  <th className="px-4 py-4 text-center">TIPO</th>
                  <th className="px-4 py-4 text-center">HORAS</th>
                  <th className="px-4 py-4 text-center">DATA</th>
                  <th className="px-6 py-4 text-center">SITUAÇÃO</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 text-sm">
                {atividadesFiltradas.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-6 py-10 text-center text-sm text-slate-400"
                    >
                      Nenhuma atividade encontrada para "{busca}".
                    </td>
                  </tr>
                ) : (
                  atividadesFiltradas.map((item) => (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="px-6 py-4 font-semibold text-slate-800">
                        {item.atividade}
                      </td>

                      <td className="px-4 py-4 text-center">
                        <span className="inline-block rounded-md border border-slate-200/80 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600">
                          {item.tipo}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-center font-bold text-[#1D4ED8]">
                        {item.horas}h
                      </td>

                      <td className="px-4 py-4 text-center text-xs font-medium text-slate-400">
                        {item.data}
                      </td>

                      <td className="px-6 py-4 text-center">
                        <span
                          className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${BADGE_SITUACAO[item.situacao]}`}
                        >
                          {item.situacao}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {/* Modal: Solicitar AAC */}
      <ModalSolicitarAAC
        isOpen={modalAberto}
        onClose={() => setModalAberto(false)}
        onCriar={handleCriarAtividade}
      />
    </div>
  )
}