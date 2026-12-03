# MODSTACK

Сайт и нативный лаунчер для Windows: сборки, моды и готовые кфг для GTA V, Roblox, Standoff 2, Minecraft, CS2, Dota 2 и Rust. Каталог MODSTACK бесплатный — без подписок, корзин и платных разблокировок. В пользовательском маркете авторы могут сами назначить цену за свой кфг, но MODSTACK не проводит платежи и не берёт комиссию. Донат в крипте добровольный и ничего не открывает.

- [RELEASE.md](./RELEASE.md) — состояние сборки 3.1.0, проверки и известные ограничения.
- [PROMOTION.md](./PROMOTION.md) — позиционирование, контент-план и метрики.

## Что уже работает

- Витрина на React: каталог сборок, моды, конфиги, профили загрузчиков, пользовательский маркет кфг, донат и заявка в закрытую бету.
- Electron-лаунчер 1380×880: 7 игр, персональная папка для каждой, автоопределение Steam и стандартных каталогов, моды, конфиги, маркет кфг, загрузчики, настройки и вход в аккаунт.
- В лаунчере нет раздела «Сборки»: сборки остаются контентом сайта и админки, а не отдельной вкладкой клиента.
- Облако файлов: вкладка «Облако» следит за папкой `Документы\MODSTACK\Cloud`, автоматически отправляет новые кфг и архивы модов в Cloudflare KV, проверяет SHA-256, лимит 250 МБ на аккаунт и 20 МБ на файл. Конфиг из облака можно отправить в маркет на модерацию.
- Реальные данные устройства: свободное/занятое место через `fs.statfs`, процессор, память и версия Windows через `os`/Electron. Без захардкоженных «18.4 / 64 ГБ».
- Полноценный интерфейс на библиотеках: Radix Dialog, Tabs, Slider и Switch для диалогов, разделов, ползунков и переключателей; Motion для переходов, навигации и модальных окон.
- Кастомизация клиента: 5 акцентных тем, компактная плотность, отключение анимаций и фоновой подсветки. Настройки сохраняются в аккаунте.
- Отдельный путь для каждой игры и общая папка модов. Пути хранятся у пользователя и не синхронизируют сами файлы между ПК.
- Безопасные профили загрузчиков: Fabric, Forge, NeoForge, Quilt, Vanilla, ASI Loader, FiveM и Source 2 launch options. Без DLL-инъекций и обхода античитов.
- Полноценная регистрация и вход: email + ник, PBKDF2-хеши, сессии на 30 дней, роли `user` / `admin`.
- Ручная очередь бета-теста: форма на сайте и в лаунчере, статусы, заметки админа и защита от дублей. Автоматических писем нет — админ связывается с тестировщиком вручную.
- Защита Windows-сборки: Electron fuses, ASAR integrity, `contextIsolation`, sandbox, проверка отправителя IPC, запрет лишних разрешений, CSP и шифрование токена сессии через Windows DPAPI.
- Админ-панель `#/admin`: создание, редактирование, переименование, сортировка и удаление сборок, модов, конфигов, профилей загрузчиков и донатов; загрузка/замена/удаление файлов; ручная модерация маркета; очередь бета-теста; пользователи, блокировки, сброс паролей, косметический статус саппортера; журнал действий.
- Каталог в лаунчере и на сайте читается из API, поэтому правки в админке появляются без пересборки.
- SQLite локально или Turso (libSQL) в облаке. Файлы хранятся BLOB-ами в той же базе: каталог — до 12 МБ, пользовательский кфг в маркете — до 2 МБ.
- GitHub-каталог: 5 сборок и 21 официальный проект с проверенными лицензиями и ссылками на релизы. Источники и правила — в [catalog/README.md](./catalog/README.md). Для Standoff 2 и Rust проверенных официальных GitHub-модов пока нет, поэтому каталог не выдумывает записи.

## Стек

- React 19 + TypeScript + Vite
- Radix UI (Dialog / Tabs / Slider / Switch) + Motion
- Electron 45 + electron-builder
- Express 4 + multer
- `@libsql/client` (SQLite / Turso)

## Быстрый старт

Требуется Node.js 20.12+ (рекомендуется 22 LTS).

```powershell
npm ci
Copy-Item .env.example .env
npm run dev:full
```

- сайт: http://localhost:5173
- API: http://localhost:8787
- админка: http://localhost:5173/#/admin

`npm run dev:full` поднимает Express и Vite одновременно. Если нужны два терминала:

```powershell
npm run server
npm run dev
```

### Первый администратор

При первом запуске на пустой базе создаётся аккаунт из `.env`:

```text
ADMIN_EMAIL=admin@modstack.local
ADMIN_PASSWORD=ModstackAdmin!2026
```

Это только локальные значения. **Перед публикацией обязательно задайте свой email и сильный пароль.** На production (`NODE_ENV=production`) сервер намеренно не стартует без `ADMIN_EMAIL` и `ADMIN_PASSWORD`, если в базе ещё нет администратора, — чтобы дефолтный пароль не попал в интернет. Если админ уже создан, смена переменных не перезапишет пароль: используйте сброс пароля в разделе «Пользователи» или новую базу.

## Деплой на Cloudflare Workers

Сайт и API работают одним Worker: Express через `cloudflare:node`, статика из `dist`, метаданные в D1, файлы в KV.

```powershell
npx.cmd wrangler@latest d1 create modstack-db
npx.cmd wrangler@latest kv namespace create FILES
# вставьте database_id и KV id в wrangler.toml
npm.cmd run build
npx.cmd wrangler@latest secret put ADMIN_PASSWORD
npx.cmd wrangler@latest deploy
```

Для временного preview без аккаунта: `npx wrangler deploy --temporary`. Wrangler печатает claim-ссылку; без неё Worker удалится примерно через час. После входа в Cloudflare задайте постоянный `workers.dev`-субдомен или привяжите свой домен в **Workers & Pages → modstack → Settings → Domains & Routes**.

## Переменные окружения

| Переменная | Обязательна | Назначение |
| --- | --- | --- |
| `DATABASE_URL` | да | `file:server/data/modstack.db` локально или `libsql://...` для Turso |
| `DATABASE_AUTH_TOKEN` | для Turso | токен доступа Turso |
| `ADMIN_EMAIL` | да | email первого администратора |
| `ADMIN_PASSWORD` | да | пароль первого администратора |
| `PUBLIC_ORIGIN` | желательно | публичный URL сайта, например `https://modstack.onrender.com` |
| `APP_ORIGIN` | нет | дополнительные origin через запятую, если фронтенд отдельно |
| `PORT` | нет | порт Express, по умолчанию `8787` |
| `VITE_API_URL` | для EXE | адрес API, зашиваемый в сборку лаунчера |
| `LAUNCHER_URL` | для деплоя | прямая HTTPS-ссылка на portable EXE для кнопки «Скачать»; без неё сервер отдаёт локальный `dist/downloads/MODSTACK-Portable-3.1.0.exe` |

`.env` читается сервером автоматически и не коммитится.

## Бесплатный хостинг: Render + Turso

Для этого проекта выбрана связка **Render Free Web Service + Turso Free**: Render держит Node/Express и статику React, Turso хранит пользователей, каталог, сессии, аудит и загруженные файлы. Диск Render на free-плане эфемерный, поэтому база обязательно должна быть внешней — иначе аккаунты и файлы исчезнут после рестарта.

### 1. Создайте базу Turso

Установите Turso CLI по официальной инструкции и выполните:

```bash
turso auth login
turso db create modstack
turso db show modstack --url
turso db tokens create modstack
```

Сохраните `libsql://...` URL и токен. Таблицы и стартовый каталог создадутся автоматически при первом старте сервера.

### 2. Загрузите проект на GitHub

```bash
git init
git add .
git commit -m "MODSTACK"
git branch -M main
git remote add origin https://github.com/USER/modstack.git
git push -u origin main
```

### 3. Создайте Render Blueprint

1. Откройте [Render Dashboard](https://dashboard.render.com/) → **New** → **Blueprint**.
2. Подключите репозиторий: Render сам прочитает `render.yaml`.
3. Заполните секреты:
   - `DATABASE_URL` — `libsql://...` из Turso;
   - `DATABASE_AUTH_TOKEN` — токен Turso;
   - `ADMIN_EMAIL` — ваш email;
   - `ADMIN_PASSWORD` — сильный пароль;
   - `PUBLIC_ORIGIN` — `https://<имя-сервиса>.onrender.com` (можно вписать после первого деплоя и нажать redeploy);
- `TRUST_PROXY` — `1` на Render (один прокси), `0` или `false` при прямом доступе.
4. Нажмите **Apply** и дождитесь сборки.

`render.yaml` уже содержит `npm ci --include=dev && npm run build`, `npm start` и health-check `/api/health`. Переменная `ELECTRON_SKIP_BINARY_DOWNLOAD=1` не даёт Render скачивать ~100 МБ Electron: серверу он не нужен, а Vite и TypeScript ставятся как обычно.

### 4. Проверьте

- `https://<сервис>.onrender.com/api/health` должен вернуть `{"ok":true}`;
- сайт: `https://<сервис>.onrender.com/`;
- админка: `https://<сервис>.onrender.com/#/admin`;
- войдите админом, создайте тестовую сборку и загрузите файл;
- после рестарта Render данные должны остаться — это подтверждает, что Turso подключён.

### Ограничения бесплатного плана

- Render Free засыпает после ~15 минут без запросов; первый запрос после сна может идти 30–60 секунд.
- Лимиты RAM/часов и размер бесплатной базы Turso меняются — сверяйтесь с тарифами перед загрузкой больших архивов.
- Один файл — до 12 МБ. Для больших сборок подключите объектное хранилище (например, Cloudflare R2) и храните в базе только URL.
- Кастомный домен на Render настраивается отдельно; после этого обновите `PUBLIC_ORIGIN`.

### Альтернативы

- **Oracle Cloud Always Free** — свой VPS, если нужен полный контроль и постоянный диск; сложнее в обслуживании.
- **Fly.io / Koyeb / Railway** — бесплатные лимиты часто меняются, проверяйте актуальные условия.
- **Cloudflare Pages + Functions** — хорош для статики, но Express и BLOB-загрузки придётся переписывать.

## Windows-лаунчер

```powershell
npm run desktop      # сборка + запуск Electron
npm run desktop:dev  # Vite + Electron для разработки
npm run dist:win     # portable + NSIS
npm run dist:setup   # только установщик в release/
```

Лаунчер — отдельное Electron-приложение и не содержит Express. Ему нужен доступный API:

```powershell
$env:VITE_API_URL="https://<сервис>.onrender.com"
npm run dist:win
```

Без `VITE_API_URL` собранный EXE будет обращаться к `http://127.0.0.1:8787` — это удобно только для локального теста.

Готовые файлы:

- `release/MODSTACK-Portable-3.1.0.exe` — portable без установки;
- `release/MODSTACK-Setup-3.1.0.exe` — установщик NSIS;
- `public/downloads/MODSTACK-Portable-3.1.0.exe` — локальная копия для кнопок «Скачать» на сайте.

После пересборки скопируйте portable в `public/downloads/` и пересоберите сайт:

```powershell
Copy-Item .\release\MODSTACK-Portable-3.1.0.exe .\public\downloads\MODSTACK-Portable-3.1.0.exe -Force
npm run build
```

Для Render локальный EXE не коммитится (файл больше лимита GitHub и исключён в `.gitignore`). Загрузите portable в **GitHub Releases** (бесплатно, до 2 ГБ на файл) или в Cloudflare R2, затем задайте `LAUNCHER_URL` в Render:

```text
LAUNCHER_URL=https://github.com/USER/modstack/releases/download/v3.1.0/MODSTACK-Portable-3.1.0.exe
```

Кнопки «Скачать» ведут на `/api/download/launcher`: сервер перенаправляет на `LAUNCHER_URL`, а локально отдаёт файл из `dist/downloads/`. Установщик не подписан сертификатом, поэтому SmartScreen может показать предупреждение.

Portable и Setup лежат в постоянном [GitHub Release](https://github.com/bogdanhasu2-hub/modstack/releases/tag/v3.1.0). GitHub Releases бесплатны, не истекают и отдают файл напрямую; для боевого запуска используйте их или Cloudflare R2.

## Безопасность профилей загрузчиков

Раздел «Загрузчики» — это **официальные профили запуска** (ASI Loader, Fabric, Forge, NeoForge, Quilt, Source 2 launch options, FiveM), а не скрытая инъекция DLL в процессы. В интерфейсе это явно указано: `NO DLL INJECTION`. В админке поле «Принцип загрузки» — это выбор из официальных загрузчиков, а не произвольная DLL.

MODSTACK не использует Extreme Injector, не внедряет DLL, не обходит античиты, не распространяет пиратские копии Minecraft/Legacy Launcher и не переупаковывает платные моды. Для Minecraft подключаются только официальные Fabric / Forge / NeoForge / Quilt и моды с разрешающей лицензией.
## Пользовательский маркет кфг

- Автор загружает только текстовый конфиг (`.cfg`, `.ini`, `.toml`, `.json`, `.txt`) до 2 МБ через лаунчер; кнопка на сайте объясняет, что загрузка идёт из приложения.
- Каждая публикация проходит ручную проверку. Отклонение или скрытие требуют заметки модератора.
- Читы, DLL, инжекторы, исполняемые файлы, обход античитов и вредоносный текст блокируются на сервере до модерации. Интерфейс прямо сообщает, что маркет только для конфигов.
- Цена необязательна: `0` — бесплатно, иначе автор указывает цену в рублях. MODSTACK не принимает деньги, не удерживает комиссию и не гарантирует сделку. Покупатель связывается с автором по указанному контакту; продавец вручную отмечает заказ оплаченным, после чего файл открывается в «Мои заказы».
- Публичный маркет на сайте и вкладка «Маркет кфг» в лаунчере работают с одним API и одной базой: публикации, статусы и заказы синхронизированы.

## Защита Windows-сборки

- Включены Electron fuses: запрет `runAsNode`, `NODE_OPTIONS` и CLI-инспектора, ASAR integrity, загрузка приложения только из ASAR.
- Окно работает с `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`; DevTools выключены в production.
- Все IPC-каналы проверяют, что запрос пришёл из главного окна с доверенного URL. Навигация и новые окна ограничены; внешние ссылки открываются только в браузере.
- Запрещены webview и лишние разрешения; оставлено только безопасное копирование в буфер обмена.
- CSP ограничивает скрипты, стили, изображения и сетевые подключения.
- Токен сессии шифруется Windows DPAPI. Файл `session.bin` не содержит открытый токен; при выходе он удаляется.

Это повышает стоимость подмены клиента, но не делает защиту абсолютной: локальный администратор с отладчиком и правом менять файлы обходит любую клиентскую защиту. Поэтому серверная авторизация и проверка прав остаются обязательными.

## API и данные

- `GET /api/catalog` — публичный каталог;
- `GET /api/download/launcher` — portable EXE: редирект на `LAUNCHER_URL` или локальный файл;
- `POST /api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `GET /api/auth/me`;
- `GET/PUT /api/me/state` — библиотека и настройки пользователя;
- `GET /api/beta/me`, `POST /api/beta/apply` — статус и заявка в ручную бету;
- `GET /api/market`, `GET /api/market/mine`, `GET /api/market/orders/me` — витрина, свои публикации и заказы; `POST /api/market/listings`, `POST /api/market/:id/orders`, `PATCH /api/market/orders/:id`, `GET /api/market/:id/download` — загрузка, заказ и выдача файла;
- `/api/admin/*` — только для роли `admin`: схема, CRUD, файлы (загрузка, переименование, удаление), модерация маркета, очередь беты, пользователи, аудит, статистика.

В вебе сессия хранится в HttpOnly-cookie. В Electron Bearer-токен хранится зашифрованным через Windows DPAPI в `session.bin` внутри `userData`, а не в `localStorage`; старый ключ мигрируется и удаляется. Пароли хешируются scrypt, есть rate-limit на вход, регистрацию и заявки в бету.

## Проверка

```powershell
node node_modules\typescript\bin\tsc --noEmit
npm run build
```

Electron smoke-тест (60+ проверок: 7 игр, папки, донат, бета-модалка, маркет, защита, вкладки, Radix-контролы, реальные диск/CPU/RAM):

```powershell
Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
.\node_modules\.bin\electron.cmd .\scripts\smoke.cjs
Get-Content .\release\smoke-report.json
node .\scripts\test-market.cjs
```

Последняя команда проверяет маркет на отдельной тестовой базе `server/data/market-test.db` и порту `8799`: блокировку чита и DLL, ручную модерацию, бесплатную и платную выдачу, заказы и права продавца.

Скриншоты лаунчера и сайта (для документации/промо):

```powershell
.\node_modules\.bin\electron.cmd .\scripts\capture-launcher.cjs home
.\node_modules\.bin\electron.cmd .\scripts\capture-site.cjs
```

## Чек-лист перед публикацией

1. Заменить `ADMIN_EMAIL` / `ADMIN_PASSWORD`, не оставлять локальные значения.
2. Проверить, что `DATABASE_URL` указывает на Turso, а не на локальный файл.
3. Задать `PUBLIC_ORIGIN` и пересобрать сайт.
4. Собрать EXE с `VITE_API_URL` на боевой API.
5. Заменить демо-крипто-адреса в админке (раздел «Донат») или в `server/seed-data.mjs` до первого запуска. Пока адрес содержит `DEMO`, интерфейс честно показывает, что реквизиты не опубликованы.
6. Проверить загрузку файла и сохранность данных после рестарта Render.
7. Пройти очередь беты: отправить заявку, сменить статус и заметку в админке, убедиться, что повторный email получает `409`.
8. Проверить маркет: загрузить безопасный кфг, отклонить его без заметки (должна быть ошибка), одобрить, скачать бесплатный и платный файл, провести заказ. Повторить с `.dll` и текстом с читом — сервер должен отказать.
