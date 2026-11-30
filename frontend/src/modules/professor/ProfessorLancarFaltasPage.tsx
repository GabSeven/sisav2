import { useState } from 'react'
import { Header } from '@/components/header'
import { AvisoPrototipo } from '@/components/AvisoPrototipo'

export interface Aluno {
  id: number
  nome: string
  ra: string
  faltasAcumuladas: number
}

export interface TurmaChamada {
  id: number
  nome: string
  ano: string
  aulasPorDia: number
  alunos: Aluno[]
}

const TURMAS_MOCK: TurmaChamada[] = [
  {
    id: 1,
    nome: 'Construção de Software 1',
    ano: '2026/2 · 3° Ano',
    aulasPorDia: 2,
    alunos: [
      { id: 1, nome: 'João Vitor', ra: '139617', faltasAcumuladas: 6 },
      { id: 2, nome: 'Maria Silva', ra: '139822', faltasAcumuladas: 2 },
      { id: 3, nome: 'Pedro Santos', ra: '138410', faltasAcumuladas: 9 },
      { id: 4, nome: 'Ana Costa', ra: '140115', faltasAcumuladas: 4 },
    ],
  },
  {
    id: 2,
    nome: 'Algoritmos em Grafos',
    ano: '2026/2 · 3° Ano',
    aulasPorDia: 3,
    alunos: [
      { id: 1, nome: 'João Vitor', ra: '139617', faltasAcumuladas: 4 },
      { id: 5, nome: 'Lucas Oliveira', ra: '139901', faltasAcumuladas: 0 },
    ],
  },
]

interface TabelaChamadaProps {
  turmas?: TurmaChamada[]
}

export function TabelaChamada({ turmas = TURMAS_MOCK }: TabelaChamadaProps) {
  const [turmaSelecionada, setTurmaSelecionada] = useState(String(turmas[0]?.id ?? ''))
  const [dataAula, setDataAula] = useState(new Date().toISOString().split('T')[0])
  const [busca, setBusca] = useState('')
  const [isSalvando, setIsSalvando] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)

  // Armazena a quantidade de faltas por chave "${turmaId}-${dataAula}" -> { [alunoId]: qtdFaltas }
  // Se o aluno não estiver presente no objeto (undefined), significa que não recebeu falta.
  const [faltasPorAula, setFaltasPorAula] = useState<Record<string, Record<number, number>>>({})

  // Turma ativa e alunos derivados diretamente da prop
  const turmaAtual = turmas.find((t) => String(t.id) === turmaSelecionada) ?? turmas[0]
  const alunosDaTurma = turmaAtual?.alunos ?? []
  const aulasPorDiaPadrao = turmaAtual?.aulasPorDia ?? 2

  // Filtro de busca por nome ou RA
  const alunosFiltrados = alunosDaTurma.filter(
    (aluno) =>
      aluno.nome.toLowerCase().includes(busca.toLowerCase()) ||
      aluno.ra.includes(busca.trim())
  )

  const chaveAulaAtual = `${turmaAtual?.id}-${dataAula}`
  const faltasAtuais = faltasPorAula[chaveAulaAtual] ?? {}

  // Alterna a falta de um aluno individual, preenchendo com o padrão de aulas da disciplina
  const toggleFalta = (alunoId: number) => {
    setFaltasPorAula((prev) => {
      const atualDaAula = { ...(prev[chaveAulaAtual] ?? {}) }

      if (atualDaAula[alunoId] !== undefined) {
        delete atualDaAula[alunoId]
      } else {
        atualDaAula[alunoId] = aulasPorDiaPadrao
      }

      return {
        ...prev,
        [chaveAulaAtual]: atualDaAula,
      }
    })
  }

  // Atualiza manualmente a quantidade de faltas de um aluno já selecionado
  const alterarQuantidadeFalta = (alunoId: number, valor: string) => {
    const numero = parseInt(valor, 10)
    // Garante que fique entre 1 e o máximo de aulas do dia (ou 1 se apagar o campo temporariamente)
    const qtdValida = isNaN(numero) ? 1 : Math.max(1, Math.min(numero, aulasPorDiaPadrao))

    setFaltasPorAula((prev) => ({
      ...prev,
      [chaveAulaAtual]: {
        ...(prev[chaveAulaAtual] ?? {}),
        [alunoId]: qtdValida,
      },
    }))
  }

  // Alterna a marcação dos alunos visíveis na lista
  const todosMarcados =
    alunosFiltrados.length > 0 &&
    alunosFiltrados.every((aluno) => faltasAtuais[aluno.id] !== undefined)

  const toggleMarcarTodos = () => {
    const atualizado = { ...faltasAtuais }

    if (todosMarcados) {
      alunosFiltrados.forEach((aluno) => {
        delete atualizado[aluno.id]
      })
    } else {
      alunosFiltrados.forEach((aluno) => {
        if (atualizado[aluno.id] === undefined) {
          atualizado[aluno.id] = aulasPorDiaPadrao
        }
      })
    }

    setFaltasPorAula((prev) => ({
      ...prev,
      [chaveAulaAtual]: atualizado,
    }))
  }

  // Simulação temporária de envio (mock)
  const handleSalvar = () => {
    if (!turmaAtual) return

    setIsSalvando(true)

    const registros = alunosDaTurma.map((aluno) => {
      const faltasRecebidas = faltasAtuais[aluno.id] ?? 0
      return {
        alunoId: aluno.id,
        presente: faltasRecebidas === 0,
        faltas: faltasRecebidas,
      }
    })

    setTimeout(() => {
      console.log('Protótipo - Chamada simulada:', {
        turmaId: turmaAtual.id,
        data: dataAula,
        registros,
      })
      setIsSalvando(false)
      setFeedback('Simulação concluída: as faltas não foram salvas no servidor.')
    }, 600)
  }

  // Define a cor do contador e da barra lateral de faltas acumuladas (paleta hex)
  const getFaltaEstilo = (count: number) => {
    if (count >= 8) return { text: 'text-[#DC2626]', bar: 'bg-[#DC2626]', percent: '85%' }
    if (count >= 5) return { text: 'text-[#D97706]', bar: 'bg-[#D97706]', percent: '60%' }
    return {
      text: 'text-[#16A34A]',
      bar: 'bg-[#16A34A]',
      percent: `${Math.min(count * 15 + 10, 45)}%`,
    }
  }

  if (!turmaAtual) {
    return (
      <div className="min-h-screen bg-[#F1F5F9] text-slate-800">
        <Header
          titulo="Lançar Faltas"
          subtitulo="Registro de frequência por data de aula"
        />
        <main className="p-6 text-sm text-slate-500">Nenhuma turma disponível.</main>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F1F5F9] text-slate-800">
      <Header
        titulo="Lançar Faltas"
        subtitulo="Registro de frequência por data de aula"
        perfil='professor'
        busca={busca}
        onBuscaChange={setBusca}
      />

      <main className="space-y-6 px-8 py-6">
        <AvisoPrototipo descricao="A chamada usa turmas e alunos de demonstração; salvar apenas simula o envio." />
        {feedback !== null && (
          <p
            role="status"
            className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm text-blue-800"
          >
            {feedback}
          </p>
        )}

        {/* Card de Filtros e Ação */}
        <div className="mb-4 rounded-xl border border-slate-100 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-center gap-6">
              <div>
                <label className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  TURMA
                </label>
                <select
                  value={String(turmaAtual.id)}
                  onChange={(e) => setTurmaSelecionada(e.target.value)}
                  className="w-64 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
                >
                  {turmas.map((turma) => (
                    <option key={turma.id} value={String(turma.id)}>
                      {turma.nome}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  DATA DA AULA
                </label>
                <input
                  type="date"
                  value={dataAula}
                  onChange={(e) => setDataAula(e.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleSalvar}
              disabled={isSalvando}
              className="cursor-pointer rounded-lg bg-[#1D4ED8] px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:opacity-50"
            >
              {isSalvando ? 'Salvando...' : 'Salvar Faltas'}
            </button>
          </div>
        </div>

        {/* Subtítulo da Lista */}
        <p className="mb-3 px-1 text-xs font-semibold text-slate-500">
          <span className="font-semibold text-slate-900">{turmaAtual.nome}</span> · {turmaAtual.ano} · {alunosDaTurma.length} alunos
        </p>

        {/* Card Principal da Lista */}
        <div className="overflow-hidden rounded-xl border border-slate-100 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 p-5">
            <h2 className="text-sm font-semibold text-slate-900">Lista de Chamada</h2>
            <button
              type="button"
              onClick={toggleMarcarTodos}
              className="cursor-pointer text-xs font-semibold text-[#1D4ED8] transition-colors hover:text-blue-800"
            >
              {todosMarcados ? 'Desmarcar todos' : 'Marcar todos como falta'}
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {alunosFiltrados.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-slate-400">
                Nenhum aluno encontrado para os filtros selecionados.
              </div>
            ) : (
              alunosFiltrados.map((aluno) => {
                const quantidadeFaltas = faltasAtuais[aluno.id]
                const estaComFalta = quantidadeFaltas !== undefined
                const estiloFalta = getFaltaEstilo(aluno.faltasAcumuladas)

                return (
                  <div
                    key={aluno.id}
                    onClick={() => toggleFalta(aluno.id)}
                    className={`flex cursor-pointer select-none items-center justify-between px-5 py-4 transition-colors ${
                      estaComFalta ? 'bg-blue-50/40 hover:bg-blue-50/70' : 'hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <input
                        type="checkbox"
                        checked={estaComFalta}
                        onChange={() => {}}
                        className="h-5 w-5 cursor-pointer rounded border-slate-300 accent-[#1D4ED8] focus:ring-[#1D4ED8]"
                      />
                      <div>
                        <h3 className="text-sm font-semibold text-slate-800">{aluno.nome}</h3>
                        <p className="mt-0.5 text-xs font-medium text-slate-400">RA: {aluno.ra}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-6">
                      {/* Campo numérico que aparece apenas quando o aluno está marcado */}
                      {estaComFalta && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1 shadow-2xs"
                        >
                          <label
                            htmlFor={`faltas-aluno-${aluno.id}`}
                            className="text-xs font-medium text-slate-500"
                          >
                            Qtd. faltas:
                          </label>
                          <input
                            id={`faltas-aluno-${aluno.id}`}
                            type="number"
                            min={1}
                            max={aulasPorDiaPadrao}
                            value={quantidadeFaltas}
                            onChange={(e) => alterarQuantidadeFalta(aluno.id, e.target.value)}
                            className="w-12 rounded border border-slate-200 px-1.5 py-0.5 text-center text-sm font-semibold text-[#1D4ED8] focus:border-[#1D4ED8] focus:outline-none"
                          />
                        </div>
                      )}

                      {/* Indicador de faltas acumuladas */}
                      <div className="flex w-24 flex-col items-end gap-1.5">
                        <span className={`text-xs font-semibold ${estiloFalta.text}`}>
                          {aluno.faltasAcumuladas} faltas
                        </span>
                        <div className="h-1 w-12 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${estiloFalta.bar}`}
                            style={{ width: estiloFalta.percent }}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      </main>
    </div>
  )
}