import { useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'

const TIPOS_AAC = [
  'Palestra',
  'Extensão',
  'Monitoria',
  'Congresso',
  'Minicurso / Oficina',
  'Iniciação Científica',
  'Publicação de Artigo',
  'Representação Estudantil',
  'Estágio Não Obrigatório',
  'Organização de Evento Acadêmico',
]

const TAMANHO_MAXIMO_BYTES = 5 * 1024 * 1024 // 5MB
const MAXIMO_ANEXOS = 5
const TIPOS_ACEITOS = ['application/pdf', 'image/jpeg', 'image/png']

export interface NovaAtividadeAACDados {
  atividade: string
  tipo: string
  horas: number
  data: string
  arquivos: File[]
}

interface ModalSolicitarAACProps {
  isOpen: boolean
  onClose: () => void
  onCriar: (dados: NovaAtividadeAACDados) => void | Promise<void>
  enviando?: boolean
  erro?: string | null
}

export function ModalSolicitarAAC({
  isOpen,
  onClose,
  onCriar,
  enviando = false,
  erro,
}: ModalSolicitarAACProps) {
  const [atividade, setAtividade] = useState('')
  const [horas, setHoras] = useState('')
  const [dataAtividade, setDataAtividade] = useState(
    new Date().toISOString().split('T')[0],
  )

  // Combobox pesquisável de Tipo
  const [tipoSelecionado, setTipoSelecionado] = useState(TIPOS_AAC[0])
  const [buscaTipo, setBuscaTipo] = useState(TIPOS_AAC[0])
  const [dropdownTipoAberto, setDropdownTipoAberto] = useState(false)
  const comboboxTipoRef = useRef<HTMLDivElement>(null)

  // Upload de comprovantes
  const [arquivosAnexos, setArquivosAnexos] = useState<File[]>([])
  const [arrastandoArquivo, setArrastandoArquivo] = useState(false)
  const [erroArquivo, setErroArquivo] = useState<string | null>(null)
  const inputArquivoRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    function handleClickFora(event: MouseEvent) {
      if (
        comboboxTipoRef.current &&
        !comboboxTipoRef.current.contains(event.target as Node)
      ) {
        setDropdownTipoAberto(false)
        setBuscaTipo(tipoSelecionado)
      }
    }
    document.addEventListener('mousedown', handleClickFora)
    return () => document.removeEventListener('mousedown', handleClickFora)
  }, [tipoSelecionado])

  if (!isOpen) return null

  const tiposFiltrados = TIPOS_AAC.filter((tipo) =>
    tipo.toLowerCase().includes(buscaTipo.trim().toLowerCase()),
  )

  function processarArquivosSelecionados(listaArquivos: FileList | null) {
    if (!listaArquivos) return
    setErroArquivo(null)

    const validos: File[] = []
    for (const arquivo of Array.from(listaArquivos)) {
      if (!TIPOS_ACEITOS.includes(arquivo.type)) {
        setErroArquivo('Formato inválido. Envie apenas PDF, JPG ou PNG.')
        continue
      }
      if (arquivo.size > TAMANHO_MAXIMO_BYTES) {
        setErroArquivo(`O arquivo "${arquivo.name}" ultrapassa o limite de 5MB.`)
        continue
      }
      validos.push(arquivo)
    }

    if (arquivosAnexos.length + validos.length > MAXIMO_ANEXOS) {
      setErroArquivo(`Envie no máximo ${MAXIMO_ANEXOS} arquivos.`)
      return
    }

    if (validos.length > 0) {
      setArquivosAnexos((anteriores) => [...anteriores, ...validos])
    }
  }

  function removerArquivo(indexRemover: number) {
    setArquivosAnexos((anteriores) => anteriores.filter((_, idx) => idx !== indexRemover))
  }

  function handleFechar() {
    setAtividade('')
    setHoras('')
    setDataAtividade(new Date().toISOString().split('T')[0])
    setTipoSelecionado(TIPOS_AAC[0])
    setBuscaTipo(TIPOS_AAC[0])
    setDropdownTipoAberto(false)
    setArquivosAnexos([])
    setErroArquivo(null)
    onClose()
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const horasNum = Number(horas)
    if (!atividade.trim() || !tipoSelecionado || isNaN(horasNum) || horasNum <= 0) return

    try {
      await onCriar({
        atividade: atividade.trim(),
        tipo: tipoSelecionado,
        horas: horasNum,
        data: dataAtividade,
        arquivos: arquivosAnexos,
      })
      handleFechar()
    } catch {
      // O erro é exibido pelo componente pai.
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-100 bg-white p-6 shadow-xl">
        <div className="mb-4 border-b border-slate-100 pb-3">
          <h3 className="font-display text-lg font-bold text-slate-900">
            Solicitar Aproveitamento de AAC
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Informe os dados da atividade realizada e anexe o certificado comprobatório.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Título da Atividade */}
          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-600">
              Descrição / Título da Atividade
            </label>
            <input
              type="text"
              required
              value={atividade}
              onChange={(e) => setAtividade(e.target.value)}
              placeholder="Ex: Semana da Computação UEM 2026 - Participação"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-700 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>

          {/* Combobox Pesquisável: Tipo de Atividade */}
          <div ref={comboboxTipoRef} className="relative">
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-600">
              Tipo de Atividade
            </label>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={buscaTipo}
                onFocus={() => {
                  setDropdownTipoAberto(true)
                  setBuscaTipo('')
                }}
                onChange={(e) => {
                  setBuscaTipo(e.target.value)
                  setDropdownTipoAberto(true)
                }}
                placeholder="Pesquise ou selecione o tipo..."
                className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-9 text-sm text-slate-700 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
              />
              <button
                type="button"
                tabIndex={-1}
                onClick={() => {
                  const proximoEstado = !dropdownTipoAberto
                  setDropdownTipoAberto(proximoEstado)
                  if (proximoEstado) setBuscaTipo('')
                  else setBuscaTipo(tipoSelecionado)
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer text-slate-400 hover:text-slate-600"
              >
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${
                    dropdownTipoAberto ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>

            {dropdownTipoAberto && (
              <ul className="absolute z-20 mt-1.5 max-h-44 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                {tiposFiltrados.length === 0 ? (
                  <li className="px-4 py-2.5 text-xs text-slate-400">
                    Nenhum tipo encontrado para "{buscaTipo}".
                  </li>
                ) : (
                  tiposFiltrados.map((tipo) => {
                    const selecionado = tipo === tipoSelecionado
                    return (
                      <li key={tipo}>
                        <button
                          type="button"
                          onClick={() => {
                            setTipoSelecionado(tipo)
                            setBuscaTipo(tipo)
                            setDropdownTipoAberto(false)
                          }}
                          className={`flex w-full cursor-pointer items-center justify-between px-4 py-2 text-left text-sm transition-colors ${
                            selecionado
                              ? 'bg-blue-50/70 font-semibold text-[#1D4ED8]'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span>{tipo}</span>
                          {selecionado && (
                            <Check className="h-4 w-4 shrink-0 text-[#1D4ED8]" />
                          )}
                        </button>
                      </li>
                    )
                  })
                )}
              </ul>
            )}
          </div>

          {/* Horas e Data */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                Carga Horária (h)
              </label>
              <input
                type="number"
                min={1}
                max={500}
                required
                value={horas}
                onChange={(e) => setHoras(e.target.value)}
                placeholder="Ex: 8"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-700 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-600">
                Data de Realização
              </label>
              <input
                type="date"
                required
                value={dataAtividade}
                onChange={(e) => setDataAtividade(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>

          {/* Documentos Anexos */}
          <div>
            <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-slate-600">
              DOCUMENTOS ANEXOS
            </label>

            <div
              onClick={() => inputArquivoRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault()
                setArrastandoArquivo(true)
              }}
              onDragLeave={() => setArrastandoArquivo(false)}
              onDrop={(e) => {
                e.preventDefault()
                setArrastandoArquivo(false)
                processarArquivosSelecionados(e.dataTransfer.files)
              }}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-5 text-center transition-colors ${
                arrastandoArquivo
                  ? 'border-[#1D4ED8] bg-blue-50/50'
                  : 'border-slate-300 bg-white hover:border-[#1D4ED8] hover:bg-slate-50/70'
              }`}
            >
              <input
                ref={inputArquivoRef}
                type="file"
                multiple
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={(e) => {
                  processarArquivosSelecionados(e.target.files)
                  e.target.value = ''
                }}
                className="hidden"
              />
              <p className="text-sm font-medium text-slate-500">
                Arraste arquivos ou clique para selecionar
              </p>
              <p className="mt-1 text-xs text-slate-400">
                PDF, JPG ou PNG · máx. 5MB por arquivo
              </p>
            </div>

            {erroArquivo && (
              <p className="mt-1.5 text-xs font-medium text-[#DC2626]">
                {erroArquivo}
              </p>
            )}

            {arquivosAnexos.length > 0 && (
              <ul className="mt-2.5 space-y-1.5">
                {arquivosAnexos.map((arquivo, idx) => (
                  <li
                    key={`${arquivo.name}-${idx}`}
                    className="flex items-center justify-between rounded-lg border border-slate-200/80 bg-slate-50 px-3 py-1.5 text-xs text-slate-700"
                  >
                    <span className="truncate font-medium">{arquivo.name}</span>
                    <button
                      type="button"
                      onClick={() => removerArquivo(idx)}
                      className="ml-3 shrink-0 cursor-pointer font-semibold text-[#DC2626] hover:underline"
                    >
                      Remover
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {erro && (
            <p role="alert" className="text-xs font-medium text-[#DC2626]">
              {erro}
            </p>
          )}

          {/* Botões Lado a Lado */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={handleFechar}
              disabled={enviando}
              className="w-full cursor-pointer rounded-xl border border-slate-200 bg-white py-2.5 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={enviando}
              className="w-full cursor-pointer rounded-xl bg-[#1D4ED8] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {enviando ? 'Enviando...' : 'Enviar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}