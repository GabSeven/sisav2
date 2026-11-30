import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, Bell, CheckCheck, Search } from 'lucide-react'

import {
  useNotificacoes,
} from '@/modules/notificacoes/useNotificacoes'
import type { NotificacaoItem } from '@/modules/notificacoes/api'

export type { NotificacaoItem } from '@/modules/notificacoes/api'

interface HeaderProps {
  titulo: string
  subtitulo?: string
  perfil?: 'aluno' | 'professor'
  busca?: string
  onBuscaChange?: (valor: string) => void
  placeholderBusca?: string
  notificacoes?: NotificacaoItem[]
  onMarcarComoLida?: (id: number) => void | Promise<void>
  onMarcarTodasComoLidas?: () => void | Promise<void>
}

export function Header({
  titulo,
  subtitulo,
  perfil = 'aluno',
  busca = '',
  onBuscaChange,
  placeholderBusca = 'Buscar...',
  notificacoes,
  onMarcarComoLida,
  onMarcarTodasComoLidas,
}: HeaderProps) {
  // Telas que já recebem notificações da própria API não precisam de outra consulta.
  const notificacoesExplicitas = notificacoes !== undefined
  const notificacoesApi = useNotificacoes(perfil, {
    enabled: !notificacoesExplicitas,
  })

  const notificacoesBase = notificacoes ?? notificacoesApi.notificacoes

  const [abaNotificacoesAberta, setAbaNotificacoesAberta] = useState(false)
  const [lidasLocalmente, setLidasLocalmente] = useState<Set<number>>(() => new Set())
  const [filtroAba, setFiltroAba] = useState<'todas' | 'nao_lidas'>('todas')

  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickFora(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setAbaNotificacoesAberta(false)
      }
    }
    document.addEventListener('mousedown', handleClickFora)
    return () => document.removeEventListener('mousedown', handleClickFora)
  }, [])

  const listaNotificacoes = useMemo(
    () =>
      notificacoesBase.map((item) =>
        lidasLocalmente.has(item.id) ? { ...item, lida: true } : item,
      ),
    [notificacoesBase, lidasLocalmente],
  )

  const totalNaoLidas = listaNotificacoes.filter((item) => !item.lida).length

  const notificacoesExibidas =
    filtroAba === 'nao_lidas'
      ? listaNotificacoes.filter((item) => !item.lida)
      : listaNotificacoes

  async function handleMarcarComoLida(id: number) {
    const alvo = listaNotificacoes.find((item) => item.id === id)
    if (!alvo || alvo.lida) return

    setLidasLocalmente((anteriores) => new Set(anteriores).add(id))

    try {
      const persistir = onMarcarComoLida ?? notificacoesApi.marcarComoLida
      await persistir(id)
    } catch {
      setLidasLocalmente((anteriores) => {
        const proximas = new Set(anteriores)
        proximas.delete(id)
        return proximas
      })
    }
  }

  async function handleMarcarTodasComoLidas() {
    const naoLidasIds = listaNotificacoes
      .filter((item) => !item.lida)
      .map((item) => item.id)
    if (naoLidasIds.length === 0) return

    setLidasLocalmente((anteriores) => {
      const proximas = new Set(anteriores)
      for (const id of naoLidasIds) proximas.add(id)
      return proximas
    })

    try {
      const persistir = onMarcarTodasComoLidas ?? notificacoesApi.marcarTodasComoLidas
      await persistir()
    } catch {
      setLidasLocalmente((anteriores) => {
        const proximas = new Set(anteriores)
        for (const id of naoLidasIds) proximas.delete(id)
        return proximas
      })
    }
  }

  return (
    <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/70 bg-white px-8 py-5">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          {titulo}
        </h1>
        {subtitulo && (
          <p className="mt-0.5 text-xs font-medium text-slate-400">{subtitulo}</p>
        )}
      </div>

      <div className="flex items-center gap-4">
        {/* Barra de busca opcional */}
        {onBuscaChange && (
          <div className="relative w-64 sm:w-72">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={busca}
              onChange={(event) => onBuscaChange(event.target.value)}
              placeholder={placeholderBusca}
              className="w-full rounded-xl border border-slate-200/80 bg-[#F1F5F9]/70 py-2 pl-10 pr-4 text-sm text-slate-700 placeholder:text-slate-400 transition-colors focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
            />
          </div>
        )}

        {/* Sino + Aba Suspensa de Notificações */}
        <div ref={dropdownRef} className="relative">
          <button
            type="button"
            onClick={() => setAbaNotificacoesAberta((prev) => !prev)}
            className={`relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl transition-colors ${
              abaNotificacoesAberta
                ? 'bg-blue-50 text-[#1D4ED8]'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
            aria-label="Notificações"
          >
            <Bell className="h-5 w-5" />
            {totalNaoLidas > 0 && (
              <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#DC2626] px-1 text-[10px] font-bold text-white">
                {totalNaoLidas}
              </span>
            )}
          </button>

          {/* Painel / Aba de Notificações */}
          {abaNotificacoesAberta && (
            <div className="absolute right-0 z-50 mt-2.5 w-80 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xl sm:w-96">
              {/* Cabeçalho da Aba */}
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    Notificações
                  </h3>
                  {totalNaoLidas > 0 && (
                    <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-[#1D4ED8]">
                      {totalNaoLidas} nova{totalNaoLidas > 1 ? 's' : ''}
                    </span>
                  )}
                </div>

                {totalNaoLidas > 0 && (
                  <button
                    type="button"
                    onClick={handleMarcarTodasComoLidas}
                    className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-[#1D4ED8] transition-colors hover:text-blue-800"
                  >
                    <CheckCheck className="h-3.5 w-3.5" />
                    <span>Marcar lidas</span>
                  </button>
                )}
              </div>

              {/* Abas de Filtro: Todas | Não lidas */}
              <div className="flex border-b border-slate-100 bg-slate-50/50 px-5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setFiltroAba('todas')}
                  className={`cursor-pointer border-b-2 py-2.5 pr-4 transition-colors ${
                    filtroAba === 'todas'
                      ? 'border-[#1D4ED8] text-[#1D4ED8]'
                      : 'border-transparent text-slate-400 hover:text-slate-600'
                  }`}
                >
                  Todas ({listaNotificacoes.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFiltroAba('nao_lidas')}
                  className={`cursor-pointer border-b-2 px-4 py-2.5 transition-colors ${
                    filtroAba === 'nao_lidas'
                      ? 'border-[#1D4ED8] text-[#1D4ED8]'
                      : 'border-transparent text-slate-400 hover:text-slate-600'
                  }`}
                >
                  Não lidas ({totalNaoLidas})
                </button>
              </div>

              {/* Lista de Notificações */}
              <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                {notificacoesApi.isPending && !notificacoesExplicitas ? (
                  <div className="px-5 py-10 text-center text-xs text-slate-400">
                    Carregando notificações...
                  </div>
                ) : notificacoesApi.error && !notificacoesExplicitas ? (
                  <div className="px-5 py-10 text-center text-xs text-red-600">
                    <p>Não foi possível carregar as notificações.</p>
                    <button
                      type="button"
                      onClick={() => void notificacoesApi.refetch()}
                      className="mt-2 cursor-pointer font-semibold underline"
                    >
                      Tentar novamente
                    </button>
                  </div>
                ) : notificacoesExibidas.length === 0 ? (
                  <div className="px-5 py-10 text-center text-xs text-slate-400">
                    Nenhuma notificação por aqui.
                  </div>
                ) : (
                  notificacoesExibidas.map((item) => {
                    const isAlertaFrequencia =
                      perfil === 'aluno' && item.tipo === 'frequencia'

                    return (
                      <div
                        key={item.id}
                        onClick={() => void handleMarcarComoLida(item.id)}
                        className={`flex cursor-pointer items-start gap-3.5 px-5 py-3.5 transition-colors ${
                          item.lida
                            ? 'bg-white hover:bg-slate-50/70'
                            : isAlertaFrequencia
                              ? 'bg-[#FEE2E2]/35 hover:bg-[#FEE2E2]/55'
                              : 'bg-blue-50/35 hover:bg-blue-50/60'
                        }`}
                      >
                        <span
                          className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                            item.lida
                              ? 'bg-slate-200'
                              : isAlertaFrequencia
                                ? 'bg-[#DC2626]'
                                : 'bg-[#1D4ED8]'
                          }`}
                        />

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            {isAlertaFrequencia && (
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#DC2626]" />
                            )}
                            <p
                              className={`text-xs ${
                                item.lida
                                  ? 'font-medium text-slate-700'
                                  : isAlertaFrequencia
                                    ? 'font-bold text-[#DC2626]'
                                    : 'font-bold text-slate-900'
                              }`}
                            >
                              {item.titulo}
                            </p>
                          </div>

                          <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                            {item.descricao}
                          </p>
                          <p className="mt-1 text-[11px] font-medium text-slate-400">
                            {item.data}
                          </p>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
