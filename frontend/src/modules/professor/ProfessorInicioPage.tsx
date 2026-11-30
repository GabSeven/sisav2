import { useState } from 'react'
import { AvisoPrototipo } from '@/components/AvisoPrototipo'
import { Header } from '@/components/header'

interface TurmaProfessor {
  id: string
  nome: string
  codigo: string
  serie: string
  turno: string
  campus: string
  totalAlunos: number
}

interface NotificacaoResumo {
  id: number
  titulo: string
  descricao: string
  data: string
  lida: boolean
}

const PROFESSOR_MOCK = {
  nome: 'Renato Balancieri',
  codigo: 'P-1234',
  departamento: 'Departamento de Informática',
  semestre: '2026/2',
}

const TURMAS_PROFESSOR_MOCK: TurmaProfessor[] = [
  {
    id: '1',
    nome: 'Construção de Software',
    codigo: '9793/01',
    serie: '3º Ano',
    turno: 'Matutino',
    campus: 'Sede',
    totalAlunos: 32,
  },
  {
    id: '2',
    nome: 'Construção de Software 2',
    codigo: '9793/02',
    serie: '4º Ano',
    turno: 'Noturno',
    campus: 'Sede',
    totalAlunos: 28,
  },
  {
    id: '3',
    nome: 'Construção de Software 3',
    codigo: '9793/03',
    serie: '4º Ano',
    turno: 'Matutino',
    campus: 'Sede',
    totalAlunos: 18,
  },
]

const NOTIFICACOES_MOCK: NotificacaoResumo[] = [
  {
    id: 1,
    titulo: 'Pendência de lançamento de nota',
    descricao:
      'A Avaliação 2 da turma Construção de Software (9793/01) possui 1 aluno pendente.',
    data: '28/10/2026',
    lida: false,
  },
  {
    id: 2,
    titulo: 'Prazo de fechamento de diário',
    descricao:
      'O encerramento das notas de Construção de Software 2 vence em 3 dias.',
    data: '25/10/2026',
    lida: false,
  },
  {
    id: 3,
    titulo: 'Chamada registrada com sucesso',
    descricao:
      'A frequência da turma Construção de Software (9793/01) foi salva no sistema.',
    data: '20/08/2026',
    lida: true,
  },
  {
    id: 4,
    titulo: 'Solicitação de atividade domiciliar',
    descricao:
      'Um novo afastamento foi deferido para aluno da turma Construção de Software.',
    data: '15/08/2026',
    lida: true,
  },
]

export function ProfessorInicioPage() {
  const [busca, setBusca] = useState('')

  const totalTurmas = TURMAS_PROFESSOR_MOCK.length
  const totalAlunos = TURMAS_PROFESSOR_MOCK.reduce(
    (acc, turma) => acc + turma.totalAlunos,
    0,
  )
  const totalNaoLidas = NOTIFICACOES_MOCK.filter((n) => !n.lida).length

  const termo = busca.trim().toLowerCase()
  const turmasFiltradas =
    termo === ''
      ? TURMAS_PROFESSOR_MOCK
      : TURMAS_PROFESSOR_MOCK.filter(
          (t) =>
            t.nome.toLowerCase().includes(termo) ||
            t.codigo.toLowerCase().includes(termo) ||
            t.turno.toLowerCase().includes(termo),
        )

  const notificacoesFiltradas =
    termo === ''
      ? NOTIFICACOES_MOCK
      : NOTIFICACOES_MOCK.filter(
          (n) =>
            n.titulo.toLowerCase().includes(termo) ||
            n.descricao.toLowerCase().includes(termo),
        )

  return (
    <div className="min-h-screen bg-[#F1F5F9]">
      <Header
        titulo="Início"
        subtitulo="Bem-vindo ao SISAV 2 - Área do Professor"
        perfil="professor"
        busca={busca}
        onBuscaChange={setBusca}
      />

      <main className="space-y-6 px-8 py-6">
        <AvisoPrototipo descricao="As turmas, métricas e notificações são de demonstração." />

        {/* Banner Escuro de Boas-Vindas */}
        <section className="rounded-2xl bg-[#0F172A] px-8 py-7 text-white shadow-sm">
          <p className="text-xs font-medium text-slate-400">
            Bem-vindo, professor!
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-white">
            {PROFESSOR_MOCK.nome}
          </h2>
          <p className="mt-2 text-xs font-medium text-slate-400">
            {PROFESSOR_MOCK.departamento}
          </p>
        </section>

        {/* Cards de Métricas (KPIs) */}
        <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">
              Turmas Ativas
            </p>
            <p className="mt-2 font-display text-3xl font-bold text-[#1D4ED8]">
              {totalTurmas}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">
              Total de Alunos
            </p>
            <p className="mt-2 font-display text-3xl font-bold text-[#0D9488]">
              {totalAlunos}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Notificações</p>
            <p className="mt-2 font-display text-3xl font-bold text-[#D97706]">
              {totalNaoLidas}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Semestre</p>
            <p className="mt-2 font-display text-3xl font-bold text-slate-600">
              {PROFESSOR_MOCK.semestre}
            </p>
          </div>
        </section>

        {/* Card: Minhas Turmas */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-6 py-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Minhas Turmas — {PROFESSOR_MOCK.semestre}
            </h3>
          </div>

          {turmasFiltradas.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-slate-400">
              Nenhuma turma encontrada para "{busca}".
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {turmasFiltradas.map((turma) => (
                <li
                  key={turma.id}
                  className="flex items-center justify-between gap-4 px-6 py-4.5 transition-colors hover:bg-slate-50/70"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h4 className="text-sm font-semibold text-slate-800">
                        {turma.nome}
                      </h4>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">
                        {turma.codigo}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">
                      {turma.serie} · {turma.turno} · {turma.campus}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="font-display text-lg font-semibold text-slate-800">
                      {turma.totalAlunos}
                    </p>
                    <p className="text-[11px] font-medium text-slate-400">
                      alunos
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Card: Notificações */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-6 py-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Notificações
            </h3>
          </div>

          {notificacoesFiltradas.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-slate-400">
              Nenhuma notificação encontrada para "{busca}".
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {notificacoesFiltradas.map((item) => (
                <li
                  key={item.id}
                  className={`flex items-start gap-3.5 px-6 py-4.5 ${
                    item.lida ? 'bg-white' : 'bg-blue-50/40'
                  }`}
                >
                  <span
                    className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                      item.lida ? 'bg-slate-300' : 'bg-[#1D4ED8]'
                    }`}
                  />

                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm ${
                        item.lida
                          ? 'font-semibold text-slate-700'
                          : 'font-semibold text-slate-900'
                      }`}
                    >
                      {item.titulo}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {item.descricao}
                    </p>
                    <p className="mt-1 text-[11px] font-medium text-slate-400">
                      {item.data}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  )
}