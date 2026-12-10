# Аккаунты: научно-образовательный хаб

Документ описывает новую систему аккаунтов. Код: `backend/accounts/hub.py`,
`backend/api/hub_routes.py`, `frontend/js/hub.js`, правки в `frontend/js/account.js`.

Глобальная роль аккаунта (`users.role`) больше не даёт прав. Права считаются от
контекста: `personal` (личная библиотека), `lab` (лаборатория), `class`
(учебный класс), `public` (репозиторий), `guest` (без входа).

## 1. Сущности

| Сущность | Таблица | Назначение |
| --- | --- | --- |
| Аккаунт | `users` | Один на все пространства. ORCID, организация, интересы, `is_verified_researcher`, `profile_public`. |
| Сессия | `sessions`, `refresh_tokens`, `sessions_ext` | Access 15 мин в памяти, refresh 30 дней в HttpOnly-cookie, ротация с отзывом семьи при повторном использовании. |
| Пространство | `classes` + `group_type` (`LAB` / `CLASS`) | Владелец, `join_policy` (`invite`/`request`/`code`), `student_isolation`, `allow_member_fork`, `is_public`. |
| Участник | `memberships` (`role_in_class`), `class_staff` | Контекстная роль. Владелец строки `classes` — `owner` (LAB) или `instructor` (CLASS). |
| Приглашение | `workspace_invites` | Почта, роль, `token_hash`, срок, `max_uses`/`uses`, отзыв. |
| Заявка | `join_requests` | Почта не нужна: заявка от аккаунта, статус `pending/approved/rejected`. |
| Файл | `library` + `workspace_kind`, `workspace_id`, `visibility` | Исходник неизменяем. `visibility`: `private` / `workspace` / `public`. |
| Слой обработки | `file_versions` | JSON-граф операций поверх исходника. Новая версия не копирует файл. |
| Паспорт публикации | поля `library`: `public_title`, `public_description`, `material`, `medium`, `probe_type`, `license`, `published_at` | Без него публикация невозможна. |
| Флаги публикации | `allow_raw_download`, `allow_fork`, `allow_comments` | Гранулярная приватность. |
| Коллекция | `collections`, `collection_items` | Плейлист ссылок на чужие публичные файлы, без копирования. |
| Пометка на точке | `annotations` + `z`, `xyz_unit`, `visibility` | Комментарий к координатам `(X, Y, Z)`. |
| Журнал | `audit_log` | Все изменения ролей, публикаций, клонов. |

Связи:

```mermaid
erDiagram
  USERS ||--o{ MEMBERSHIPS : "участие"
  USERS ||--o{ SESSIONS : "вход"
  USERS ||--o{ LIBRARY : "владеет"
  USERS ||--o{ COLLECTIONS : "создаёт"
  CLASSES ||--o{ MEMBERSHIPS : "состав"
  CLASSES ||--o{ WORKSPACE_INVITES : "приглашения"
  CLASSES ||--o{ JOIN_REQUESTS : "заявки"
  CLASSES ||--o{ CLASS_FILES : "материалы"
  LIBRARY ||--o{ FILE_VERSIONS : "слои"
  LIBRARY ||--o{ ANNOTATIONS : "пометки"
  LIBRARY ||--o{ COLLECTION_ITEMS : "в коллекции"
  LIBRARY ||--o| LIBRARY : "forked_from"
```

## 2. Матрица прав

Роли: `owner` (LAB), `researcher` (LAB), `viewer` (LAB/CLASS), `instructor`
(CLASS), `student` (CLASS), `public` (вошедший зритель репозитория), `guest`
(без входа). Источник истины — `hub.ROLE_MATRIX`; `GET /api/hub/matrix` отдаёт её
интерфейсу.

| Возможность | owner | researcher | viewer | instructor | student | public | guest |
| --- | --- | --- | --- | --- | --- | --- | --- |
| file.read | + | + | + | + | + (только свои в CLASS) | + (публичные) | + (публичные) |
| file.upload / update / delete / move | + | + | − | + | + (свои) | − | − |
| file.publish (паспорт) | + | + | − | + | − | − | − |
| file.fork | + | + | − | + | + | + (если `allow_fork`) | − |
| file.download_raw | + | + | + | + | + | + (если `allow_raw_download`) | − |
| version.read | + | + | + | + | + | + | − |
| version.write | + | + | − | + | + (свои) | − | − |
| member.read | + | + | + | + | − | − | − |
| member.invite / remove / role | + | − | − | + | − | − | − |
| workspace.settings / archive / audit | + | − | − | + | − | − | − |
| workspace.delete | + | − | − | − | − | − | − |
| assessment.manage | − | − | − | + | − | − | − |
| assessment.grade | − | − | − | + | − | − | − |
| assessment.submit | − | − | − | − | + | − | − |
| comment.read | + | + | + | + | + | + | + |
| comment.write | + | + | − | + | + | − | − |
| collection.create | + | + | − | + | + | + | − |

Изоляция `CLASS` (`student_isolation = 1`) — правило запроса, а не ячейка
матрицы: студент получает только строки `library.owner_id = аккаунт`. Файлы
заданий (`class_files`) видны всем участникам класса.

## 3. Пользовательские потоки

### 3.1 Регистрация и переход из гостя

```mermaid
stateDiagram-v2
  [*] --> Guest: открыть .spm без входа
  Guest --> Guest: просмотр, правка, измерения
  Guest --> Blocked: сохранить / группа / публикация
  Blocked --> AuthForm
  AuthForm --> Authenticated: регистрация или вход
  Authenticated --> Claimed: POST /api/hub/guest/claim (если файл с диска)
  Authenticated --> KeepSession: файл уже из библиотеки
  Claimed --> Personal
```

1. Гость открывает локальный `.spm`: сессия в памяти сервера, всё работает.
2. Кнопка сохранения/группы открывает вход, файл не закрывается.
3. После входа фронт шлёт `POST /api/hub/guest/claim` с `session_id`.
4. Сервер копирует исходник в личную библиотеку, возвращает запись.
5. Открытый документ остаётся тем же: сессия не пересоздаётся, `library_id`
   появляется в карточке файла. Если файл уже был из библиотеки, копия не
   делается (`libraryId` в `getFile()`).

### 3.2 Создание группы и онбординг

```mermaid
stateDiagram-v2
  [*] --> Create: POST /api/hub/workspaces
  Create --> LAB: group_type=LAB, join_policy=invite|request|code
  Create --> CLASS: group_type=CLASS, join_policy=code
  LAB --> Invited: POST /workspaces/{id}/invites -> токен
  Invited --> Member: POST /api/hub/invites/accept (почта должна совпасть)
  LAB --> Requested: POST /workspaces/{id}/requests
  Requested --> Member: POST .../requests/{rid}/decide approve=true
  Requested --> Rejected: approve=false
  CLASS --> Member: POST /api/hub/join по 6-значному коду
```

Владелец создаёт группу и сразу получает роль: `owner` (LAB) или `instructor`
(CLASS). Приглашение: почта + роль + срок + лимит активаций; в базе лежит только
SHA-256 токена. Заявка нужна только для LAB с `join_policy = request`; владелец
получает уведомление. Роль меняется через `PATCH /workspaces/{id}/members/{uid}`
(`researcher`/`viewer` для LAB, `student`/`viewer` для CLASS).

### 3.3 Жизненный цикл файла

```mermaid
stateDiagram-v2
  [*] --> Uploaded: загрузка в личную библиотеку (private)
  Uploaded --> Layer: POST /files/{id}/versions (JSON-слои)
  Layer --> Layer: новая версия, исходник не меняется
  Uploaded --> Workspace: POST /files/{id}/move (lab|class)
  Layer --> Workspace: перенос сохраняет историю
  Workspace --> Published: POST /files/{id}/publish + паспорт
  Published --> Published: просмотры, пометки, коллекции
  Published --> Forked: POST /files/{id}/fork (если allow_fork)
  Forked --> Uploaded: клон private у нового владельца
  Published --> Workspace: POST /files/{id}/unpublish
```

Правила:

* Исходник неизменяем: обработка хранится в `file_versions.params` (JSON-массив
  операций) и в `library.processing` (текущее состояние).
* Публикация без паспорта отклоняется с кодом `passport_required` и списком
  недостающих полей. Включить публичность в один клик нельзя: старый
  `PATCH /api/library/{id}` и публикация папки возвращают ошибку.
* Клон копирует файл, паспорт и все версии, получает `forked_from` и
  `visibility = private`; счётчик `forks` растёт у источника.
* Снятие с публикации возвращает `private` и чистит `published_at`.

## 4. API

Все маршруты ниже — `/api/hub`. Контекст запроса передаётся заголовком
`X-StarView-Context: personal | lab:12 | class:12 | public`.

| Метод и путь | Право | Что делает |
| --- | --- | --- |
| `GET /version` | — | Версия и список контекстов. |
| `GET /matrix` | — | Матрица прав для интерфейса. |
| `GET /contexts` | вход | Личное, лаборатории, классы, репозиторий. |
| `GET /context/{kind}/{id}` | роль в пространстве | Роль, возможности, изоляция. |
| `POST /workspaces` | вход | Создать LAB или CLASS. |
| `GET /workspaces/{id}` | роль в пространстве | Состав, приглашения, заявки, возможности. |
| `POST /workspaces/{id}/invites` | `member.invite` | Токен приглашения (один раз). |
| `POST /invites/accept` | вход | Вступить по токену. |
| `POST /join` | вход | Вступить по коду (CLASS или LAB с `code`). |
| `POST /workspaces/{id}/requests` | вход | Заявка в LAB. |
| `POST /workspaces/{id}/requests/{rid}/decide` | `member.invite` | Одобрить или отклонить. |
| `PATCH /workspaces/{id}/members/{uid}` | `member.role` | Сменить роль. |
| `GET /files?context=&workspace_id=&q=` | `file.read` | Список с изоляцией CLASS. |
| `POST /files/{id}/move` | `file.upload` в цели | Перенести файл в пространство. |
| `POST /files/{id}/publish` | `file.publish` | Паспорт + флаги, публикация. |
| `POST /files/{id}/unpublish` | владелец | Снять с публикации. |
| `POST /files/{id}/fork` | `file.fork` + `allow_fork` | Клон со слоями. |
| `GET /files/{id}` | `file.read` | Карточка, счётчик просмотров. |
| `GET /files/{id}/versions` | `version.read` | История слоёв. |
| `POST /files/{id}/versions` | `version.write` | Новая версия слоёв. |
| `GET /public?q=&material=&medium=&license=` | — / вход | Репозиторий с фильтрами. |
| `GET /researchers/{id}` | — | Публичная страница: работы, коллекции, группы, статистика. |
| `PATCH /profile` | вход | ORCID, организация, интересы, публичность профиля. |
| `GET|POST /collections`, `POST /collections/{id}/items` | вход | Коллекции ссылок на публичные файлы. |
| `POST /guest/claim` | вход | Сохранить открытый гостем файл. |

### Middleware

`HubContextMiddleware` (`backend/api/hub_routes.py`) на каждом запросе к
`/api/hub`:

1. Читает `Authorization: Bearer`, находит аккаунт по SHA-256 токена.
2. Разбирает `X-StarView-Context` в `(kind, workspace_id)`.
3. Кладёт в `request.state`: `actor`, `context_kind`, `context_id`.
4. Не отказывает сама: отказ формирует маршрут через `hub.context()` и
   `hub.require_cap()`.

`hub.context()` проверяет тип пространства (`LAB`/`CLASS`), участие аккаунта и
возвращает роль и набор возможностей. `hub.require_cap()` сравнивает
возможность с `ROLE_MATRIX`. Видимость конкретных файлов дополнительно
проверяет `hub.can_read_file()` / SQL в `hub.list_files()`: студент CLASS не
получает чужих строк вообще, а не получает отказ после выборки.

Коды ответов: `401` — нет входа, `404` — пространство или файл недоступны
(намеренно не `403`, чтобы не раскрывать существование), `400` — нет
возможности, `422` — неполный паспорт публикации.

## 5. Что изменено на сайте

* Переключатель пространств берёт список из `GET /api/hub/contexts` и содержит
  личную библиотеку, лаборатории, классы и публичный репозиторий.
* Кнопка «глаз» на карточке файла открывает паспорт данных (`frontend/js/hub.js`)
  вместо мгновенной публикации; снятие с публикации — отдельный вызов.
* У чужого публичного файла появилась кнопка клонирования; она видна только при
  `allow_fork`.
* Профиль получил академический блок: ORCID, организация, интересы, публичность
  страницы и отметку подтверждённого исследователя.
* Создание группы идёт через `/api/hub/workspaces`; в форме выбирается
  лаборатория (вход по приглашению) или класс (вход по коду).
* В карточке группы владелец или преподаватель создаёт приглашение и видит
  токен; поле входа принимает и код, и токен.
* Папка больше не публикуется целиком: публикуются отдельные файлы.

## 6. Ограничения текущей итерации

* OAuth (Google, GitHub, ORCID) не подключён: вход по почте и паролю. ORCID
  хранится как заявленный идентификатор и включает отметку; проверка подписи
  ORCID API требует внешнего сервиса.
* Задания, объявления и журнал оценок работают на прежних таблицах; хаб даёт им
  роли и возможности, но не заменяет интерфейс преподавателя.
* Публичная страница исследователя доступна по API (`GET /api/hub/researchers/{id}`);
  отдельного маршрута страницы в интерфейсе нет.
