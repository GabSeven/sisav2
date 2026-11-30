import { useState } from 'react'
import { AlertTriangle, Bell, Check } from 'lucide-react'
import { AvisoPrototipo } from '@/components/AvisoPrototipo'
import { Header } from '@/components/header'
import {
  ModalDetalhesAfastamento,
  type AlunoAfastado,
  type StatusAfastamento,
  type TipoAfastamento,
} from './ModalDetalhesAfastamento'

const ALUNOS_AFASTADOS_MOCK: AlunoAfastado[] = [
  {
    id: 1,
    iniciais: 'FU',
    nome: 'Fulaninho',
    ra: '140456',
    tipo: 'Atividade Domiciliar',
    status: 'Ativo',
    periodoInicio: '10/08/2026',
    periodoFim: '01/11/2026',
    disciplinas: ['Construção de Software'],
    notificado: false,
    motivoDetalhado:
      'Regime de exercícios domiciliares deferido por motivo de saúde conforme processo protocolado na secretaria.',
    observacoes:
      'O aluno deve realizar as entregas semanais pelo ambiente virtual dentro dos prazos acordados com o docente.',
  },
  {
    id: 2,
    iniciais: 'CI',
    nome: 'Ciclaninho',
    ra: '140890',
    tipo: 'Afastamento por COVID',
    status: 'Ativo',
    periodoInicio: '18/08/2026',
    periodoFim: '01/11/2026',
    disciplinas: ['Construção de Software'],
    notificado: true,
    dataNotificacao: '19/08/2026',
    motivoDetalhado:
      'Afastamento médico por diagnóstico positivo de COVID-19 com atestado validado pelo colegiado.',
    observacoes:
      'Faltas justificadas no período e avaliação substitutiva agendada para o retorno.',
  },
  {
    id: 3,
    iniciais: 'ZE',
    nome: 'Zézinho',
    ra: '141012',
    tipo: 'Mobilidade Acadêmica',
    status: 'Encerrado',
    periodoInicio: '01/08/2026',
    periodoFim: '30/09/2026',
    disciplinas: ['Construção de Software'],
    notificado: true,
    dataNotificacao: '02/08/2026',
    motivoDetalhado:
      'Participação em programa de intercâmbio e mobilidade acadêmica interinstitucional.',
    observacoes: 'Período de afastamento concluído; aluno já reintegrado à turma regular.',
  },
]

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
  const [busca, setBusca] = useState('')
  const [alunos, setAlunos] = useState<AlunoAfastado[]>(ALUNOS_AFASTADOS_MOCK)
  const [alunoSelecionadoId, setAlunoSelecionadoId] = useState<number | null>(null)

  // KPIs calculados dinamicamente
  const afastadosAtivos = alunos.filter((a) => a.status === 'Ativo').length
  const naoNotificados = alunos.filter((a) => a.status === 'Ativo' && !a.notificado).length
  const encerrados = alunos.filter((a) => a.status === 'Encerrado').length

  // Filtro da busca do Header (nome, RA, tipo ou disciplina)
  const termo = busca.trim().toLowerCase()
  const alunosFiltrados =
    termo === ''
      ? alunos
      : alunos.filter(
          (a) =>
            a.nome.toLowerCase().includes(termo) ||
            a.ra.includes(termo) ||
            a.tipo.toLowerCase().includes(termo) ||
            a.disciplinas.some((d) => d.toLowerCase().includes(termo)),
        )

  const alunoSelecionado =
    alunos.find((a) => a.id === alunoSelecionadoId) ?? null

  function handleNotificarAluno(id: number) {
    const hoje = new Date().toLocaleDateString('pt-BR')
    setAlunos((anteriores) =>
      anteriores.map((aluno) =>
        aluno.id === id
          ? { ...aluno, notificado: true, dataNotificacao: hoje }
          : aluno,
      ),
    )
  }

  function handleNotificarTodos() {
    const hoje = new Date().toLocaleDateString('pt-BR')
    setAlunos((anteriores) =>
      anteriores.map((aluno) =>
        !aluno.notificado
          ? { ...aluno, notificado: true, dataNotificacao: hoje }
          : aluno,
      ),
    )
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

      <main className="space-y-6 px-8 py-6">
        <AvisoPrototipo descricao="Os afastamentos são de demonstração; notificar alunos não envia mensagens." />

        {/* Cards de Resumo (KPIs) */}
        <section className="grid grid-cols-1 gap-5 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              AFASTADOS ATIVOS
            </p>
            <p className="mt-2 font-display text-3xl font-bold text-[#D97706]">
              {afastadosAtivos}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              NÃO NOTIFICADOS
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
              {encerrados}
            </p>
          </div>
        </section>

        {/* Banner de Alerta: Alunos ainda não notificados */}
        {naoNotificados > 0 && (
          <section className="flex flex-col justify-between gap-4 rounded-2xl border border-[#F59E0B]/40 bg-[#FEF3C7]/90 px-6 py-4 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3 text-[#B45309]">
              <AlertTriangle className="h-5 w-5 shrink-0 text-[#D97706]" />
              <p className="text-sm font-semibold">
                {naoNotificados === 1
                  ? '1 aluno afastado ainda não foi notificado.'
                  : `${naoNotificados} alunos afastados ainda não foram notificados.`}
              </p>
            </div>

            <button
              type="button"
              onClick={handleNotificarTodos}
              className="shrink-0 cursor-pointer rounded-xl bg-[#D97706] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-amber-700"
            >
              Notificar Todos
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
              Nenhum aluno encontrado para "{busca}".
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {alunosFiltrados.map((aluno) => (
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
                      {aluno.iniciais}
                    </div>

                   <div className="space-y-1.5">
                    {/* Linha 1: Nome + RA */}
                    <div className="flex flex-wrap items-baseline gap-2">
                        <h3 className="text-sm font-bold text-slate-800">
                        {aluno.nome}
                        </h3>
                        <span className="text-xs font-medium text-slate-400">
                        RA: {aluno.ra}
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
                        Período: {aluno.periodoInicio} — {aluno.periodoFim} · Disciplinas:{' '}
                        {aluno.disciplinas.join(', ')}
                    </p>
                    </div>
                  </div>

                  {/* Direita: Botão Avisar / Status Notificado + Ver detalhes */}
                  <div className="flex shrink-0 flex-row items-center justify-between gap-3 sm:flex-col sm:items-end sm:gap-2">
                    {aluno.notificado ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16A34A]">
                        <Check className="h-4 w-4" />
                        <span>Notificado</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleNotificarAluno(aluno.id)}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-blue-800"
                      >
                        <Bell className="h-3.5 w-3.5" />
                        <span>Avisar Aluno</span>
                      </button>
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
              ))}
            </ul>
          )}
        </section>

        {/* Card Informativo Inferior */}
        <section className="rounded-2xl border border-blue-200/70 bg-blue-50/60 px-6 py-4">
          <h3 className="text-sm font-bold text-[#1D4ED8]">
            Sobre notificações de afastamento
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[#1D4ED8]/80">
            Ao notificar o aluno, o sistema envia um aviso automático pelo portal e por e-mail
            institucional informando as disciplinas afetadas, o período de afastamento e as
            orientações para regularização de atividades.
          </p>
        </section>
      </main>

      {/* Modal: Detalhes do Afastamento */}
      <ModalDetalhesAfastamento
        aluno={alunoSelecionado}
        onClose={() => setAlunoSelecionadoId(null)}
        onNotificar={handleNotificarAluno}
      />
    </div>
  )
}