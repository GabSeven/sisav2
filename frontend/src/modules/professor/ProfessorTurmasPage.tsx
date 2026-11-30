import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'

import { Header } from '@/components/header'
import { agruparTurmas, listarAlunosTurma, listarTurmasProfessor } from './api'

export function ProfessorTurmasPage() {
  const [busca, setBusca] = useState('')
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ['turmas-professor'],
    queryFn: listarTurmasProfessor,
  })

  const turmas = data ? agruparTurmas(data.aulas) : []
  const termo = busca.trim().toLowerCase()
  const filtradas = turmas.filter((turma) =>
    `${turma.nome} ${turma.codigo} ${turma.sala} ${turma.dia}`
      .toLowerCase()
      .includes(termo),
  )

  return (
    <div className="min-h-screen bg-[#F1F5F9]">
      <Header
        titulo="Minhas Turmas"
        subtitulo="Turmas atribuídas no semestre"
        perfil="professor"
        busca={busca}
        onBuscaChange={setBusca}
      />
      <main className="px-8 py-6">
        {isPending ? (
          <p className="text-sm text-slate-500">Carregando turmas...</p>
        ) : error || !data ? (
          <div className="text-sm text-red-600">
            Não foi possível carregar suas turmas.
            <button className="ml-2 underline" type="button" onClick={() => void refetch()}>
              Tentar novamente
            </button>
          </div>
        ) : filtradas.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-400">
            Nenhuma turma encontrada.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {filtradas.map((turma) => (
              <TurmaCard key={turma.id} turma={turma} />
            ))}
          </div>
        )}
      </main>
    </div>
  )
}

function TurmaCard({ turma }: { turma: ReturnType<typeof agruparTurmas>[number] }) {
  const { data, isPending } = useQuery({
    queryKey: ['alunos-turma', turma.id],
    queryFn: () => listarAlunosTurma(turma.id),
  })

  return (
    <article className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-blue-700">{turma.codigo}</p>
          <h2 className="mt-1 font-display text-lg font-bold text-slate-900">{turma.nome}</h2>
        </div>
        <span className="rounded-lg bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
          {isPending ? '...' : `${data?.alunos.length ?? 0} alunos`}
        </span>
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-xs text-slate-400">Dia</dt>
          <dd className="mt-1 font-medium text-slate-700">{turma.dia}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-400">Horário</dt>
          <dd className="mt-1 font-medium text-slate-700">{turma.horario}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-xs text-slate-400">Sala</dt>
          <dd className="mt-1 font-medium text-slate-700">{turma.sala || 'Não informada'}</dd>
        </div>
      </dl>
    </article>
  )
}
