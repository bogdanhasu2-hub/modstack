export const seedPacks = [
  {
    id: "neo-city", title: "NEO CITY", subtitle: "Графика и трафик для GTA V",
    description: "48 модов для Лос-Сантоса: плотный трафик, кинематографичный свет, новые машины и чистый HUD для FiveM.",
    game: "GTA V", mods: 48, version: "1.0.4", loader: "FiveM / Story", size: "5.2 GB",
    rating: 4.9, downloads: "41.8K", tags: ["Графика", "Трафик"], art: "void", accent: "#c9ff45", updated: "2 дня назад",
  },
  {
    id: "northside", title: "NORTHSIDE", subtitle: "PvP и интерфейс для Roblox",
    description: "24 настройки и UI-мода для Roblox: больше FPS, минималистичный интерфейс и стабильный ввод в динамичных режимах.",
    game: "Roblox", mods: 24, version: "2026.1", loader: "Roblox", size: "120 MB",
    rating: 4.8, downloads: "32.6K", tags: ["PvP", "Интерфейс"], art: "north", accent: "#ff7a45", updated: "сегодня",
  },
  {
    id: "pixel-edge", title: "PIXEL EDGE", subtitle: "Сенса и HUD для Standoff 2",
    description: "12 бесплатных пресетов для Standoff 2: сенса под ваш стиль, чистый прицел, HUD без визуального шума и быстрый откат.",
    game: "Standoff 2", mods: 12, version: "0.34", loader: "Android / эмулятор", size: "18 MB",
    rating: 4.7, downloads: "28.4K", tags: ["Сенса", "HUD"], art: "pvp", accent: "#ff5aa5", updated: "5 дней назад",
  },
  {
    id: "green-room", title: "GREEN ROOM", subtitle: "Шейдеры и уют для Minecraft",
    description: "36 модов для спокойной игры: мягкий свет, новые деревья, оптимизация и шейдеры, которые не превращают вечер в слайд-шоу.",
    game: "Minecraft", mods: 36, version: "1.21.1", loader: "Fabric 1.21", size: "840 MB",
    rating: 4.8, downloads: "17.2K", tags: ["Шейдеры", "Атмосфера"], art: "grove", accent: "#9fe8b5", updated: "неделю назад",
  },
];

export const seedMods = [
  ["nve-traffic", "NVE Traffic", "Плотный трафик и живой город", "GTA V", "2.4.0", "4.2M", "Cog", "#c9ff45", "2 дня назад"],
  ["naturalvision", "NaturalVision", "Кинематографичный свет и погода", "GTA V", "3.8.1", "3.9M", "Sun", "#ffb84d", "4 дня назад"],
  ["fivem-hud", "FiveM HUD", "Чистый интерфейс для RP-серверов", "GTA V", "1.6.2", "2.1M", "Compass", "#6fd8ff", "вчера"],
  ["roblox-boost", "Roblox Boost", "Больше FPS без мыла и лагов", "Roblox", "1.9.0", "6.8M", "Zap", "#c9ff45", "сегодня"],
  ["roblox-ui", "Roblox UI", "Минималистичный интерфейс и шрифты", "Roblox", "2.2.1", "3.4M", "Sparkles", "#b99aff", "3 дня назад"],
  ["sens-lab", "Sens Lab", "Сенса и прицел под ваш стиль", "Standoff 2", "0.34", "5.2M", "Compass", "#ff7a45", "вчера"],
  ["standoff-hud", "HUD Clean", "Меньше шума — больше контроля", "Standoff 2", "1.1.0", "2.7M", "Hammer", "#ff5aa5", "5 дней назад"],
  ["cs2-crosshair", "Crosshair Lab", "Прицел, видимость и чистый HUD", "CS2", "2.0.0", "4.8M", "Compass", "#ffd166", "2 дня назад"],
  ["irisboost", "Iris Boost", "Стабильный FPS в Minecraft", "Minecraft", "1.8.0", "8.1M", "Zap", "#9fe8b5", "сегодня"],
  ["lumen", "Lumen Shaders", "Мягкий свет и объёмный туман", "Minecraft", "2.6.1", "5.6M", "Sun", "#ff9366", "3 дня назад"],
  ["dota-hud", "Dota HUD+", "Чистый интерфейс и стабильный FPS", "Dota 2", "1.3.0", "3.1M", "Hammer", "#ff5a5a", "4 дня назад"],
].map(([id, name, summary, category, version, downloads, icon, tone, updated]) => ({
  id, name, summary, category, version, downloads, icon, tone, updated,
}));

export const seedConfigs = [
  {
    id: "fps-ultra", name: "FPS ULTRA", tagline: "Максимальный FPS в Лос-Сантосе", tag: "FREE", category: "GTA V",
    accent: "#c9ff45", description: "Бесплатный пресет для GTA V и FiveM: убирает лишние эффекты, оптимизирует тени и подбирает графику под ваше железо. Без мыла и потери читаемости.",
    features: ["Автоподбор под ваше железо", "Стабильный фреймтайм без рывков", "Совместим с ENB и ReShade", "Откат одной кнопкой"],
    stats: [{ label: "Средний FPS", value: "+42%" }, { label: "Stutter", value: "−68%" }, { label: "Скачиваний", value: "12.4K" }],
    compatibility: "GTA V · FiveM · Story Mode", downloads: "12.4K", version: "v4.2",
    code: ["graphics.msaa = 2", "shadows.quality = 1", "traffic.density = 0.8", "texture.budget = 2048"],
  },
  {
    id: "sens-lab", name: "SENS LAB", tagline: "Сенса, которая слушается руки", tag: "MOBILE", category: "Standoff 2",
    accent: "#ff7a45", description: "Набор бесплатных профилей для Standoff 2: сенса, прицел и HUD под ваш стиль игры. Переключайтесь между пресетами без переустановки.",
    features: ["Профили под разные стили", "Чистый прицел и HUD", "Быстрое переключение сенсы", "Android · запуск через эмулятор"],
    stats: [{ label: "Стабильность", value: "высокая" }, { label: "Профилей", value: "6" }, { label: "Скачиваний", value: "9.8K" }],
    compatibility: "Standoff 2 · Android · эмулятор", downloads: "9.8K", version: "v2.7",
    code: ["sensitivity.x = 0.42", "sensitivity.y = 0.38", "hud.scale = 0.9", "crosshair.gap = 4"],
  },
  {
    id: "roblox-clean", name: "ROBLOX CLEAN", tagline: "FPS и чистый интерфейс", tag: "FPS", category: "Roblox",
    accent: "#6fd8ff", description: "Лёгкий пресет для Roblox: убирает визуальный шум, освобождает кадры и делает интерфейс читаемым на любом мониторе.",
    features: ["Разблокировка FPS", "Минималистичный HUD", "Настройки под слабые ПК", "Быстрый сброс к ваниле"],
    stats: [{ label: "Средний FPS", value: "+55%" }, { label: "UI", value: "minimal" }, { label: "Скачиваний", value: "9.1K" }],
    compatibility: "Roblox · Windows · Android", downloads: "9.1K", version: "v1.5",
    code: ["fps.unlock = true", "ui.scale = 0.85", "particles.limit = 40", "texture.quality = 2"],
  },
  {
    id: "cs2-cross", name: "CS2 CROSSHAIR", tagline: "Прицел и видимость без шума", tag: "FREE", category: "CS2",
    accent: "#ffd166", description: "Готовый конфиг для CS2: аккуратный прицел, читаемая модель оружия и настройки, которые не мешают слышать шаги.",
    features: ["Прицел под 4:3 и 16:9", "Чистый HUD и чат", "Настройки видимости", "Импорт в один клик"],
    stats: [{ label: "Видимость", value: "+24%" }, { label: "Input", value: "стабильно" }, { label: "Скачиваний", value: "12.1K" }],
    compatibility: "CS2 · Source 2", downloads: "12.1K", version: "v2.0",
    code: ["cl_crosshairstyle 4", "cl_crosshairsize 2", "cl_crosshairgap -1", "cl_crosshairthickness 1"],
  },
  {
    id: "shader-lite", name: "SHADER LITE", tagline: "Красиво и без лагов", tag: "FREE", category: "Minecraft",
    accent: "#b99aff", description: "Сбалансированный пресет для шейдеров: мягкие тени, аккуратный туман и вода, на которую хочется смотреть. Держит 60+ FPS на средней сборке.",
    features: ["Пресеты Low / Medium / High", "Совместимость с Iris и OptiFine", "Настройки под вечерний свет", "Быстрый сброс к ваниле"],
    stats: [{ label: "FPS", value: "60+" }, { label: "Пресетов", value: "3" }, { label: "Скачиваний", value: "7.4K" }],
    compatibility: "Iris · OptiFine · 1.20–1.21", downloads: "7.4K", version: "v1.2",
    code: ["bloom.strength = 0.16", "color.temperature = 5200", "dof.focusDistance = 24", "grain.amount = 0.04"],
  },
  {
    id: "dota-fps", name: "DOTA FPS", tagline: "Стабильный фреймтайм в замесах", tag: "NEW", category: "Dota 2",
    accent: "#ff5a5a", description: "Конфиг для Dota 2: убирает лишние эффекты, снижает нагрузку на CPU и помогает удержать стабильный фреймтайм в командных боях.",
    features: ["Настройки под Source 2", "Чистые эффекты способностей", "Стабильный input", "Профили для слабых ПК"],
    stats: [{ label: "Средний FPS", value: "+38%" }, { label: "Input", value: "8 ms" }, { label: "Скачиваний", value: "6.2K" }],
    compatibility: "Dota 2 · Source 2 · Windows", downloads: "6.2K", version: "v1.1",
    code: ["r_drawparticles 0", "dota_health_per_vertical_marker 250", "fps_max 240", "mat_viewportscale 1"],
  },
];

export const seedInjectors = [
  {
    id: "asi-bridge", name: "ASI BRIDGE", game: "GTA V", loader: "ASI Loader", version: "1.4.2",
    description: "Профиль-справка для официального ASI Loader: какие файлы нужны и как запустить GTA V с модами. MODSTACK не внедряется в процесс.",
    process_name: "GTA5.exe", accent: "#c9ff45", status: "active",
  },
  {
    id: "fabric-core", name: "FABRIC CORE", game: "Minecraft", loader: "Fabric Loader", version: "0.16.9",
    description: "Профиль-справка для официального Fabric Loader: версия игры, установщик и порядок запуска. Загрузчик устанавливается отдельно.",
    process_name: "javaw.exe", accent: "#9fe8b5", status: "active",
  },
  {
    id: "forge-core", name: "FORGE CORE", game: "Minecraft", loader: "Forge", version: "1.21.1 · 52.0.24",
    description: "Официальный профиль Forge: подбирает версию загрузчика под клиент, проверяет зависимости модов и собирает порядок загрузки без сторонних DLL.",
    process_name: "javaw.exe", accent: "#ff9b5e", status: "active",
  },
  {
    id: "neoforge-core", name: "NEOFORGE CORE", game: "Minecraft", loader: "NeoForge", version: "1.21.1 · 21.1.72",
    description: "Профиль NeoForge для современных сборок: проверяет совместимость модов, версию Java и целостность файлов перед запуском.",
    process_name: "javaw.exe", accent: "#b89dff", status: "active",
  },
  {
    id: "quilt-core", name: "QUILT CORE", game: "Minecraft", loader: "Quilt", version: "0.27.0",
    description: "Лёгкий профиль Quilt для Fabric-совместимых модов. Собирает зависимости и передаёт запуск официальному загрузчику.",
    process_name: "javaw.exe", accent: "#73ddff", status: "active",
  },
  {
    id: "source2-profile", name: "SOURCE 2 PROFILE", game: "CS2", loader: "Launch options", version: "2.0.0",
    description: "Параметры запуска Source 2 для конфигов и HUD. Их можно добавить в свойства игры в Steam вручную, без внешних DLL.",
    process_name: "cs2.exe", accent: "#ffd166", status: "active",
  },
  {
    id: "fivem-bridge", name: "FIVEM BRIDGE", game: "GTA V", loader: "FiveM", version: "1.2.0",
    description: "Профиль-справка для FiveM: что проверить перед подключением к серверу. MODSTACK не внедряется в процесс.",
    process_name: "FiveM.exe", accent: "#ff7a45", status: "active",
  },
];

export const seedDonations = [
  { id: "usdt", name: "USDT", network: "TRC-20", address: "TQ-DEMO-MODSTACK-USDT", accent: "#26a17b", note: "Самый быстрый способ", sort_order: 1 },
  { id: "btc", name: "Bitcoin", network: "BTC", address: "bc1q-demo-modstack", accent: "#f7931a", note: "Для крупной поддержки", sort_order: 2 },
  { id: "ton", name: "Toncoin", network: "TON", address: "UQ-DEMO-MODSTACK-TON", accent: "#0098ea", note: "Низкая комиссия", sort_order: 3 },
  { id: "eth", name: "Ethereum", network: "ERC-20", address: "0xDEMO-MODSTACK-ETH", accent: "#627eea", note: "Для поддержки", sort_order: 4 },
];
