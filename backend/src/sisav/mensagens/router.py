from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from sisav.auth.dependencies import get_current_user_id
from sisav.core.db import get_db
from sisav.mensagens.models import Mensagem
from sisav.mensagens.schemas import (
    ContatoResumo,
    ConversaResponse,
    ConversaResumo,
    ListaConversasResponse,
    MarcarConversaLidaResponse,
    MensagemCreate,
    MensagemResponse,
)
from sisav.usuarios.models import Usuario

router = APIRouter(prefix="/mensagens", tags=["Mensagens"])


def _resumo_contato(usuario: Usuario) -> ContatoResumo:
    return ContatoResumo(
        id=usuario.id,
        nome=usuario.nome,
        nome_de_usuario=usuario.nome_de_usuario,
        perfil=usuario.perfil,
    )


async def _buscar_contato(db: AsyncSession, contato_id: int) -> Usuario:
    contato = await db.get(Usuario, contato_id)
    if contato is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Contato não encontrado.")
    return contato


@router.post("", response_model=MensagemResponse, status_code=status.HTTP_201_CREATED)
async def enviar_mensagem(
    dados: MensagemCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario_id: Annotated[int, Depends(get_current_user_id)],
) -> Mensagem:
    """Envia uma mensagem para outro usuário autenticado (T018.1)."""
    if dados.destinatario_id == usuario_id:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "Não é possível enviar mensagem para si mesmo."
        )

    await _buscar_contato(db, dados.destinatario_id)

    mensagem = Mensagem(
        remetente_id=usuario_id,
        destinatario_id=dados.destinatario_id,
        assunto=dados.assunto.strip(),
        corpo=dados.corpo.strip(),
    )
    db.add(mensagem)
    await db.commit()
    await db.refresh(mensagem)
    return mensagem


@router.get("/conversas", response_model=ListaConversasResponse)
async def listar_conversas(
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario_id: Annotated[int, Depends(get_current_user_id)],
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> ListaConversasResponse:
    """Lista as conversas do usuário, ordenadas pela mensagem mais recente."""
    stmt = (
        select(Mensagem)
        .where(
            or_(
                Mensagem.remetente_id == usuario_id,
                Mensagem.destinatario_id == usuario_id,
            )
        )
        .order_by(Mensagem.criada_em.desc(), Mensagem.id.desc())
    )
    mensagens = (await db.scalars(stmt)).all()

    por_contato: dict[int, list[Mensagem]] = {}
    for mensagem in mensagens:
        contato_id = (
            mensagem.destinatario_id
            if mensagem.remetente_id == usuario_id
            else mensagem.remetente_id
        )
        por_contato.setdefault(contato_id, []).append(mensagem)

    contatos: dict[int, Usuario] = {}
    if por_contato:
        resultados = await db.scalars(select(Usuario).where(Usuario.id.in_(por_contato)))
        contatos = {usuario.id: usuario for usuario in resultados}

    conversas: list[ConversaResumo] = []
    for contato_id, itens in por_contato.items():
        contato = contatos.get(contato_id)
        if contato is None:
            continue
        conversas.append(
            ConversaResumo(
                contato=_resumo_contato(contato),
                ultima_mensagem=MensagemResponse.model_validate(itens[0]),
                total_mensagens=len(itens),
                nao_lidas=sum(
                    1 for item in itens if item.destinatario_id == usuario_id and not item.lida
                ),
            )
        )

    conversas = conversas[:limit]
    return ListaConversasResponse(
        conversas=conversas,
        total_nao_lidas=sum(conversa.nao_lidas for conversa in conversas),
    )


@router.get("/conversas/{contato_id}", response_model=ConversaResponse)
async def obter_conversa(
    contato_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario_id: Annotated[int, Depends(get_current_user_id)],
) -> ConversaResponse:
    """Devolve o histórico com um contato, sem alterar o estado das mensagens."""
    if contato_id == usuario_id:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "Conversa consigo mesmo não é permitida."
        )

    contato = await _buscar_contato(db, contato_id)

    stmt = (
        select(Mensagem)
        .where(
            or_(
                (Mensagem.remetente_id == usuario_id) & (Mensagem.destinatario_id == contato_id),
                (Mensagem.remetente_id == contato_id) & (Mensagem.destinatario_id == usuario_id),
            )
        )
        .order_by(Mensagem.criada_em.asc(), Mensagem.id.asc())
    )
    mensagens = (await db.scalars(stmt)).all()

    return ConversaResponse(
        contato=_resumo_contato(contato),
        mensagens=[MensagemResponse.model_validate(mensagem) for mensagem in mensagens],
        nao_lidas=sum(
            1
            for mensagem in mensagens
            if mensagem.destinatario_id == usuario_id and not mensagem.lida
        ),
    )


@router.patch(
    "/conversas/{contato_id}/marcar-lidas",
    response_model=MarcarConversaLidaResponse,
)
async def marcar_conversa_como_lida(
    contato_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    usuario_id: Annotated[int, Depends(get_current_user_id)],
) -> MarcarConversaLidaResponse:
    """Marca como lidas as mensagens recebidas de `contato_id` (operação explícita)."""
    if contato_id == usuario_id:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "Conversa consigo mesmo não é permitida."
        )

    await _buscar_contato(db, contato_id)

    stmt = (
        update(Mensagem)
        .where(Mensagem.remetente_id == contato_id)
        .where(Mensagem.destinatario_id == usuario_id)
        .where(Mensagem.lida.is_(False))
        .values(lida=True)
    )
    resultado = await db.execute(stmt)
    await db.commit()

    return MarcarConversaLidaResponse(atualizadas=resultado.rowcount or 0)
