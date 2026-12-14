# -*- coding: utf-8 -*-
"""Generates clean vector-style diagrams (PNG 200 dpi) for the explanatory note."""
import os
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib.patches import FancyBboxPatch, FancyArrowPatch, Ellipse

OUT = os.path.join(os.path.dirname(__file__), "diagrams")
os.makedirs(OUT, exist_ok=True)

NAVY = "#1F3A5F"
TEAL = "#2A9D8F"
AMBER = "#E9C46A"
CORAL = "#E76F51"
BLUE = "#457B9D"
LIGHT = "#EEF3F8"
GREY = "#5B6770"

plt.rcParams["font.family"] = "DejaVu Sans"


def new_ax(w=8.2, h=5.2):
    fig, ax = plt.subplots(figsize=(w, h))
    ax.set_xlim(0, 100)
    ax.set_ylim(0, 100)
    ax.axis("off")
    fig.patch.set_facecolor("white")
    return fig, ax


def box(ax, x, y, w, h, text, fc=LIGHT, ec=NAVY, fs=9, bold=False, tc="#12202F", r=1.2, lw=1.4):
    p = FancyBboxPatch((x, y), w, h, boxstyle=f"round,pad=0,rounding_size={r}",
                       fc=fc, ec=ec, lw=lw, zorder=2)
    ax.add_patch(p)
    ax.text(x + w / 2, y + h / 2, text, ha="center", va="center",
            fontsize=fs, color=tc, fontweight="bold" if bold else "normal",
            zorder=3, linespacing=1.25)


def band(ax, x, y, w, h, title, fc="#F4F7FB", ec="#C7D2DD"):
    p = FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0,rounding_size=2",
                       fc=fc, ec=ec, lw=1.2, zorder=1)
    ax.add_patch(p)
    ax.text(x + 2, y + h - 3.4, title, ha="left", va="top", fontsize=9.5,
            color=GREY, fontweight="bold", zorder=3)


def arrow(ax, x1, y1, x2, y2, color=NAVY, lw=2.0, style="-|>", ls="-", rad=0.0):
    a = FancyArrowPatch((x1, y1), (x2, y2), arrowstyle=style,
                        mutation_scale=16, color=color, lw=lw, linestyle=ls, zorder=4,
                        connectionstyle=f"arc3,rad={rad}")
    ax.add_patch(a)


def save(fig, name):
    path = os.path.join(OUT, name)
    fig.savefig(path, dpi=200, bbox_inches="tight", facecolor="white")
    plt.close(fig)
    print("saved", path)


# ---------- 1. System architecture ----------
def fig_architecture():
    fig, ax = new_ax(8.4, 6.0)
    ax.text(50, 97, "Архитектура StarView Studio", ha="center", va="top",
            fontsize=14, fontweight="bold", color=NAVY)

    band(ax, 4, 62, 92, 30, "КЛИЕНТ — браузер (HTML / CSS / JavaScript)")
    mods = ["app.js\nядро", "map.js\n2D-карта", "surface.js\n3D-рельеф",
            "analysis.js\nИИ-разбор", "account.js\nкабинет", "i18n.js\nязыки"]
    xs = [6.5, 21.5, 36.5, 51.5, 66.5, 81.5]
    for x, m in zip(xs, mods):
        box(ax, x, 67, 13, 18, m, fc="#DCEAF7", ec=BLUE, fs=8, bold=True)

    ax.text(26, 57.5, "HTTP / JSON  ·  REST API", ha="left", va="center",
            fontsize=9.5, color=TEAL, fontweight="bold")
    arrow(ax, 78, 62, 78, 53, color=TEAL, lw=2.2, style="<|-|>")

    band(ax, 4, 24, 92, 27, "СЕРВЕР — FastAPI (Python)")
    srv = ["main.py\nAPI", "reader.py\n.spm", "processing.py\nфильтры",
           "cells.py\nИИ", "accounts\ncore.py"]
    xs2 = [8, 25, 42, 59, 76]
    for x, m in zip(xs2, srv):
        box(ax, x, 28, 14, 16, m, fc="#DFF0EC", ec=TEAL, fs=8, bold=True)

    arrow(ax, 50, 24, 50, 18, color=NAVY, lw=2, style="-|>")

    stor = [("Файлы .spm", "#FBF0D5", "#C9A24B"), ("SQLite\ndata/", "#F3E6E0", CORAL),
            ("Cellpose\n.venv", "#E4E7F0", "#6D7FB0")]
    xs3 = [16, 43, 70]
    for (t, fc, ec), x in zip(stor, xs3):
        box(ax, x, 5, 20, 11, t, fc=fc, ec=ec, fs=8.5, bold=True)

    fig.suptitle("", y=0)
    save(fig, "arch.png")


# ---------- 2. AI data flow ----------
def fig_flow():
    fig, ax = new_ax(8.6, 3.9)
    ax.text(50, 95, "Поток ИИ-анализа клеток", ha="center", va="top",
            fontsize=14, fontweight="bold", color=NAVY)
    steps = [
        ("Загрузка\n.spm", "#DCEAF7", BLUE),
        ("Разбор\nканалов", "#DCEAF7", BLUE),
        ("2D / 3D\nотрисовка", "#DCEAF7", BLUE),
        ("Cellpose +\nwatershed", "#DFF0EC", TEAL),
        ("Отчёт\n(JSON)", "#DFF0EC", TEAL),
        ("Перенос на\nсцену", "#FBF0D5", "#C9A24B"),
    ]
    y = 30
    w = 12.5
    gap = 2.6
    x = 4
    centers = []
    for i, (t, fc, ec) in enumerate(steps):
        box(ax, x, y, w, 30, t, fc=fc, ec=ec, fs=8.5, bold=True)
        centers.append(x + w / 2)
        if i < len(steps) - 1:
            arrow(ax, x + w, y + 15, x + w + gap, y + 15, color=GREY, lw=1.8)
        x += w + gap

    arrow(ax, centers[-1], y - 2, centers[-1], y - 13, color=CORAL, lw=1.8)
    ax.text(centers[-1], y - 17, "«Убрать со сцены»", ha="center", va="top",
            fontsize=8, color=CORAL, style="italic")
    ax.text(50, 6, "Отметки ИИ снимаются со сцены одной кнопкой, скан не меняется.",
            ha="center", fontsize=8.2, color=GREY)
    save(fig, "flow.png")


# ---------- 3. Responsive breakpoints ----------
def fig_breakpoints():
    fig, ax = new_ax(8.6, 4.4)
    ax.text(50, 99, "Адаптивность: точки перелома", ha="center", va="top",
            fontsize=13, fontweight="bold", color=NAVY)
    devices = [
        ("320–480\nузкий телефон", "#F3E6E0", CORAL),
        ("480–720\nтелефон", "#FBF0D5", "#C9A24B"),
        ("720–900\nпланшет", "#DFF0EC", TEAL),
        ("900–1180\nпланшет", "#DCEAF7", BLUE),
        ("≥ 1180\nноутбук", "#E4E7F0", "#6D7FB0"),
    ]
    y = 42
    heights = [20, 25, 30, 35, 40]
    x = 5
    w = 16
    gap = 1.5
    for (t, fc, ec), h in zip(devices, heights):
        box(ax, x, y, w, h, "", fc=fc, ec=ec, fs=8)
        ax.text(x + w / 2, y + h + 2, t, ha="center", va="bottom",
                fontsize=8.4, color="#12202F", fontweight="bold", linespacing=1.15)
        x += w + gap
    ax.plot([5, 91], [39, 39], color="#C7D2DD", lw=1.2)
    ax.text(50, 26,
            "Одна разметка перестраивается: инспектор справа → вкладки снизу, панель\n"
            "инструментов → лента в две строки, окна → на весь экран.",
            ha="center", va="center", fontsize=8.6, color=GREY, linespacing=1.4)
    save(fig, "breakpoints.png")


# ---------- 4. Data model ----------
def fig_data():
    fig, ax = new_ax(8.2, 4.6)
    ax.text(50, 96, "Модель данных платформы", ha="center", va="top",
            fontsize=14, fontweight="bold", color=NAVY)
    box(ax, 8, 66, 22, 14, "Пользователи\naccounts", fc="#DCEAF7", ec=BLUE, fs=8.5, bold=True)
    box(ax, 8, 30, 22, 14, "Пространства\nspaces", fc="#DCEAF7", ec=BLUE, fs=8.5, bold=True)
    box(ax, 39, 52, 24, 18, "Библиотека\nlibrary_items", fc="#DFF0EC", ec=TEAL, fs=8.5, bold=True)
    box(ax, 70, 66, 22, 14, "Публикации\npublications", fc="#FBF0D5", ec="#C9A24B", fs=8.5, bold=True)
    box(ax, 70, 30, 22, 14, "Коллекции\ncollections", fc="#F3E6E0", ec=CORAL, fs=8.5, bold=True)
    box(ax, 39, 10, 24, 12, "Пометки\nвнутри .spm", fc="#E4E7F0", ec="#6D7FB0", fs=8.5, bold=True)
    (arrow(ax, 30, 73, 39, 66, color=GREY, lw=1.6))
    arrow(ax, 30, 37, 39, 52, color=GREY, lw=1.6)
    arrow(ax, 63, 61, 70, 70, color=GREY, lw=1.6)
    arrow(ax, 63, 57, 70, 40, color=GREY, lw=1.6)
    arrow(ax, 51, 52, 51, 22, color=GREY, lw=1.6, style="<|-|>")
    save(fig, "data.png")


# ---------- 5. Deployment ----------
def fig_deploy():
    fig, ax = new_ax(8.2, 4.4)
    ax.text(50, 96, "Развёртывание и окружения", ha="center", va="top",
            fontsize=14, fontweight="bold", color=NAVY)
    box(ax, 5, 22, 26, 56,
        "Браузер\n\nChrome · Edge\nFirefox · Safari\n\nWebGL + Canvas\nбез установки",
        fc="#DCEAF7", ec=BLUE, fs=9, bold=False)
    box(ax, 37, 22, 26, 56,
        "Сервер\n\nuvicorn\nFastAPI\n\nстатика frontend/\nREST-маршруты",
        fc="#DFF0EC", ec=TEAL, fs=9)
    box(ax, 69, 22, 26, 56,
        ".venv-cellpose\n\nCellpose 3.1\ntorch\n\nдолгоживущий\nворкер",
        fc="#FBF0D5", ec="#C9A24B", fs=9)
    arrow(ax, 31, 50, 37, 50, color=GREY, lw=2, style="<|-|>")
    arrow(ax, 63, 50, 69, 50, color=GREY, lw=2, style="<|-|>")
    ax.text(50, 10, "Запуск: uvicorn backend.main:app — затем адрес в браузере.",
            ha="center", fontsize=8.6, color=GREY)
    save(fig, "deploy.png")


if __name__ == "__main__":
    fig_architecture()
    fig_flow()
    fig_breakpoints()
    fig_data()
    fig_deploy()
    print("ALL DIAGRAMS DONE")
