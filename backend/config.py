"""Настройки приложения. Читаются один раз при импорте."""

from __future__ import annotations

import os
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIR = ROOT_DIR / "frontend"
BACKEND_DIR = Path(__file__).resolve().parent

# Данные пользователей лежат рядом с программой: папку можно скопировать
# на флешку вместе с базой и библиотекой файлов.
DATA_DIR = ROOT_DIR / "data"
LIBRARY_DIR = DATA_DIR / "library"
DB_PATH = DATA_DIR / "starview.db"

# Версия показывается в интерфейсе и в отчёте: преподавателю важно знать,
# что у всех студентов одинаковый алгоритм расчёта.
APP_VERSION = "1.1-edu"

# Каналы в порядке приоритета — как в viewer3d.py (AFMData.load_spm).
CHANNEL_PRIORITY = (
    "Height",
    "Height Sensor",
    "Peak Force Error",
    "DMTModulus",
    "LogDMTModulus",
    "Adhesion",
    "Deformation",
    "Dissipation",
)

# Основной канал для 3D-рельефа.
DEFAULT_CHANNEL = "Height"

# Заголовок Bruker — текстовый блок в начале файла.
HEADER_SCAN_LIMIT = 8 * 1024 * 1024

# Предел размера загружаемого файла.
MAX_UPLOAD_BYTES = int(os.getenv("AFM_MAX_UPLOAD_MB", "512")) * 1024 * 1024

# Предел размера файла, сохраняемого в библиотеку аккаунта.
MAX_LIBRARY_BYTES = int(os.getenv("AFM_MAX_LIBRARY_MB", "512")) * 1024 * 1024

# Жёсткий таймаут чтения одного файла: pySPM может зависнуть на битом файле.
READ_TIMEOUT_SECONDS = int(os.getenv("AFM_READ_TIMEOUT", "120"))

CORS_ORIGINS = ["*"]

# Префикс временных каталогов загрузки.
TEMP_PREFIX = "afm-upload-"

# Сколько документов держать в памяти одновременно. Каждая сессия хранит все
# каналы файла (1024×1024 × 8 каналов ≈ 32 МБ), поэтому без лимита сервер
# быстро съедает память при многократных загрузках из браузера.
MAX_SESSIONS = int(os.getenv("AFM_MAX_SESSIONS", "8"))

# Сторона миниатюры для сетки превью папки (квадрат N×N после усреднения).
PREVIEW_THUMB_SIDE = int(os.getenv("AFM_PREVIEW_THUMB_SIDE", "128"))