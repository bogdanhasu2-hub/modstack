import githubCatalog from "../catalog/catalog.json";

export type PackArt = "void" | "north" | "pvp" | "grove";

export type CatalogSource = {
  repo?: string;
  sourceUrl?: string;
  license?: string;
  licenseUrl?: string;
  author?: string;
  releaseTag?: string;
  releaseUrl?: string;
  kind?: string;
  note?: string;
};

export type Pack = CatalogSource & {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  game: string;
  mods: number;
  version: string;
  loader: string;
  size: string;
  rating: number;
  downloads: string;
  tags: string[];
  art: PackArt;
  accent: string;
  updated: string;
  manifest?: string[];
  licenseNote?: string;
  fileId?: string | null;
  hasFile?: boolean;
};

export type Mod = CatalogSource & {
  id: string;
  name: string;
  summary: string;
  category: string;
  version: string;
  downloads: string;
  icon: string;
  tone: string;
  updated: string;
  fileId?: string | null;
  hasFile?: boolean;
};

export type ConfigProduct = {
  id: string;
  name: string;
  tagline: string;
  price: number;
  tag: string;
  category: string;
  accent: string;
  description: string;
  features: string[];
  stats: { label: string; value: string }[];
  compatibility: string;
  sales: string;
  version: string;
  code: string[];
  fileId?: string | null;
  hasFile?: boolean;
};

export type DonationMethod = {
  id: string;
  name: string;
  network: string;
  address: string;
  accent: string;
  note: string;
 demo?: boolean;
};

export const games = ["GTA V", "Roblox", "Standoff 2", "Minecraft", "CS2", "Dota 2", "Rust"];

export const packs: Pack[] = githubCatalog.packs.map((pack) => ({
  ...pack,
  mods: pack.manifest.length,
  art: pack.art as PackArt,
}));

export const mods: Mod[] = githubCatalog.mods.map((mod) => ({ ...mod }));

export const modCategories = ["Все", "GTA V", "Roblox", "Standoff 2", "Minecraft", "CS2", "Dota 2", "Rust"];

export const configProducts: ConfigProduct[] = [
  {
    id: "fps-ultra",
    name: "FPS ULTRA",
    tagline: "Максимальный FPS в Лос-Сантосе",
    price: 0,
    tag: "FREE",
    category: "GTA V",
    accent: "#c9ff45",
    description:
      "Бесплатный пресет для GTA V и FiveM: убирает лишние эффекты, оптимизирует тени и подбирает графику под ваше железо. Без мыла и потери читаемости.",
    features: [
      "Автоподбор под ваше железо",
      "Стабильный фреймтайм без рывков",
      "Совместим с ENB и ReShade",
      "Откат одной кнопкой",
    ],
    stats: [
      { label: "Средний FPS", value: "+42%" },
      { label: "Stutter", value: "−68%" },
      { label: "Скачиваний", value: "12.4K" },
    ],
    compatibility: "GTA V · FiveM · Story Mode",
    sales: "12.4K",
    version: "v4.2",
    code: [
      "graphics.msaa = 2",
      "shadows.quality = 1",
      "traffic.density = 0.8",
      "texture.budget = 2048",
    ],
  },
  {
    id: "sens-lab",
    name: "SENS LAB",
    tagline: "Сенса, которая слушается руки",
    price: 0,
    tag: "MOBILE",
    category: "Standoff 2",
    accent: "#ff7a45",
    description:
      "Набор бесплатных профилей для Standoff 2: сенса, прицел и HUD под ваш стиль игры. Переключайтесь между пресетами без переустановки.",
    features: [
      "Профили под разные стили",
      "Чистый прицел и HUD",
      "Быстрое переключение сенсы",
      "Android · запуск через эмулятор",
    ],
    stats: [
      { label: "Стабильность", value: "высокая" },
      { label: "Профилей", value: "6" },
      { label: "Скачиваний", value: "9.8K" },
    ],
    compatibility: "Standoff 2 · Android · эмулятор",
    sales: "9.8K",
    version: "v3.0",
    code: [
      "sensitivity.x = 0.42",
      "sensitivity.y = 0.38",
      "hud.scale = 0.9",
      "crosshair.gap = 4",
    ],
  },
  {
    id: "roblox-clean",
    name: "ROBLOX CLEAN",
    tagline: "FPS и чистый интерфейс",
    price: 0,
    tag: "FPS",
    category: "Roblox",
    accent: "#6fd8ff",
    description:
      "Лёгкий пресет для Roblox: убирает визуальный шум, освобождает кадры и делает интерфейс читаемым на любом мониторе.",
    features: [
      "Разблокировка FPS",
      "Минималистичный HUD",
      "Настройки под слабые ПК",
      "Быстрый сброс к ваниле",
    ],
    stats: [
      { label: "Средний FPS", value: "+55%" },
      { label: "UI", value: "minimal" },
      { label: "Скачиваний", value: "9.1K" },
    ],
    compatibility: "Roblox · Windows · Android",
    sales: "9.1K",
    version: "v1.5",
    code: [
      "fps.unlock = true",
      "ui.scale = 0.85",
      "particles.limit = 40",
      "texture.quality = 2",
    ],
  },
  {
    id: "cs2-cross",
    name: "CS2 CROSSHAIR",
    tagline: "Прицел и видимость без шума",
    price: 0,
    tag: "FREE",
    category: "CS2",
    accent: "#ffd166",
    description:
      "Готовый конфиг для CS2: аккуратный прицел, читаемая модель оружия и настройки, которые не мешают слышать шаги.",
    features: [
      "Прицел под 4:3 и 16:9",
      "Чистый HUD и чат",
      "Настройки видимости",
      "Импорт в один клик",
    ],
    stats: [
      { label: "Видимость", value: "+24%" },
      { label: "Input", value: "стабильно" },
      { label: "Скачиваний", value: "12.1K" },
    ],
    compatibility: "CS2 · Source 2",
    sales: "12.1K",
    version: "v2.0",
    code: [
      "cl_crosshairstyle 4",
      "cl_crosshairsize 2",
      "cl_crosshairgap -1",
      "cl_crosshairthickness 1",
    ],
  },
  {
    id: "shader-lite",
    name: "SHADER LITE",
    tagline: "Красиво и без лагов",
    price: 0,
    tag: "FREE",
    category: "Minecraft",
    accent: "#b99aff",
    description:
      "Сбалансированный пресет для шейдеров: мягкие тени, аккуратный туман и вода, на которую хочется смотреть. Держит 60+ FPS на средней сборке.",
    features: [
      "Пресеты Low / Medium / High",
      "Совместимость с Iris и OptiFine",
      "Настройки под вечерний свет",
      "Быстрый сброс к ваниле",
    ],
    stats: [
      { label: "FPS", value: "60+" },
      { label: "Пресетов", value: "3" },
      { label: "Скачиваний", value: "7.4K" },
    ],
    compatibility: "Iris · OptiFine · 1.20–1.21",
    sales: "7.4K",
    version: "v1.2",
    code: [
      "bloom.strength = 0.16",
      "color.temperature = 5200",
      "dof.focusDistance = 24",
      "grain.amount = 0.04",
    ],
  },
  {
    id: "dota-fps",
    name: "DOTA FPS",
    tagline: "Стабильный фреймтайм в замесах",
    price: 0,
    tag: "NEW",
    category: "Dota 2",
    accent: "#ff5a5a",
    description:
      "Конфиг для Dota 2: убирает лишние эффекты, снижает нагрузку на CPU и помогает удержать стабильный фреймтайм в командных боях.",
    features: [
      "Настройки под Source 2",
      "Чистые эффекты способностей",
      "Стабильный input",
      "Профили для слабых ПК",
    ],
    stats: [
      { label: "Средний FPS", value: "+38%" },
      { label: "Input", value: "8 ms" },
      { label: "Скачиваний", value: "6.2K" },
    ],
    compatibility: "Dota 2 · Source 2 · Windows",
    sales: "6.2K",
    version: "v1.1",
    code: [
      "r_drawparticles 0",
      "dota_health_per_vertical_marker 250",
      "fps_max 240",
      "mat_viewportscale 1",
    ],
  },
];

export const donationMethods: DonationMethod[] = [
  {
    id: "usdt",
    name: "USDT",
    network: "TRC-20",
    address: "TQ-DEMO-MODSTACK-USDT", demo: true,
    accent: "#26a17b",
    note: "Самый быстрый способ",
  },
  {
    id: "btc",
    name: "Bitcoin",
    network: "BTC",
    address: "bc1q-demo-modstack", demo: true,
    accent: "#f7931a",
    note: "Для крупной поддержки",
  },
  {
    id: "ton",
    name: "Toncoin",
    network: "TON",
    address: "UQ-DEMO-MODSTACK-TON", demo: true,
    accent: "#0098ea",
    note: "Низкая комиссия",
  },
  {
    id: "eth",
    name: "Ethereum",
    network: "ERC-20",
    address: "0xDEMO-MODSTACK-ETH", demo: true,
    accent: "#627eea",
    note: "Для поддержки",
  },
];

export const changelog = [
  {
    version: "v2.4.0",
    date: "28 ноя",
    title: "Пять игр, один лаунчер",
    text: "Добавили GTA V, Roblox, Standoff 2, CS2 и Dota 2. Конфиги и моды каталога — бесплатно, без подписок.",
  },
  {
    version: "v2.3.2",
    date: "19 ноя",
    title: "Донат в крипте",
    text: "Открыли добровольную поддержку проекта в USDT, BTC, TON и ETH. Донат не открывает платный доступ.",
  },
  {
    version: "v2.3.0",
    date: "7 ноя",
    title: "Библиотека конфигов",
    text: "Теперь можно хранить несколько кфг и переключаться между ними в один клик.",
  },
];

export const formatPrice = () => "Бесплатно";

export type Injector = {
  id: string;
  name: string;
  game: string;
  loader: string;
  version: string;
  description: string;
  processName: string;
  accent: string;
  status?: string;
  safeMode?: boolean;
  fileId?: string | null;
  hasFile?: boolean;
};

export type Catalog = {
  packs: Pack[];
  mods: Mod[];
  configs: ConfigProduct[];
  injectors: Injector[];
  donationMethods: DonationMethod[];
 donationStatus?: { configured: number; total: number };
  games: string[];
  modCategories: string[];
  stats: { packs: number; mods: number; configs: number; injectors: number; users: number };
  generatedAt: string;
};

export const fallbackInjectors: Injector[] = [
  {
    id: "asi-bridge", name: "ASI BRIDGE", game: "GTA V", loader: "ASI Loader", version: "1.4.2",
    description: "Профиль-справка для официального ASI Loader: какие файлы нужны и как запустить GTA V с модами. MODSTACK не внедряется в процесс.",
    processName: "GTA5.exe", accent: "#c9ff45", status: "active", safeMode: true,
  },
  {
    id: "fabric-core", name: "FABRIC CORE", game: "Minecraft", loader: "Fabric Loader", version: "0.16.9",
    description: "Профиль-справка для официального Fabric Loader: версия игры, установщик и порядок запуска. Загрузчик устанавливается отдельно.",
    processName: "javaw.exe", accent: "#9fe8b5", status: "active", safeMode: true,
  },
  {
    id: "source2-profile", name: "SOURCE 2 PROFILE", game: "CS2", loader: "Launch options", version: "2.0.0",
    description: "Параметры запуска Source 2 для конфигов и HUD. Их можно добавить в свойства игры в Steam вручную, без внешних DLL.",
    processName: "cs2.exe", accent: "#ffd166", status: "active", safeMode: true,
  },
  {
    id: "fivem-bridge", name: "FIVEM BRIDGE", game: "GTA V", loader: "FiveM", version: "1.2.0",
    description: "Профиль-справка для FiveM: что проверить перед подключением к серверу. MODSTACK не внедряется в процесс.",
    processName: "FiveM.exe", accent: "#ff7a45", status: "active", safeMode: true,
  },
];

export const fallbackCatalog: Catalog = {
  packs,
  mods,
  configs: configProducts,
  injectors: fallbackInjectors,
  donationMethods,
 donationStatus: { configured: 0, total: donationMethods.length },
  games,
  modCategories,
  stats: { packs: packs.length, mods: mods.length, configs: configProducts.length, injectors: fallbackInjectors.length, users: 0 },
  generatedAt: "",
};
