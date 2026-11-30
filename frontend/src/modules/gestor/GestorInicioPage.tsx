import { Header } from '@/components/header'

export function GestorInicioPage() {
  return (
    <div className="min-h-screen bg-[#F1F5F9]">
      <Header
        titulo="Início"
        subtitulo="UEM · Gestor"
        // Ainda não há endpoint de notificações para gestor.
        notificacoes={[]}
      />

      <main className="px-8 py-6">
        <section className="rounded-2xl border border-slate-200/70 bg-white p-6 shadow-sm">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Painel do Gestor
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Gestão acadêmica e relatórios em breve.
          </p>
        </section>
      </main>
    </div>
  )
}
