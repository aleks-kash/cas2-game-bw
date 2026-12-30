# LLM Wiki Schema — `cas2-game-bw`

Этот файл описывает структуру и правила ведения базы знаний (LLM Wiki) для проекта игры.

## Архитектура

1. **Raw sources (`game_concept/`)** — исходники концепции: заметки (`idea.md`), референсы, изображения и 3D-ассеты (`sources/`), а также трекер задач (`game_concept/tasks/`). Исходные заметки и `sources/` LLM читает, но не модифицирует.
2. **The wiki (`wiki/`)** — база знаний в формате Markdown, которую полностью ведёт и поддерживает LLM.
3. **Tasks (`game_concept/tasks/`)** — трекер планируемых и выполненных задач в формате Markdown (по одному файлу на задачу).
4. **The schema (`AGENTS.md`)** — этот файл с правилами, конвенциями и рабочими процессами.

## Управление задачами (`game_concept/tasks/`)

- **`game_concept/tasks/<task-slug>.md`** — запланированные и текущие задачи. Каждая отдельная задача хранится в своём `.md`-файле (имя в `kebab-case`, на английском или латиницей).
- **`game_concept/tasks/done/<task-slug>.md`** — архив выполненных задач.
- **Жизненный цикл задачи:**
  1. Новая задача создаётся как отдельный файл в `game_concept/tasks/` с описанием проблемы, плана реализации, затрагиваемых файлов и критериев готовности.
  2. Пользователь может просматривать и редактировать файлы задач до начала реализации.
  3. После реализации LLM сообщает о готовности, но **не перемещает** файл задачи в `game_concept/tasks/done/` самостоятельно. Перемещение в `game_concept/tasks/done/` (с обновлением статуса `Выполнено` и даты завершения) выполняется **только после того, как пользователь проверит результат и явно подтвердит, что задача выполнена**.

## Структура `wiki/`

- `wiki/index.md` — каталог всех страниц вики с короткими описаниями, сгруппированный по категориям.
- `wiki/log.md` — хронологический журнал всех операций (`ingest`, `query`, `lint`). Формат записи: `## [YYYY-MM-DD] <operation> | <Title>`.
- `wiki/overview.md` — общий обзор концепции игры.
- `wiki/mechanics/` — игровые механики (карта, базы, боёвка, экономика, прокачка).
- `wiki/entities/` — сущности (герой, мобы, расы, здания, предметы).
- `wiki/assets/` — описание визуальных референсов и 3D-ассетов.
- `wiki/tech/` — техническая архитектура и реализация.

## Конвенции

- Используйте `[[wikilinks]]` для перекрёстных ссылок между страницами вики.
- Если в источнике есть противоречия, открытые вопросы или незавершённые идеи — явно помечайте их в разделе `## Открытые вопросы` на соответствующей странице.
- Язык вики: русский (термины и идентификаторы могут быть на английском).

## Операции

- **Ingest:** прочитать новый источник из `game_concept/`, обновить или создать страницы в `wiki/`, обновить `wiki/index.md` и добавить запись в `wiki/log.md`.
- **Query:** искать ответ через `wiki/index.md` и связанные страницы. Хорошие аналитические ответы можно сохранять как новые страницы в `wiki/`.
- **Lint:** периодически проверять вики на противоречия, устаревшие утверждения, «сиротские» страницы без входящих ссылок и отсутствующие перекрёстные ссылки.

## Правила разработки кода

Весь код проекта должен писаться с учётом **принципов SOLID**, особенно **принципа единственной ответственности (Single Responsibility Principle)**.

### 🏷️ Variable Naming Conventions
Follow `namespace.Core/All/doc/naming/`:
- NEVER use digits in variable names. `name_1` is forbidden. Use `name_a` or `name_one` instead.
- Full prefix reference (PHP, Python and JS/TS use the same conventions):
  - `a_` - arrays / lists of any value type. We can use like this `a_list`, `a_list_`
  - `dtu_` - UTC datetime, `dtl_` - local datetime with time, `dl_` - local date without time.
    The `dt_` prefix is deprecated - do not use in new code.
  - `e_` - exceptions (caught or re-thrown).
  - `eid_` - enum case objects.
  - `f_` - floats. Never use floats for money amounts.
  - `html_` - HTML-escaped user-facing strings (safe for browser output).
  - `i_` - integers.
  - `id_` - identifiers from a predefined set (constant from `*Sid` class or enum case value).
  - `is_`, `has_`, `can_`, `show_` - booleans (pick the most natural prefix for the name).
  - `k_` - primary keys (always string in code even if bigint in DB). Special: `uid_` for `passport_login` keys.
  - `m_` - money amounts (string, use bcmath / Decimal for calculations).
  - `o_` - objects where no other prefix applies.
  - `s_` - string of indeterminate form; NOT for direct browser output. Use for technical strings that are not user-visible: SHA1 hashes, OAuth tokens, passwords, JS/SQL code fragments. If a value is user-visible, use `text_` or `html_` instead - `s_` in a template is a code smell.
  - `sid_` - string identifiers (human-readable form of `id_`/`eid_`).
  - `text_` - raw user-facing strings (not yet HTML-escaped).
  - `x_` - unknown/mixed types. Avoid; use only when no prefix applies.
  - `xml_` - visual editor XML (content entered in rich-text/WYSIWYG editors). Must be converted before output; never output raw to browser (XSS risk).
  - `z_` - `gzcompress()`-ed strings.
- Respect string-kind rules (`text_` vs `s_` vs `html_` vs `xml_`).

