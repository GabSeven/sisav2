"""Seed de desenvolvimento do SISAV 2.

Uso:
    cd backend
    .venv/bin/python seed_dev.py

O script é idempotente: reconcilia os usuários, turmas e registros marcados com
``[SEED]`` e preserva tudo o que não foi criado por ele. Senha de todos os
usuários gerenciados: ``senha123``.

A migration mais recente deve estar aplicada (``alembic upgrade head``).
"""

import asyncio
import base64
from datetime import UTC, date, datetime, time, timedelta

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from sisav.aac.models import AAC, SituacaoAAC, TipoAAC
from sisav.academico.models import (
    Avaliacao,
    ConsolidacaoAluno,
    CriterioAvaliacao,
    Curso,
    Disciplina,
    Matricula,
    Nota,
    RegistroFrequencia,
    SubcriterioAvaliacao,
    TipoAvaliacao,
    Turma,
)
from sisav.academico.services.calculo import para_centesimos
from sisav.academico.services.frequencia import limite_de_faltas
from sisav.afastamentos.models import Afastamento, TipoAfastamento
from sisav.auth.security import gerar_hash
from sisav.core.config import get_settings
from sisav.mensagens.models import Mensagem
from sisav.notificacoes.models import Notificacao, TipoNotificacao
from sisav.solicitacoes.models import (
    Solicitacao,
    StatusSolicitacao,
    TipoSolicitacao,
    gerar_protocolo,
)
from sisav.usuarios.models import Aluno, Perfil, Usuario

SENHA = "senha123"
MARCA = "[SEED]"
HOJE = date.today()
ANO = HOJE.year
SEM_INT = 1 if HOJE.month <= 6 else 2
SEM = f"{ANO}.{SEM_INT}"
ANO_ANTERIOR = ANO - 1

PDF_MINIMO = b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n"
PNG_MINIMO = base64.b64decode(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFAAH"
    "/q842iQAAAABJRU5ErkJggg=="
)

TEMPLATE = [
    (1, "Provas", 100, [(1, "P1", 60), (2, "P2", 40)]),
    (2, "Trabalhos", 100, [(1, "Trabalho final", 100)]),
]

USUARIOS = [
    ("aluno.teste", "Aluno Teste", Perfil.ALUNO, "aluno.teste@gmail.com", "(51) 99999-0001"),
    ("aluno.risco", "Aluno em Risco", Perfil.ALUNO, "aluno.risco@gmail.com", "(51) 99999-0002"),
    ("aluno.falta", "Aluno com Faltas", Perfil.ALUNO, "aluno.falta@gmail.com", "(51) 99999-0003"),
    ("prof.teste", "Professor Teste", Perfil.PROFESSOR, "prof.teste@gmail.com", "(51) 99999-0004"),
    ("gestor.teste", "Gestor Teste", Perfil.GESTOR, "gestor.teste@gmail.com", "(51) 99999-0005"),
]

DISCIPLINAS = {
    "Cálculo I": 90,
    "Construção de Software": 60,
    "Engenharia de Requisitos": 60,
    "Algoritmos e Estruturas de Dados I": 60,
    "Banco de Dados I": 60,
    "Sistemas Operacionais": 60,
    "Redes de Computadores": 90,
}

TURMAS = [
    ("T_CALC", "Cálculo I", "A", SEM, "B-101", "segunda", time(8, 0), time(9, 40), False),
    (
        "T_CS",
        "Construção de Software",
        "B",
        SEM,
        "I-12",
        "quarta",
        time(10, 0),
        time(11, 40),
        False,
    ),
    (
        "T_NOVA",
        "Engenharia de Requisitos",
        "C",
        SEM,
        "B-104",
        "terca",
        time(13, 30),
        time(15, 10),
        False,
    ),
    (
        "T_HIST_AP",
        "Algoritmos e Estruturas de Dados I",
        "A",
        f"{ANO_ANTERIOR}.1",
        "I-10",
        "segunda",
        time(8, 0),
        time(9, 40),
        True,
    ),
    (
        "T_HIST_EX",
        "Banco de Dados I",
        "A",
        f"{ANO_ANTERIOR}.1",
        "I-11",
        "terca",
        time(10, 0),
        time(11, 40),
        True,
    ),
    (
        "T_HIST_REP",
        "Sistemas Operacionais",
        "A",
        f"{ANO_ANTERIOR}.2",
        "I-20",
        "quarta",
        time(8, 0),
        time(9, 40),
        True,
    ),
    (
        "T_HIST_FALTA",
        "Redes de Computadores",
        "A",
        f"{ANO_ANTERIOR}.2",
        "I-21",
        "quinta",
        time(10, 0),
        time(11, 40),
        True,
    ),
]

MATRICULAS = {
    "T_CALC": ["aluno.teste", "aluno.risco", "aluno.falta"],
    "T_CS": ["aluno.teste", "aluno.risco"],
    "T_NOVA": ["aluno.teste", "aluno.risco"],
    "T_HIST_AP": ["aluno.teste"],
    "T_HIST_EX": ["aluno.teste"],
    "T_HIST_REP": ["aluno.teste"],
    "T_HIST_FALTA": ["aluno.teste"],
}

NOTAS = {
    "T_CALC": {
        "aluno.teste": {"1-1": 8.0, "1-2": 8.0, "2-1": 8.0},
        "aluno.risco": {"1-1": 5.0, "1-2": 5.0, "2-1": 5.0},
        "aluno.falta": {"1-1": 9.0, "1-2": 9.0, "2-1": 9.0},
    },
    "T_CS": {
        "aluno.teste": {"1-1": 7.0, "1-2": 7.0, "2-1": 7.0},
        "aluno.risco": {"1-1": 4.0, "1-2": 4.0, "2-1": 4.0, "EX": 5.5},
    },
    "T_HIST_AP": {"aluno.teste": {"1-1": 8.2, "1-2": 8.2, "2-1": 8.2}},
    "T_HIST_EX": {"aluno.teste": {"1-1": 5.5, "1-2": 5.5, "2-1": 5.5}},
    "T_HIST_REP": {"aluno.teste": {"1-1": 4.8, "1-2": 4.8, "2-1": 4.8, "EX": 4.0}},
    "T_HIST_FALTA": {"aluno.teste": {"1-1": 8.5, "1-2": 8.5, "2-1": 8.5}},
}

FALTAS = {
    "T_CALC": {"aluno.teste": 18, "aluno.risco": 10, "aluno.falta": 24},
    "T_CS": {"aluno.teste": 12, "aluno.risco": 5},
}

CONSOLIDACOES = {
    "T_HIST_AP": [("aluno.teste", 820, None, 820, 5, "Aprovado")],
    "T_HIST_EX": [("aluno.teste", 550, None, 550, 8, "Exame Final")],
    "T_HIST_REP": [("aluno.teste", 480, 400, 440, 7, "Reprovado")],
    "T_HIST_FALTA": [("aluno.teste", 850, None, 850, 24, "Rep. por Falta")],
}


def garantir_arquivo(caminho, conteudo: bytes) -> None:
    caminho.parent.mkdir(parents=True, exist_ok=True)
    if not caminho.exists() or not caminho.read_bytes().startswith(conteudo[:8]):
        caminho.write_bytes(conteudo)


async def garantir_usuario(db, login, nome, perfil, email, telefone, foto=None):
    usuario = await db.scalar(select(Usuario).where(Usuario.nome_de_usuario == login))
    if usuario is None:
        usuario = Usuario(nome_de_usuario=login)
        db.add(usuario)

    usuario.nome = nome
    usuario.perfil = perfil
    usuario.senha_hash = gerar_hash(SENHA)
    usuario.email_alternativo = email
    usuario.telefone = telefone
    if foto is not None:
        usuario.foto_perfil = foto
    await db.flush()
    return usuario


async def garantir_curso(db, nome):
    curso = await db.scalar(select(Curso).where(Curso.nome == nome))
    if curso is None:
        curso = Curso(nome=nome)
        db.add(curso)
        await db.flush()
    return curso


async def garantir_aluno(db, usuario, curso):
    aluno = await db.get(Aluno, usuario.id)
    if aluno is None:
        aluno = Aluno(id=usuario.id)
        db.add(aluno)
    aluno.curso_id = curso.id
    await db.flush()
    return aluno


async def garantir_disciplina(db, nome, carga_horaria):
    disciplina = await db.scalar(select(Disciplina).where(Disciplina.nome == nome).limit(1))
    if disciplina is None:
        disciplina = Disciplina(nome=nome, carga_horaria=carga_horaria)
        db.add(disciplina)
        await db.flush()
    else:
        disciplina.carga_horaria = carga_horaria
        await db.flush()
    return disciplina


async def garantir_template(db, disciplina):
    criterios_ids = (
        await db.scalars(
            select(CriterioAvaliacao.id).where(CriterioAvaliacao.disciplina_id == disciplina.id)
        )
    ).all()
    if criterios_ids:
        await db.execute(
            delete(SubcriterioAvaliacao).where(SubcriterioAvaliacao.criterio_id.in_(criterios_ids))
        )
        await db.execute(
            delete(CriterioAvaliacao).where(CriterioAvaliacao.disciplina_id == disciplina.id)
        )
        await db.flush()

    for ordem, nome, peso, subcriterios in TEMPLATE:
        criterio = CriterioAvaliacao(disciplina_id=disciplina.id, ordem=ordem, nome=nome, peso=peso)
        db.add(criterio)
        await db.flush()
        for sub_ordem, sub_nome, sub_peso in subcriterios:
            db.add(
                SubcriterioAvaliacao(
                    criterio_id=criterio.id,
                    ordem=sub_ordem,
                    nome=sub_nome,
                    peso=sub_peso,
                )
            )
    await db.flush()


async def garantir_turma(
    db, disciplina, professor, codigo, semestre, sala, dia, inicio, fim, fechada
):
    turma = await db.scalar(
        select(Turma)
        .where(
            Turma.disciplina_id == disciplina.id,
            Turma.codigo == codigo,
            Turma.semestre == semestre,
        )
        .limit(1)
    )
    if turma is None:
        turma = Turma(disciplina_id=disciplina.id, codigo=codigo, semestre=semestre)
        db.add(turma)

    turma.sala = sala
    turma.dia_semana = dia
    turma.horario_inicio = inicio
    turma.horario_fim = fim
    turma.professor_id = professor.id
    if fechada:
        turma.fechada_em = datetime.now(UTC) - timedelta(days=30)
        turma.fechada_por = professor.id
    else:
        turma.fechada_em = None
        turma.fechada_por = None
    await db.flush()
    return turma


async def garantir_matricula(db, aluno, turma, ano_letivo):
    matricula = await db.scalar(
        select(Matricula)
        .where(Matricula.aluno_id == aluno.id, Matricula.turma_id == turma.id)
        .limit(1)
    )
    if matricula is None:
        matricula = Matricula(aluno_id=aluno.id, turma_id=turma.id)
        db.add(matricula)
    matricula.ano_letivo = ano_letivo
    await db.flush()
    return matricula


async def garantir_avaliacoes(db, turma):
    existentes = (await db.scalars(select(Avaliacao).where(Avaliacao.turma_id == turma.id))).all()
    if existentes:
        for avaliacao in existentes:
            avaliacao.pai_id = None
        await db.flush()
        await db.execute(delete(Nota).where(Nota.avaliacao_id.in_([a.id for a in existentes])))
        await db.execute(delete(Avaliacao).where(Avaliacao.turma_id == turma.id))
        await db.flush()

    por_codigo: dict[str, Avaliacao] = {}
    criterios = (
        await db.scalars(
            select(CriterioAvaliacao)
            .where(CriterioAvaliacao.disciplina_id == turma.disciplina_id)
            .order_by(CriterioAvaliacao.ordem)
        )
    ).all()
    for criterio in criterios:
        pai = Avaliacao(
            turma_id=turma.id,
            codigo=str(criterio.ordem),
            nome=criterio.nome,
            peso=criterio.peso,
            tipo=TipoAvaliacao.CRITERIO.value,
        )
        db.add(pai)
        await db.flush()
        por_codigo[pai.codigo] = pai

        subcriterios = (
            await db.scalars(
                select(SubcriterioAvaliacao)
                .where(SubcriterioAvaliacao.criterio_id == criterio.id)
                .order_by(SubcriterioAvaliacao.ordem)
            )
        ).all()
        for sub in subcriterios:
            folha = Avaliacao(
                turma_id=turma.id,
                codigo=f"{criterio.ordem}-{sub.ordem}",
                nome=sub.nome,
                peso=sub.peso,
                tipo=TipoAvaliacao.AVALIACAO.value,
                pai_id=pai.id,
            )
            db.add(folha)
            await db.flush()
            por_codigo[folha.codigo] = folha

    exame = Avaliacao(
        turma_id=turma.id,
        codigo="EX",
        nome="Exame Final",
        peso=100,
        tipo=TipoAvaliacao.EXAME.value,
    )
    db.add(exame)
    await db.flush()
    por_codigo[exame.codigo] = exame
    return por_codigo


async def garantir_nota(db, avaliacao, matricula, valor):
    nota = await db.scalar(
        select(Nota)
        .where(Nota.avaliacao_id == avaliacao.id, Nota.matricula_id == matricula.id)
        .limit(1)
    )
    if nota is None:
        nota = Nota(avaliacao_id=avaliacao.id, matricula_id=matricula.id)
        db.add(nota)
    nota.valor = para_centesimos(valor)
    await db.flush()


async def garantir_faltas(db, matricula, turma, total):
    await db.execute(
        delete(RegistroFrequencia).where(RegistroFrequencia.matricula_id == matricula.id)
    )
    restante = total
    dia = HOJE
    while restante > 0:
        quantidade = min(4, restante)
        db.add(
            RegistroFrequencia(
                matricula_id=matricula.id,
                data=dia,
                horario_inicio=turma.horario_inicio,
                horario_fim=turma.horario_fim,
                faltas=quantidade,
            )
        )
        restante -= quantidade
        dia -= timedelta(days=1)
    await db.flush()


async def garantir_consolidacao(
    db, turma, matricula, media_pre, nota_exame, media_final, faltas, situacao
):
    consolidacao = await db.scalar(
        select(ConsolidacaoAluno)
        .where(
            ConsolidacaoAluno.turma_id == turma.id,
            ConsolidacaoAluno.matricula_id == matricula.id,
        )
        .limit(1)
    )
    if consolidacao is None:
        consolidacao = ConsolidacaoAluno(turma_id=turma.id, matricula_id=matricula.id)
        db.add(consolidacao)
    consolidacao.media_pre_exame = media_pre
    consolidacao.nota_exame = nota_exame
    consolidacao.media_final = media_final
    consolidacao.total_faltas = faltas
    consolidacao.limite_faltas = limite_de_faltas(turma.disciplina.carga_horaria)
    consolidacao.situacao = situacao
    consolidacao.criado_em = datetime.now(UTC) - timedelta(days=25)
    await db.flush()


async def limpar_marcados(db, modelo, campo):
    await db.execute(delete(modelo).where(getattr(modelo, campo).like(f"{MARCA}%")))
    await db.flush()


async def criar_notificacao(db, usuario, titulo, mensagem, tipo, lida, dias):
    db.add(
        Notificacao(
            usuario_id=usuario.id,
            titulo=f"{MARCA} {titulo}",
            mensagem=mensagem,
            tipo=tipo,
            lida=lida,
            criada_em=datetime.now(UTC) - timedelta(days=dias),
        )
    )


async def criar_mensagem(db, remetente, destinatario, assunto, corpo, lida, horas):
    db.add(
        Mensagem(
            remetente_id=remetente.id,
            destinatario_id=destinatario.id,
            assunto=f"{MARCA} {assunto}",
            corpo=corpo,
            lida=lida,
            criada_em=datetime.now(UTC) - timedelta(hours=horas),
        )
    )


async def criar_solicitacao(db, aluno, tipo, descricao, status, resposta, anexos, dias):
    criada_em = datetime.now(UTC) - timedelta(days=dias)
    solicitacao = Solicitacao(
        aluno_id=aluno.id,
        tipo=tipo,
        descricao=f"{MARCA} {descricao}",
        status=status,
        resposta_secretaria=resposta,
        anexos=anexos,
        criada_em=criada_em,
    )
    db.add(solicitacao)
    await db.flush()
    solicitacao.protocolo = gerar_protocolo(solicitacao.id, criada_em.year)
    await db.flush()


async def criar_aac(db, aluno, atividade, tipo, horas, data, situacao, anexos):
    db.add(
        AAC(
            aluno_id=aluno.id,
            atividade=f"{MARCA} {atividade}",
            tipo=tipo,
            horas=horas,
            data=data,
            situacao=situacao,
            anexos=anexos,
            criada_em=datetime.now(UTC) - timedelta(days=(HOJE - data).days + 1),
        )
    )


async def criar_afastamento(
    db, aluno, tipo, motivo, inicio, fim, notificado_em=None, notificado_por=None
):
    db.add(
        Afastamento(
            aluno_id=aluno.id,
            tipo=tipo,
            motivo=f"{MARCA} {motivo}",
            observacoes="Registro de demonstração criado pelo seed.",
            data_inicio=inicio,
            data_fim=fim,
            criado_em=datetime.now(UTC) - timedelta(days=45),
            notificado_em=notificado_em,
            notificado_por_id=notificado_por,
        )
    )


async def main() -> None:
    settings = get_settings()
    garantir_arquivo(settings.upload_dir / "seed-avatar.png", PNG_MINIMO)
    garantir_arquivo(settings.upload_dir / "solicitacoes" / "seed-atestado.pdf", PDF_MINIMO)
    garantir_arquivo(settings.upload_dir / "aac" / "seed-monitoria.pdf", PDF_MINIMO)

    engine = create_async_engine(settings.database_url)
    Session = async_sessionmaker(engine, expire_on_commit=False)

    async with Session() as db:
        usuarios: dict[str, Usuario] = {}
        for login, nome, perfil, email, telefone in USUARIOS:
            foto = "seed-avatar.png" if login == "aluno.teste" else None
            usuarios[login] = await garantir_usuario(db, login, nome, perfil, email, telefone, foto)

        curso = await garantir_curso(db, "Engenharia de Software")
        for login in ("aluno.teste", "aluno.risco", "aluno.falta"):
            await garantir_aluno(db, usuarios[login], curso)

        disciplinas: dict[str, Disciplina] = {}
        for nome, carga in DISCIPLINAS.items():
            disciplina = await garantir_disciplina(db, nome, carga)
            disciplinas[nome] = disciplina
            await garantir_template(db, disciplina)

        professor = usuarios["prof.teste"]
        turmas: dict[str, Turma] = {}
        for chave, nome, codigo, semestre, sala, dia, inicio, fim, fechada in TURMAS:
            turmas[chave] = await garantir_turma(
                db,
                disciplinas[nome],
                professor,
                codigo,
                semestre,
                sala,
                dia,
                inicio,
                fim,
                fechada,
            )

        matriculas: dict[tuple[str, str], Matricula] = {}
        for chave, logins in MATRICULAS.items():
            turma = turmas[chave]
            ano = int(turma.semestre.split(".")[0])
            for login in logins:
                matriculas[(chave, login)] = await garantir_matricula(
                    db, usuarios[login], turma, ano
                )

        avaliacoes: dict[str, dict[str, Avaliacao]] = {}
        for chave in (
            "T_CALC",
            "T_CS",
            "T_HIST_AP",
            "T_HIST_EX",
            "T_HIST_REP",
            "T_HIST_FALTA",
        ):
            avaliacoes[chave] = await garantir_avaliacoes(db, turmas[chave])
        # T_NOVA fica sem avaliações para permitir testar POST .../avaliacoes.

        for chave, por_aluno in NOTAS.items():
            for login, codigos in por_aluno.items():
                matricula = matriculas[(chave, login)]
                for codigo, valor in codigos.items():
                    await garantir_nota(db, avaliacoes[chave][codigo], matricula, valor)

        for chave, por_aluno in FALTAS.items():
            for login, total in por_aluno.items():
                await garantir_faltas(db, matriculas[(chave, login)], turmas[chave], total)

        for chave, registros in CONSOLIDACOES.items():
            for login, media_pre, nota_exame, media_final, faltas, situacao in registros:
                await garantir_consolidacao(
                    db,
                    turmas[chave],
                    matriculas[(chave, login)],
                    media_pre,
                    nota_exame,
                    media_final,
                    faltas,
                    situacao,
                )

        for modelo, campo in (
            (Notificacao, "titulo"),
            (Mensagem, "assunto"),
            (Solicitacao, "descricao"),
            (AAC, "atividade"),
            (Afastamento, "motivo"),
        ):
            await limpar_marcados(db, modelo, campo)

        aluno = usuarios["aluno.teste"]
        risco = usuarios["aluno.risco"]
        gestor = usuarios["gestor.teste"]

        await criar_notificacao(
            db,
            aluno,
            "Prazo de solicitação",
            "Prazo para Atestado de Matrícula.",
            TipoNotificacao.PRAZO,
            False,
            0,
        )
        await criar_notificacao(
            db,
            aluno,
            "Aviso do professor",
            "Entrega da atividade adiada para sexta.",
            TipoNotificacao.AVISO_PROFESSOR,
            False,
            1,
        )
        await criar_notificacao(
            db,
            aluno,
            "Limite de faltas",
            "Você atingiu 75% do limite de faltas em Cálculo I.",
            TipoNotificacao.LIMITE_FALTAS,
            False,
            2,
        )
        await criar_notificacao(
            db,
            aluno,
            "Afastamento registrado",
            "Seu afastamento foi registrado pela coordenação.",
            TipoNotificacao.INSTITUCIONAL,
            False,
            3,
        )
        await criar_notificacao(
            db,
            aluno,
            "Mensagem recebida",
            "Você recebeu uma nova mensagem.",
            TipoNotificacao.MENSAGEM,
            True,
            4,
        )
        await criar_notificacao(
            db,
            professor,
            "Mensagem recebida",
            "Aluno em Risco respondeu sua mensagem.",
            TipoNotificacao.MENSAGEM,
            False,
            0,
        )
        await criar_notificacao(
            db,
            professor,
            "Aviso de afastamento",
            "Aluno em Risco solicitou afastamento.",
            TipoNotificacao.AVISO_PROFESSOR,
            False,
            1,
        )
        await criar_notificacao(
            db,
            professor,
            "Limite de faltas",
            "Aluno com Faltas excedeu o limite em Cálculo I.",
            TipoNotificacao.LIMITE_FALTAS,
            False,
            2,
        )

        await criar_mensagem(
            db,
            professor,
            aluno,
            "Atividade da semana",
            "Olá! Confira a atividade enviada pela turma.",
            False,
            2,
        )
        await criar_mensagem(
            db,
            aluno,
            professor,
            "Dúvida sobre Cálculo",
            "Professor, poderia revisar a questão 3?",
            True,
            5,
        )
        await criar_mensagem(
            db,
            gestor,
            aluno,
            "Documentação",
            "Sua documentação foi recebida pela secretaria.",
            False,
            8,
        )
        await criar_mensagem(
            db, risco, professor, "Afastamento", "Enviei o comprovante do afastamento.", False, 10
        )

        await criar_solicitacao(
            db,
            aluno,
            TipoSolicitacao.ATESTADO_MATRICULA.value,
            "Solicito atestado de matrícula para fins de convênio.",
            StatusSolicitacao.EM_ANALISE.value,
            None,
            ["/uploads/solicitacoes/seed-atestado.pdf"],
            2,
        )
        await criar_solicitacao(
            db,
            aluno,
            TipoSolicitacao.DISPENSA_UEM.value,
            "Solicito dispensa da disciplina de Estágio.",
            StatusSolicitacao.DEFERIDA.value,
            "Deferido após análise do histórico.",
            [],
            12,
        )
        await criar_solicitacao(
            db,
            aluno,
            TipoSolicitacao.CANCELAMENTO.value,
            "Solicito cancelamento de matrícula.",
            StatusSolicitacao.INDEFERIDA.value,
            "Indeferido: prazo encerrado.",
            [],
            30,
        )

        await criar_aac(
            db,
            aluno,
            "Palestra sobre ética",
            TipoAAC.PALESTRA.value,
            40,
            HOJE - timedelta(days=40),
            SituacaoAAC.APROVADO.value,
            [],
        )
        await criar_aac(
            db,
            aluno,
            "Monitoria de Cálculo",
            TipoAAC.MONITORIA.value,
            80,
            HOJE - timedelta(days=30),
            SituacaoAAC.APROVADO.value,
            ["/uploads/aac/seed-monitoria.pdf"],
        )
        await criar_aac(
            db,
            aluno,
            "Extensão em escola",
            TipoAAC.EXTENSAO.value,
            40,
            HOJE - timedelta(days=15),
            SituacaoAAC.EM_ANALISE.value,
            [],
        )
        await criar_aac(
            db,
            aluno,
            "Congresso regional",
            TipoAAC.CONGRESSO.value,
            20,
            HOJE - timedelta(days=10),
            SituacaoAAC.INDEFERIDO.value,
            [],
        )

        await criar_afastamento(
            db,
            aluno,
            TipoAfastamento.ATIVIDADE_DOMICILIAR.value,
            "Atividade domiciliar",
            HOJE - timedelta(days=3),
            HOJE + timedelta(days=7),
        )
        await criar_afastamento(
            db,
            aluno,
            TipoAfastamento.MOBILIDADE.value,
            "Mobilidade acadêmica",
            HOJE - timedelta(days=10),
            HOJE + timedelta(days=20),
            datetime.now(UTC) - timedelta(days=9),
            professor.id,
        )
        await criar_afastamento(
            db,
            aluno,
            TipoAfastamento.COVID.value,
            "Afastamento por COVID",
            HOJE - timedelta(days=40),
            HOJE - timedelta(days=20),
        )
        await criar_afastamento(
            db,
            risco,
            TipoAfastamento.COVID.value,
            "Afastamento por COVID",
            HOJE - timedelta(days=2),
            HOJE + timedelta(days=5),
        )

        await db.commit()

    await engine.dispose()
    print(f"Seed aplicado em {ANO}.{SEM_INT} ({SEM}).")
    print(f"Usuários: {', '.join(login for login, *_ in USUARIOS)} — senha '{SENHA}'.")
    print(f"Turmas criadas/reconciliadas: {len(TURMAS)}; avaliações em {len(avaliacoes)} turmas.")
    print("T_NOVA permanece sem avaliações para testar a instanciação pelo professor.")
    print("Registros marcados com [SEED] foram reconstruídos; demais dados foram preservados.")


if __name__ == "__main__":
    asyncio.run(main())
