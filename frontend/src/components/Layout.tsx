import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Outlet, useLocation, useNavigate } from 'react-router'
import { limparSessao } from '@/modules/auth/session'
import { buscarPerfil } from '@/modules/usuarios/api'
import { Sidebar } from './SideBar'
import type { PerfilSidebar, RotaSidebarId, UsuarioSidebar } from './SideBar'

interface LayoutProps {
  perfil: PerfilSidebar
}

const MAPA_ROTAS_SIDEBAR: Record<string, RotaSidebarId> = {
  '/aluno': 'inicio',
  '/aluno/notas-faltas': 'notas-faltas',
  '/aluno/horario': 'horario',
  '/aluno/historico': 'historico',
  '/aluno/atividades': 'atividades',
  '/aluno/solicitacoes': 'solicitacoes',
  '/aluno/mensagens': 'mensagens',
  '/aluno/perfil': 'perfil',

  '/professor': 'inicio',
  '/professor/turmas': 'minhas-turmas',
  '/professor/notas': 'lancar-notas',
  '/professor/faltas': 'lancar-faltas',
  '/professor/alunos-afastados': 'alunos-afastados',
  '/professor/alunos-risco': 'alunos-risco',
  '/professor/fechar-disciplina': 'fechar-disciplina',
  '/professor/criterios': 'criterios-avaliacao',
  '/professor/mensagens': 'mensagens',

  '/gestor': 'inicio',
}

const ROTULO_PERFIL: Record<PerfilSidebar, string> = {
  aluno: 'UEM · Aluno',
  professor: 'UEM · Professor',
  gestor: 'UEM · Gestor',
}

export function Layout({ perfil }: LayoutProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const queryClient = useQueryClient()

  // Mesma chave usada pela tela de perfil: alterações no usuário refletem no Sidebar.
  const { data: perfilUsuario } = useQuery({
    queryKey: ['perfil-usuario'],
    queryFn: buscarPerfil,
    staleTime: 5 * 60 * 1000,
  })

  const usuario: UsuarioSidebar | undefined = perfilUsuario
    ? {
        nome: perfilUsuario.nome,
        identificacao: perfilUsuario.matricula,
        perfil: ROTULO_PERFIL[perfil],
        fotoUrl: perfilUsuario.foto_url ?? undefined,
      }
    : undefined

  // Remove barra final (ex: "/aluno/" -> "/aluno") e descobre o item ativo
  const caminhoAtual = location.pathname.replace(/\/+$/, '') || '/'
  const itemAtivo: RotaSidebarId = MAPA_ROTAS_SIDEBAR[caminhoAtual] ?? 'inicio'

  const handleSair = () => {
    limparSessao()
    queryClient.clear()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#F1F5F9]">
      {/* Coluna fixa à esquerda */}
      <Sidebar
        perfil={perfil}
        itemAtivo={itemAtivo}
        usuario={usuario}
        onSelectItem={(item) => navigate(item.path)}
        onSair={handleSair}
      />

      {/* Área dinâmica à direita onde cada página será renderizada */}
      <main className="flex flex-1 flex-col overflow-y-auto">
        <Outlet />
      </main>
    </div>
  )
}
