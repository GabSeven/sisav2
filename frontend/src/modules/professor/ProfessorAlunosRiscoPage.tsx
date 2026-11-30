import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'

import { Header } from '@/components/header'
import { listarAlunosRisco, listarTurmasProfessor } from './api'

export function ProfessorAlunosRiscoPage() {
  const [turmaId, setTurmaId] = useState<number | null>(null)
  const [busca, setBusca] = useState('')
  const [somenteRisco, setSomenteRisco] = useState(true)
  const { data: grade } = useQuery({
    queryKey: ['turmas-professor'],
    queryFn: listarTurmasProfessor,
  })

  useEffect(() => {
    if (turmaId === null && grade?.aulas.length) {
      setTurmaId(grade.aulas[0].id_turma)
    }
  }, [grade, turmaId])

  const { data, isPending, error, refetch } = useQuery({
    queryKey: ['alunos-risco', turmaId, somenteRisco],
    queryFn: () => listarAlunosRisco(turmaId as number, somenteRisco),
    enabled: turmaId !== null,
  })

  const termo = busca.trim().toLowerCase()
  const alunos = (data?.alunos ?? []).filter((aluno) =>
    aluno.nome.toLowerCase().includes(termo),
  )

  function baixarCsv() {
    if (!data) return
    const linhas = [['Aluno', 'Média parcial', 'Faltas', 'Limite', 'Situação']]
    for (const aluno of data.alunos) {
      linhas.push([
        aluno.nome,
        aluno.media_parcial?.toFixed(1).replace('.', ',') ?? '-',
        String(aluno.total_faltas),
        String(aluno.limite_faltas),
        aluno.situacao,
      ])
    }
    const csv = linhas
      .map((linha) => linha.map((valor) => `"${valor.replaceAll('"', '""')}"`).join(';'))
      .join('\n')
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = `alunos-risco-turma-${turmaId}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="min-h-screen bg-[#F1F5F9]">
      <Header
        titulo="Alunos em Risco"
        subtitulo="Exames e reprovação por nota ou falta"
        perfil="professor"
        busca={busca}
        onBuscaChange={setBusca}
      />
      <main className="space-y-5 px-8 py-6">
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={turmaId ?? ''}
            onChange={(event) => setTurmaId(Number(event.target.value))}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm"
          >
            <option value="">Selecione a turma</option>
            {(grade?.aulas ?? []).map((turma) => (
              <option key={turma.id_turma} value={turma.id_turma}>
                {turma.codigo_turma} - {turma.nome_disciplina}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input type="checkbox" checked={somenteRisco} onChange={(event) => setSomenteRisco(event.target.checked)} />
            Somente em risco
          </label>
          {data && (
            <button type="button" onClick={baixarCsv} className="ml-auto rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700">
              Baixar CSV
            </button>
          )}
        </div>

        {isPending ? (
          <p className="text-sm text-slate-500">Carregando alunos...</p>
        ) : error || !data ? (
          <div className="text-sm text-red-600">Não foi possível carregar os alunos.
            <button type="button" className="ml-2 underline" onClick={() => void refetch()}>Tentar novamente</button>
          </div>
        ) : (
          <>
            <section className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200/70 bg-white p-5"><p className="text-xs text-slate-400">TOTAL</p><p className="mt-2 text-3xl font-bold text-blue-700">{data.total_alunos}</p></div>
              <div className="rounded-2xl border border-slate-200/70 bg-white p-5"><p className="text-xs text-slate-400">EM EXAME</p><p className="mt-2 text-3xl font-bold text-amber-600">{data.em_exame}</p></div>
              <div className="rounded-2xl border border-slate-200/70 bg-white p-5"><p className="text-xs text-slate-400">REPROVADOS POR FALTA</p><p className="mt-2 text-3xl font-bold text-red-600">{data.reprovados_por_falta}</p></div>
            </section>
            <section className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
              {alunos.length === 0 ? (
                <p className="p-8 text-center text-sm text-slate-400">Nenhum aluno encontrado.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {alunos.map((aluno) => (
                    <article key={aluno.matricula_id} className="grid grid-cols-1 gap-3 px-6 py-4 sm:grid-cols-[1fr_120px_120px_170px] sm:items-center">
                      <p className="text-sm font-bold text-slate-800">{aluno.nome}</p>
                      <p className="text-sm text-slate-600">Média: <strong>{aluno.media_parcial?.toFixed(1) ?? '-'}</strong></p>
                      <p className="text-sm text-slate-600">Faltas: <strong>{aluno.total_faltas}/{aluno.limite_faltas}</strong></p>
                      <span className={`justify-self-start rounded-md px-2 py-1 text-xs font-semibold ${aluno.situacao === 'Reprovado por falta' || aluno.situacao === 'Reprovado' ? 'bg-red-100 text-red-700' : aluno.situacao === 'Em exame' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>{aluno.situacao}</span>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  )
}
