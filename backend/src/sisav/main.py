from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from sisav.aac.router import router as aac_router
from sisav.academico.routers.avaliacoes import router as avaliacao_router
from sisav.academico.routers.fechamento import router as fechamento_router
from sisav.academico.routers.frequencia import router as frequencia_router
from sisav.academico.routers.grade import router as academico_router
from sisav.academico.routers.historico import router as historico_router
from sisav.academico.routers.risco import router as risco_router
from sisav.academico.routers.templates import router as template_router
from sisav.afastamentos.router import router as afastamentos_router
from sisav.auth.router import router as auth_router
from sisav.core.config import get_settings
from sisav.mensagens.router import router as mensagens_router
from sisav.notificacoes.router import router as notificacoes_router
from sisav.painel.router import router as painel_router
from sisav.solicitacoes.router import router as solicitacoes_router
from sisav.usuarios.router import router as usuarios_router

settings = get_settings()

app = FastAPI(title=settings.app_name, version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(aac_router, prefix=settings.api_v1_prefix)
app.include_router(academico_router, prefix=settings.api_v1_prefix)
app.include_router(avaliacao_router, prefix=settings.api_v1_prefix)
app.include_router(auth_router, prefix=settings.api_v1_prefix)
app.include_router(fechamento_router, prefix=settings.api_v1_prefix)
app.include_router(frequencia_router, prefix=settings.api_v1_prefix)
app.include_router(historico_router, prefix=settings.api_v1_prefix)
app.include_router(mensagens_router, prefix=settings.api_v1_prefix)
app.include_router(usuarios_router, prefix=settings.api_v1_prefix)
app.include_router(notificacoes_router, prefix=settings.api_v1_prefix)
app.include_router(painel_router, prefix=settings.api_v1_prefix)
app.include_router(template_router, prefix=settings.api_v1_prefix)
app.include_router(solicitacoes_router, prefix=settings.api_v1_prefix)
app.include_router(afastamentos_router, prefix=settings.api_v1_prefix)
app.include_router(risco_router, prefix=settings.api_v1_prefix)

settings.upload_dir.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=settings.upload_dir), name="uploads")


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}
