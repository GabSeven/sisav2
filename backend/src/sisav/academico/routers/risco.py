"""Alunos em risco de reprovação (H015) e exportação da lista (CSV/PDF).

Só lê dados e reaproveita o cálculo de média e situação de services/calculo.py,
o mesmo usado no fechamento da turma.
"""

import csv
import io
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from fpdf import FPDF
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from sisav.academico.models import (
    Avaliacao,
    Disciplina,
    Matricula,
    Nota,
    RegistroFrequencia,
    SituacaoAluno,
)
from sisav.academico.schemas.risco import (
    AlunoRiscoResponse,
    AlunosRiscoResponse,
    SituacaoRisco,
)
from sisav.academico.services.agregacao import (
    criterios_da_matricula,
    exame_da_turma,
    valor_da_nota,
)
from sisav.academico.services.calculo import calcular_situacao, de_centesimos, media_pre_exame
from sisav.academico.services.frequencia import excedeu_limite, limite_de_faltas
from sisav.academico.services.permissoes import turma_para_leitura
from sisav.auth.dependencies import get_current_user_id
from sisav.core.db import get_db
from sisav.usuarios.models import Usuario

router = APIRouter(prefix="/academico", tags=["Acadêmico"])

TRADUCAO_SITUACAO = {
    SituacaoAluno.APROVADO: SituacaoRisco.REGULAR,
    SituacaoAluno.EXAME_FINAL: SituacaoRisco.EM_EXAME,
    SituacaoAluno.REP_POR_FALTA: SituacaoRisco.REPROVADO_POR_FALTA,
    SituacaoAluno.REPROVADO: SituacaoRisco.REPROVADO,
}


async def _calcular_risco(turma_id: int, usuario_id: int, db: AsyncSession) -> AlunosRiscoResponse:
    turma = await turma_para_leitura(turma_id, usuario_id, db)
    disciplina = await db.get(Disciplina, turma.disciplina_id)

    matriculas = (
        await db.execute(
            select(Matricula.id, Matricula.aluno_id, Usuario.nome)
            .join(Usuario, Matricula.aluno_id == Usuario.id)
            .where(Matricula.turma_id == turma_id)
            .order_by(Usuario.nome)
        )
    ).all()
    matricula_ids = [m.id for m in matriculas]

    avaliacoes = (
        await db.scalars(
            select(Avaliacao).where(Avaliacao.turma_id == turma_id).order_by(Avaliacao.id)
        )
    ).all()
    notas_por_chave = {
        (nota.matricula_id, nota.avaliacao_id): nota
        for nota in (
            await db.scalars(select(Nota).where(Nota.matricula_id.in_(matricula_ids)))
        ).all()
    }
    faltas_por_matricula = {
        matricula_id: int(total)
        for matricula_id, total in (
            await db.execute(
                select(RegistroFrequencia.matricula_id, func.sum(RegistroFrequencia.faltas))
                .where(RegistroFrequencia.matricula_id.in_(matricula_ids))
                .group_by(RegistroFrequencia.matricula_id)
            )
        ).all()
    }

    exame = exame_da_turma(avaliacoes)
    limite = limite_de_faltas(disciplina.carga_horaria)
    alunos: list[AlunoRiscoResponse] = []
    for matricula_id, aluno_id, nome in matriculas:
        total_faltas = faltas_por_matricula.get(matricula_id, 0)
        reprovou_falta = excedeu_limite(total_faltas, disciplina.carga_horaria)
        criterios = criterios_da_matricula(avaliacoes, notas_por_chave, matricula_id)

        media: int | None = None
        if criterios:
            media = media_pre_exame(criterios)
            nota_exame = valor_da_nota(notas_por_chave, matricula_id, exame.id) if exame else None
            resultado = calcular_situacao(
                media, excedeu_limite=reprovou_falta, nota_exame=nota_exame
            )
            situacao = TRADUCAO_SITUACAO[resultado.situacao]
        elif reprovou_falta:
            situacao = SituacaoRisco.REPROVADO_POR_FALTA
        else:
            situacao = SituacaoRisco.SEM_NOTAS

        alunos.append(
            AlunoRiscoResponse(
                matricula_id=matricula_id,
                aluno_id=aluno_id,
                nome=nome,
                media_parcial=de_centesimos(media) if media is not None else None,
                total_faltas=total_faltas,
                limite_faltas=limite,
                situacao=situacao,
                em_risco=situacao
                in {
                    SituacaoRisco.EM_EXAME,
                    SituacaoRisco.REPROVADO_POR_FALTA,
                    SituacaoRisco.REPROVADO,
                },
            )
        )

    return AlunosRiscoResponse(
        turma_id=turma.id,
        disciplina=disciplina.nome,
        codigo_turma=turma.codigo,
        total_alunos=len(alunos),
        em_exame=sum(a.situacao == SituacaoRisco.EM_EXAME for a in alunos),
        reprovados_por_falta=sum(a.situacao == SituacaoRisco.REPROVADO_POR_FALTA for a in alunos),
        alunos=alunos,
    )


@router.get("/turmas/{turma_id}/alunos-risco", response_model=AlunosRiscoResponse)
async def listar_alunos_risco(
    turma_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario_id: Annotated[int, Depends(get_current_user_id)],
    somente_risco: Annotated[bool, Query()] = True,
) -> AlunosRiscoResponse:
    """Alunos em exame ou reprovados (por nota ou falta). `somente_risco=false` lista todos."""
    resultado = await _calcular_risco(turma_id, usuario_id, db)
    if somente_risco:
        resultado.alunos = [a for a in resultado.alunos if a.em_risco]
    return resultado


# --- exportação (T015.2) -------------------------------------------------------

CABECALHO = ["Aluno", "Média parcial", "Faltas", "Limite de faltas", "Situação"]


def _linhas(dados: AlunosRiscoResponse) -> list[list[str]]:
    return [
        [
            a.nome,
            f"{a.media_parcial:.1f}".replace(".", ",") if a.media_parcial is not None else "-",
            str(a.total_faltas),
            str(a.limite_faltas),
            a.situacao.value,
        ]
        for a in dados.alunos
    ]


def gerar_csv(dados: AlunosRiscoResponse) -> bytes:
    """CSV com ';' e BOM, para abrir certo no Excel em português."""
    buffer = io.StringIO()
    escritor = csv.writer(buffer, delimiter=";")
    escritor.writerow(CABECALHO)
    escritor.writerows(_linhas(dados))
    return buffer.getvalue().encode("utf-8-sig")


def _latin1(texto: str) -> str:
    """As fontes padrão do PDF só têm latin-1 (cobre os acentos do português)."""
    return texto.encode("latin-1", "replace").decode("latin-1")


def gerar_pdf(dados: AlunosRiscoResponse) -> bytes:
    pdf = FPDF()
    pdf.add_page()
    pdf.set_font("Helvetica", "B", 14)
    pdf.cell(0, 10, _latin1("Alunos em exame / reprovação"), new_x="LMARGIN", new_y="NEXT")
    pdf.set_font("Helvetica", size=10)
    pdf.cell(
        0,
        7,
        _latin1(f"{dados.disciplina} - Turma {dados.codigo_turma}"),
        new_x="LMARGIN",
        new_y="NEXT",
    )
    pdf.ln(3)

    larguras = [70, 28, 20, 32, 40]
    pdf.set_font("Helvetica", "B", 9)
    for titulo, largura in zip(CABECALHO, larguras, strict=True):
        pdf.cell(largura, 7, _latin1(titulo), border=1)
    pdf.ln()
    pdf.set_font("Helvetica", size=9)
    for linha in _linhas(dados):
        for valor, largura in zip(linha, larguras, strict=True):
            pdf.cell(largura, 7, _latin1(valor), border=1)
        pdf.ln()
    if not dados.alunos:
        pdf.cell(0, 7, _latin1("Nenhum aluno em risco nesta turma."))
    return bytes(pdf.output())


@router.get("/turmas/{turma_id}/alunos-risco/exportar")
async def exportar_alunos_risco(
    turma_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario_id: Annotated[int, Depends(get_current_user_id)],
    formato: Annotated[Literal["csv", "pdf"], Query()] = "csv",
) -> Response:
    """Baixa a lista de alunos em risco da turma em CSV ou PDF."""
    dados = await _calcular_risco(turma_id, usuario_id, db)
    dados.alunos = [a for a in dados.alunos if a.em_risco]

    nome_arquivo = f"alunos-risco-turma-{turma_id}.{formato}"
    if formato == "csv":
        conteudo, tipo = gerar_csv(dados), "text/csv; charset=utf-8"
    else:
        conteudo, tipo = gerar_pdf(dados), "application/pdf"
    return Response(
        content=conteudo,
        media_type=tipo,
        headers={"Content-Disposition": f'attachment; filename="{nome_arquivo}"'},
    )