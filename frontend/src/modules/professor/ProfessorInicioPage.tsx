import { useState } from 'react'
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'

import { Header, type NotificacaoItem } from '@/components/header'
import { buscarPerfil } from '@/modules/usuarios/api'
import {
  agruparTurmas,
  formatarDataHora,
  listarAlunosTurma,
  listarNotificacoesProfessor,
  listarTurmasProfessor,
  marcarNotificacoesLidas,
  tipoParaHeader,
} from './api'

export function ProfessorInicioPage() {
  const queryClient = useQueryClient()
  const [busca, setBusca] = useState('')

  const {
    data: grade,
    isPending: carregandoTurmas,
    error: erroTurmas,
    refetch: recarregarTurmas,
  } = useQuery({
    queryKey: ['turmas-professor'],
    queryFn: listarTurmasProfessor,
  })

  const {
    data: notificacoesApi,
    isPending: carregandoNotificacoes,
    error: erroNotificacoes,
    refetch: recarregarNotificacoes,
  } = useQuery({
    queryKey: ['notificacoes-professor'],
    queryFn: listarNotificacoesProfessor,
  })

  // Mesma chave do Layout: nome e foto do professor vêm do perfil da API.
  const { data: perfil } = useQuery({
    queryKey: ['perfil-usuario'],
    queryFn: buscarPerfil,
    staleTime: 5 * 60 * 1000,
  })

  const turmas = grade ? agruparTurmas(grade.aulas) : []

  const consultasAlunos = useQueries({
    queries: turmas.map((turma) => ({
      queryKey: ['alunos-turma', turma.id],
      queryFn: () => listarAlunosTurma(turma.id),
    })),
  })

  const alunosIndisponiveis = consultasAlunos.some((consulta) => consulta.isError)
  const totalAlunos = alunosIndisponiveis
    ? null
    : consultasAlunos.reduce(
        (total, consulta) => total + (consulta.data?.alunos.length ?? 0),
        0,
      )

  async function marcarComoLida(id: number) {
    await marcarNotificacoesLidas([id])
    await queryClient.invalidateQueries({ queryKey: ['notificacoes-professor'] })
  }

  async function marcarTodasComoLidas() {
    await marcarNotificacoesLidas()
    await queryClient.invalidateQueries({ queryKey: ['notificacoes-professor'] })
  }

  if (carregandoTurmas) {
    return <p className="px-8 py-10 text-sm text-slate-500">Carregando painel...</p>
  }

  if (erroTurmas || !grade) {
    return (
      <div className="px-8 py-10 text-sm text-red-600">
        <p>Não foi possível carregar suas turmas.</p>
        <button
          type="button"
          onClick={() => void recarregarTurmas()}
          className="mt-2 cursor-pointer font-semibold underline"
        >
          Tentar novamente
        </button>
      </div>
    )
  }

  const notificacoes: NotificacaoItem[] = (notificacoesApi?.notificacoes ?? []).map(
    (item) => ({
      id: item.id,
      titulo: item.titulo,
      descricao: item.mensagem,
      data: formatarDataHora(item.criada_em),
      lida: item.lida,
      tipo: tipoParaHeader(item.tipo),
    }),
  )

  const termo = busca.trim().toLowerCase()
  const turmasFiltradas =
    termo === ''
      ? turmas
      : turmas.filter(
          (turma) =>
            turma.nome.toLowerCase().includes(termo) ||
            turma.codigo.toLowerCase().includes(termo) ||
            turma.dia.toLowerCase().includes(termo) ||
            turma.sala.toLowerCase().includes(termo),
        )

  const notificacoesFiltradas =
    termo === ''
      ? notificacoes
      : notificacoes.filter(
          (item) =>
            item.titulo.toLowerCase().includes(termo) ||
            item.descricao.toLowerCase().includes(termo),
        )

  const naoLidas = notificacoesApi?.nao_lidas ?? 0

  return (
    <div className="min-h-screen bg-[#F1F5F9]">
      <Header
        titulo="Início"
        subtitulo="Bem-vindo ao SISAV 2 - Área do Professor"
        perfil="professor"
        busca={busca}
        onBuscaChange={setBusca}
        notificacoes={notificacoes}
        onMarcarComoLida={marcarComoLida}
        onMarcarTodasComoLidas={marcarTodasComoLidas}
      />

      <main className="space-y-6 px-8 py-6">
        {/* Banner Escuro de Boas-Vindas */}
        <section className="rounded-2xl bg-[#0F172A] px-8 py-7 text-white shadow-sm">
          <p className="text-xs font-medium text-slate-400">Bem-vindo, professor!</p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-white">
            {perfil?.nome ?? 'Professor'}
          </h2>
          <p className="mt-2 text-xs font-medium text-slate-400">
            {perfil?.matricula
              ? `UEM · ${perfil.matricula}`
              : 'UEM · Professor'}
          </p>
        </section>

        {/* Cards de Métricas (KPIs) */}
        <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Turmas Ativas</p>
            <p className="mt-2 font-display text-3xl font-bold text-[#1D4ED8]">
              {turmas.length}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Total de Alunos</p>
            <p className="mt-2 font-display text-3xl font-bold text-[#0D9488]">
              {totalAlunos === null ? '-' : totalAlunos}
            </p>
            <p className="mt-1 text-[11px] font-medium text-slate-400">
              {totalAlunos === null ? 'indisponível' : 'matriculados nas turmas'}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Notificações</p>
            <p className="mt-2 font-display text-3xl font-bold text-[#D97706]">
              {naoLidas}
            </p>
            <p className="mt-1 text-[11px] font-medium text-slate-400">não lidas</p>
          </div>

          <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold text-slate-500">Semestre</p>
            <p className="mt-2 font-display text-3xl font-bold text-slate-600">
              {grade.semestre.replace('.', '/')}
            </p>
          </div>
        </section>

        {/* Card: Minhas Turmas */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/70 bg-white shadow-sm">
          <div className="border-b border-slate-100 px-6 py-4">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Minhas Turmas — {grade.semestre.replace('.', '/')}
            </h3>
          </div>

          {turmasFiltradas.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-slate-400">
              {turmas.length === 0
                ? 'Nenhuma turma alocada neste semestre.'
                : `Nenhuma turma encontrada para "${busca}".`}
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {turmasFiltradas.map((turma) => {
                const consultaAlunos = consultasAlunos.find(
                  (consulta) => consulta.data?.turma_id === turma.id,
                )
                const quantidadeAlunos = consultaAlunos?.data?.alunos.length

                return (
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
                        {turma.dia} · {turma.horario} · Sala {turma.sala}
                      </p>
                    </div>

                    <div className="text-right">
                      <p className="font-display text-lg font-semibold text-slate-800">
                        {quantidadeAlunos ?? '-'}
                      </p>
                      <p className="text-[11px] font-medium text-slate-400">alunos</p>
                    </div>
                  </li>
                )
              })}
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

          {carregandoNotificacoes ? (
            <p className="px-6 py-8 text-center text-sm text-slate-400">
              Carregando notificações...
            </p>
          ) : erroNotificacoes ? (
            <div className="px-6 py-8 text-center text-sm text-red-600">
              <p>Não foi possível carregar as notificações.</p>
              <button
                type="button"
                onClick={() => void recarregarNotificacoes()}
                className="mt-2 cursor-pointer font-semibold underline"
              >
                Tentar novamente
              </button>
            </div>
          ) : notificacoesFiltradas.length === 0 ? (
            <div className="px-6 py-8 text-center text-sm text-slate-400">
              {notificacoes.length === 0
                ? 'Nenhuma notificação por aqui.'
                : `Nenhuma notificação encontrada para "${busca}".`}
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
                    <p className="mt-0.5 text-xs text-slate-500">{item.descricao}</p>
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
