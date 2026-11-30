import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Lock } from 'lucide-react'

import { Header } from '@/components/header'
import { apiFetch } from '@/lib/api'
import { ModalFecharDisciplina } from './ModalFecharDisciplina'

type AulaTurma = {
  id_turma: number
  codigo_turma: string
  nome_disciplina: string
}

type GradeProfessor = {
  semestre: string
  aulas: AulaTurma[]
}

type Turma = {
  id: number
  codigo: string
  nome: string
}

type AlunoTurma = {
  matricula_id: number
  aluno_id: number
  nome: string
  nome_de_usuario: string
}

type SituacaoConsolidada =
  | 'Aprovado'
  | 'Exame Final'
  | 'Reprovado'
  | 'Rep. por Falta'

type SituacaoPrevia =
  | 'Regular'
  | 'Em exame'
  | 'Reprovado por falta'
  | 'Reprovado'
  | 'Sem notas'

type ConsolidacaoAluno = {
  id: number
  matricula_id: number
  media_pre_exame: number
  nota_exame: number | null
  media_final: number
  total_faltas: number
  limite_faltas: number
  situacao: SituacaoConsolidada
  criado_em: string
}

type ConsolidacaoTurma = {
  turma_id: number
  fechada_em: string | null
  consolidacoes: ConsolidacaoAluno[]
}

type AlunoPrevia = {
  matricula_id: number
  aluno_id: number
  nome: string
  media_parcial: number | null
  total_faltas: number
  limite_faltas: number
  situacao: SituacaoPrevia
  em_risco: boolean
}

type PreviaTurma = {
  turma_id: number
  disciplina: string
  codigo_turma: string
  total_alunos: number
  em_exame: number
  reprovados_por_falta: number
  alunos: AlunoPrevia[]
}

type LinhaConsolidacao = {
  matriculaId: number
  nome: string
  mediaPrevia: string
  notaExame: string
  mediaFinal: string
  faltas: string
  situacao: string
}

function listarTurmasProfessor(): Promise<GradeProfessor> {
  return apiFetch<GradeProfessor>('/academico/professores/me/turmas')
}

function listarAlunosTurma(
  turmaId: number,
): Promise<{ turma_id: number; alunos: AlunoTurma[] }> {
  return apiFetch<{ turma_id: number; alunos: AlunoTurma[] }>(
    `/avaliacao-frequencia/turmas/${turmaId}/alunos`,
  )
}

function consultarConsolidacao(turmaId: number): Promise<ConsolidacaoTurma> {
  return apiFetch<ConsolidacaoTurma>(
    `/avaliacao-frequencia/turmas/${turmaId}/consolidacao`,
  )
}

function consultarPrevia(turmaId: number): Promise<PreviaTurma> {
  return apiFetch<PreviaTurma>(
    `/academico/turmas/${turmaId}/alunos-risco?somente_risco=false`,
  )
}

function fecharDisciplina(turmaId: number): Promise<ConsolidacaoTurma> {
  return apiFetch<ConsolidacaoTurma>(
    `/avaliacao-frequencia/turmas/${turmaId}/fechar`,
    { method: 'POST' },
  )
}

function formatarNota(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return '-'
  return valor.toFixed(1).replace('.', ',')
}

function formatarDataHora(valor: string | null): string {
  if (!valor) return ''
  const data = new Date(valor)
  if (Number.isNaN(data.getTime())) return valor
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(data)
}

function mensagemErro(erro: unknown, fallback: string): string {
  return erro instanceof Error && erro.message.trim() !== '' ? erro.message : fallback
}

const COR_SITUACAO: Record<string, string> = {
  Aprovado: 'bg-[#DCFCE7] text-[#16A34A]',
  Regular: 'bg-[#DCFCE7] text-[#16A34A]',
  'Exame Final': 'bg-[#FEF3C7] text-[#D97706]',
  'Em exame': 'bg-[#FEF3C7] text-[#D97706]',
  Reprovado: 'bg-[#FEE2E2] text-[#DC2626]',
  'Rep. por Falta': 'bg-[#FCE7F3] text-[#9D174D]',
  'Reprovado por falta': 'bg-[#FCE7F3] text-[#9D174D]',
  'Sem notas': 'bg-slate-100 text-slate-600',
}

function classeSituacao(situacao: string): string {
  return COR_SITUACAO[situacao] ?? 'bg-slate-100 text-slate-600'
}

function codigoSituacao(situacao: string):
  | 'aprovados'
  | 'exame'
  | 'reprovados'
  | 'pendentes' {
  if (situacao === 'Aprovado' || situacao === 'Regular') return 'aprovados'
  if (situacao === 'Exame Final' || situacao === 'Em exame') return 'exame'
  if (
    situacao === 'Reprovado' ||
    situacao === 'Rep. por Falta' ||
    situacao === 'Reprovado por falta'
  ) {
    return 'reprovados'
  }
  return 'pendentes'
}

export function FecharDisciplina() {
  const queryClient = useQueryClient()
  const [turmaId, setTurmaId] = useState<number | null>(null)
  const [busca, setBusca] = useState('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [erroFechamento, setErroFechamento] = useState<string | null>(null)

  const {
    data: grade,
    isPending: carregandoTurmas,
    error: erroTurmas,
  } = useQuery({
    queryKey: ['turmas-professor'],
    queryFn: listarTurmasProfessor,
  })

  const turmas = useMemo<Turma[]>(() => {
    const porId = new Map<number, Turma>()
    for (const aula of grade?.aulas ?? []) {
      if (!porId.has(aula.id_turma)) {
        porId.set(aula.id_turma, {
          id: aula.id_turma,
          codigo: aula.codigo_turma,
          nome: aula.nome_disciplina,
        })
      }
    }
    return [...porId.values()]
  }, [grade])

  useEffect(() => {
    if (turmaId === null && turmas.length > 0) {
      setTurmaId(turmas[0].id)
    }
  }, [turmas, turmaId])

  const turmaAtual = turmas.find((turma) => turma.id === turmaId) ?? null

  const {
    data: consolidacao,
    isPending: carregandoConsolidacao,
    error: erroConsolidacao,
    refetch: recarregarConsolidacao,
  } = useQuery({
    queryKey: ['consolidacao-turma', turmaId],
    queryFn: () => consultarConsolidacao(turmaId as number),
    enabled: turmaId !== null,
  })

  const {
    data: alunos,
    isPending: carregandoAlunos,
    error: erroAlunos,
  } = useQuery({
    queryKey: ['alunos-turma', turmaId],
    queryFn: () => listarAlunosTurma(turmaId as number),
    enabled: turmaId !== null,
  })

  const estaFechada = consolidacao?.fechada_em != null

  const {
    data: previa,
    isPending: carregandoPrevia,
    error: erroPrevia,
    refetch: recarregarPrevia,
  } = useQuery({
    queryKey: ['alunos-risco', turmaId, false],
    queryFn: () => consultarPrevia(turmaId as number),
    enabled: turmaId !== null && consolidacao !== undefined && !estaFechada,
  })

  const fechar = useMutation({
    mutationFn: fecharDisciplina,
    onSuccess: async (dados, id) => {
      setIsModalOpen(false)
      setErroFechamento(null)
      setFeedback(`Disciplina fechada em ${formatarDataHora(dados.fechada_em)}.`)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['consolidacao-turma', id] }),
        queryClient.invalidateQueries({ queryKey: ['alunos-risco', id, false] }),
      ])
    },
    onError: async (erro, id) => {
      setErroFechamento(
        mensagemErro(erro, 'Não foi possível fechar a disciplina. Tente novamente.'),
      )
      // O servidor pode ter fechado a turma (409); sincroniza o estado exibido.
      await queryClient.invalidateQueries({ queryKey: ['consolidacao-turma', id] })
    },
  })

  const nomesPorMatricula = useMemo(() => {
    const nomes = new Map<number, string>()
    for (const aluno of alunos?.alunos ?? []) {
      nomes.set(aluno.matricula_id, aluno.nome)
    }
    return nomes
  }, [alunos])

  const linhas = useMemo<LinhaConsolidacao[]>(() => {
    if (estaFechada) {
      return (consolidacao?.consolidacoes ?? []).map((item) => ({
        matriculaId: item.matricula_id,
        nome: nomesPorMatricula.get(item.matricula_id) ?? `Matrícula ${item.matricula_id}`,
        mediaPrevia: formatarNota(item.media_pre_exame),
        notaExame: formatarNota(item.nota_exame),
        mediaFinal: formatarNota(item.media_final),
        faltas: `${item.total_faltas} / ${item.limite_faltas}`,
        situacao: item.situacao,
      }))
    }

    return (previa?.alunos ?? []).map((aluno) => ({
      matriculaId: aluno.matricula_id,
      nome: aluno.nome,
      mediaPrevia: formatarNota(aluno.media_parcial),
      notaExame: '-',
      mediaFinal: '-',
      faltas: `${aluno.total_faltas} / ${aluno.limite_faltas}`,
      situacao: aluno.situacao,
    }))
  }, [estaFechada, consolidacao, previa, nomesPorMatricula])

  const termo = busca.trim().toLowerCase()
  const linhasFiltradas =
    termo === ''
      ? linhas
      : linhas.filter(
          (linha) =>
            linha.nome.toLowerCase().includes(termo) ||
            String(linha.matriculaId).includes(termo),
        )

  const contagem = {
    aprovados: linhas.filter((linha) => codigoSituacao(linha.situacao) === 'aprovados')
      .length,
    exame: linhas.filter((linha) => codigoSituacao(linha.situacao) === 'exame').length,
    reprovados: linhas.filter(
      (linha) => codigoSituacao(linha.situacao) === 'reprovados',
    ).length,
    pendentes: linhas.filter(
      (linha) => codigoSituacao(linha.situacao) === 'pendentes',
    ).length,
  }

  const avisosFechamento: string[] = []
  if (!estaFechada) {
    const semNotas = (previa?.alunos ?? []).filter(
      (aluno) => aluno.media_parcial === null,
    ).length
    const emExame = (previa?.alunos ?? []).filter(
      (aluno) => aluno.situacao === 'Em exame',
    ).length
    if (semNotas > 0) {
      avisosFechamento.push(`${semNotas} aluno(s) sem notas lançadas.`)
    }
    if (emExame > 0) {
      avisosFechamento.push(`${emExame} aluno(s) em exame final.`)
    }
  }

  const carregando =
    carregandoTurmas ||
    (turmaId !== null &&
      (carregandoConsolidacao ||
        carregandoAlunos ||
        (!estaFechada && carregandoPrevia)))

  const erroCarregamento =
    erroTurmas ??
    erroConsolidacao ??
    erroAlunos ??
    (!estaFechada ? erroPrevia : null)

  async function recarregar() {
    await turmasQueryRefetch()
    if (turmaId !== null) {
      await Promise.all([
        recarregarConsolidacao(),
        ...(estaFechada ? [] : [recarregarPrevia()]),
      ])
    }
  }

  async function turmasQueryRefetch() {
    await queryClient.invalidateQueries({ queryKey: ['turmas-professor'] })
  }

  function abrirModal() {
    setFeedback(null)
    setErroFechamento(null)
    setIsModalOpen(true)
  }

  function confirmarFechamento() {
    if (turmaId === null || estaFechada) return
    // O erro é tratado no onError da mutation (exibido no modal e na página).
    fechar.mutate(turmaId)
  }

  return (
    <div className="min-h-screen bg-[#F1F5F9] text-slate-800">
      <Header
        titulo="Fechar Disciplina"
        subtitulo="Consolidar notas finais e encerrar o lançamento da turma"
        perfil="professor"
        busca={busca}
        onBuscaChange={setBusca}
      />

      <main className="space-y-6 px-8 py-6">
        {feedback !== null && (
          <p
            role="status"
            className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-sm text-blue-800"
          >
            {feedback}
          </p>
        )}
        {erroFechamento !== null && (
          <p
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
          >
            {erroFechamento}
          </p>
        )}
        {estaFechada && (
          <p className="rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-600">
            Disciplina fechada em {formatarDataHora(consolidacao?.fechada_em ?? null)}.
            As notas e faltas desta turma não podem mais ser alteradas.
          </p>
        )}

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="w-full sm:w-72">
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-400">
              TURMA
            </label>
            <select
              value={turmaId ?? ''}
              onChange={(event) => {
                setTurmaId(Number(event.target.value))
                setFeedback(null)
                setErroFechamento(null)
                setIsModalOpen(false)
              }}
              disabled={carregandoTurmas}
              className="w-full rounded-xl border border-slate-200/80 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 shadow-2xs focus:border-[#1D4ED8] focus:outline-none"
            >
              <option value="">Selecione a turma</option>
              {turmas.map((turma) => (
                <option key={turma.id} value={turma.id}>
                  {turma.codigo} - {turma.nome}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={abrirModal}
            disabled={turmaId === null || carregando || estaFechada || fechar.isPending}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0F172A] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Lock className="h-4 w-4 text-slate-300" />
            <span>
              {estaFechada ? 'Disciplina Fechada' : 'Fechar Disciplina'}
            </span>
          </button>
        </div>

        {carregando ? (
          <p className="rounded-2xl border border-slate-200/70 bg-white px-6 py-10 text-center text-sm text-slate-500 shadow-sm">
            Carregando consolidação da turma...
          </p>
        ) : erroCarregamento ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-6 py-10 text-center text-sm text-red-700">
            <p>
              {mensagemErro(
                erroCarregamento,
                'Não foi possível carregar os dados da turma.',
              )}
            </p>
            <button
              type="button"
              onClick={() => void recarregar()}
              className="mt-3 cursor-pointer font-semibold underline"
            >
              Tentar novamente
            </button>
          </div>
        ) : turmaAtual === null ? (
          <p className="rounded-2xl border border-slate-200/70 bg-white px-6 py-10 text-center text-sm text-slate-500 shadow-sm">
            Nenhuma turma disponível para o seu perfil.
          </p>
        ) : linhas.length === 0 ? (
          <p className="rounded-2xl border border-slate-200/70 bg-white px-6 py-10 text-center text-sm text-slate-500 shadow-sm">
            Nenhum aluno encontrado nesta turma.
          </p>
        ) : (
          <>
            <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-[#16A34A]/20 bg-[#DCFCE7] p-6 shadow-sm">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#16A34A]">
                  APROVADOS
                </p>
                <p className="mt-2 font-display text-3xl font-bold text-[#16A34A]">
                  {contagem.aprovados}
                </p>
              </div>

              <div className="rounded-2xl border border-[#D97706]/20 bg-[#FEF3C7]/80 p-6 shadow-sm">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#D97706]">
                  EXAME FINAL
                </p>
                <p className="mt-2 font-display text-3xl font-bold text-[#D97706]">
                  {contagem.exame}
                </p>
              </div>

              <div className="rounded-2xl border border-[#DC2626]/20 bg-[#FEE2E2] p-6 shadow-sm">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#DC2626]">
                  REPROVADOS
                </p>
                <p className="mt-2 font-display text-3xl font-bold text-[#DC2626]">
                  {contagem.reprovados}
                </p>
              </div>

              <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  PENDENTES
                </p>
                <p className="mt-2 font-display text-3xl font-bold text-slate-500">
                  {contagem.pendentes}
                </p>
              </div>
            </section>

            <section className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-6 py-4">
                <h2 className="font-display text-base font-bold text-slate-900">
                  {estaFechada ? 'Consolidação Final' : 'Prévia da Consolidação'} —{' '}
                  {turmaAtual.nome} ({turmaAtual.codigo})
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {estaFechada
                    ? 'Valores gravados no fechamento da disciplina.'
                    : 'Valores calculados com as notas e faltas atuais. A consolidação definitiva é gravada ao fechar.'}
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/50 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      <th className="px-6 py-4">ALUNO</th>
                      <th className="px-4 py-4 text-center">
                        {estaFechada ? 'MÉDIA PRÉ-EXAME' : 'MÉDIA PARCIAL'}
                      </th>
                      <th className="px-4 py-4 text-center">EXAME</th>
                      <th className="px-4 py-4 text-center">MÉDIA FINAL</th>
                      <th className="px-4 py-4 text-center">FALTAS / LIMITE</th>
                      <th className="px-6 py-4 text-right">SITUAÇÃO</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100 text-sm">
                    {linhasFiltradas.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-6 py-10 text-center text-sm text-slate-400"
                        >
                          Nenhum aluno encontrado para "{busca}".
                        </td>
                      </tr>
                    ) : (
                      linhasFiltradas.map((linha) => (
                        <tr
                          key={linha.matriculaId}
                          className="transition-colors hover:bg-slate-50/60"
                        >
                          <td className="px-6 py-4">
                            <p className="text-sm font-bold text-slate-800">
                              {linha.nome}
                            </p>
                            <p className="mt-0.5 text-[11px] font-medium text-slate-400">
                              Matrícula: {linha.matriculaId}
                            </p>
                          </td>
                          <td className="px-4 py-4 text-center font-semibold text-slate-700">
                            {linha.mediaPrevia}
                          </td>
                          <td className="px-4 py-4 text-center font-semibold text-slate-700">
                            {linha.notaExame}
                          </td>
                          <td className="px-4 py-4 text-center">
                            <span className="inline-block rounded-lg border border-slate-200/80 bg-slate-50/70 px-3.5 py-1 text-xs font-bold text-slate-800">
                              {linha.mediaFinal}
                            </span>
                          </td>
                          <td className="px-4 py-4 text-center text-xs font-medium text-slate-500">
                            {linha.faltas}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <span
                              className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${classeSituacao(linha.situacao)}`}
                            >
                              {linha.situacao}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        <ModalFecharDisciplina
          isOpen={isModalOpen}
          nomeDisciplina={
            turmaAtual === null
              ? ''
              : `${turmaAtual.nome} (${turmaAtual.codigo})`
          }
          totalAlunos={linhas.length}
          avisos={avisosFechamento}
          erro={erroFechamento}
          onClose={() => {
            setIsModalOpen(false)
            setErroFechamento(null)
          }}
          onConfirmarFechamento={() => void confirmarFechamento()}
          isLoading={fechar.isPending}
        />
      </main>
    </div>
  )
}
