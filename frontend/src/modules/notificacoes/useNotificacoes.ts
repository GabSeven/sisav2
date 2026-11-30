import { useMemo } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'

import {
  listarNotificacoes,
  marcarNotificacoesLidas,
  paraItemNotificacao,
  type PerfilNotificacao,
} from './api'

export function chaveNotificacoes(perfil: PerfilNotificacao) {
  return ['notificacoes', perfil] as const
}

export function useNotificacoes(
  perfil: PerfilNotificacao,
  options?: { enabled?: boolean },
) {
  const queryClient = useQueryClient()
  const habilitado = options?.enabled ?? true

  const { data, isPending, error, refetch } = useQuery({
    queryKey: chaveNotificacoes(perfil),
    queryFn: () => listarNotificacoes(perfil),
    enabled: habilitado,
  })

  const notificacoes = useMemo(
    () => (data?.notificacoes ?? []).map(paraItemNotificacao),
    [data],
  )

  async function recarregar() {
    await queryClient.invalidateQueries({ queryKey: chaveNotificacoes(perfil) })
    if (perfil === 'aluno') {
      await queryClient.invalidateQueries({ queryKey: ['painel-aluno'] })
    }
  }

  async function marcarComoLida(id: number) {
    await marcarNotificacoesLidas([id])
    await recarregar()
  }

  async function marcarTodasComoLidas() {
    await marcarNotificacoesLidas()
    await recarregar()
  }

  return {
    notificacoes,
    naoLidas: data?.nao_lidas ?? notificacoes.filter((item) => !item.lida).length,
    isPending,
    error,
    refetch,
    marcarComoLida,
    marcarTodasComoLidas,
  }
}
