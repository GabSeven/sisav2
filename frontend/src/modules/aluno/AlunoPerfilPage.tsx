import { useState } from 'react'
import { CheckCircle2 } from 'lucide-react'
import { AvisoPrototipo } from '@/components/AvisoPrototipo'
import { Header } from '@/components/header'
import {
  ModalEditarPerfil,
  type DadosPessoaisAluno,
} from './ModalEditarPerfil'

interface DocumentoItem {
  id: string
  titulo: string
  descricao: string
}

const DOCUMENTOS_DISPONIVEIS: DocumentoItem[] = [
  {
    id: 'atestado-matricula',
    titulo: 'Atestado de Matrícula',
    descricao: 'Comprovante de vínculo ativo',
  },
  {
    id: 'historico-escolar',
    titulo: 'Histórico Escolar',
    descricao: 'Histórico completo por série',
  },
  {
    id: 'criterios-avaliacao',
    titulo: 'Critérios de Avaliação',
    descricao: 'Normas de rendimento escolar',
  },
  {
    id: 'carteirinha-digital',
    titulo: 'Carteirinha Digital',
    descricao: 'Solicitar envio de foto',
  },
]

const DADOS_ACADEMICOS_MOCK = {
  ra: '139617',
  curso: 'Ciência da Computação',
  campus: 'Sede - Maringá',
  turno: 'Integral',
  serie: '3º Ano',
  situacao: 'Ativa',
}

export function AlunoPerfilPage() {
  const [dadosPessoais, setDadosPessoais] = useState<DadosPessoaisAluno>({
    nomeCompleto: 'João Vitor Bidoia Angelo',
    sexo: 'Masculino',
    dataNascimento: '15/03/2003',
    email: 'ra139617@uem.br',
  })

  const [modalEditarAberto, setModalEditarAberto] = useState(false)
  const [documentoFeedback, setDocumentoFeedback] = useState<string | null>(null)

  // Gera as iniciais dinamicamente a partir do nome
  const partesNome = dadosPessoais.nomeCompleto.trim().split(/\s+/)
  const iniciais =
    partesNome.length >= 2
      ? `${partesNome[0][0]}${partesNome[1][0]}`.toUpperCase()
      : dadosPessoais.nomeCompleto.slice(0, 2).toUpperCase()

  function handleSelecionarDocumento(doc: DocumentoItem) {
    const mensagem = `Simulação: o documento "${doc.titulo}" não foi gerado.`
    setDocumentoFeedback(mensagem)
    setTimeout(() => {
      setDocumentoFeedback((atual) => (atual === mensagem ? null : atual))
    }, 3500)
  }

  return (
    <div className="min-h-screen bg-[#F1F5F9]">
      <Header
        titulo="Perfil"
        subtitulo="Seus dados pessoais e acadêmicos"
        perfil="aluno"
      />

      <main className="space-y-6 px-8 py-6">
        <AvisoPrototipo descricao="Os dados pessoais são de demonstração; editar perfil e gerar documentos não são salvos." />

        {/* Card Superior: Resumo do Aluno */}
        <section className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm sm:flex-row sm:items-center">
          <div className="flex items-center gap-5">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#1D4ED8] to-[#0D9488] font-display text-xl font-bold text-white shadow-sm">
              {iniciais}
            </div>

            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                {dadosPessoais.nomeCompleto}
              </h2>
              <p className="mt-0.5 text-xs font-medium text-slate-500">
                {DADOS_ACADEMICOS_MOCK.curso} · {DADOS_ACADEMICOS_MOCK.serie}
              </p>

              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-blue-50 px-3 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                  RA: {DADOS_ACADEMICOS_MOCK.ra}
                </span>
                <span className="rounded-full bg-[#DCFCE7] px-3 py-0.5 text-[11px] font-semibold text-[#16A34A]">
                  Ativo
                </span>
                <span className="rounded-full bg-slate-100 px-3 py-0.5 text-[11px] font-semibold text-slate-600">
                  {DADOS_ACADEMICOS_MOCK.turno}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setModalEditarAberto(true)}
            className="shrink-0 cursor-pointer self-start rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition-colors hover:border-[#1D4ED8] hover:text-[#1D4ED8] sm:self-auto"
          >
            Editar
          </button>
        </section>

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
                <dd className="mt-1 text-sm font-medium text-slate-800">
                  {dadosPessoais.nomeCompleto}
                </dd>
              </div>

              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  SEXO
                </dt>
                <dd className="mt-1 text-sm font-medium text-slate-800">
                  {dadosPessoais.sexo}
                </dd>
              </div>

              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  DATA DE NASCIMENTO
                </dt>
                <dd className="mt-1 text-sm font-medium text-slate-800">
                  {dadosPessoais.dataNascimento}
                </dd>
              </div>

              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  E-MAIL
                </dt>
                <dd className="mt-1 text-sm font-medium text-slate-800">
                  {dadosPessoais.email}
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
                  {DADOS_ACADEMICOS_MOCK.ra}
                </dd>
              </div>

              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  CURSO
                </dt>
                <dd className="mt-1 text-sm font-medium text-slate-800">
                  {DADOS_ACADEMICOS_MOCK.curso}
                </dd>
              </div>

              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  CAMPUS / POLO
                </dt>
                <dd className="mt-1 text-sm font-medium text-slate-800">
                  {DADOS_ACADEMICOS_MOCK.campus}
                </dd>
              </div>

              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  TURNO
                </dt>
                <dd className="mt-1 text-sm font-medium text-slate-800">
                  {DADOS_ACADEMICOS_MOCK.turno}
                </dd>
              </div>

              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  SÉRIE
                </dt>
                <dd className="mt-1 text-sm font-medium text-slate-800">
                  {DADOS_ACADEMICOS_MOCK.serie}
                </dd>
              </div>

              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  SITUAÇÃO ACADÊMICA
                </dt>
                <dd className="mt-1 text-sm font-medium text-slate-800">
                  {DADOS_ACADEMICOS_MOCK.situacao}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Card Inferior: Documentos Disponíveis */}
        <section className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-semibold text-slate-900">
              Documentos Disponíveis
            </h3>

            {documentoFeedback && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-semibold text-[#16A34A]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{documentoFeedback}</span>
              </span>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {DOCUMENTOS_DISPONIVEIS.map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={() => handleSelecionarDocumento(doc)}
                className="group cursor-pointer rounded-xl border border-slate-200/80 bg-white px-5 py-4 text-left transition-all hover:border-[#1D4ED8]/50 hover:bg-blue-50/25 hover:shadow-2xs"
              >
                <p className="text-sm font-semibold text-slate-800 transition-colors group-hover:text-[#1D4ED8]">
                  {doc.titulo}
                </p>
                <p className="mt-0.5 text-xs text-slate-400">
                  {doc.descricao}
                </p>
              </button>
            ))}
          </div>
        </section>
      </main>

      {/* Modal: Editar Dados Pessoais */}
      <ModalEditarPerfil
        isOpen={modalEditarAberto}
        dadosAtuais={dadosPessoais}
        onClose={() => setModalEditarAberto(false)}
        onSalvar={setDadosPessoais}
      />
    </div>
  )
}