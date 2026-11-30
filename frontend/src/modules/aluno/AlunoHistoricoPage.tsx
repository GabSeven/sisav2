import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Download } from 'lucide-react'

import { Header } from '@/components/header'
import { listarHistoricoAluno } from './api'

export function AlunoHistoricoPage() {
  const [busca, setBusca] = useState('')
  const [anoSelecionado, setAnoSelecionado] = useState<number | null>(null)
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ['historico-aluno'],
    queryFn: listarHistoricoAluno,
  })

  function baixarHistorico() {
    if (!data) return
    const linhas = [['Ano', 'Semestre', 'Disciplina', 'Código', 'Carga horária', 'Média', 'Situação']]
    for (const ano of data.anos) {
      for (const disciplina of ano.disciplinas) {
        linhas.push([String(disciplina.ano_letivo), disciplina.semestre, disciplina.disciplina, disciplina.codigo_turma, String(disciplina.carga_horaria), String(disciplina.media_final).replace('.', ','), disciplina.situacao])
      }
    }
    const csv = linhas.map((linha) => linha.map((valor) => `"${valor.replaceAll('"', '""')}"`).join(';')).join('\n')
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'historico-escolar.csv'
    link.click()
    URL.revokeObjectURL(url)
  }

  const anos = data?.anos ?? []
  const anosExibidos = anos.filter((ano) => anoSelecionado === null || ano.ano === anoSelecionado)
  const termo = busca.trim().toLowerCase()

  return (
    <div className="min-h-screen bg-[#F1F5F9]">
      <Header titulo="Histórico Escolar" subtitulo="Notas e faltas das disciplinas cursadas" perfil="aluno" busca={busca} onBuscaChange={setBusca} />
      <main className="space-y-5 px-8 py-6">
        {isPending ? (
          <p className="text-sm text-slate-500">Carregando histórico...</p>
        ) : error || !data ? (
          <div className="text-sm text-red-600">Não foi possível carregar o histórico.
            <button type="button" className="ml-2 underline" onClick={() => void refetch()}>Tentar novamente</button>
          </div>
        ) : (
          <>
            <section className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200/70 bg-white p-5"><p className="text-xs text-slate-400">MÉDIA GLOBAL</p><p className="mt-2 text-3xl font-bold text-emerald-600">{data.media_global?.toFixed(1) ?? '-'}</p></div>
              <div className="rounded-2xl border border-slate-200/70 bg-white p-5"><p className="text-xs text-slate-400">DISCIPLINAS</p><p className="mt-2 text-3xl font-bold text-blue-700">{data.total_disciplinas}</p></div>
              <button type="button" onClick={baixarHistorico} className="flex items-center justify-center gap-2 rounded-2xl border border-slate-200/70 bg-white p-5 text-sm font-semibold text-slate-700 shadow-sm"><Download className="h-4 w-4" /> Baixar CSV</button>
            </section>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setAnoSelecionado(null)} className={`rounded-lg px-3 py-2 text-sm ${anoSelecionado === null ? 'bg-blue-700 text-white' : 'bg-white text-slate-600'}`}>Todos</button>
              {anos.map((ano) => <button type="button" key={ano.ano} onClick={() => setAnoSelecionado(ano.ano)} className={`rounded-lg px-3 py-2 text-sm ${anoSelecionado === ano.ano ? 'bg-blue-700 text-white' : 'bg-white text-slate-600'}`}>{ano.ano}</button>)}
            </div>
            {anosExibidos.map((ano) => {
              const disciplinas = ano.disciplinas.filter((item) => `${item.disciplina} ${item.codigo_turma} ${item.situacao}`.toLowerCase().includes(termo))
              if (disciplinas.length === 0) return null
              return (
                <section key={ano.ano} className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
                  <h2 className="border-b border-slate-100 px-6 py-4 font-display text-base font-bold text-slate-900">{ano.ano}</h2>
                  <div className="divide-y divide-slate-100">
                    {disciplinas.map((item) => (
                      <article key={item.turma_id} className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
                        <div><p className="text-sm font-bold text-slate-800">{item.disciplina}</p><p className="mt-1 text-xs text-slate-400">{item.codigo_turma} · {item.semestre}º semestre · {item.carga_horaria}h</p></div>
                        <div className="text-right"><p className="text-lg font-bold text-slate-700">{item.media_final.toFixed(1)}</p><p className="text-xs text-slate-500">{item.situacao}</p></div>
                      </article>
                    ))}
                  </div>
                </section>
              )
            })}
          </>
        )}
      </main>
    </div>
  )
}
