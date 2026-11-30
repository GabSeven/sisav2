import { useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { Header } from '@/components/header'
import {
  ModalEditarPerfil,
  type ContatoAlunoForm,
} from './ModalEditarPerfil'
import {
  buscarPerfil,
  enviarFotoPerfil,
  salvarContato,
} from './api'

const DOCUMENTOS_DISPONIVEIS = [
  {
    id: 'atestado-matricula',
    titulo: 'Atestado de Matrícula',
    descricao: 'Abra uma solicitação para comprovar seu vínculo ativo.',
  },
  {
    id: 'historico-escolar',
    titulo: 'Histórico Escolar',
    descricao: 'Peça o histórico completo por série.',
  },
  {
    id: 'criterios-avaliacao',
    titulo: 'Critérios de Avaliação',
    descricao: 'Solicite as normas de rendimento escolar.',
  },
  {
    id: 'carteirinha-digital',
    titulo: 'Carteirinha Digital',
    descricao: 'Solicite o envio da foto para a carteirinha.',
  },
]

const TIPOS_FOTO_ACEITOS = ['image/jpeg', 'image/png']
const TAMANHO_MAXIMO_FOTO = 2 * 1024 * 1024

function valorOuNaoInformado(valor: string | null): string {
  return valor && valor.trim() !== '' ? valor : 'Não informado'
}

export function AlunoPerfilPage() {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const inputFotoRef = useRef<HTMLInputElement>(null)

  const [modalEditarAberto, setModalEditarAberto] = useState(false)
  const [erroAcao, setErroAcao] = useState<string | null>(null)

  const { data: perfil, isPending, error, refetch } = useQuery({
    queryKey: ['perfil-usuario'],
    queryFn: buscarPerfil,
  })

  const atualizarDados = (novoPerfil: Awaited<ReturnType<typeof buscarPerfil>>) => {
    queryClient.setQueryData(['perfil-usuario'], novoPerfil)
    setErroAcao(null)
  }

  const contato = useMutation({
    mutationFn: salvarContato,
    onSuccess: (novoPerfil) => {
      atualizarDados(novoPerfil)
      setModalEditarAberto(false)
    },
    onError: (erro) => {
      setErroAcao(
        erro instanceof Error ? erro.message : 'Não foi possível salvar o contato.',
      )
    },
  })

  const foto = useMutation({
    mutationFn: enviarFotoPerfil,
    onSuccess: atualizarDados,
    onError: (erro) => {
      setErroAcao(
        erro instanceof Error ? erro.message : 'Não foi possível enviar a foto.',
      )
    },
  })

  const nomeCompleto = perfil?.nome ?? ''
  const partesNome = nomeCompleto.trim().split(/\s+/)
  const iniciais =
    partesNome.length >= 2 && partesNome[0] && partesNome[1]
      ? `${partesNome[0][0]}${partesNome[1][0]}`.toUpperCase()
      : nomeCompleto.slice(0, 2).toUpperCase()

  async function handleSalvarContato(dados: ContatoAlunoForm) {
    await contato.mutateAsync({
      telefone: dados.telefone || null,
      email_alternativo: dados.email_alternativo || null,
    })
  }

  function handleSelecionarFoto(evento: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0]
    evento.target.value = ''
    if (!arquivo) return

    if (!TIPOS_FOTO_ACEITOS.includes(arquivo.type)) {
      setErroAcao('Use uma imagem JPEG ou PNG.')
      return
    }
    if (arquivo.size > TAMANHO_MAXIMO_FOTO) {
      setErroAcao('A imagem deve ter no máximo 2 MB.')
      return
    }

    setErroAcao(null)
    foto.mutate(arquivo)
  }

  return (
    <div className="min-h-screen bg-[#F1F5F9]">
      <Header
        titulo="Perfil"
        subtitulo="Seus dados pessoais e acadêmicos"
        perfil="aluno"
        notificacoes={[]}
      />

      {isPending ? (
        <p className="px-8 py-10 text-sm text-slate-500">Carregando perfil...</p>
      ) : error || !perfil ? (
        <div className="px-8 py-10 text-sm text-red-600">
          <p>Não foi possível carregar seu perfil.</p>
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
          {/* Card Superior: Resumo do Aluno */}
          <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
            <div className="flex items-center gap-5">
              {perfil.foto_url ? (
                <img
                  src={perfil.foto_url}
                  alt={`Foto de ${perfil.nome}`}
                  className="h-16 w-16 shrink-0 rounded-2xl object-cover shadow-sm"
                />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1D4ED8] to-[#0D9488] font-display text-xl font-bold text-white shadow-sm">
                  {iniciais || '-'}
                </div>
              )}

              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  {perfil.nome}
                </h2>
                <p className="mt-0.5 text-xs font-medium text-slate-500">
                  {valorOuNaoInformado(perfil.curso)}
                </p>

                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-blue-50 px-3 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                    RA: {perfil.matricula}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap gap-2 self-start sm:self-auto">
              <input
                ref={inputFotoRef}
                type="file"
                accept="image/jpeg,image/png"
                onChange={handleSelecionarFoto}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => inputFotoRef.current?.click()}
                disabled={foto.isPending}
                className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:border-[#1D4ED8] hover:text-[#1D4ED8] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {foto.isPending ? 'Enviando...' : 'Alterar foto'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setErroAcao(null)
                  setModalEditarAberto(true)
                }}
                className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
              >
                Editar contato
              </button>
            </div>
          </section>

          {erroAcao && (
            <p role="alert" className="text-sm font-medium text-[#DC2626]">
              {erroAcao}
            </p>
          )}

          {/* Grid Intermediário: Dados Pessoais & Dados Acadêmicos */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Card Esquerdo: Dados Pessoais */}
            <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Dados Pessoais
              </h3>

              <dl className="mt-5 space-y-4">
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    NOME COMPLETO
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-slate-800">{perfil.nome}</dd>
                </div>

                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    E-MAIL INSTITUCIONAL
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-slate-800">
                    {perfil.email_institucional}
                  </dd>
                </div>

                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    E-MAIL ALTERNATIVO
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-slate-800">
                    {valorOuNaoInformado(perfil.email_alternativo)}
                  </dd>
                </div>

                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    TELEFONE
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-slate-800">
                    {valorOuNaoInformado(perfil.telefone)}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Card Direito: Dados Acadêmicos */}
            <div className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
              <h3 className="font-display text-base font-semibold text-slate-900">
                Dados Acadêmicos
              </h3>

              <dl className="mt-5 space-y-4">
                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    REGISTRO ACADÊMICO (RA)
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-slate-800">
                    {perfil.matricula}
                  </dd>
                </div>

                <div>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    CURSO
                  </dt>
                  <dd className="mt-1 text-sm font-medium text-slate-800">
                    {valorOuNaoInformado(perfil.curso)}
                  </dd>
                </div>
              </dl>
            </div>
          </section>

          {/* Card Inferior: Documentos Disponíveis */}
          <section className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Documentos e Solicitações
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Solicite documentos e atendimentos pelo módulo de solicitações.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {DOCUMENTOS_DISPONIVEIS.map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => navigate('/aluno/solicitacoes')}
                  className="group cursor-pointer rounded-xl border border-slate-200/80 bg-white px-5 py-4 text-left transition-all hover:border-[#1D4ED8]/50 hover:bg-blue-50/25 hover:shadow-2xs"
                >
                  <p className="text-sm font-semibold text-slate-800 transition-colors group-hover:text-[#1D4ED8]">
                    {doc.titulo}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">{doc.descricao}</p>
                </button>
              ))}
            </div>
          </section>
        </main>
      )}

      {/* Modal: Editar Contato */}
      <ModalEditarPerfil
        isOpen={modalEditarAberto}
        dadosAtuais={{
          telefone: perfil?.telefone ?? '',
          email_alternativo: perfil?.email_alternativo ?? '',
        }}
        onClose={() => setModalEditarAberto(false)}
        onSalvar={handleSalvarContato}
        enviando={contato.isPending}
        erro={erroAcao}
      />
    </div>
  )
}
