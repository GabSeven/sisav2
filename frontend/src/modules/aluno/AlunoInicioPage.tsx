import { Header } from '@/components/header'

type DisciplinaResumo = {
  id: number
  nome: string
  faltasAtuais: number
  limiteFaltas: number
  media: number
}

type SolicitacaoResumo = {
  id: number
  titulo: string
  data: string
  status: 'Deferida' | 'Em análise' | 'Indeferida'
}

type NotificacaoResumo = {
  id: number
  titulo: string
  descricao: string
  data: string
  lida: boolean
}

const ALUNO_MOCK = {
  nome: 'João Vitor',
  ra: '139617',
  curso: 'Ciência da Computação',
  serie: '3° Ano',
  turno: 'Integral',
  semestre: '2026/2',
}

const DISCIPLINAS_MOCK: DisciplinaResumo[] = [
  { id: 1, nome: 'Algoritmos em Grafos', faltasAtuais: 4, limiteFaltas: 17, media: 7.8 },
  { id: 2, nome: 'Construção de Software', faltasAtuais: 6, limiteFaltas: 17, media: 8.8 },
  { id: 3, nome: 'Compiladores', faltasAtuais: 2, limiteFaltas: 17, media: 7.5 },
  { id: 4, nome: 'Computação Gráfica', faltasAtuais: 0, limiteFaltas: 8, media: 10.0 },
]

const SOLICITACOES_MOCK: SolicitacaoResumo[] = [
  { id: 1, titulo: 'Atestado de Matrícula', data: '20/08/2026', status: 'Deferida' },
  { id: 2, titulo: 'Dispensa de Disciplina (UEM)', data: '10/08/2026', status: 'Em análise' },
  { id: 3, titulo: 'Atividade Domiciliar', data: '01/07/2026', status: 'Indeferida' },
]

const NOTIFICACOES_MOCK: NotificacaoResumo[] = [
  {
    id: 1,
    titulo: 'Nota lançada em Algoritmos em Grafos',
    descricao: 'A nota da Avaliação 2 (8.1) já está disponível no boletim.',
    data: '28/08/2026',
    lida: false,
  },
  {
    id: 2,
    titulo: 'Solicitação Deferida',
    descricao: 'Seu pedido de Atestado de Matrícula foi aprovado pela secretaria.',
    data: '20/08/2026',
    lida: true,
  },
]

const BADGE_STATUS: Record<SolicitacaoResumo['status'], string> = {
  Deferida: 'bg-[#DCFCE7] text-[#16A34A]',
  'Em análise': 'bg-[#FEF3C7] text-[#D97706]',
  Indeferida: 'bg-[#FEE2E2] text-[#DC2626]',
}

export function AlunoInicio() {
  const mediaGeral =
    DISCIPLINAS_MOCK.reduce((acc, d) => acc + d.media, 0) / DISCIPLINAS_MOCK.length
  const faltasTotais = DISCIPLINAS_MOCK.reduce((acc, d) => acc + d.faltasAtuais, 0)
  const solicitacoesEmAnalise = SOLICITACOES_MOCK.filter(
    (s) => s.status === 'Em análise',
  ).length
  const totalNaoLidas = NOTIFICACOES_MOCK.filter((n) => !n.lida).length

  return (
    <div className="min-h-screen bg-[#F1F5F9]">
      <Header
        titulo="Início"
        subtitulo="Bem-vindo ao SISAV 2 - Portal Acadêmico UEM"
        perfil="aluno"
      />

      <main className="space-y-6 px-8 py-6">
        {/* Banner de Boas-Vindas */}
        <section className="rounded-2xl bg-gradient-to-r from-[#1D4ED8] via-[#0077B3] to-[#0D9488] px-8 py-8 text-white shadow-sm">
          <p className="text-sm text-blue-100">Bem-vindo de volta!</p>
          <h2 className="mt-1.5 font-display text-3xl font-bold tracking-tight">
            {ALUNO_MOCK.nome}
          </h2>
          <p className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-blue-100 sm:text-sm">
            <span>RA: {ALUNO_MOCK.ra}</span>
            <span aria-hidden="true">·</span>
            <span>{ALUNO_MOCK.curso}</span>
            <span aria-hidden="true">·</span>
            <span>
              {ALUNO_MOCK.serie} · {ALUNO_MOCK.turno}
            </span>
          </p>
        </section>

        {/* Cards de Indicadores (KPIs) */}
        <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Média Geral</p>
            <p className="mt-2 font-display text-3xl font-bold text-[#1D4ED8]">
              {mediaGeral.toFixed(1)}
            </p>
            <p className="mt-1 text-xs text-slate-400">{ALUNO_MOCK.semestre}</p>
          </div>

          <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Faltas Totais</p>
            <p className="mt-2 font-display text-3xl font-bold text-[#D97706]">
              {faltasTotais}
            </p>
            <p className="mt-1 text-xs text-slate-400">neste semestre</p>
          </div>

          <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Solicitações</p>
            <p className="mt-2 font-display text-3xl font-bold text-[#D97706]">
              {solicitacoesEmAnalise}
            </p>
            <p className="mt-1 text-xs text-slate-400">em análise</p>
          </div>

          <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Notificações</p>
            <p className="mt-2 font-display text-3xl font-bold text-[#0D9488]">
              {totalNaoLidas}
            </p>
            <p className="mt-1 text-xs text-slate-400">não lidas</p>
          </div>
        </section>

        {/* Seção Inferior: Disciplinas (esquerda) e Solicitações + Notificações (direita) */}
        <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
          {/* Card: Disciplinas */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-6 py-4">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Disciplinas - {ALUNO_MOCK.semestre}
              </h3>
            </div>

            <ul className="divide-y divide-slate-100">
              {DISCIPLINAS_MOCK.map((disciplina) => {
                const percentualFaltas = Math.min(
                  100,
                  Math.round((disciplina.faltasAtuais / disciplina.limiteFaltas) * 100),
                )

                return (
                  <li
                    key={disciplina.id}
                    className="flex items-center justify-between gap-4 px-6 py-4.5 transition-colors hover:bg-slate-50/70"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-slate-800">
                        {disciplina.nome}
                      </p>
                      <div className="mt-2 flex items-center gap-3">
                        <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all"
                            style={{ width: `${percentualFaltas}%` }}
                          />
                        </div>
                        <span className="text-xs text-slate-400">
                          {disciplina.faltasAtuais}/{disciplina.limiteFaltas} faltas
                        </span>
                      </div>
                    </div>

                    <div className="text-right">
                      <p className="font-display text-lg font-semibold text-emerald-600">
                        {disciplina.media.toFixed(1)}
                      </p>
                      <p className="text-[11px] font-medium text-slate-400">média</p>
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>

          {/* Coluna Direita */}
          <div className="space-y-6">
            {/* Card: Minhas Solicitações */}
            <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-6 py-4">
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Minhas Solicitações
                </h3>
              </div>

              <ul className="divide-y divide-slate-100">
                {SOLICITACOES_MOCK.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-4 px-6 py-4.5 transition-colors hover:bg-slate-50/70"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-800">{item.titulo}</p>
                      <p className="mt-1 text-xs text-slate-400">{item.data}</p>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${BADGE_STATUS[item.status]}`}
                    >
                      {item.status}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Card: Notificações Recentes */}
            <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-6 py-4">
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Notificações Recentes
                </h3>
              </div>

              <ul className="divide-y divide-slate-100">
                {NOTIFICACOES_MOCK.map((item) => (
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
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}