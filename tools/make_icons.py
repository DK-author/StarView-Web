"""Сборка набора иконок StarView Studio.

Источник геометрии — SVG, который генерируется здесь же: тёмно-зелёная плитка,
дубовый лист со светлым контуром и латунная звёздочка в углу. Для мелких
размеров рисунок упрощается (меньше лопастей, толще контур), иначе лист
превращается в пятно.

Растры снимаются headless-браузером (Edge), ICO собирается Pillow.
Новых зависимостей проект не получает: используются уже установленные
Pillow и браузер.

Запуск:  python tools/make_icons.py
"""

from __future__ import annotations

import shutil
import subprocess
import tempfile
import time
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ICONS = ROOT / "frontend" / "assets" / "icons"
SITE_ICONS = ROOT / "site-build" / "public" / "assets" / "icons"

BROWSERS = [
    Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"),
    Path(r"C:\Program Files\Microsoft\Edge\Application\msedge.exe"),
    Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe"),
    Path(r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"),
]

# Размеры: 16/32/48 — вкладка и панель задач, 180 — apple-touch-icon,
# 192/512 — манифест и домашний экран, 1024 — исходник для магазинов.
PNG_SIZES = [16, 32, 48, 64, 180, 192, 512, 1024]
# До 48 px рисунок упрощается: лопасти листа в этом размере сливаются в кашу.
SIMPLE_MAX_SIZE = 48

# Лист нарисован в сетке 24×24: кончик (0, -8), основание (0, 7),
# черенок уходит влево-вниз до (-3.4, 10.6). В плитку вписывается сдвигом.
LEAF_TRANSFORM = "translate({cx} {cy}) scale({scale}) translate(-9.25 -1.3)"

# Полный рисунок: четыре лопасти с каждой стороны, прожилка и черенок.
LEAF_FULL = (
    "M0 6.9 C-0.4 6.3 -2.9 6.2 -2.8 4.9 C-2.7 4.0 -1.9 3.9 -1.6 3.4 "
    "C-3.2 3.3 -3.8 2.2 -3.4 1.3 C-3.0 0.5 -2.2 0.6 -1.8 0.2 "
    "C-3.4 0 -3.9 -1.3 -3.3 -2.2 C-2.7 -2.9 -2.0 -2.6 -1.7 -3.0 "
    "C-2.9 -3.9 -3.0 -4.9 -2.4 -5.4 C-1.9 -5.8 -1.2 -5.6 -0.9 -6.0 "
    "C-0.8 -6.7 -0.4 -7.5 0 -8 C0.4 -7.5 0.8 -6.7 0.9 -6.0 "
    "C1.2 -5.6 1.9 -5.8 2.4 -5.4 C3.0 -4.9 2.9 -3.9 1.7 -3.0 "
    "C2.0 -2.6 2.7 -2.9 3.3 -2.2 C3.9 -1.3 3.4 0 1.8 0.2 "
    "C2.2 0.6 3.0 0.5 3.4 1.3 C3.8 2.2 3.2 3.3 1.6 3.4 "
    "C1.9 3.9 2.7 4.0 2.8 4.9 C2.9 6.2 0.4 6.3 0 6.9 Z"
)

# Упрощённый рисунок для 32–48 px: три крупные лопасти с каждой стороны.
LEAF_SIMPLE = (
    "M0 6.8 C-2.6 6.3 -3.2 4.6 -2.2 3.7 C-3.7 3.2 -3.9 1.6 -2.6 0.8 "
    "C-3.8 0.1 -3.6 -1.7 -2.2 -2.3 C-3.1 -3.3 -2.6 -4.8 -1.3 -5.4 "
    "C-1.0 -6.6 -0.5 -7.4 0 -8 C0.5 -7.4 1.0 -6.6 1.3 -5.4 "
    "C2.6 -4.8 3.1 -3.3 2.2 -2.3 C3.6 -1.7 3.8 0.1 2.6 0.8 "
    "C3.9 1.6 3.7 3.2 2.2 3.7 C3.2 4.6 2.6 6.3 0 6.8 Z"
)

# Совсем мелкий размер (16 px): гладкий силуэт без лопастей.
LEAF_MINIMAL = (
    "M0 6.8 C-3.4 4.6 -4.6 1 -2.4 -2.6 C-1.4 -4.4 -0.6 -6.2 0 -8 "
    "C0.6 -6.2 1.4 -4.4 2.4 -2.6 C4.6 1 3.4 4.6 0 6.8 Z"
)

VEIN = "M0 5.1 C-0.2 1.4 0 -2.4 0 -6.4"
STEM = "M0 6.6 C-0.7 8.1 -2.1 9.6 -3.4 10.6"


def star_path(cx: float, cy: float, r: float) -> str:
    """Четырёхлучевая звезда: острые лучи, вогнутые основания."""
    k = 0.14 * r
    return (
        f"M{cx:.1f} {cy - r:.1f} "
        f"C{cx + k:.1f} {cy - k:.1f} {cx + k:.1f} {cy - k:.1f} {cx + r:.1f} {cy:.1f} "
        f"C{cx + k:.1f} {cy + k:.1f} {cx + k:.1f} {cy + k:.1f} {cx:.1f} {cy + r:.1f} "
        f"C{cx - k:.1f} {cy + k:.1f} {cx - k:.1f} {cy + k:.1f} {cx - r:.1f} {cy:.1f} "
        f"C{cx - k:.1f} {cy - k:.1f} {cx - k:.1f} {cy - k:.1f} {cx:.1f} {cy - r:.1f} Z"
    )


def leaf_markup(variant: str, cx: float, cy: float, scale: float) -> str:
    """Лист со звездой в локальной сетке 24×24, вписанный в плитку."""
    body = LEAF_MINIMAL if variant == "minimal" else LEAF_SIMPLE if variant == "simple" else LEAF_FULL
    stroke = 1.35 if variant == "minimal" else 1.2 if variant == "simple" else 1.15
    lines = [
        f'  <g transform="{LEAF_TRANSFORM.format(cx=cx, cy=cy, scale=scale)}" fill="none">',
        f'    <path d="{body}" fill="url(#leaf)" stroke="#f1f6e8" stroke-width="{stroke}" stroke-linejoin="round"/>',
    ]
    if variant == "full":
        lines.append(
            f'    <path d="{VEIN}" stroke="#f1f6e8" stroke-width="0.7" stroke-linecap="round" opacity="0.6"/>'
        )
    lines.append(
        f'    <path d="{STEM}" stroke="#f1f6e8" stroke-width="{stroke}" stroke-linecap="round"/>'
    )
    lines.append(f'    <path d="{star_path(19.8, 4.2, 2.7)}" fill="url(#brass)"/>')
    lines.append("  </g>")
    return "\n".join(lines)


def icon_svg(maskable: bool = False, variant: str = "full") -> str:
    """Плитка 512×512. Maskable-вариант — квадрат без скруглений и с полями."""
    if maskable:
        tile = '  <rect width="512" height="512" fill="url(#olive)"/>'
        body = leaf_markup(variant, 256, 256, 16.2 * 0.76)
    else:
        tile = '  <rect x="0" y="0" width="512" height="512" rx="112" ry="112" fill="url(#olive)"/>'
        body = leaf_markup(variant, 256, 256, 16.2)

    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="StarView Studio">
  <defs>
    <linearGradient id="olive" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#33492f"/>
      <stop offset="0.55" stop-color="#253826"/>
      <stop offset="1" stop-color="#1b2a1d"/>
    </linearGradient>
    <linearGradient id="leaf" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#cbe9c0"/>
      <stop offset="1" stop-color="#9ccf92"/>
    </linearGradient>
    <linearGradient id="brass" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f0c87c"/>
      <stop offset="1" stop-color="#c8923f"/>
    </linearGradient>
  </defs>
{tile}
{body}
</svg>
"""


def find_browser() -> Path:
    for path in BROWSERS:
        if path.is_file():
            return path
    raise SystemExit("Не найден Edge или Chrome для рендера SVG")


def render_png(browser: Path, svg_path: Path, size: int, out_path: Path, rounded: bool = True) -> None:
    """Снять PNG нужного размера через headless-браузер.

    Снимок получается на непрозрачном фоне, поэтому скруглённые углы плитки
    вырезаются маской Pillow: иначе в углах остался бы белый квадрат.
    Кадр снимается крупно и уменьшается: Edge нестабильно отдаёт скриншот при
    очень маленьком окне и периодически не пишет файл вообще (помогает повтор).
    """
    render_size = max(size, 256)
    # Edge иногда ещё держит профиль после выхода — не падаем на очистке.
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        tmp_dir = Path(tmp)
        page = tmp_dir / "icon.html"
        page.write_text(
            "<style>html,body{margin:0;padding:0;background:transparent}"
            f"img{{display:block;width:{render_size}px;height:{render_size}px}}</style>"
            f'<img src="{svg_path.as_uri()}">',
            encoding="utf-8",
        )
        shot = tmp_dir / "shot.png"
        command = [
            str(browser),
            "--headless",
            "--disable-gpu",
            "--no-sandbox",
            "--hide-scrollbars",
            f"--user-data-dir={tmp_dir / 'profile'}",
            f"--window-size={render_size},{render_size}",
            f"--screenshot={shot}",
            page.as_uri(),
        ]
        for attempt in range(5):
            subprocess.run(command, check=True, capture_output=True, timeout=120)
            if shot.is_file():
                break
            time.sleep(0.8 + attempt)
        else:
            raise SystemExit(f"Браузер не сохранил снимок {svg_path.name} ({size} px)")
        time.sleep(0.3)
        with Image.open(shot) as image:
            image.load()
            if image.size != (render_size, render_size):
                image = image.crop((0, 0, render_size, render_size))
            if image.size != (size, size):
                image = image.resize((size, size), Image.LANCZOS)
            image = image.convert("RGBA")
            if rounded:
                radius = max(2, round(size * 112 / 512))
                mask = Image.new("L", (size, size), 0)
                from PIL import ImageDraw

                ImageDraw.Draw(mask).rounded_rectangle(
                    (0, 0, size - 1, size - 1), radius=radius, fill=255
                )
                image.putalpha(mask)
            image.save(out_path, "PNG", optimize=True)


def write_ico(path: Path, images: list[Image.Image]) -> None:
    """ICO с кадрами из разных рисунков: Pillow умеет только масштабировать один.

    Формат: заголовок 6 байт, запись 16 байт на кадр, дальше данные кадров
    (PNG — так их понимают и Windows, и браузеры).
    """
    import struct

    blobs: list[bytes] = []
    for image in images:
        buffer = __import__("io").BytesIO()
        image.convert("RGBA").save(buffer, "PNG", optimize=True)
        blobs.append(buffer.getvalue())

    header = struct.pack("<HHH", 0, 1, len(images))
    offset = 6 + 16 * len(images)
    entries = b""
    for image, blob in zip(images, blobs):
        side = image.width
        entries += struct.pack(
            "<BBBBHHII",
            side if side < 256 else 0,
            side if side < 256 else 0,
            0,
            0,
            1,
            32,
            len(blob),
            offset,
        )
        offset += len(blob)

    path.write_bytes(header + entries + b"".join(blobs))


def build() -> None:
    browser = find_browser()
    ICONS.mkdir(parents=True, exist_ok=True)

    rounded = ICONS / "starview-icon.svg"
    maskable = ICONS / "starview-maskable.svg"
    small = ICONS / "starview-icon-small.svg"
    minimal = ICONS / "starview-icon-minimal.svg"
    rounded.write_text(icon_svg(), encoding="utf-8")
    maskable.write_text(icon_svg(maskable=True), encoding="utf-8")
    small.write_text(icon_svg(variant="simple"), encoding="utf-8")
    minimal.write_text(icon_svg(variant="minimal"), encoding="utf-8")

    for size in PNG_SIZES:
        target = ICONS / f"icon-{size}.png"
        if size <= 16:
            source = minimal
        elif size <= SIMPLE_MAX_SIZE:
            source = small
        else:
            source = rounded
        render_png(browser, source, size, target)
        print(f"{target.relative_to(ROOT)}  {target.stat().st_size} B")

    maskable_target = ICONS / "icon-maskable-512.png"
    render_png(browser, maskable, 512, maskable_target, rounded=False)
    print(f"{maskable_target.relative_to(ROOT)}  {maskable_target.stat().st_size} B")

    # ICO: мелкие кадры — из упрощённого рисунка, 256 — из основного.
    ico_source = ICONS / "icon-256.png"
    render_png(browser, rounded, 256, ico_source)
    frames = []
    for size in (16, 32, 48):
        with Image.open(ICONS / f"icon-{size}.png") as frame:
            frame.load()
            frames.append(frame.convert("RGBA").copy())
    with Image.open(ico_source) as base:
        base.load()
        frames.append(base.convert("RGBA").copy())
    write_ico(ICONS / "favicon.ico", frames)
    ico_source.unlink()
    print(f"frontend/assets/icons/favicon.ico  {(ICONS / 'favicon.ico').stat().st_size} B")

    # Копия вкладки браузера: /favicon.svg указывает на ту же плитку.
    shutil.copyfile(rounded, ROOT / "frontend" / "favicon.svg")

    # Публикуемая копия фронтенда для Sites.
    SITE_ICONS.mkdir(parents=True, exist_ok=True)
    for path in ICONS.iterdir():
        if path.is_file():
            shutil.copyfile(path, SITE_ICONS / path.name)
    shutil.copyfile(rounded, ROOT / "site-build" / "public" / "favicon.svg")


if __name__ == "__main__":
    build()
