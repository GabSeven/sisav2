import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { Header } from '@/components/header'
import { lerSessao } from '@/modules/auth/session'
import {
  buscarUsuarios,
  enviarMensagem,
  listarConversa,
  listarConversas,
  marcarConversaLida,
  type UsuarioBusca,
} from './api'

export function MensagensPage({ perfil }: { perfil: 'aluno' | 'professor' }) {
  const sessao = lerSessao()
  const queryClient = useQueryClient()
  const [contatoId, setContatoId] = useState<number | null>(null)
  const [busca, setBusca] = useState('')
  const [assunto, setAssunto] = useState('')
  const [corpo, setCorpo] = useState('')

  const conversasQuery = useQuery({
    queryKey: ['mensagens-conversas'],
    queryFn: listarConversas,
  })

  const conversaQuery = useQuery({
    queryKey: ['mensagens-conversa', contatoId],
    queryFn: () => listarConversa(contatoId as number),
    enabled: contatoId !== null,
  })

  const buscaUsuarios = useQuery({
    queryKey: ['usuarios-mensagens', busca],
    queryFn: () => buscarUsuarios(busca),
    enabled: busca.trim().length >= 2,
  })

  const enviar = useMutation({
    mutationFn: enviarMensagem,
    onSuccess: async () => {
      setAssunto('')
      setCorpo('')
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['mensagens-conversas'] }),
        queryClient.invalidateQueries({ queryKey: ['mensagens-conversa', contatoId] }),
      ])
    },
  })

  const contatos = conversasQuery.data?.conversas.map((item) => item.contato) ?? []
  const selecionavel = useMemo<UsuarioBusca[]>(
    () => buscaUsuarios.data ?? [],
    [buscaUsuarios.data],
  )

  async function selecionarContato(id: number) {
    setContatoId(id)
    await marcarConversaLida(id).catch(() => undefined)
    await queryClient.invalidateQueries({ queryKey: ['mensagens-conversas'] })
  }

  async function enviarMensagemAtual() {
    if (contatoId === null || assunto.trim() === '' || corpo.trim() === '') return
    await enviar.mutateAsync({
      destinatario_id: contatoId,
      assunto: assunto.trim(),
      corpo: corpo.trim(),
    })
  }

  return (
    <div className="min-h-screen bg-[#F1F5F9]">
      <Header titulo="Mensagens" subtitulo="Conversas acadêmicas" perfil={perfil} />
      <main className="grid min-h-[calc(100vh-96px)] grid-cols-1 gap-0 px-8 py-6 md:grid-cols-[280px_1fr]">
        <aside className="rounded-l-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-100 p-4">
            <input
              value={busca}
              onChange={(event) => setBusca(event.target.value)}
              placeholder="Buscar pessoa..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div className="max-h-[520px] overflow-y-auto">
            {busca.trim().length >= 2 ? (
              selecionavel.map((contato) => (
                <button type="button" key={contato.id} onClick={() => void selecionarContato(contato.id)} className="w-full border-b border-slate-100 px-4 py-3 text-left text-sm font-semibold text-slate-700 hover:bg-slate-50">
                  {contato.nome}
                  <span className="block text-xs font-normal text-slate-400">{contato.perfil}</span>
                </button>
              ))
            ) : (
              contatos.map((contato) => (
                <button type="button" key={contato.id} onClick={() => void selecionarContato(contato.id)} className={`w-full border-b border-slate-100 px-4 py-3 text-left text-sm font-semibold hover:bg-slate-50 ${contatoId === contato.id ? 'bg-blue-50 text-blue-700' : 'text-slate-700'}`}>
                  {contato.nome}
                  <span className="block text-xs font-normal text-slate-400">{contato.perfil}</span>
                </button>
              ))
            )}
          </div>
        </aside>
        <section className="flex min-h-[520px] flex-col rounded-r-2xl border border-l-0 border-slate-200 bg-white">
          {contatoId === null ? (
            <div className="grid flex-1 place-items-center text-sm text-slate-400">Selecione uma conversa ou busque um usuário.</div>
          ) : conversaQuery.isPending ? (
            <div className="p-6 text-sm text-slate-500">Carregando conversa...</div>
          ) : conversaQuery.error || !conversaQuery.data ? (
            <div className="p-6 text-sm text-red-600">Não foi possível carregar a conversa.</div>
          ) : (
            <>
              <div className="border-b border-slate-100 px-5 py-4">
                <h2 className="font-display font-bold text-slate-900">{conversaQuery.data.contato.nome}</h2>
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto p-5">
                {conversaQuery.data.mensagens.map((mensagem) => {
                  const propria = mensagem.remetente_id === sessao?.usuarioId
                  return (
                    <div key={mensagem.id} className={`flex ${propria ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[75%] rounded-2xl px-4 py-3 ${propria ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-800'}`}>
                        <p className="text-xs font-bold">{mensagem.assunto}</p>
                        <p className="mt-1 text-sm">{mensagem.corpo}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
              <div className="grid gap-2 border-t border-slate-100 p-4 sm:grid-cols-[180px_1fr_auto]">
                <input value={assunto} onChange={(event) => setAssunto(event.target.value)} placeholder="Assunto" maxLength={150} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                <input value={corpo} onChange={(event) => setCorpo(event.target.value)} placeholder="Mensagem" maxLength={5000} className="rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                <button type="button" onClick={() => void enviarMensagemAtual()} disabled={enviar.isPending || !assunto.trim() || !corpo.trim()} className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                  Enviar
                </button>
              </div>
              {enviar.error && <p className="px-4 pb-3 text-sm text-red-600">{enviar.error instanceof Error ? enviar.error.message : 'Não foi possível enviar.'}</p>}
            </>
          )}
        </section>
      </main>
    </div>
  )
}
