import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'

import { Header } from '@/components/header'
import { listarHorarioAluno } from './api'

const DIAS = [
  ['segunda', 'Segunda'],
  ['terca', 'Terça'],
  ['quarta', 'Quarta'],
  ['quinta', 'Quinta'],
  ['sexta', 'Sexta'],
  ['sabado', 'Sábado'],
] as const

export function AlunoHorarioPage() {
  const atual = new Date()
  const [ano, setAno] = useState(String(atual.getFullYear()))
  const [semestre, setSemestre] = useState(String(atual.getMonth() < 6 ? 1 : 2))
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ['horario-aluno', ano, semestre],
    queryFn: () => listarHorarioAluno(Number(ano), Number(semestre)),
  })

  return (
    <div className="min-h-screen bg-[#F1F5F9]">
      <Header titulo="Horário de Aulas" subtitulo="Grade horária do semestre" perfil="aluno" />
      <main className="px-8 py-6">
        <div className="mb-5 flex gap-3">
          <select value={ano} onChange={(event) => setAno(event.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
            {[atual.getFullYear() - 1, atual.getFullYear(), atual.getFullYear() + 1].map((item) => <option key={item}>{item}</option>)}
          </select>
          <select value={semestre} onChange={(event) => setSemestre(event.target.value)} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm">
            <option value="1">1º semestre</option>
            <option value="2">2º semestre</option>
          </select>
        </div>
        {isPending ? (
          <p className="text-sm text-slate-500">Carregando horário...</p>
        ) : error || !data ? (
          <div className="text-sm text-red-600">Não foi possível carregar o horário.
            <button type="button" className="ml-2 underline" onClick={() => void refetch()}>Tentar novamente</button>
          </div>
        ) : data.aulas.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-400">Nenhuma aula neste período.</div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {DIAS.map(([codigo, nome]) => {
              const aulas = data.aulas.filter((aula) => aula.dia_semana === codigo)
              if (aulas.length === 0) return null
              return (
                <section key={codigo} className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-sm">
                  <h2 className="border-b border-slate-100 pb-3 font-display font-bold text-slate-900">{nome}</h2>
                  <div className="mt-3 space-y-3">
                    {aulas.map((aula) => (
                      <article key={aula.id_turma} className="rounded-xl border-l-4 border-blue-600 bg-slate-50 p-3">
                        <p className="text-sm font-bold text-slate-800">{aula.nome_disciplina}</p>
                        <p className="mt-1 text-xs text-slate-500">{aula.codigo_turma} · Sala {aula.sala}</p>
                        <p className="mt-1 text-xs font-semibold text-blue-700">{aula.horario_inicio} - {aula.horario_fim}</p>
                      </article>
                    ))}
                  </div>
                </section>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}
