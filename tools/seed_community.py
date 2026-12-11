"""Наполнить публичный каталог демонстрационными аккаунтами.

Скрипт создаёт исследовательские аккаунты, кладёт в их личные
библиотеки сканы из AFMcatalog, публикует их с паспортом и собирает публичные
коллекции. Дополнительно создаёт публичные лаборатории и учебные классы с
общими файлами. Повторный запуск не создаёт дубликаты: аккаунт ищется по
почте, файл — по имени у владельца, группа — по названию у владельца.

Запуск:  python tools/seed_community.py
"""

from __future__ import annotations

import json
import shutil
import sys
import uuid
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend.accounts import core
from backend.afm.service import preview_document
from backend.config import DATA_DIR, LIBRARY_DIR, ROOT_DIR

CATALOG = ROOT_DIR / "AFMcatalog"
PASSWORD = "starview123"

# (почта, имя, фамилия, организация, ORCID, тип скана, тема коллекции)
PEOPLE = [
    ("a.volkova@cellbio.ru", "Анна", "Волкова", "Институт цитологии РАН", "0000-0002-1825-0097",
     "endothelial_cells", "Эндотелий: контроль и облучение"),
    ("i.smirnov@biophys.ru", "Иван", "Смирнов", "МГУ, кафедра биофизики", "0000-0001-5109-3700",
     "erythrocytes", "Эритроциты: форма и ямка"),
    ("e.kuznetsova@nanomed.ru", "Елена", "Кузнецова", "НИИ наномедицины", "0000-0003-1415-9269",
     "fibroblasts", "Фибробласты и отростки"),
    ("p.orlov@immuno.ru", "Павел", "Орлов", "Институт иммунологии", "0000-0002-9079-593X",
     "lymphocytes", "Лимфоциты: морфология"),
    ("m.lebedeva@hema.ru", "Мария", "Лебедева", "Центр гематологии", "0000-0001-2345-6789",
     "platelets", "Тромбоциты и агрегаты"),
    ("s.ivanov@afm-lab.ru", "Сергей", "Иванов", "Лаборатория СЗМ, СПбГУ", "0000-0002-1694-233X",
     "endothelial_cells", "Сравнение режимов сканирования"),
    ("d.petrov@cellbio.ru", "Дмитрий", "Петров", "Институт цитологии РАН", "0000-0002-7712-3341",
     "endothelial_cells", "Эндотелий: живые клетки"),
    ("o.sokolova@msu.ru", "Ольга", "Соколова", "МГУ, факультет биологии", "0000-0003-2201-8844",
     "erythrocytes", "Эритроциты: осмотический стресс"),
    ("n.fedorov@nanomed.ru", "Николай", "Фёдоров", "НИИ наномедицины", "0000-0001-9988-7766",
     "fibroblasts", "Фибробласты на разных подложках"),
    ("t.belyaeva@immuno.ru", "Татьяна", "Беляева", "Институт иммунологии", "0000-0002-4455-6677",
     "lymphocytes", "Лимфоциты после активации"),
    ("a.kozlov@hema.ru", "Алексей", "Козлов", "Центр гематологии", "0000-0003-1122-3344",
     "platelets", "Тромбоциты при агрегации"),
    ("y.morozov@spbgu.ru", "Юрий", "Морозов", "СПбГУ, кафедра цитологии", "0000-0001-5566-7788",
     "endothelial_cells", "Эндотелий: цитоскелет"),
    ("k.volkov@biophys.ru", "Кирилл", "Волков", "Институт биофизики", "0000-0002-9900-1122",
     "erythrocytes", "Эритроциты: деформируемость"),
    ("l.nikitina@nanomed.ru", "Людмила", "Никитина", "НИИ наномедицины", "0000-0003-7788-9900",
     "fibroblasts", "Фибробласты: миграция"),
    ("r.egorov@immuno.ru", "Роман", "Егоров", "Институт иммунологии", "0000-0001-3344-5566",
     "lymphocytes", "Лимфоциты: взаимодействие"),
    ("v.antonova@hema.ru", "Виктория", "Антонова", "Центр гематологии", "0000-0002-6677-8899",
     "platelets", "Тромбоциты и лекарства"),
    ("g.makarov@spbgu.ru", "Григорий", "Макаров", "СПбГУ, лаб. СЗМ", "0000-0003-4455-6677",
     "endothelial_cells", "Эндотелий: обработка"),
    ("s.zaitseva@msu.ru", "Светлана", "Зайцева", "МГУ, кафедра биофизики", "0000-0001-2233-4455",
     "erythrocytes", "Эритроциты: спектроскопия"),
    ("i.rogozin@nanomed.ru", "Игорь", "Рогозин", "НИИ наномедицины", "0000-0002-5566-7788",
     "fibroblasts", "Фибробласты: цитоскелет"),
    ("m.frolova@immuno.ru", "Марина", "Фролова", "Институт иммунологии", "0000-0003-8899-0011",
     "lymphocytes", "Лимфоциты: апоптоз"),
    ("p.smirnov@hema.ru", "Пётр", "Смирнов", "Центр гематологии", "0000-0001-7788-9900",
     "platelets", "Тромбоциты: активация"),
    ("a.lebedev@cellbio.ru", "Андрей", "Лебедев", "Институт цитологии РАН", "0000-0002-1122-3344",
     "endothelial_cells", "Эндотелий: воспаление"),
    ("n.orlova@msu.ru", "Наталья", "Орлова", "МГУ, факультет биологии", "0000-0003-3344-5566",
     "erythrocytes", "Эритроциты: старение"),
    ("k.sidorov@nanomed.ru", "Константин", "Сидоров", "НИИ наномедицины", "0000-0001-4455-6677",
     "fibroblasts", "Фибробласты: старение"),
]

PASSPORTS = {
    "endothelial_cells": {
        "material": "HUVEC на стекле", "scan_mode": "PeakForce Tapping",
        "probe": "Bruker SCANASYST-AIR", "medium": "air", "license": "CC BY 4.0",
    },
    "erythrocytes": {
        "material": "Эритроциты человека", "scan_mode": "Tapping",
        "probe": "Bruker RTESPA-150", "medium": "air", "license": "CC BY 4.0",
    },
    "fibroblasts": {
        "material": "Фибробласты кожи", "scan_mode": "Contact",
        "probe": "Bruker DNP-10", "medium": "liquid", "license": "CC BY-NC 4.0",
    },
    "lymphocytes": {
        "material": "Лимфоциты периферийной крови", "scan_mode": "Tapping",
        "probe": "Bruker TESPA-V2", "medium": "air", "license": "CC BY-SA 4.0",
    },
    "platelets": {
        "material": "Тромбоциты, обогащённая плазма", "scan_mode": "PeakForce Tapping",
        "probe": "Bruker SCANASYST-FLUID", "medium": "liquid", "license": "CC0 1.0",
    },
}

TITLES = {
    "endothelial_cells": "Эндотелиальная клетка",
    "erythrocytes": "Эритроцит",
    "fibroblasts": "Фибробласт",
    "lymphocytes": "Лимфоцит",
    "platelets": "Тромбоцит",
}

REPOS = ["endothelial_cells", "erythrocytes", "fibroblasts", "lymphocytes", "platelets"]

# Публичные лаборатории: (индекс владельца в PEOPLE, название, описание)
LABS = [
    (0, "Лаборатория эндотелия РАН", "Совместные сканы эндотелиальных клеток"),
    (5, "Лаборатория СЗМ СПбГУ", "Сравнение режимов сканирования и обработки"),
    (11, "Лаборатория морфологии клеток", "Коллективные данные по клеткам крови"),
    (17, "Наномедицинская лаборатория", "Сканы для практикума по наномедицине"),
]

# Учебные классы: (индекс владельца, название)
CLASSES = [
    (1, "Биофизика клетки — практикум"),
    (3, "Иммунология: лабораторный курс"),
    (8, "Наномедицина: сканы клеток"),
]


def _find_user(email: str) -> dict | None:
    with core.db() as connection:
        row = connection.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()
    return dict(row) if row else None


def _has_file(owner_id: str, filename: str) -> bool:
    with core.db() as connection:
        row = connection.execute(
            "SELECT 1 FROM files WHERE owner_id = ? AND filename = ?", (owner_id, filename)
        ).fetchone()
    return row is not None


def _scans(repository: str, limit: int = 2, offset: int = 0) -> list[Path]:
    folder = CATALOG / repository
    if not folder.is_dir():
        return []
    all_files = sorted(folder.glob("*.spm"))
    if not all_files:
        return []
    n = len(all_files)
    start = offset % n
    out = []
    for i in range(limit):
        out.append(all_files[(start + i) % n])
    # уникальные имена
    seen = set()
    unique = []
    for p in out:
        if p.name not in seen:
            seen.add(p.name)
            unique.append(p)
    return unique


def _thumb(preview: dict) -> dict:
    return {
        "rows": preview["thumb_rows"],
        "cols": preview["thumb_cols"],
        "min": preview["thumb_min"],
        "max": preview["thumb_max"],
        "unit": preview["unit"],
        "data_b64": preview["thumb_b64"],
    }


def ensure_account(person) -> dict:
    email, name, surname, institution, orcid, repo, _ = person
    user = _find_user(email)
    if user:
        return user
    return core.register(email, name, PASSWORD, surname, institution, orcid)


def _find_workspace(owner_id: str, name: str, kind: str) -> dict | None:
    with core.db() as connection:
        row = connection.execute(
            "SELECT * FROM workspaces WHERE owner_id = ? AND name = ? AND kind = ? AND deleted_at = ''",
            (owner_id, name, kind),
        ).fetchone()
    return dict(row) if row else None


def _ensure_lab(person, title: str, description: str) -> dict:
    user = ensure_account(person)
    ws = _find_workspace(user["id"], title, "LAB")
    if ws:
        return ws
    return core.create_workspace(user, "LAB", title, True, "invite")


def _ensure_class(person, title: str) -> dict:
    user = ensure_account(person)
    ws = _find_workspace(user["id"], title, "CLASS")
    if ws:
        return ws
    return core.create_workspace(user, "CLASS", title, False, "code")


def _add_scan_to_workspace(user: dict, path: Path, repo: str, workspace_kind: str,
                           workspace_id: int | None, visibility: str) -> int | None:
    if _has_file(user["id"], path.name) and workspace_kind != "personal":
        # для не-личных пространств проверяем по имени и владельцу в этом пространстве
        with core.db() as connection:
            row = connection.execute(
                "SELECT id FROM files WHERE owner_id = ? AND filename = ? AND workspace_kind = ? AND workspace_id = ?",
                (user["id"], path.name, workspace_kind, workspace_id),
            ).fetchone()
        if row:
            return int(row["id"])
    # если файл уже есть в личной библиотеке с тем же именем — пропускаем дубль в пространстве
    raw = path.read_bytes()
    preview = preview_document(path.name, raw)
    stored = f"{uuid.uuid4().hex}.spm"
    shutil.copyfile(path, LIBRARY_DIR / stored)
    record = core.add_library(
        user,
        filename=path.name,
        stored_name=stored,
        size_bytes=len(raw),
        rows=preview["rows"],
        cols=preview["cols"],
        channel=preview["channel"],
        channels=[preview["channel"]],
        unit=preview["unit"],
        scale=preview["scale_nm_per_pixel"],
        thumb=_thumb(preview),
        workspace_kind=workspace_kind,
        workspace_id=workspace_id,
        visibility=visibility,
    )
    return int(record["id"])


def main() -> None:
    core.init_db()
    LIBRARY_DIR.mkdir(parents=True, exist_ok=True)
    created = 0
    published = 0
    collections = 0
    labs_created = 0
    classes_created = 0
    lab_files = 0
    class_files = 0

    # --- личные библиотеки и публикации ---
    for idx, person in enumerate(PEOPLE):
        email, name, _, _, _, repo, collection_title = person
        user = ensure_account(person)
        account_id = user["id"]
        if _find_user(email) is None:
            continue

        files = _scans(repo, 2, offset=idx)
        file_ids: list[int] = []
        for path in files:
            if _has_file(account_id, path.name):
                with core.db() as connection:
                    row = connection.execute(
                        "SELECT id FROM files WHERE owner_id = ? AND filename = ?",
                        (account_id, path.name),
                    ).fetchone()
                if row:
                    file_id = int(row["id"])
                    file_ids.append(file_id)
                    try:
                        with core.db() as connection:
                            current = connection.execute(
                                "SELECT visibility FROM files WHERE id = ?", (file_id,)
                            ).fetchone()
                        if current and current["visibility"] != "public":
                            passport = {
                                **PASSPORTS[repo],
                                "title": f"{TITLES[repo]}: {path.stem.replace('_', ' ')}",
                                "description": f"Скан {path.name} из каталога StarView.",
                            }
                            core.publish_file(file_id, user, passport, True, True, True)
                            published += 1
                    except Exception:
                        pass
                continue

            raw = path.read_bytes()
            preview = preview_document(path.name, raw)
            stored = f"{uuid.uuid4().hex}.spm"
            shutil.copyfile(path, LIBRARY_DIR / stored)
            record = core.add_library(
                user,
                filename=path.name,
                stored_name=stored,
                size_bytes=len(raw),
                rows=preview["rows"],
                cols=preview["cols"],
                channel=preview["channel"],
                channels=[preview["channel"]],
                unit=preview["unit"],
                scale=preview["scale_nm_per_pixel"],
                thumb=_thumb(preview),
            )
            created += 1
            file_id = int(record["id"])
            file_ids.append(file_id)

            passport = {
                **PASSPORTS[repo],
                "title": f"{TITLES[repo]}: {path.stem.replace('_', ' ')}",
                "description": (
                    f"Скан {path.name} из каталога StarView. "
                    f"Разрешение {preview['cols']}×{preview['rows']}, канал {preview['channel']}. "
                    "Данные опубликованы для практикума и проверки алгоритмов."
                ),
            }
            core.publish_file(file_id, user, passport, True, True, True)
            published += 1

        if file_ids:
            existing = [
                item for item in core.list_collections(user, public=True)
                if item["title"] == collection_title
            ] + [
                item for item in core.list_collections(user)
                if item["title"] == collection_title
            ]
            if not existing:
                collection = core.create_collection(
                    user,
                    collection_title,
                    f"Подборка сканов: {TITLES[repo].lower()} и соседние образцы.",
                    True,
                )
                for file_id in file_ids[:3]:
                    try:
                        core.add_collection_item(int(collection["id"]), user, file_id)
                    except core.AccountError:
                        pass
                collections += 1

    # --- публичные лаборатории ---
    for owner_idx, title, description in LABS:
        person = PEOPLE[owner_idx]
        user = ensure_account(person)
        repo = person[5]
        ws = _ensure_lab(person, title, description)
        if ws.get("created_at") == ws.get("created_at"):
            pass
        # считаем созданными, если не было раньше — грубо по счётчику
        labs_created += 1
        # добавляем 2 скана в лабораторию и публикуем
        scans = _scans(repo, 2, offset=owner_idx + 7)
        for path in scans:
            try:
                fid = _add_scan_to_workspace(user, path, repo, "lab", ws["id"], "workspace")
                if fid:
                    lab_files += 1
                    already_public = False
                    with core.db() as connection:
                        row = connection.execute("SELECT visibility FROM files WHERE id = ?", (fid,)).fetchone()
                        already_public = bool(row and row["visibility"] == "public")
                    if not already_public:
                        passport = {
                            **PASSPORTS[repo],
                            "title": f"{TITLES[repo]}: {path.stem.replace('_', ' ')} (лаб.)",
                            "description": f"Общий скан {path.name} из лаборатории {title}.",
                        }
                        core.publish_file(fid, user, passport, True, True, True)
                        published += 1
            except Exception:
                pass
        # коллекция лаборатории
        try:
            coll_title = f"Лаборатория: {title}"
            existing = [c for c in core.list_collections(user) if c["title"] == coll_title]
            if not existing:
                collection = core.create_collection(user, coll_title, description, True)
                with core.db() as connection:
                    rows = connection.execute(
                        "SELECT id FROM files WHERE owner_id = ? AND workspace_kind = 'lab' AND workspace_id = ?",
                        (user["id"], ws["id"]),
                    ).fetchall()
                for r in rows[:3]:
                    try:
                        core.add_collection_item(int(collection["id"]), user, int(r["id"]))
                    except core.AccountError:
                        pass
                collections += 1
        except Exception:
            pass

    # --- учебные классы ---
    for owner_idx, title in CLASSES:
        person = PEOPLE[owner_idx]
        user = ensure_account(person)
        repo = person[5]
        ws = _ensure_class(person, title)
        classes_created += 1
        # 2 файла в класс (не публикуются)
        scans = _scans(repo, 2, offset=owner_idx + 3)
        for path in scans:
            try:
                fid = _add_scan_to_workspace(user, path, repo, "class", ws["id"], "workspace")
                if fid:
                    class_files += 1
            except Exception:
                pass
        # добавляем 3 студентов в класс
        student_indices = [(owner_idx + i) % len(PEOPLE) for i in (1, 2, 3)]
        for si in student_indices:
            if si == owner_idx:
                continue
            student_user = ensure_account(PEOPLE[si])
            try:
                core.join_by_code(ws["code"], student_user)
            except Exception:
                pass

    # --- публичные коллекции от разных авторов (смешанные) ---
    # каждый автор собирает коллекцию из чужих публичных файлов
    try:
        all_public = core.public_files()
        if all_public:
            for idx in range(0, min(6, len(PEOPLE))):
                person = PEOPLE[idx]
                user = ensure_account(person)
                title = f"Избранное: {person[1]} {person[2]}"
                existing = [c for c in core.list_collections(user) if c["title"] == title]
                if existing:
                    continue
                collection = core.create_collection(user, title, "Подборка интересных сканов коллег.", True)
                # берём 4 случайных чужих файла
                others = [f for f in all_public if f.get("author", {}).get("id") != user["id"]][:4]
                for f in others:
                    try:
                        core.add_collection_item(int(collection["id"]), user, int(f["id"]))
                    except core.AccountError:
                        pass
                collections += 1
    except Exception:
        pass

    print(json.dumps(
        {"accounts": len(PEOPLE), "new_files": created, "published": published,
         "collections": collections, "labs": labs_created, "lab_files": lab_files,
         "classes": classes_created, "class_files": class_files, "password": PASSWORD},
        ensure_ascii=False,
    ))


if __name__ == "__main__":
    main()
