import { useState } from 'react'
import { Lock } from 'lucide-react'
import { ModalFecharDisciplina } from './ModalFecharDisciplina'
import { AvisoPrototipo } from '@/components/AvisoPrototipo'
import { Header } from '@/components/header'

export interface AlunoConsolidacao {
  id: number
  nome: string
  ra: string
  av1: string
  av2: string
  mediaFinal: string
  faltas: string
  situacao: 'Aprovado' | 'Exame Final' | 'Reprovado' | 'Rep. por Falta' | 'Pendente'
}

export interface TurmaConsolidacao {
  id: string
  codigo: string
  nome: string
  alunos: AlunoConsolidacao[]
}

const TURMAS_MOCK: TurmaConsolidacao[] = [
  {
    id: '1',
    codigo: '6894',
    nome: 'Construção de Software 1',
    alunos: [
      { id: 1, nome: 'João Vitor', ra: '139617', av1: '8.5', av2: '9.0', mediaFinal: '8.8', faltas: '6', situacao: 'Aprovado' },
      { id: 2, nome: 'Maria Silva', ra: '139822', av1: '5.5', av2: '6.0', mediaFinal: '5.8', faltas: '4', situacao: 'Exame Final' },
      { id: 3, nome: 'Pedro Santos', ra: '138410', av1: '3.0', av2: '4.0', mediaFinal: '3.5', faltas: '8', situacao: 'Reprovado' },
      { id: 4, nome: 'Ana Costa', ra: '140115', av1: '7.5', av2: '8.0', mediaFinal: '7.8', faltas: '20', situacao: 'Rep. por Falta' },
      { id: 5, nome: 'Lucas Oliveira', ra: '139901', av1: '8.0', av2: '!', mediaFinal: '-', faltas: '2', situacao: 'Pendente' },
    ],
  },
  {
    id: '2',
    codigo: '6890',
    nome: 'Algoritmos em Grafos',
    alunos: [
      { id: 6, nome: 'João Vitor', ra: '139617', av1: '7.5', av2: '8.1', mediaFinal: '7.8', faltas: '4', situacao: 'Aprovado' },
    ],
  },
]

const BADGE_SITUACAO: Record<AlunoConsolidacao['situacao'], string> = {
  Aprovado: 'bg-[#DCFCE7] text-[#16A34A]',
  'Exame Final': 'bg-[#FEF3C7] text-[#D97706]',
  Reprovado: 'bg-[#FEE2E2] text-[#DC2626]',
  'Rep. por Falta': 'bg-[#FCE7F3] text-[#9D174D]',
  Pendente: 'bg-slate-100 text-slate-600',
}

interface FecharDisciplinaProps {
  turmas?: TurmaConsolidacao[]
}

export function FecharDisciplina({
  turmas = TURMAS_MOCK,
}: FecharDisciplinaProps) {
  const [turmaIdSelecionada, setTurmaIdSelecionada] = useState(turmas[0]?.id ?? '')
  const [busca, setBusca] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [turmasBloqueadas, setTurmasBloqueadas] = useState<Record<string, boolean>>({})
  const [isEncerrando, setIsEncerrando] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)

  // Turma ativa derivada diretamente da prop
  const turmaAtual = turmas.find((t) => t.id === turmaIdSelecionada) ?? turmas[0]
  const alunosDaTurma = turmaAtual?.alunos ?? []
  const isDisciplinaBloqueada = Boolean(turmaAtual && turmasBloqueadas[turmaAtual.id])

  // Filtro de busca por nome ou RA
  const termo = busca.trim().toLowerCase()
  const alunosFiltrados =
    termo === ''
      ? alunosDaTurma
      : alunosDaTurma.filter(
          (a) =>
            a.nome.toLowerCase().includes(termo) ||
            a.ra.includes(termo),
        )

  // Métricas calculadas a partir da turma ativa
  const aprovados = alunosDaTurma.filter((a) => a.situacao === 'Aprovado').length
  const exameFinal = alunosDaTurma.filter((a) => a.situacao === 'Exame Final').length
  const reprovados = alunosDaTurma.filter(
    (a) => a.situacao === 'Reprovado' || a.situacao === 'Rep. por Falta',
  ).length
  const pendentes = alunosDaTurma.filter((a) => a.situacao === 'Pendente').length

  const handleConfirmarEncerramento = () => {
    if (!turmaAtual) return
    setIsEncerrando(true)

    setTimeout(() => {
      setIsEncerrando(false)
      setTurmasBloqueadas((prev) => ({ ...prev, [turmaAtual.id]: true }))
      setIsModalOpen(false)
      setFeedback('Simulação concluída: o encerramento não foi persistido no servidor.')
    }, 1000)
  }

  const getNotaColor = (nota: string) => {
    if (nota === '!') return 'text-[#DC2626] font-bold'
    const val = parseFloat(nota)
    if (isNaN(val)) return 'text-slate-600 font-medium'
    if (val >= 7.0) return 'text-[#16A34A] font-semibold'
    if (val >= 5.0) return 'text-[#D97706] font-semibold'
    return 'text-[#DC2626] font-semibold'
  }

  if (!turmaAtual) {
    return (
      <div className="min-h-screen bg-[#F1F5F9] text-slate-800">
        <Header
          titulo="Fechar Disciplina"
          subtitulo="Consolidar notas finais e encerrar o lançamento da turma"
        />
        <main className="px-8 py-6 text-sm text-slate-500">
          Nenhuma turma disponível.
        </main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F1F5F9] text-slate-800">
      <Header
        titulo="Fechar Disciplina"
        subtitulo="Consolidar notas finais e encerrar o lançamento da turma"
        perfil='professor'
        busca={busca}
        onBuscaChange={setBusca}
      />

      <main className="space-y-6 px-8 py-6">
        <AvisoPrototipo descricao="As turmas e notas são de demonstração; encerrar apenas simula a ação localmente." />
        {feedback !== null && (
          <p
            role="status"
            className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm text-blue-800"
          >
            {feedback}
          </p>
        )}

        {/* Barra Superior: Seleção de Turma + Botão de Encerramento */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="w-full sm:w-72">
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
              TURMA
            </label>
            <select
              value={turmaAtual.id}
              onChange={(e) => setTurmaIdSelecionada(e.target.value)}
              className="w-full rounded-xl border border-slate-200/80 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-2xs focus:border-[#1D4ED8] focus:outline-none"
            >
              {turmas.map((turma) => (
                <option key={turma.id} value={turma.id}>
                  {turma.nome}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            disabled={isDisciplinaBloqueada}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Lock className="h-4 w-4 text-slate-300" />
            <span>
              {isDisciplinaBloqueada ? 'Disciplina Fechada' : 'Fechar Disciplina'}
            </span>
          </button>
        </div>

        {/* Cards de Métricas (KPIs) */}
        <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#16A34A]/20 bg-[#DCFCE7] p-6 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#16A34A]">
              APROVADOS
            </p>
            <p className="mt-2 font-display text-3xl font-bold text-[#16A34A]">
              {aprovados}
            </p>
          </div>

          <div className="rounded-2xl border border-[#D97706]/20 bg-[#FEF3C7]/80 p-6 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#D97706]">
              EXAME FINAL
            </p>
            <p className="mt-2 font-display text-3xl font-bold text-[#D97706]">
              {exameFinal}
            </p>
          </div>

          <div className="rounded-2xl border border-[#DC2626]/20 bg-[#FEE2E2] p-6 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#DC2626]">
              REPROVADOS
            </p>
            <p className="mt-2 font-display text-3xl font-bold text-[#DC2626]">
              {reprovados}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              PENDENTES
            </p>
            <p className="mt-2 font-display text-3xl font-bold text-slate-500">
              {pendentes}
            </p>
          </div>
        </section>

        {/* Tabela de Consolidação Final */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-6 py-4">
            <h2 className="font-display text-base font-bold text-slate-900">
              Consolidação Final — {turmaAtual.nome} ({turmaAtual.codigo})
            </h2>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <th className="px-6 py-4">ALUNO</th>
                  <th className="px-4 py-4 text-center">AV1</th>
                  <th className="px-4 py-4 text-center">AV2</th>
                  <th className="px-4 py-4 text-center">MÉDIA FINAL</th>
                  <th className="px-4 py-4 text-center">FALTAS</th>
                  <th className="px-6 py-4 text-right">SITUAÇÃO</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 text-sm">
                {alunosFiltrados.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-6 py-10 text-center text-sm text-slate-400"
                    >
                      Nenhum aluno encontrado para "{busca}".
                    </td>
                  </tr>
                ) : (
                  alunosFiltrados.map((aluno) => (
                    <tr
                      key={aluno.id}
                      className="transition-colors hover:bg-slate-50/60"
                    >
                      <td className="px-6 py-4">
                        <p className="text-sm font-bold text-slate-800">
                          {aluno.nome}
                        </p>
                        <p className="mt-0.5 text-[11px] font-medium text-slate-400">
                          RA: {aluno.ra}
                        </p>
                      </td>

                      <td className={`px-4 py-4 text-center ${getNotaColor(aluno.av1)}`}>
                        {aluno.av1}
                      </td>

                      <td className={`px-4 py-4 text-center ${getNotaColor(aluno.av2)}`}>
                        {aluno.av2}
                      </td>

                      <td className="px-4 py-4 text-center">
                        <span className="inline-block rounded-lg border border-slate-200/80 bg-slate-50/70 px-3.5 py-1 text-xs font-bold text-slate-800">
                          {aluno.mediaFinal}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-center text-xs font-medium text-slate-500">
                        {aluno.faltas}
                      </td>

                      <td className="px-6 py-4 text-right">
                        <span
                          className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${BADGE_SITUACAO[aluno.situacao]}`}
                        >
                          {aluno.situacao}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Modal de Confirmação Dupla (T014.4) */}
        <ModalFecharDisciplina
          isOpen={isModalOpen}
          nomeDisciplina={`${turmaAtual.nome} (${turmaAtual.codigo})`}
          totalAlunos={alunosDaTurma.length}
          onClose={() => setIsModalOpen(false)}
          onConfirmarFechamento={handleConfirmarEncerramento}
          isLoading={isEncerrando}
        />
      </main>
    </div>
  )
}