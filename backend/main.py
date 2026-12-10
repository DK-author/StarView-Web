"""Точка входа FastAPI: сборка приложения и раздача фронтенда."""

from __future__ import annotations

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

import threading

from backend.api.account_routes import router as account_router
from backend.api.hub_routes import HubContextMiddleware
from backend.api.hub_routes import router as hub_router
from backend.api.routes import router
from backend.config import APP_VERSION, CORS_ORIGINS, FRONTEND_DIR

app = FastAPI(
    title="StarView Studio Web",
    description="Веб-просмотрщик файлов атомно-силовой микроскопии (.spm)",
    version=APP_VERSION,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    # Опубликованный сайт открыт по HTTPS, а backend работает на 127.0.0.1.
    # Chrome помечает такой запрос как обращение к локальной сети и присылает
    # preflight с Access-Control-Request-Private-Network; без этого флага
    # Starlette отвечает 400 «Disallowed CORS private-network».
    allow_private_network=True,
)

app.include_router(router)
app.include_router(account_router)
app.include_router(hub_router)

# Контекстные права: разбор актора и пространства на каждом запросе к /api/hub.
app.add_middleware(HubContextMiddleware)


@app.on_event("startup")
def _warmup_cellpose() -> None:
    """Поднять воркер Cellpose в фоне, чтобы первый анализ не ждал загрузки весов."""
    def _run() -> None:
        try:
            import numpy as np
            from backend.afm import cellpose_bridge
            if cellpose_bridge.available():
                cellpose_bridge.segment(np.zeros((64, 64), dtype=np.float32), timeout=300)
        except Exception:
            pass
    threading.Thread(target=_run, daemon=True).start()


# Фронтенд отдаётся явными маршрутами. StaticFiles на "/" перехватывал бы
# POST-запросы к неизвестным путям и отвечал 405 вместо 404.
def _serve(name: str) -> FileResponse:
    path = FRONTEND_DIR / name
    if not path.is_file():
        raise HTTPException(status_code=404, detail=f"Не найден файл: {name}")
    # Без Cache-Control браузер кэширует файлы эвристически и после правок
    # показывает старую страницу. Локальный инструмент — всегда свежие файлы.
    return FileResponse(
        path,
        headers={"Cache-Control": "no-store, max-age=0", "X-StarView-Version": APP_VERSION},
    )


@app.get("/", include_in_schema=False)
async def index() -> FileResponse:
    return _serve("index.html")


@app.get("/assets/{asset:path}", include_in_schema=False)
async def assets(asset: str) -> FileResponse:
    return _serve(f"assets/{asset}")


@app.get("/js/{script:path}", include_in_schema=False)
async def scripts(script: str) -> FileResponse:
    return _serve(f"js/{script}")


@app.get("/favicon.svg", include_in_schema=False)
async def favicon_svg() -> FileResponse:
    """Иконка вкладки: тот же знак, что в шапке (лист и латунная звезда)."""
    return _serve("assets/icons/starview-mark.svg")


@app.get("/favicon.ico", include_in_schema=False)
async def favicon() -> FileResponse:
    return _serve("assets/icons/favicon.ico")


@app.get("/manifest.webmanifest", include_in_schema=False)
async def manifest() -> FileResponse:
    return _serve("manifest.webmanifest")