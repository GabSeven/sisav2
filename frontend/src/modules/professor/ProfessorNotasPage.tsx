import { useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'

import { Header } from '@/components/header'
import { apiFetch } from '@/lib/api'

type Turma = {
  id_turma: number
  codigo_turma: string
  nome_disciplina: string
}

type Grade = {
  semestre: string
  aulas: Turma[]
}

type Aluno = {
  matricula_id: number
  aluno_id: number
  nome: string
  nome_de_usuario: string
}

type Avaliacao = {
  id: number
  codigo: string
  nome: string
  tipo: 'criterio' | 'avaliacao' | 'exame'
  peso: number
  pai_id: number | null
}

type NotasTurma = {
  turma_id: number
  notas: { avaliacao_id: number; matricula_id: number; valor: number }[]
}

type ValoresNotas = Record<string, string>

function chave(avaliacaoId: number, matriculaId: number) {
  return `${avaliacaoId}:${matriculaId}`
}

export function ProfessorNotas() {
  const queryClient = useQueryClient()
  const [turmaId, setTurmaId] = useState<number | null>(null)
  const [valores, setValores] = useState<ValoresNotas>({})
  const [salvando, setSalvando] = useState(false)
  const [mensagem, setMensagem] = useState<string | null>(null)

  const { data: grade } = useQuery({
    queryKey: ['turmas-professor'],
    queryFn: () => apiFetch<Grade>('/academico/professores/me/turmas'),
  })

  useEffect(() => {
    if (turmaId === null && grade?.aulas.length) {
      setTurmaId(grade.aulas[0].id_turma)
    }
  }, [grade, turmaId])

  const { data: alunos } = useQuery({
    queryKey: ['alunos-turma', turmaId],
    queryFn: () =>
      apiFetch<{ turma_id: number; alunos: Aluno[] }>(
        `/avaliacao-frequencia/turmas/${turmaId}/alunos`,
      ),
    enabled: turmaId !== null,
  })

  const { data: avaliacoes } = useQuery({
    queryKey: ['avaliacoes-turma', turmaId],
    queryFn: () =>
      apiFetch<Avaliacao[]>(`/avaliacao-frequencia/turmas/${turmaId}/avaliacoes`),
    enabled: turmaId !== null,
  })

  const { data: notas } = useQuery({
    queryKey: ['notas-turma', turmaId],
    queryFn: () =>
      apiFetch<NotasTurma>(`/avaliacao-frequencia/turmas/${turmaId}/notas`),
    enabled: turmaId !== null,
  })

  useEffect(() => {
    if (!notas) return
    const proximos: ValoresNotas = {}
    for (const nota of notas.notas) {
      proximos[chave(nota.avaliacao_id, nota.matricula_id)] = String(nota.valor)
    }
    setValores(proximos)
    setMensagem(null)
  }, [notas])

  const folhas = useMemo(
    () => (avaliacoes ?? []).filter((item) => item.tipo === 'avaliacao'),
    [avaliacoes],
  )

  function calcularMedia(matriculaId: number): number | null {
    let soma = 0
    let totalPesos = 0
    for (const criterio of avaliacoes ?? []) {
      if (criterio.tipo !== 'criterio') continue
      const itens = (avaliacoes ?? [])
        .filter((item) => item.tipo === 'avaliacao' && item.pai_id === criterio.id)
        .map((item) => ({
          valor: Number(valores[chave(item.id, matriculaId)]),
          peso: item.peso,
        }))
        .filter((item) => item.valor >= 0 && item.valor <= 10)
      if (itens.length === 0) continue
      const pesoFolhas = itens.reduce((acc, item) => acc + item.peso, 0)
      if (pesoFolhas <= 0) continue
      const mediaFolhas =
        itens.reduce((acc, item) => acc + item.valor * item.peso, 0) / pesoFolhas
      soma += criterio.peso * mediaFolhas
      totalPesos += criterio.peso
    }
    return totalPesos > 0 ? soma / totalPesos : null
  }

  async function salvar() {
    if (turmaId === null) return
    setSalvando(true)
    setMensagem(null)
    try {
      for (const folha of folhas) {
        const registros = (alunos?.alunos ?? [])
          .map((aluno) => ({
            matricula_id: aluno.matricula_id,
            valor: Number(valores[chave(folha.id, aluno.matricula_id)]),
          }))
          .filter((item) => item.valor >= 0 && item.valor <= 10)
        if (registros.length === 0) continue
        await apiFetch(`/avaliacao-frequencia/turmas/${turmaId}/notas`, {
          method: 'PUT',
          body: JSON.stringify({ avaliacao_id: folha.id, registros }),
        })
      }
      await queryClient.invalidateQueries({ queryKey: ['notas-turma', turmaId] })
      setMensagem('Notas salvas.')
    } catch {
      setMensagem('Não foi possível salvar as notas.')
    } finally {
      setSalvando(false)
    }
  }

  const turmaSelecionada = grade?.aulas.find((item) => item.id_turma === turmaId)

  return (
    <div className="min-h-screen bg-[#F1F5F9]">
      <Header titulo="Lançar Notas" perfil="professor" notificacoes={[]} />

      <main className="space-y-6 px-8 py-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">Planilha de notas</h2>
            <p className="mt-1 text-sm text-slate-500">
              A média parcial é recalculada imediatamente ao editar as notas.
            </p>
          </div>
          <select
            value={turmaId ?? ''}
            onChange={(event) => setTurmaId(Number(event.target.value))}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm text-slate-700"
          >
            <option value="">Selecione a turma</option>
            {(grade?.aulas ?? []).map((turma) => (
              <option key={turma.id_turma} value={turma.id_turma}>
                {turma.codigo_turma} — {turma.nome_disciplina}
              </option>
            ))}
          </select>
        </div>

        {turmaId === null ? (
          <p className="text-sm text-slate-500">Selecione uma turma para começar.</p>
        ) : !alunos || !avaliacoes || !notas ? (
          <p className="text-sm text-slate-500">Carregando planilha...</p>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-200/70 bg-white shadow-sm">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-5 py-3 text-left font-semibold">Aluno</th>
                  {folhas.map((folha) => (
                    <th key={folha.id} className="px-3 py-3 text-center font-semibold">
                      {folha.nome}
                    </th>
                  ))}
                  <th className="px-5 py-3 text-center font-semibold">Média parcial</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(alunos.alunos ?? []).map((aluno) => {
                  const media = calcularMedia(aluno.matricula_id)
                  return (
                    <tr key={aluno.matricula_id}>
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-800">{aluno.nome}</p>
                        <p className="text-xs text-slate-400">{aluno.nome_de_usuario}</p>
                      </td>
                      {folhas.map((folha) => {
                        const chaveNota = chave(folha.id, aluno.matricula_id)
                        return (
                          <td key={folha.id} className="px-3 py-3 text-center">
                            <input
                              type="number"
                              min={0}
                              max={10}
                              step={0.1}
                              value={valores[chaveNota] ?? ''}
                              onChange={(event) =>
                                setValores((anterior) => ({
                                  ...anterior,
                                  [chaveNota]: event.target.value,
                                }))
                              }
                              className="w-20 rounded-lg border border-slate-200 px-2 py-1.5 text-center"
                              aria-label={`Nota de ${aluno.nome} em ${folha.nome}`}
                            />
                          </td>
                        )
                      })}
                      <td className="px-5 py-3 text-center font-semibold text-emerald-600">
                        {media === null ? '-' : media.toFixed(1)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={salvar}
            disabled={turmaId === null || salvando}
            className="rounded-xl bg-[#1D4ED8] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {salvando ? 'Salvando...' : 'Salvar notas'}
          </button>
          {mensagem && <span className="text-sm text-slate-600">{mensagem}</span>}
          {turmaSelecionada && (
            <span className="text-xs text-slate-400">
              {turmaSelecionada.codigo_turma} · {grade?.semestre}
            </span>
          )}
        </div>
      </main>
    </div>
  )
}
