import { useQuery, useQueryClient } from '@tanstack/react-query'

import { Header, type NotificacaoItem } from '@/components/header'
import { apiFetch } from '@/lib/api'

type PainelAluno = {
  perfil: {
    nome: string
    matricula: string
    curso: string | null
    serie: string | null
    turno: string | null
  }
  semestre: string
  resumo: {
    media_geral: number | null
    faltas_totais: number
    solicitacoes_em_analise: number
    notificacoes_nao_lidas: number
  }
  disciplinas: {
    id: number
    nome: string
    faltas_atuais: number
    limite_faltas: number
    media: number | null
  }[]
  solicitacoes: {
    id: number
    titulo: string
    data: string
    status: 'Deferida' | 'Em análise' | 'Indeferida'
  }[]
  notificacoes: {
    id: number
    titulo: string
    descricao: string
    data: string
    lida: boolean
    tipo: 'frequencia' | 'aviso'
  }[]
}

const BADGE_STATUS: Record<PainelAluno['solicitacoes'][number]['status'], string> = {
  Deferida: 'bg-[#DCFCE7] text-[#16A34A]',
  'Em análise': 'bg-[#FEF3C7] text-[#D97706]',
  Indeferida: 'bg-[#FEE2E2] text-[#DC2626]',
}

export function AlunoInicio() {
  const queryClient = useQueryClient()
  const { data: painel, isPending, error } = useQuery({
    queryKey: ['painel-aluno'],
    queryFn: () => apiFetch<PainelAluno>('/alunos/me?limite=5'),
  })

  async function marcarComoLida(id: number) {
    await apiFetch('/notificacoes/marcar-lidas', {
      method: 'PATCH',
      body: JSON.stringify({ notificacao_ids: [id] }),
    })
    await queryClient.invalidateQueries({ queryKey: ['painel-aluno'] })
  }

  async function marcarTodasComoLidas() {
    await apiFetch('/notificacoes/marcar-lidas', { method: 'PATCH' })
    await queryClient.invalidateQueries({ queryKey: ['painel-aluno'] })
  }

  if (isPending) {
    return <p className="px-8 py-10 text-sm text-slate-500">Carregando painel...</p>
  }

  if (error || !painel) {
    return (
      <p className="px-8 py-10 text-sm text-red-600">
        Não foi possível carregar o painel. Tente novamente mais tarde.
      </p>
    )
  }

  const notificacoes: NotificacaoItem[] = painel.notificacoes.map((item) => ({
    id: item.id,
    titulo: item.titulo,
    descricao: item.descricao,
    data: item.data,
    lida: item.lida,
    tipo: item.tipo,
  }))

  return (
    <div className="min-h-screen bg-[#F1F5F9]">
      <Header
        titulo="Início"
        subtitulo="Bem-vindo ao SISAV 2 - Portal Acadêmico UEM"
        perfil="aluno"
        notificacoes={notificacoes}
        onMarcarComoLida={marcarComoLida}
        onMarcarTodasComoLidas={marcarTodasComoLidas}
      />

      <main className="space-y-6 px-8 py-6">
        <section className="rounded-2xl bg-gradient-to-r from-[#1D4ED8] via-[#0077B3] to-[#0D9488] px-8 py-8 text-white shadow-sm">
          <p className="text-sm text-blue-100">Bem-vindo de volta!</p>
          <h2 className="mt-1.5 font-display text-3xl font-bold tracking-tight">
            {painel.perfil.nome}
          </h2>
          <p className="mt-3.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-blue-100 sm:text-sm">
            <span>RA: {painel.perfil.matricula}</span>
            {painel.perfil.curso && <span aria-hidden="true">·</span>}
            {painel.perfil.curso && <span>{painel.perfil.curso}</span>}
            {(painel.perfil.serie || painel.perfil.turno) && (
              <span aria-hidden="true">·</span>
            )}
            {painel.perfil.serie && <span>{painel.perfil.serie}</span>}
            {painel.perfil.turno && <span>{painel.perfil.turno}</span>}
          </p>
        </section>

        <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Média Geral</p>
            <p className="mt-2 font-display text-3xl font-bold text-[#1D4ED8]">
              {painel.resumo.media_geral === null
                ? '-'
                : painel.resumo.media_geral.toFixed(1)}
            </p>
            <p className="mt-1 text-xs text-slate-400">{painel.semestre}</p>
          </div>

          <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Faltas Totais</p>
            <p className="mt-2 font-display text-3xl font-bold text-[#D97706]">
              {painel.resumo.faltas_totais}
            </p>
            <p className="mt-1 text-xs text-slate-400">neste semestre</p>
          </div>

          <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Solicitações</p>
            <p className="mt-2 font-display text-3xl font-bold text-[#D97706]">
              {painel.resumo.solicitacoes_em_analise}
            </p>
            <p className="mt-1 text-xs text-slate-400">em análise</p>
          </div>

          <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Notificações</p>
            <p className="mt-2 font-display text-3xl font-bold text-[#0D9488]">
              {painel.resumo.notificacoes_nao_lidas}
            </p>
            <p className="mt-1 text-xs text-slate-400">não lidas</p>
          </div>
        </section>

        <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
          <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-6 py-4">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Disciplinas - {painel.semestre}
              </h3>
            </div>

            {painel.disciplinas.length === 0 ? (
              <p className="px-6 py-6 text-sm text-slate-400">
                Nenhuma disciplina neste semestre.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {painel.disciplinas.map((disciplina) => {
                  const percentualFaltas =
                    disciplina.limite_faltas > 0
                      ? Math.min(
                          100,
                          Math.round(
                            (disciplina.faltas_atuais / disciplina.limite_faltas) * 100,
                          ),
                        )
                      : 0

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
                            {disciplina.faltas_atuais}/{disciplina.limite_faltas} faltas
                          </span>
                        </div>
                      </div>

                      <div className="text-right">
                        <p className="font-display text-lg font-semibold text-emerald-600">
                          {disciplina.media === null ? '-' : disciplina.media.toFixed(1)}
                        </p>
                        <p className="text-[11px] font-medium text-slate-400">média</p>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <div className="space-y-6">
            <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-6 py-4">
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Minhas Solicitações
                </h3>
              </div>

              {painel.solicitacoes.length === 0 ? (
                <p className="px-6 py-6 text-sm text-slate-400">
                  Nenhuma solicitação recente.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {painel.solicitacoes.map((item) => (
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
              )}
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-6 py-4">
                <h3 className="font-display text-base font-semibold text-slate-900">
                  Notificações Recentes
                </h3>
              </div>

              {painel.notificacoes.length === 0 ? (
                <p className="px-6 py-6 text-sm text-slate-400">
                  Nenhuma notificação por aqui.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {painel.notificacoes.map((item) => (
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
                        <p className="mt-0.5 text-xs text-slate-500">{item.descricao}</p>
                        <p className="mt-1 text-[11px] font-medium text-slate-400">
                          {item.data}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
