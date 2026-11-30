import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Bell, Check } from 'lucide-react'

import { Header } from '@/components/header'
import { chaveNotificacoes } from '@/modules/notificacoes/useNotificacoes'
import {
  formatarDataAfastamento,
  iniciaisDoNome,
  listarAfastados,
  notificarAfastamento,
  notificarTodosAfastamentos,
  type StatusAfastamento,
  type TipoAfastamento,
} from './api'
import { ModalDetalhesAfastamento } from './ModalDetalhesAfastamento'

const BADGE_TIPO: Record<TipoAfastamento, string> = {
  'Atividade Domiciliar': 'bg-[#FEF3C7] text-[#D97706]',
  'Afastamento por COVID': 'bg-[#FEE2E2] text-[#DC2626]',
  'Mobilidade Acadêmica': 'bg-blue-50 text-[#1D4ED8]',
}

const BADGE_STATUS: Record<StatusAfastamento, string> = {
  Ativo: 'bg-[#DCFCE7] text-[#16A34A]',
  Encerrado: 'bg-slate-100 text-slate-600',
}

export function ProfessorAlunosAfastadosPage() {
  const queryClient = useQueryClient()
  const [busca, setBusca] = useState('')
  const [alunoSelecionadoId, setAlunoSelecionadoId] = useState<number | null>(null)
  const [erroAviso, setErroAviso] = useState<string | null>(null)

  const {
    data,
    isPending,
    error,
    refetch,
  } = useQuery({
    queryKey: ['afastamentos-professor'],
    queryFn: listarAfastados,
  })

  async function recarregar() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['afastamentos-professor'] }),
      queryClient.invalidateQueries({ queryKey: chaveNotificacoes('professor') }),
    ])
  }

  const aviso = useMutation({
    mutationFn: notificarAfastamento,
    onSuccess: async () => {
      setErroAviso(null)
      await recarregar()
    },
    onError: (erro) => {
      setErroAviso(
        erro instanceof Error
          ? erro.message
          : 'Não foi possível avisar o aluno. Tente novamente.',
      )
    },
  })

  const avisoTodos = useMutation({
    mutationFn: notificarTodosAfastamentos,
    onSuccess: async () => {
      setErroAviso(null)
      await recarregar()
    },
    onError: (erro) => {
      setErroAviso(
        erro instanceof Error
          ? erro.message
          : 'Não foi possível enviar os avisos. Tente novamente.',
      )
    },
  })

  const alunos = data?.alunos ?? []
  const naoNotificados = alunos.filter(
    (aluno) => aluno.status === 'Ativo' && aluno.notificado_em === null,
  ).length

  const termo = busca.trim().toLowerCase()
  const alunosFiltrados =
    termo === ''
      ? alunos
      : alunos.filter(
          (aluno) =>
            aluno.nome.toLowerCase().includes(termo) ||
            aluno.matricula.toLowerCase().includes(termo) ||
            aluno.tipo.toLowerCase().includes(termo) ||
            aluno.disciplinas.some((disciplina) =>
              disciplina.toLowerCase().includes(termo),
            ),
        )

  const alunoSelecionado =
    alunos.find((aluno) => aluno.id === alunoSelecionadoId) ?? null

  async function handleNotificar(id: number) {
    await aviso.mutateAsync(id)
  }

  return (
    <div className="min-h-screen bg-[#F1F5F9]">
      <Header
        titulo="Alunos Afastados"
        subtitulo="Gerenciar e notificar alunos com afastamento ativo"
        perfil="professor"
        busca={busca}
        onBuscaChange={setBusca}
      />

      {isPending ? (
        <p className="px-8 py-10 text-sm text-slate-500">
          Carregando afastamentos...
        </p>
      ) : error || !data ? (
        <div className="px-8 py-10 text-sm text-red-600">
          <p>Não foi possível carregar os afastamentos.</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-2 cursor-pointer font-semibold underline"
          >
            Tentar novamente
          </button>
        </div>
      ) : (
        <main className="space-y-6 px-8 py-6">
          {/* Cards de Resumo (KPIs) */}
          <section className="grid grid-cols-1 gap-5 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                AFASTADOS ATIVOS
              </p>
              <p className="mt-2 font-display text-3xl font-bold text-[#D97706]">
                {data.ativos}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                AGUARDANDO AVISO
              </p>
              <p className="mt-2 font-display text-3xl font-bold text-[#DC2626]">
                {naoNotificados}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                ENCERRADOS
              </p>
              <p className="mt-2 font-display text-3xl font-bold text-slate-500">
                {data.encerrados}
              </p>
            </div>
          </section>

          {erroAviso && (
            <p role="alert" className="text-sm font-medium text-[#DC2626]">
              {erroAviso}
            </p>
          )}

          {/* Banner de Alerta: Alunos ainda não avisados */}
          {naoNotificados > 0 && (
            <section className="flex flex-col justify-between gap-4 rounded-2xl border border-[#F59E0B]/40 bg-[#FEF3C7]/90 px-6 py-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-3 text-[#B45309]">
                <AlertTriangle className="h-5 w-5 shrink-0 text-[#D97706]" />
                <p className="text-sm font-semibold">
                  {naoNotificados === 1
                    ? '1 aluno afastado ainda não foi avisado.'
                    : `${naoNotificados} alunos afastados ainda não foram avisados.`}
                </p>
              </div>

              <button
                type="button"
                onClick={() => avisoTodos.mutate()}
                disabled={avisoTodos.isPending}
                className="shrink-0 cursor-pointer rounded-xl bg-[#D97706] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {avisoTodos.isPending ? 'Enviando...' : 'Notificar Todos'}
              </button>
            </section>
          )}

          {/* Lista Principal: Alunos com Afastamento */}
          <section className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
            <div className="border-b border-slate-100 px-6 py-4">
              <h2 className="font-display text-base font-bold text-slate-900">
                Alunos com Afastamento
              </h2>
            </div>

            {alunosFiltrados.length === 0 ? (
              <div className="px-6 py-10 text-center text-sm text-slate-400">
                {alunos.length === 0
                  ? 'Nenhum afastamento registrado nas suas turmas abertas.'
                  : `Nenhum aluno encontrado para "${busca}".`}
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {alunosFiltrados.map((aluno) => {
                  const avisado = aluno.notificado_em !== null

                  return (
                    <li
                      key={aluno.id}
                      className="flex flex-col justify-between gap-4 px-6 py-5 transition-colors hover:bg-slate-50/60 sm:flex-row sm:items-center"
                    >
                      {/* Esquerda: Avatar + Dados do Aluno */}
                      <div className="flex items-start gap-4">
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white ${
                            aluno.status === 'Ativo' ? 'bg-[#1D4ED8]' : 'bg-slate-400'
                          }`}
                        >
                          {iniciaisDoNome(aluno.nome)}
                        </div>

                        <div className="space-y-1.5">
                          {/* Linha 1: Nome + RA */}
                          <div className="flex flex-wrap items-baseline gap-2">
                            <h3 className="text-sm font-bold text-slate-800">
                              {aluno.nome}
                            </h3>
                            <span className="text-xs font-medium text-slate-400">
                              RA: {aluno.matricula}
                            </span>
                          </div>

                          {/* Linha 2: Badges (Tipo de Afastamento + Status) */}
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${BADGE_TIPO[aluno.tipo]}`}
                            >
                              {aluno.tipo}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${BADGE_STATUS[aluno.status]}`}
                            >
                              {aluno.status}
                            </span>
                          </div>

                          {/* Linha 3: Período e Disciplinas */}
                          <p className="text-xs text-slate-400">
                            Período: {formatarDataAfastamento(aluno.data_inicio)} -{' '}
                            {formatarDataAfastamento(aluno.data_fim)} · Disciplinas:{' '}
                            {aluno.disciplinas.join(', ')}
                          </p>
                        </div>
                      </div>

                      {/* Direita: Botão Avisar / Status de Aviso + Ver detalhes */}
                      <div className="flex shrink-0 flex-row items-center justify-between gap-3 sm:flex-col sm:items-end sm:gap-2">
                        {avisado ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16A34A]">
                            <Check className="h-4 w-4" />
                            <span>
                              Avisado em{' '}
                              {formatarDataAfastamento(aluno.notificado_em ?? '')}
                            </span>
                          </span>
                        ) : aluno.status === 'Ativo' ? (
                          <button
                            type="button"
                            onClick={() => aviso.mutate(aluno.id)}
                            disabled={aviso.isPending}
                            className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            <Bell className="h-3.5 w-3.5" />
                            <span>Avisar Aluno</span>
                          </button>
                        ) : (
                          <span className="text-xs font-medium text-slate-400">
                            Sem aviso
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => setAlunoSelecionadoId(aluno.id)}
                          className="cursor-pointer text-xs font-medium text-slate-400 transition-colors hover:text-[#1D4ED8] hover:underline"
                        >
                          Ver detalhes
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          {/* Card Informativo Inferior */}
          <section className="rounded-2xl border border-blue-200/70 bg-blue-50/60 px-6 py-4">
            <h3 className="text-sm font-bold text-[#1D4ED8]">
              Sobre avisos de afastamento
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#1D4ED8]/80">
              Ao avisar, o aluno recebe uma notificação no portal com o período, as
              disciplinas afetadas e as orientações registradas. O aviso fica marcado no
              afastamento para evitar reenvio.
            </p>
          </section>
        </main>
      )}

      {/* Modal: Detalhes do Afastamento */}
      <ModalDetalhesAfastamento
        aluno={alunoSelecionado}
        onClose={() => setAlunoSelecionadoId(null)}
        onNotificar={handleNotificar}
        enviando={aviso.isPending}
        erro={erroAviso}
      />
    </div>
  )
}
