---
name: release_version
description: >-
  Releases a new version of Cast & Run: collects changes from git log since the previous release,
  combines them with the user's highlighted goals, updates README.md changelog, the in-game version
  badge in game/index.html, and package version in game/package.json, then optionally commits the
  version bump. Use when the user asks to bump version, make a release, or update README for a new
  version.
---

# Release Version — Релиз новой версии Cast & Run

Пошаговый сценарий обновления версии игры и чейнджлога.

## 1. Входные данные
- Получить от пользователя целевую версию (например, `v0.3.0`) и, опционально, главные цели/изменения, которые он хочет подчеркнуть.
- Если номер версии не указан — уточнить перед редактированием файлов.

## 2. Сбор всех изменений с прошлого релиза
1. Найти коммит предыдущего релиза и список всех коммитов после него:
   ```powershell
   git log -n 30 --oneline
   ```
   При необходимости уточнить диапазон от коммита прошлого бампа версии (`git log <prev-release-sha>..HEAD --oneline`).
2. Дополнительно проверить недавно завершённые задачи в `game_concept/tasks/done/`, чтобы ничего не упустить.
3. Сопоставить найденные изменения с тем, что назвал пользователь:
   - выделить главные цели пользователя в верхних пунктах релиза;
   - дополнить чейнджлог важными фичами, оптимизациями и багфиксами из `git log`, которые пользователь мог забыть, и отметить это в ответе.

## 3. Обновление файлов версии (все 3 места!)
1. **`README.md`:**
   - Снять пометку `(Current)` с предыдущего релиза в `## 📋 Changelog`.
   - Добавить новую секцию `### [vX.Y.Z] — <Short Summary Title> (Current)` в самый верх чейнджлога, сохраняя стиль и язык `README.md` (английский, структурированные пункты с указанием ключевых классов/модулей).
   - При необходимости обновить чекбоксы в разделе `### Roadmap`.
2. **`game/index.html`:**
   - Обновить текст бейджа `#version_badge` в правом нижнем углу экрана на `vX.Y.Z`.
3. **`game/package.json`:**
   - Обновить `"version": "X.Y.Z"` (без префикса `v`).

## 4. Проверка и коммит
1. Проверить через `git diff README.md game/index.html game/package.json`, что номер версии совпадает во всех 3 файлах.
2. Показать пользователю краткую сводку (включая добавленные из `git log` пункты) и предложить сделать коммит.
3. Если пользователь подтвердил (или сразу попросил закоммитить), закоммитить **только** эти 3 файла:
   ```powershell
   git add README.md game/index.html game/package.json
   git commit -m "Bump version to vX.Y.Z and update README changelog"
   ```

