# MON CHEF CLOUD — карта исходников и состояния репозиториев v1.0

**Дата снимка:** 2026-12-29  
**Владелец проекта:** Слепцов Денис Владимирович  
**Статус:** предварительная инвентаризация; не является разрешением на перенос, слияние или удаление кода.

## 1. Правила и границы

Документ фиксирует состояние GitHub, доступное подключённой учётной записи на дату снимка. Инвентаризация выполнена чтением метаданных репозиториев, Git trees, веток, сравнений коммитов, отдельных исходников, package manifests и workflow-файлов.

- Исходные ветки и история не изменялись.
- Код не переписывался, не переносился и не объединялся.
- PR не сливались и не закрывались.
- Настройки доступа, видимости, защиты веток и Actions не менялись.
- Тесты и production deployment в этой работе не запускались.
- Все рекомендации ниже являются предложениями до отдельного утверждения владельца.

## 2. Обнаруженные репозитории

Поиск репозиториев в доступной GitHub App installation вернул два репозитория владельца `tceh56-boop`. Это означает «два обнаружены в текущем подключении», а не доказательство отсутствия других репозиториев в аккаунте/организациях, не предоставленных интеграции.

| Репозиторий | Видимость | Размер GitHub (KB) | Default branch | HEAD на снимке |
|---|---|---:|---|---|
| `tceh56-boop/Brave-haccp` | public | 218249 | `claude/new-session-jd6imq` | `498042a6677b5152f6c0e031bbe15f13b94f3e32` |
| `tceh56-boop/Monchef-` | private | 1106 | `main` | `abdafaa10def3e521634ba029b04cc3cba0bead9` |

Оба репозитория доступны текущей подключённой интеграции с правами admin/maintain/push. Подключение другого аккаунта ChatGPT к этим репозиториям отдельно не подтверждалось.

## 3. Brave-haccp — инвентаризация дерева

Default branch: `claude/new-session-jd6imq`. HEAD: `498042a6677b5152f6c0e031bbe15f13b94f3e32`. Tree: `8e6987b0b04eec03802bce305507feaed849e880`. Git tree вернул 2 153 объекта, без признака truncated.

### 3.1. Каталоги верхнего уровня

| Каталог/объект | Файлов | Объём содержимого | Назначение / статус |
|---|---:|---:|---|
| `platform/` | 719 | 7.61 MB | Новая Next.js + PostgreSQL платформа; главный кандидат на SaaS core, но ещё не утверждён как канонический продукт |
| `tsekh-standard/` | 440 | 94.91 MB | ЦЕХ Стандарт: Apps Script/Node cloud, админка, документация, тесты, дистрибутивы |
| `monchef/` | 199 | 6.94 MB | MON CHEF legacy/операционный контур, Google Apps Script, UI, документы и инструменты |
| `gas/` | 142 | 2.55 MB | Отдельная/историческая сборка Apps Script, содержит HACCP, ТТК, склад, финансы, интеграции, автоматизацию |
| `docs/` | 29 | 28.03 MB | Общая документация, архив и юридические материалы |
| `data/` | 8 | 6.33 MB | Исходные данные и справочники |
| `tools/` | 15 | 0.20 MB | Инструменты и ручные/TTK-утилиты |
| `install/` | 2 | — | Установочные материалы |
| Корневые Stage-документы | 27+ | — | История этапов и проектных решений |
| `DEPLOY_MANIFEST.json` | 1 | 0.03 MB | Манифест поставки/состав файлов |

Объём `tsekh-standard/dist/` — около 71.59 MB, то есть существенная часть дерева приходится на готовые артефакты поставки. В `docs/архив/` находится около 12.51 MB. До отдельного решения владельца ничего из этого не удалять: сначала установить, какие артефакты нужны для воспроизводимой сборки, установки и аудита.

### 3.2. platform — целевой SaaS-кандидат

| Подсистема | Инвентаризация |
|---|---|
| `src/app/` | 410 файлов: Next.js pages/layouts и API |
| `src/app/api/` | 297 файлов/объектов API |
| `src/app/app/` | 102 файла/объекта интерфейса приложения |
| `src/components/` | 18 файлов |
| `src/lib/` | 13 файлов |
| `src/server/` | 93 файла |
| `src/server/ops/` | 66 файлов — операционные доменные процессы |
| `migrations/` | 64 SQL-миграции, нумерация 001–064 |
| `tests/` | 88 объектов; ранее выделены 62 файла *.test.ts и 23 E2E-сценария |
| `tools/` | 9 файлов |
| `data/` | 4 файла |

Серверные домены, видимые в дереве: access, audit, db, demo, http, identity, integrations, mail, norms, ops, org, readiness, recipes, recognition, security, telegram.

Миграции охватывают: идентификацию и доступ, смены, складскую прослеживаемость, нормативный реестр, журналы, CAPA/evidence, рецептуры и калькуляцию, продажи/POS, AI assistant, readiness, индексы, почту, маркировку, производство, ТТК/ТИ/СТО, лабораторию, санитарную обработку, охрану труда, распознавание документов, PPK, сроки годности/партии, экономику, интеграции, планы помещений, чек-листы, аудит, киоск и Telegram.

**Технологии и зависимости из `platform/package.json`:**
- Next.js 16.4.5; React/React DOM 19.3.0; TypeScript 5.9.3.
- PostgreSQL driver `pg 8.23.1`; `zod 4.6.7`.
- `@anthropic-ai/sdk ^0.137.0`; Nodemailer 10.3.1; QRCode.
- Vitest 5.0.3; Playwright ^1.56.1; tsx 4.23.15; Vite ^8.3.1.
- Lockfile присутствует: `platform/package-lock.json`, lockfileVersion 3.
- Runtime в Docker: Node 22; PostgreSQL 16; Docker Compose; Caddy для HTTPS-профиля.

Команды package scripts: dev, build, start, migrate, typecheck, test, import:reference, import:ttk, backup, backup:verify, mail:send/watch, bot, demo:seed, manual:shots/forms/build, legal:notices/listing.

Архитектурные правила, заявленные в README: интерфейс без бизнес-правил; API v1 с единым форматом ответа; httpOnly cookie; серверная проверка роли и площадки; PostgreSQL RLS под ролью `ceh_app`; append-only audit events с SHA-256 chain. Это описание репозитория, не результат динамического security-теста.

**Известные ограничения/расхождения:** в default branch обнаружен корневой workflow для `tsekh-standard`, но не найден workflow для `platform/**`. Отдельный workflow `tsekh-core-platform.yml` присутствует в ветке `claude/core1-hardening-ci` и включён в draft PR #23, а не в default branch. До проверки фактических workflow runs нельзя утверждать, что CI platform уже работает.

README платформы сам указывает, что MFA, администратор платформы и SMTP отправка ещё не завершены на описанном этапе. Production readiness этим аудитом не подтверждена.

### 3.3. tsekh-standard — legacy/продуктовый контур ЦЕХ

Состав верхнего уровня: `app/` 178 файлов; `admin/` 21; `cloud/` 41; `brand/` 9; `docs/` 114; `tests/` 44; `tools/` 18; `sensors/` 3; `installer/` 4; `dist/` 6.

Cloud package:
- Node.js >=22;
- `better-sqlite3 11.10.0`, `exceljs`, `mammoth`, `nodemailer`;
- запуск `node server.js`, тесты `node --test test/*.test.js`;
- собственный Dockerfile и docker-compose.
В корне есть workflow `.github/workflows/tsekh-cloud.yml`, который запускает npm ci, npm audit и cloud tests для путей tsekh-standard, а также docker build/test.

### 3.4. monchef — функциональный legacy-контур

Состав: 136 файлов в `monchef/app/`, 58 в `monchef/docs/`, 3 в `monchef/tools/`, 1 в `monchef/data/` плюс корневые материалы.
В app находятся UI HTML, `Code.gs`, модули MonChef_* для HACCP, аллергенов, аудита, резервного копирования, партий, OCR, документов, производства, приёмки, ТТК, shelf-life, санитарии, закупок, склада, смен, ролей, прослеживаемости, интеграций и версий V4–V103.
Это функционально насыщенный источник бизнес-правил, но Apps Script/Sheets runtime нельзя считать эквивалентом PostgreSQL SaaS без отдельного переноса и тестирования.

### 3.5. gas — отдельная Apps Script сборка

142 файла. Ключевые группы: Main/API/Auth/Users/Organizations/Database; Products/ProductMaster/Recipes/TTKCore/SemiFinished; Warehouse/Inventory/Production/Purchasing/WriteOffs; Journals/HaccpCore/Ppk/Compliance; Economics/FoodCost/Expenses/Finance; Integrations/Mercury/OCR/Yandex; AI/AiOrchestrator/Notifications/Backup/Deploy; Stage25–100 и их тесты.
Сходство имён и доменов с `monchef/` указывает на вероятное дублирование/перекрытие функциональности, но идентичность кода не установлена. Нужен hash/diff анализ по файлам и проверка зависимостей.

## 4. Monchef- — инвентаризация дерева

Default branch: `main`. HEAD: `abdafaa10def3e521634ba029b04cc3cba0bead9`. Tree: `9cab1c4d9ac78449863a8acc055ba344a7eefa37`. 50 объектов, без признака truncated.

| Путь | Состав |
|---|---|
| `app/` | 5 файлов Apps Script: Finance V104, Guest Menu, Waiter Domain, Waiter Persistence, Waiter KDS inbound |
| `tests/` | 7 тестов Node.js |
| `docs/` | 25 документов |
| `scripts/` | 1 скрипт импорта R16 |
| `archive/R16/` | 1 архивный артефакт |
| `.github/workflows/` | 1 workflow |
| Корень | GuestMenu.html и README.md (README содержит только заголовок) |

Нет root package.json / package-lock в снимке main. Workflow использует Node 20 и встроенные node tests. Ветки содержат более поздние waiter operational effects, но они не находятся в main.

### 4.1. Подсистемы Monchef-

- Финансовая модель V104 и прогноз receipt-to-cash.
- Guest Menu.
- Waiter/KDS domain kernel: события стола, заказа, оплаты; переходы состояний; проверки платежей и разделения счёта.
- Waiter persistence V2: append-only event journal и KDS outbox на Google Sheets, LockService, идемпотентность OperationID и AggregateVersion.
- Waiter operational effects V1/V2: preview/plan изменений количества, склада и счетов; отдельные тесты.
- R16 archive import и документация восстановления/импорта.
- Регрессионные тесты домена, persistence, KDS inbound, guest menu и finance.

Файлы ветки `integration/r16-full-system` показывают развитие V1/V2 и operational effects, но этот контур остаётся Apps Script/Sheets и не является PostgreSQL реализацией.

## 5. Ветки и Pull Requests

### 5.1. Brave-haccp

На снимке найдено 36 веток. Для всех веток API вернул `protected=false`.

Список веток:
- claude/amazing-cori-nctye5
- claude/audit-fixes-p0
- claude/awesome-clarke-gz52h1
- claude/ceh-ai-yandex
- claude/core1-hardening-ci
- claude/determined-turing-omppih
- claude/dreamy-cerf-neie29
- claude/epic-newton-b1t9y3
- claude/finance-stage1
- claude/finance-stage2
- claude/finance-stage3
- claude/finance-stage4
- claude/finance-stage5
- claude/finance-stage6
- claude/hopeful-noether-p1tq48
- claude/integrations-stage1
- claude/integrations-stage2b
- claude/integrations-stage2
- claude/integrations-stage3
- claude/integrations-stage4
- claude/jolly-edison-vapdoq
- claude/new-session-jd6imq (default)
- claude/op-forms
- claude/op-forms-all
- claude/op-forms-to-main
- claude/optimistic-hypatia-ujsn6z
- claude/pilot-mvp
- claude/platform-stage0
- claude/restaurant-service
- claude/ti-autobuild
- claude/tsekh-standard-cloud
- claude/ttk-processing
- claude/ttk-processing-norms
- claude/tu-autobuild
- fixes/monchef-v101-audit-2026-12
- integration/github-external-audit
- tsekh-core-1.0/integration

Ключевые сравнения с default branch:
| Ветка | Статус относительно default | Ahead | Behind | Вывод |
|---|---|---:|---:|---|
| `claude/core1-hardening-ci` | ahead | 5 | 0 | содержит CI platform, draft PR #23 |
| `claude/restaurant-service` | ahead | 21 | 0 | отдельная ветка ресторанного сервиса, 191 файл в diff |
| `fixes/monchef-v101-audit-2026-12` | ahead | 104 | 0 | head PR #24, 223 файла в diff |
| `claude/audit-fixes-p0` | diverged | 1 | 143 | большой старый снимок/ответвление, 273 файла в diff; не интегрировать вслепую |
| `integration/github-external-audit` | ahead | 2 | 0 | 1 документ аудита |
| `claude/platform-stage0` | behind | 0 | 101 | предок/устаревшая ветка относительно default |
| `claude/tsekh-standard-cloud` | behind | 0 | 181 | устаревшая относительно default |

Полная матрица compare-статусов всех 36 веток приведена в сопроводительном документе `docs/BRANCH_MATRIX_AND_CONSOLIDATION_PLAN_v1.0.md`. Статус `behind` или `diverged` не является основанием для удаления: все ветки сохраняются до отдельного решения владельца.

Открытые PR:
- PR #23 — draft, 5 коммитов, 5 файлов, +179/-8; ветка `claude/core1-hardening-ci`, добавляет platform workflow и тестовую инфраструктуру.
- PR #24 — open, не draft, 104 коммита, 223 файла, +40 989/-1 472 по карточке PR; ветка `fixes/monchef-v101-audit-2026-12`. Содержит значительный Restaurant Service/MonChef change set. Не объединён.

### 5.2. Monchef-

Все 3 ветки возвращены как `protected=false`:
- `main` — default.
- `integration/r16-full-system` — diverged относительно main: 15 commits ahead, 2 behind; 10 изменённых файлов (включая waiter operational effects V1/V2, tests и docs).
- `work/monchef-financial-module` — behind main на 80 commits, 0 ahead; сравнение не показывает уникальных изменений относительно main.

Открытых PR в Monchef- на снимке не найдено.

## 6. Зависимости и связи между репозиториями

Наблюдаемые технологические контуры:

1. `platform`: Next.js/React/TypeScript → server domains/API → PostgreSQL 16/RLS → migrations; Docker Compose/Caddy; Vitest/Playwright.
2. `tsekh-standard/cloud`: Node 22 → прежняя Apps Script бизнес-логика в Node runtime → SQLite (better-sqlite3) → Excel/DOCX/email tools; собственные тесты и Docker.
3. `monchef/` и `gas/`: Google Apps Script runtime → Sheets/Drive/Properties/LockService/Triggers/UrlFetch/HTML UI и внешние сервисы.
4. `Monchef-/app`: Apps Script/Google Sheets → event journal + KDS outbox; node-based tests execute pure domain helpers in VM.

Возможная целевая связь:
- platform — целевой SaaS runtime;
- legacy GAS/SQLite реализации — источники требований, правил и проверенных сценариев;
- перенос домена допускается только после mapping: source function → target API/domain → SQL model → role/policy → test → migration/rollback.
Никакая прямая совместимость или идентичность модулей пока не доказана.

## 7. Реестр основных расхождений и рисков

| ID | Приоритет | Наблюдение | Последствие |
|---|---|---|---|
| RC-001 | P0 | Brave-haccp public | Код и документы доступны публично; проверить секреты, лицензии, архивы и право на публикацию; решение о private — владельцу |
| RC-002 | P0 | 36/36 веток Brave и 3/3 ветки Monchef без branch protection | нет технического барьера прямой записи/слияния |
| RC-003 | P0 | Несколько конкурирующих поколений: platform, tsekh-standard, monchef, gas и Monchef- | риск выбрать неверный источник истины |
| RC-004 | P1 | Platform workflow находится в draft PR #23, а не default | автоматическая проверка SaaS core на default не подтверждена |
| RC-005 | P1 | PR #24 — 104 коммита / 223 файла | большой change set, требуется декомпозиция и аудит до решения |
| RC-006 | P1 | Monchef integration diverged 15/2 | потенциальные уникальные изменения и конфликты при интеграции |
| RC-007 | P1 | `work/monchef-financial-module` отстаёт на 80 коммитов | историческая ветка; не использовать как актуальную базу |
| RC-008 | P1 | Разные persistence/runtime: PostgreSQL, SQLite, Google Sheets | нельзя механически объединять схемы и код |
| RC-009 | P1 | `Monchef-/README.md` почти пустой; один .md содержит JS-тест | документация не даёт надёжной точки входа |
| RC-010 | P1 | В `tsekh-standard/dist` и `docs/архив` большой бинарный объём | возможный рост Git history; сначала определить release/source-of-truth |
| RC-011 | P1 | Platform README перечисляет незавершённые MFA, SMTP и platform admin | не объявлять готовым production SaaS без критериев приёмки |
| RC-012 | P2 | Нужна проверка дублирования `gas/` и `monchef/` | одинаковые домены могут расходиться по поведению |
| RC-013 | P2 | Нужен полный dependency/import graph | package manifest не раскрывает связи модулей и скрытые runtime globals |
| RC-014 | P2 | GitHub App не смогла прочитать branch-protection endpoint для private Monchef- (403) | статус `protected=false` из списка веток есть, но детальные rule settings не подтверждены |

Отдельное наблюдение: поиск нескольких типичных секретных маркеров не дал совпадений, но это не заменяет полноценный Git history secret scan и не доказывает отсутствие credentials.

## 8. Предварительная классификация модулей

| Класс | Источник | Предварительное решение |
|---|---|---|
| SaaS ядро | `platform/` | кандидат на канонический runtime; провести architecture/security/test review |
| ЦЕХ legacy | `tsekh-standard/`, `gas/` | сохранить как reference/legacy; определить переносимый функционал |
| MON CHEF HACCP/production | `monchef/` | источник доменных правил и экранов; сверить с platform |
| Restaurant Service | PR #24 и `Monchef-` integration | отдельный домен; проверить события, KDS, платежи, складские эффекты |
| Финансы | `gas/`, `monchef/`, `Monchef-` | единый финансовый glossary/ledger mapping до переноса |
| Документы/нормативка | `docs/`, `tsekh-standard/docs`, `monchef/docs` | сохранить lineage, версии и источники утверждения |
| Дистрибутивы | `dist/`, ZIP/PDF/XLSX | не удалять; определить release artifacts и хранение |

## 9. Что ещё не завершено

Эта карта является repository-level inventory. Она не является построчным аудитом всех 1 500+ исходных файлов. Следующие обязательные исследования:
- построить полный импорт/вызов граф TypeScript/JS/GAS;
- проверить все 64 миграции на совместимость, повторяемость, rollback и RLS coverage;
- сопоставить API routes, server modules, SQL tables, roles and tests;
- провести file-hash и AST/diff анализ дубликатов между gas/monchef/tsekh-standard/Monchef-;
- проверить весь Git history на секреты;
- получить и проверить все workflow runs, branch rulesets и environment protections;
- исполнить тесты в изолированном окружении с отдельной тестовой БД;
- проверить актуальность deployment manifests и release artifacts.

**Собственность Слепцова Дениса Владимировича. Разработчик кода — Слепцов Денис Владимирович.**
