import type { ReactNode } from 'react'
import { Navigate, Route, Routes, useNavigate } from 'react-router'

import { AlunoInicio } from '@/modules/aluno/AlunoInicioPage'
import {
  login,
  redefinirSenha,
  solicitarRecuperacaoSenha,
  type Credenciais,
  type Perfil,
} from '@/modules/auth/api'
import { LoginPage } from '@/modules/auth/LoginPage'
import { EsqueceuSenhaPage } from '@/modules/auth/EsqueceuSenhaPage'
import { RedefinirSenhaPage } from '@/modules/auth/RedefinirSenhaPage'
import { lerSessao, rotaInicialPorPerfil, salvarSessao } from '@/modules/auth/session'
import { Painel } from '@/modules/painel/Painel'
import { Layout } from '@/components/Layout'

import { ProfessorNotas } from '@/modules/professor/ProfessorNotasPage'
import { FecharDisciplina } from '@/modules/professor/ProfessorFecharDisciplinaPage'
import { ProfessorLancarFaltasPage } from '@/modules/professor/ProfessorLancarFaltasPage'
import { AlunoSolicitacoesPage } from '@/modules/aluno/AlunoSolicitacaoPage'
import { AlunoAtividadesAACPage } from '@/modules/aluno/AlunoAtividadesAACPage'
import { ProfessorAlunosAfastadosPage } from '@/modules/professor/ProfessorAlunosAfastadosPage'
import { AlunoPerfilPage } from '@/modules/aluno/AlunoPerfilPage'
import { ProfessorInicioPage } from '@/modules/professor/ProfessorInicioPage'

function RequireAuth({
  children,
  perfil,
}: {
  children: ReactNode
  perfil?: Perfil
}) {
  const sessao = lerSessao()

  if (sessao === null) {
    return <Navigate to="/login" replace />
  }

  if (perfil !== undefined && sessao.perfil !== perfil) {
    return <Navigate to={rotaInicialPorPerfil[sessao.perfil]} replace />
  }

  return <>{children}</>
}

function LoginRoute() {
  const navegar = useNavigate()

  async function autenticar(credenciais: Credenciais) {
    const sessao = await login(credenciais)
    salvarSessao(sessao)
    navegar(rotaInicialPorPerfil[sessao.perfil], { replace: true })
  }

  return <LoginPage onSubmit={autenticar} />
}

function EsqueceuSenhaRoute() {
  return <EsqueceuSenhaPage onSubmit={solicitarRecuperacaoSenha} />
}

function RedefinirSenhaRoute() {
  return <RedefinirSenhaPage onSubmit={redefinirSenha} />
}

export function AppRouter() {
  return (
    <Routes>
      <Route path="/login" element={<LoginRoute />} />
      <Route path="/esqueceu-senha" element={<EsqueceuSenhaRoute />} />
      <Route path="/redefinir-senha" element={<RedefinirSenhaRoute />} />

      {/* Área do Aluno com Sidebar */}
      <Route
        element={
          <RequireAuth perfil="aluno">
            <Layout perfil="aluno" />
          </RequireAuth>
        }
      >
        <Route path="/aluno" element={<AlunoInicio />} />
        <Route
          path="/aluno/notas-faltas"
          element={
            <Painel
              titulo="Notas e Faltas"
              descricao="Boletim acadêmico, médias e projeção de notas."
            />
          }
        />
        <Route
          path="/aluno/horario"
          element={<Painel titulo="Horário de Aulas" descricao="Grade horária do semestre." />}
        />
        <Route
          path="/aluno/historico"
          element={<Painel titulo="Histórico Escolar" descricao="Notas e Faltas das disciplinas cursadas." />}
        />

        <Route path="/aluno/atividades" element={<AlunoAtividadesAACPage />} />
        <Route path="/aluno/solicitacoes" element={<AlunoSolicitacoesPage />} />
        <Route
          path="/aluno/mensagens"
          element={<Painel titulo="Mensagens" descricao="Comunicados e mensagens de Alunos e Professores" />}
        />
        <Route path="/aluno/perfil" element={<AlunoPerfilPage />} />
      </Route>

      {/* Área do Professor com Sidebar */}
      <Route
        element={
          <RequireAuth perfil="professor">
            <Layout perfil="professor" />
          </RequireAuth>
        }
      >
        <Route path="/professor" element={<ProfessorInicioPage />} />

        <Route
          path="/professor/turmas"
          element={<Painel titulo="Minhas Turmas" descricao="Turmas atribuídas no semestre." />}
        />

        <Route path="/professor/notas" element={<ProfessorNotas />} />
        <Route path="/professor/faltas" element={<ProfessorLancarFaltasPage />} />
        <Route
          path="/professor/alunos-afastados"
          element={<ProfessorAlunosAfastadosPage />}
        />
        <Route
          path="/professor/alunos-risco"
          element={<Painel titulo="Alunos em Risco" descricao="Alertas de reprovação por nota ou falta." />}
        />

        <Route path="/professor/fechar-disciplina" element={<FecharDisciplina />} />
        <Route
          path="/professor/criterios"
          element={<Painel titulo="Critérios de Avaliação" descricao="Configuração de pesos e avaliações." />}
        />
        <Route
          path="/professor/mensagens"
          element={<Painel titulo="Mensagens" descricao="Comunicação com as turmas." />}
        />
      </Route>

      <Route
        path="/gestor"
        element={
          <RequireAuth perfil="gestor">
            <Painel
              titulo="Painel do Gestor"
              descricao="Em breve: gestão acadêmica e relatórios."
            />
          </RequireAuth>
        }
      />

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}
