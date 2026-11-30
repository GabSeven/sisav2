import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2 } from 'lucide-react'

import { Header } from '@/components/header'
import {
  consultarFaltas,
  listarAlunosTurma,
  listarTurmasProfessor,
  registrarFaltas,
  type AlunoFrequencia,
  type AulaProfessor,
} from './api'

function dataDeHoje(): string {
  const hoje = new Date()
  const mes = String(hoje.getMonth() + 1).padStart(2, '0')
  const dia = String(hoje.getDate()).padStart(2, '0')
  return `${hoje.getFullYear()}-${mes}-${dia}`
}

export function ProfessorLancarFaltasPage() {
  const queryClient = useQueryClient()
  const [turmaId, setTurmaId] = useState<number | null>(null)
  const [data, setData] = useState(dataDeHoje)
  const [aulasNoDia, setAulasNoDia] = useState(1)
  const [busca, setBusca] = useState('')
  const [faltasPorMatricula, setFaltasPorMatricula] = useState<Record<number, number>>({})
  const [mensagem, setMensagem] = useState<string | null>(null)

  const { data: grade, isPending: carregandoTurmas } = useQuery({
    queryKey: ['turmas-professor'],
    queryFn: listarTurmasProfessor,
  })

  const turmas = useMemo(() => {
    const unicas = new Map<number, AulaProfessor>()
    for (const aula of grade?.aulas ?? []) {
      if (!unicas.has(aula.id_turma)) {
        unicas.set(aula.id_turma, aula)
      }
    }
    return [...unicas.values()]
  }, [grade])

  useEffect(() => {
    if (turmaId === null && turmas.length > 0) {
      setTurmaId(turmas[0].id_turma)
    }
  }, [turmas, turmaId])

  const turma = turmas.find((item) => item.id_turma === turmaId)
  const inicio = turma?.horario_inicio.slice(0, 5) ?? ''
  const fim = turma?.horario_fim.slice(0, 5) ?? ''

  const {
    data: faltasTurma,
    isPending,
    error,
    refetch,
  } = useQuery({
    queryKey: ['faltas-turma', turmaId, data, inicio, fim],
    queryFn: () => consultarFaltas(turmaId as number, data, inicio, fim),
    enabled: turma !== undefined,
  })

  const { data: infoAlunos } = useQuery({
    queryKey: ['alunos-turma', turmaId],
    queryFn: () => listarAlunosTurma(turmaId as number),
    enabled: turmaId !== null,
  })

  useEffect(() => {
    if (!faltasTurma) return
    const proximas: Record<number, number> = {}
    let maior = 1
    for (const aluno of faltasTurma.alunos) {
      proximas[aluno.matricula_id] = aluno.faltas_no_bloco
      maior = Math.max(maior, aluno.faltas_no_bloco)
    }
    setFaltasPorMatricula(proximas)
    setAulasNoDia(Math.min(4, maior))
  }, [faltasTurma])

  useEffect(() => {
    setMensagem(null)
  }, [turmaId, data])

  const salvar = useMutation({
    mutationFn: () => {
      if (!turma) {
        throw new Error('Selecione uma turma.')
      }
      return registrarFaltas(turma.id_turma, {
        data,
        horario_inicio: inicio,
        horario_fim: fim,
        aulas_no_dia: aulasNoDia,
        registros: (faltasTurma?.alunos ?? []).map((aluno) => ({
          matricula_id: aluno.matricula_id,
          faltas: faltasPorMatricula[aluno.matricula_id] ?? 0,
        })),
      })
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['faltas-turma', turmaId] })
      setMensagem('Faltas salvas com sucesso.')
    },
    onError: (erro) => {
      setMensagem(
        erro instanceof Error ? erro.message : 'Não foi possível salvar as faltas.',
      )
    },
  })

  const alunos = faltasTurma?.alunos ?? []
  const ras = useMemo(
    () =>
      new Map(
        (infoAlunos?.alunos ?? []).map((aluno) => [aluno.matricula_id, aluno.nome_de_usuario]),
      ),
    [infoAlunos],
  )

  const termo = busca.trim().toLowerCase()
  const alunosFiltrados =
    termo === ''
      ? alunos
      : alunos.filter(
          (aluno) =>
            aluno.nome_aluno.toLowerCase().includes(termo) ||
            (ras.get(aluno.matricula_id) ?? '').toLowerCase().includes(termo),
        )

  function alternarFalta(matriculaId: number) {
    setFaltasPorMatricula((anterior) => ({
      ...anterior,
      [matriculaId]: (anterior[matriculaId] ?? 0) > 0 ? 0 : aulasNoDia,
    }))
  }

  function alterarQuantidade(matriculaId: number, valor: string) {
    const numero = Number(valor)
    const quantidade = Number.isNaN(numero) ? 0 : Math.max(0, Math.min(numero, aulasNoDia))
    setFaltasPorMatricula((anterior) => ({ ...anterior, [matriculaId]: quantidade }))
  }

  const todosMarcados =
    alunosFiltrados.length > 0 &&
    alunosFiltrados.every((aluno) => (faltasPorMatricula[aluno.matricula_id] ?? 0) > 0)

  function alternarTodos() {
    setFaltasPorMatricula((anterior) => {
      const proximo = { ...anterior }
      for (const aluno of alunosFiltrados) {
        proximo[aluno.matricula_id] = todosMarcados ? 0 : aulasNoDia
      }
      return proximo
    })
  }

  function corDaBarra(aluno: AlunoFrequencia): string {
    const limite = aluno.limite_faltas
    const percentual =
      limite > 0
        ? Math.round((aluno.total_faltas / limite) * 100)
        : aluno.total_faltas > 0
          ? 100
          : 0
    if (aluno.excedeu_limite) return 'bg-[#DC2626]'
    if (percentual >= 75) return 'bg-[#D97706]'
    return 'bg-[#16A34A]'
  }

  return (
    <div className="min-h-screen bg-[#F1F5F9] text-slate-800">
      <Header
        titulo="Lançar Faltas"
        subtitulo="Registro de frequência por data e bloco de aula"
        perfil="professor"
        busca={busca}
        onBuscaChange={setBusca}
      />

      <main className="space-y-6 px-8 py-6">
        <div className="rounded-xl border border-slate-100 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-6">
              <div>
                <label className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  TURMA
                </label>
                <select
                  value={turmaId ?? ''}
                  onChange={(event) => setTurmaId(Number(event.target.value))}
                  className="w-64 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
                >
                  <option value="">Selecione a turma</option>
                  {turmas.map((item) => (
                    <option key={item.id_turma} value={item.id_turma}>
                      {item.codigo_turma} — {item.nome_disciplina}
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
                  value={data}
                  onChange={(event) => setData(event.target.value)}
                  className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-2 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  AULAS NO DIA
                </label>
                <input
                  type="number"
                  min={1}
                  max={4}
                  value={aulasNoDia}
                  onChange={(event) => {
                    const numero = Number(event.target.value)
                    setAulasNoDia(Number.isNaN(numero) ? 1 : Math.max(1, Math.min(numero, 4)))
                  }}
                  className="w-24 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => salvar.mutate()}
              disabled={turma === undefined || alunos.length === 0 || salvar.isPending}
              className="cursor-pointer rounded-lg bg-[#1D4ED8] px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {salvar.isPending ? 'Salvando...' : 'Salvar Faltas'}
            </button>
          </div>

          {turma && (
            <p className="mt-3 text-xs text-slate-400">
              Bloco {inicio} - {fim} · {turma.sala} · {turma.dia_semana}
            </p>
          )}
        </div>

        {mensagem && (
          <p
            role="status"
            className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm text-blue-800"
          >
            {mensagem}
          </p>
        )}

        {carregandoTurmas || (turma && isPending) ? (
          <p className="text-sm text-slate-500">Carregando chamada...</p>
        ) : turma === undefined ? (
          <p className="text-sm text-slate-500">Selecione uma turma para começar.</p>
        ) : error || !faltasTurma ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
            <p>
              {error instanceof Error
                ? error.message
                : 'Não foi possível carregar as faltas desta turma.'}
            </p>
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-2 cursor-pointer font-semibold underline"
            >
              Tentar novamente
            </button>
          </div>
        ) : (
          <>
            <p className="px-1 text-xs font-semibold text-slate-500">
              <span className="font-semibold text-slate-900">{turma.nome_disciplina}</span> ·{' '}
              {turma.codigo_turma} · {alunos.length} alunos
            </p>

            <div className="overflow-hidden rounded-xl border border-slate-100 bg-white shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 p-5">
                <h2 className="text-sm font-semibold text-slate-900">Lista de Chamada</h2>
                <button
                  type="button"
                  onClick={alternarTodos}
                  className="cursor-pointer text-xs font-semibold text-[#1D4ED8] transition-colors hover:text-blue-800"
                >
                  {todosMarcados ? 'Desmarcar todos' : 'Marcar todos como falta'}
                </button>
              </div>

              <div className="divide-y divide-slate-100">
                {alunosFiltrados.length === 0 ? (
                  <p className="px-5 py-8 text-center text-sm text-slate-400">
                    {alunos.length === 0
                      ? 'Nenhum aluno matriculado nesta turma.'
                      : `Nenhum aluno encontrado para "${busca}".`}
                  </p>
                ) : (
                  alunosFiltrados.map((aluno) => {
                    const quantidade = faltasPorMatricula[aluno.matricula_id] ?? 0
                    const estaComFalta = quantidade > 0
                    const limite = aluno.limite_faltas

                    return (
                      <div
                        key={aluno.matricula_id}
                        className={`flex flex-col justify-between gap-4 px-5 py-4 transition-colors sm:flex-row sm:items-center ${
                          estaComFalta ? 'bg-blue-50/40' : 'hover:bg-slate-50/70'
                        }`}
                      >
                        <div className="flex items-center gap-4">
                          <input
                            type="checkbox"
                            checked={estaComFalta}
                            onChange={() => alternarFalta(aluno.matricula_id)}
                            aria-label={`Falta para ${aluno.nome_aluno}`}
                            className="h-5 w-5 cursor-pointer rounded border-slate-300 accent-[#1D4ED8] focus:ring-[#1D4ED8]"
                          />
                          <div>
                            <h3 className="text-sm font-semibold text-slate-800">
                              {aluno.nome_aluno}
                            </h3>
                            <p className="mt-0.5 text-xs font-medium text-slate-400">
                              {ras.get(aluno.matricula_id)
                                ? `RA: ${ras.get(aluno.matricula_id)}`
                                : `Matrícula ${aluno.matricula_id}`}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-4">
                          {estaComFalta && (
                            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1 shadow-2xs">
                              <label
                                htmlFor={`faltas-aluno-${aluno.matricula_id}`}
                                className="text-xs font-medium text-slate-500"
                              >
                                Qtd. faltas:
                              </label>
                              <input
                                id={`faltas-aluno-${aluno.matricula_id}`}
                                type="number"
                                min={0}
                                max={aulasNoDia}
                                value={quantidade}
                                onChange={(event) =>
                                  alterarQuantidade(aluno.matricula_id, event.target.value)
                                }
                                className="w-12 rounded border border-slate-200 px-1.5 py-0.5 text-center text-sm font-semibold text-[#1D4ED8] focus:border-[#1D4ED8] focus:outline-none"
                              />
                            </div>
                          )}

                          <div className="flex w-36 flex-col items-end gap-1.5">
                            <span
                              className={`text-xs font-semibold ${
                                aluno.excedeu_limite
                                  ? 'text-[#DC2626]'
                                  : 'text-slate-600'
                              }`}
                            >
                              {aluno.total_faltas} / {limite} faltas
                            </span>
                            <div className="h-1 w-28 overflow-hidden rounded-full bg-slate-100">
                              <div
                                className={`h-full rounded-full ${corDaBarra(aluno)}`}
                                style={{
                                  width: `${
                                    limite > 0
                                      ? Math.min(100, Math.round((aluno.total_faltas / limite) * 100))
                                      : aluno.total_faltas > 0
                                        ? 100
                                        : 0
                                  }%`,
                                }}
                              />
                            </div>
                            <span className="text-[11px] text-slate-400">
                              {aluno.percentual_faltas.toFixed(1)}% da carga
                            </span>
                          </div>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>

            <section className="rounded-2xl border border-blue-200/70 bg-blue-50/60 px-6 py-4">
              <p className="flex items-center gap-2 text-sm font-bold text-[#1D4ED8]">
                <CheckCircle2 className="h-4 w-4" />
                Registro por bloco de aula
              </p>
              <p className="mt-1 text-xs leading-relaxed text-[#1D4ED8]/80">
                Cada data e horário formam um bloco independente. Desmarcar um aluno zera as
                faltas daquele bloco; o total acumulado é recalculado pelo servidor.
              </p>
            </section>
          </>
        )}
      </main>
    </div>
  )
}
