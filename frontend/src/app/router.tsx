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
import { PainelNotasFaltasAluno } from '@/components/PainelNotasFaltasAluno'

import { ProfessorNotas } from '@/modules/professor/ProfessorNotasPage'
import { FecharDisciplina } from '@/modules/professor/ProfessorFecharDisciplinaPage'
import { ProfessorLancarFaltasPage } from '@/modules/professor/ProfessorLancarFaltasPage'
import { AlunoSolicitacoesPage } from '@/modules/aluno/AlunoSolicitacaoPage'
import { AlunoAtividadesAACPage } from '@/modules/aluno/AlunoAtividadesAACPage'
import { ProfessorAlunosAfastadosPage } from '@/modules/professor/ProfessorAlunosAfastadosPage'
import { AlunoPerfilPage } from '@/modules/aluno/AlunoPerfilPage'
import { ProfessorInicioPage } from '@/modules/professor/ProfessorInicioPage'
import { GestorInicioPage } from '@/modules/gestor/GestorInicioPage'
import { ProfessorTurmasPage } from '@/modules/professor/ProfessorTurmasPage'
import { ProfessorAlunosRiscoPage } from '@/modules/professor/ProfessorAlunosRiscoPage'
import { AlunoHorarioPage } from '@/modules/aluno/AlunoHorarioPage'
import { AlunoHistoricoPage } from '@/modules/aluno/AlunoHistoricoPage'
import { MensagensPage } from '@/modules/mensagens/MensagensPage'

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
        <Route path="/aluno/notas-faltas" element={<PainelNotasFaltasAluno />} />
        <Route
          path="/aluno/horario"
          element={<AlunoHorarioPage />}
        />
        <Route
          path="/aluno/historico"
          element={<AlunoHistoricoPage />}
        />

        <Route path="/aluno/atividades" element={<AlunoAtividadesAACPage />} />
        <Route path="/aluno/solicitacoes" element={<AlunoSolicitacoesPage />} />
        <Route
          path="/aluno/mensagens"
          element={<MensagensPage perfil="aluno" />}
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
          element={<ProfessorTurmasPage />}
        />

        <Route path="/professor/notas" element={<ProfessorNotas />} />
        <Route path="/professor/faltas" element={<ProfessorLancarFaltasPage />} />
        <Route
          path="/professor/alunos-afastados"
          element={<ProfessorAlunosAfastadosPage />}
        />
        <Route
          path="/professor/alunos-risco"
          element={<ProfessorAlunosRiscoPage />}
        />

        <Route path="/professor/fechar-disciplina" element={<FecharDisciplina />} />
        <Route
          path="/professor/criterios"
          element={<Painel titulo="Critérios de Avaliação" descricao="Configuração de pesos e avaliações." />}
        />
        <Route
          path="/professor/mensagens"
          element={<MensagensPage perfil="professor" />}
        />
      </Route>

      {/* Área do Gestor com Sidebar */}
      <Route
        element={
          <RequireAuth perfil="gestor">
            <Layout perfil="gestor" />
          </RequireAuth>
        }
      >
        <Route path="/gestor" element={<GestorInicioPage />} />
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}
