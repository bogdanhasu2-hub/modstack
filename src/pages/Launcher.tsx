import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  Bell,
  Check,
  ChevronRight,
  CloudUpload,
  FolderCog,
  FolderOpen,
  Gamepad2,
  HardDrive,
  HeartHandshake,
  Loader2,
  Minus,
  Package,
  Play,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  Store,
  X,
} from "lucide-react";
import { Logo } from "../components/Logo";
import { AccountMenu } from "../components/AccountMenu";
import { GameFolderDialog } from "../components/launcher/GameFolderDialog";
import { LauncherCloud } from "../components/launcher/LauncherCloud";
import { LauncherConfigs } from "../components/launcher/LauncherConfigs";
import { LauncherInjectors } from "../components/launcher/LauncherInjectors";
import { LauncherMarket } from "../components/launcher/LauncherMarket";
import { LauncherMods } from "../components/launcher/LauncherMods";
import { LauncherSettings, type SettingsSection } from "../components/launcher/LauncherSettings";
import { LauncherStore } from "../components/launcher/LauncherStore";
import { gameMeta } from "../lib/games";
import { formatBytes, useDeviceInfo, type StorageInfo } from "../lib/device";
import { plural } from "../lib/plural";
import { useStore } from "../store";

export type LauncherTab = "home" | "mods" | "configs" | "market" | "cloud" | "injectors" | "store" | "settings";

const navItems = [
  { id: "home" as const, label: "Игры", icon: Gamepad2 },
  { id: "mods" as const, label: "Моды", icon: Package },
  { id: "configs" as const, label: "Конфиги", icon: SlidersHorizontal },
  { id: "market" as const, label: "Маркет кфг", icon: Store, badge: "NEW" },
  { id: "cloud" as const, label: "Облако", icon: CloudUpload },
  { id: "injectors" as const, label: "Загрузчики", icon: ShieldCheck },
  { id: "store" as const, label: "Поддержать", icon: HeartHandshake, badge: "BETA" },
];

const pageTitles: Record<LauncherTab, string> = {
  home: "Игры",
  mods: "Моды",
  configs: "Конфиги",
  market: "Маркет конфигов",
  cloud: "Облако файлов",
  injectors: "Загрузчики",
  store: "Поддержать проект",
  settings: "Настройки",
};

function LaunchOverlay({
  game,
  progress,
  status,
  done,
  onClose,
}: {
  game: string;
  progress: number;
  status: number;
  done: boolean;
  onClose: () => void;
}) {
  const steps = ["Проверяем настройки папки", "Готовим профиль", "Проверяем загрузчик", "Готово"];
  return (
    <div className="l2-launch-overlay" role="dialog" aria-modal="true" aria-label="Запуск игры">
      <div className="l2-launch-panel">
        <div className="l2-launch-top">
          <span className="l2-launch-brand"><span className="l2-brand-dot" /> MODSTACK</span>
          <button className="l2-icon-btn" onClick={onClose} aria-label="Закрыть"><X size={18} /></button>
        </div>
        <div className="l2-launch-orbit">
          <div className="l2-launch-ring" style={{ "--progress": progress } as React.CSSProperties}>
            <div className="l2-launch-ring-inner">
              {done ? <Gamepad2 size={32} /> : <span>{Math.round(progress)}<small>%</small></span>}
            </div>
          </div>
          <span className="l2-launch-spark l2-launch-spark--a" />
          <span className="l2-launch-spark l2-launch-spark--b" />
        </div>
        <span className="l2-eyebrow">{done ? "СЕССИЯ ГОТОВА" : "ПОДГОТОВКА"}</span>
        <h2>{done ? `${game} готова.` : game}</h2>
        <p>{done ? "Демо-режим завершён. Игра не запускалась, настройки остаются в лаунчере." : steps[Math.min(status, 3)] + "…"}</p>
        <div className="l2-launch-progress"><span style={{ width: `${progress}%` }} /></div>
        <div className="l2-launch-steps">
          {steps.map((step, index) => (
            <span key={step} className={index < status || done ? "is-done" : index === status ? "is-active" : ""}>
              {index < status || done ? <Check size={12} /> : index === status ? <Loader2 size={12} className="spin" /> : <span className="l2-step-dot" />}
              {step}
            </span>
          ))}
        </div>
        {done && <button className="l2-btn l2-btn-primary l2-launch-close" onClick={onClose}>Вернуться в лаунчер <ArrowLeft size={16} /></button>}
        <span className="l2-launch-note">Демо-режим · игра и файлы не загружаются</span>
      </div>
    </div>
  );
}

function folderName(folder?: string) {
  if (!folder) return "";
  return folder.replace(/[\\/]+$/, "").split(/[\\/]/).pop() || folder;
}

type GamesHomeProps = {
  onLaunch: (game: string) => void;
  onOpenFolder: (game: string) => void;
  openSettings: (section: SettingsSection) => void;
  storage: StorageInfo | null;
  refreshDevice: () => Promise<void>;
};

function GamesHome({ onLaunch, onOpenFolder, openSettings, storage, refreshDevice }: GamesHomeProps) {
  const { games, mods, configProducts, settings, updateSettings, toast } = useStore();
  const [query, setQuery] = useState("");
  const [scope, setScope] = useState<"all" | "ready" | "empty">("all");
  const [scanning, setScanning] = useState(false);
  const configured = games.filter((game) => Boolean(settings.gamePaths[game]));

  const stats = useMemo(() => new Map(games.map((game) => [
    game,
    {
      mods: mods.filter((item) => item.category === game).length,
      configs: configProducts.filter((item) => item.category === game).length,
    },
  ])), [games, mods, configProducts]);

  const filtered = games.filter((game) => {
    const meta = gameMeta(game);
    const matchesQuery = [game, meta.tagline, meta.note].join(" ").toLowerCase().includes(query.trim().toLowerCase());
    const hasFolder = Boolean(settings.gamePaths[game]);
    return matchesQuery && (scope === "all" || (scope === "ready" ? hasFolder : !hasFolder));
  });

  const detectAll = async () => {
    if (!window.modstack?.detectGames) {
      toast("Автопоиск папок доступен в Windows-лаунчере", "info");
      return;
    }
    setScanning(true);
    try {
      const result = await window.modstack.detectGames();
      const entries = Object.entries(result.detected || {});
      const additions = entries.filter(([game]) => !settings.gamePaths[game]);
      if (!additions.length) {
        toast(entries.length ? "Найденные папки уже настроены" : "Стандартные папки игр не найдены", "info");
      } else {
        updateSettings({ gamePaths: { ...settings.gamePaths, ...Object.fromEntries(additions) } });
        toast(`Найдено игр: ${additions.length}`, "success");
        await refreshDevice();
      }
    } catch {
      toast("Не удалось выполнить автопоиск", "info");
    } finally {
      setScanning(false);
    }
  };

  return (
    <motion.div className="l2-page" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.24 }}>
      <div className="l2-page-head">
        <div>
          <span className="l2-eyebrow">// ИГРОВАЯ БИБЛИОТЕКА</span>
          <h1>Во что играем<span>?</span></h1>
          <p>Семь игр, отдельная папка для каждой и один общий лаунчер.</p>
        </div>
        <div className="l2-page-actions">
          <button className="l2-btn l2-btn-ghost" onClick={() => void detectAll()} disabled={scanning}>
            {scanning ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />}
            {scanning ? "Ищем папки…" : "Найти игры"}
          </button>
          <button className="l2-btn l2-btn-primary" onClick={() => openSettings("folders")}>
            <FolderCog size={16} /> Папки игр
          </button>
        </div>
      </div>

      <div className="l2-stat-grid">
        <div className="l2-stat-card">
          <span className="l2-stat-icon"><Gamepad2 size={17} /></span>
          <div><strong>{games.length}</strong><span>игр в библиотеке</span></div>
        </div>
        <div className="l2-stat-card">
          <span className="l2-stat-icon"><FolderOpen size={17} /></span>
          <div><strong>{configured.length}<small> / {games.length}</small></strong><span>папок настроено</span></div>
        </div>
        <div className="l2-stat-card">
          <span className="l2-stat-icon"><Package size={17} /></span>
          <div><strong>{mods.length}</strong><span>модов доступно</span></div>
        </div>
        <div className="l2-stat-card l2-stat-card--disk">
          <span className="l2-stat-icon"><HardDrive size={17} /></span>
          <div><strong>{storage?.free !== undefined ? formatBytes(storage.free) : "—"}</strong><span>свободно на диске</span></div>
        </div>
      </div>

      <div className="l2-games-toolbar">
        <div className="l2-inline-search">
          <Search size={16} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Найти игру" aria-label="Найти игру" />
        </div>
        <div className="l2-filter-pills" role="group" aria-label="Фильтр игр">
          <button className={scope === "all" ? "is-active" : ""} onClick={() => setScope("all")}>Все</button>
          <button className={scope === "ready" ? "is-active" : ""} onClick={() => setScope("ready")}>С папкой</button>
          <button className={scope === "empty" ? "is-active" : ""} onClick={() => setScope("empty")}>Без папки</button>
        </div>
        <span className="l2-toolbar-count">{filtered.length} из {games.length}</span>
      </div>

      {filtered.length ? (
        <div className="l2-games-grid">
          {filtered.map((game, index) => {
            const meta = gameMeta(game);
            const Icon = meta.icon;
            const path = settings.gamePaths[game];
            const counts = stats.get(game) ?? { mods: 0, configs: 0 };
            return (
              <motion.article
                className="l2-game-card"
                key={game}
                style={{ "--game": meta.accent } as React.CSSProperties}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.035, duration: 0.22 }}
                whileHover={{ y: -4 }}
              >
                <div className="l2-game-cover">
                  <div className="l2-game-cover-grid" />
                  <span className="l2-game-index">0{index + 1}</span>
                  <span className={`l2-game-state ${path ? "is-ready" : ""}`}><span />{path ? "Папка есть" : "Без папки"}</span>
                  <Icon className="l2-game-watermark" size={156} strokeWidth={0.8} />
                  <div className="l2-game-cover-copy">
                    <span>{meta.tagline}</span>
                    <h2>{game}</h2>
                  </div>
                </div>
                <div className="l2-game-body">
                  <p>{meta.note}</p>
                  <div className="l2-game-stats">
                    <span><Package size={13} /> {counts.mods} {plural(counts.mods, ["мод", "мода", "модов"])}</span>
                    <span><SlidersHorizontal size={13} /> {counts.configs} {plural(counts.configs, ["кфг", "кфг", "кфг"])}</span>
                  </div>
                  <button className="l2-folder-line" onClick={() => onOpenFolder(game)} title={path || undefined}>
                    <FolderOpen size={15} />
                    <span>{path ? folderName(path) : "Папка не выбрана"}</span>
                    <ChevronRight size={14} />
                  </button>
                  <div className="l2-game-actions">
                    <button className="l2-btn l2-btn-primary" onClick={() => path ? onLaunch(game) : onOpenFolder(game)}>
                      {path ? <><Play size={15} fill="currentColor" /> Играть</> : <><FolderCog size={15} /> Указать папку</>}
                    </button>
                    <button className="l2-icon-btn" onClick={() => onOpenFolder(game)} aria-label={`Настроить папку ${game}`} title="Настроить папку">
                      <FolderCog size={16} />
                    </button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      ) : (
        <div className="l2-empty">
          <span className="l2-empty-icon"><Search size={22} /></span>
          <h3>Игра не нашлась</h3>
          <p>Измените запрос или сбросьте фильтр папок.</p>
          <button className="l2-btn l2-btn-ghost" onClick={() => { setQuery(""); setScope("all"); }}>Показать все игры</button>
        </div>
      )}

      <div className="l2-games-footer">
        <div>
          <span className="l2-eyebrow">ПАПКИ ИГР</span>
          <h3>Каждая игра — отдельно</h3>
          <p>Укажите путь один раз: лаунчер запомнит его для проверки установки и профиля.</p>
        </div>
        <button className="l2-text-link" onClick={() => openSettings("folders")}>Настроить все папки <ChevronRight size={15} /></button>
      </div>
    </motion.div>
  );
}

export function Launcher() {
  const { setDonateOpen, navigate, settings, openAuth, toast } = useStore();
  const [tab, setTab] = useState<LauncherTab>("home");
  const [settingsSection, setSettingsSection] = useState<SettingsSection>("game");
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState("");
  const [modQuery, setModQuery] = useState("");
  const [folderGame, setFolderGame] = useState<string | null>(null);
  const [maximized, setMaximized] = useState(false);
  const [launch, setLaunch] = useState<{ game: string; progress: number; status: number; done: boolean } | null>(null);
  const launchTimer = useRef<number | null>(null);
 const noticeRef = useRef<HTMLDivElement | null>(null);
  const primaryFolder = settings.modsPath || Object.values(settings.gamePaths)[0] || "";
 const pathCount = Object.keys(settings.gamePaths).length;
  const { storage, refresh: refreshDevice } = useDeviceInfo(primaryFolder);

  useEffect(() => {
    return () => {
      if (launchTimer.current) window.clearInterval(launchTimer.current);
    };
  }, []);

  useEffect(() => {
    const unsubscribe = window.modstack?.onMaximized?.(setMaximized);
    return () => unsubscribe?.();
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.launcherAccent = settings.accent;
    root.dataset.launcherDensity = settings.density;
    root.dataset.launcherMotion = settings.reduceMotion ? "off" : "on";
    root.dataset.launcherAmbient = settings.ambient ? "on" : "off";
    return () => {
      delete root.dataset.launcherAccent;
      delete root.dataset.launcherDensity;
      delete root.dataset.launcherMotion;
      delete root.dataset.launcherAmbient;
    };
  }, [settings.accent, settings.density, settings.reduceMotion, settings.ambient]);

 useEffect(() => {
 if (!launch?.done || !settings.closeOnLaunch) return;
 const timer = window.setTimeout(() => window.modstack?.minimize(), 800);
 return () => window.clearTimeout(timer);
 }, [launch?.done, settings.closeOnLaunch]);

 useEffect(() => {
 if (!noticeOpen) return;
 const onPointer = (event: MouseEvent) => {
 if (!noticeRef.current?.contains(event.target as Node)) setNoticeOpen(false);
 };
 const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setNoticeOpen(false); };
 document.addEventListener("mousedown", onPointer);
 document.addEventListener("keydown", onKey);
 return () => {
 document.removeEventListener("mousedown", onPointer);
 document.removeEventListener("keydown", onKey);
 };
 }, [noticeOpen]);

  const startLaunch = (game: string) => {
    if (!settings.gamePaths[game]) {
 toast(`Сначала укажите папку ${game}`, "info");
 setFolderGame(game);
 return;
 }
 if (launch) return;
    setLaunch({ game, progress: 0, status: 0, done: false });
    let progress = 0;
    launchTimer.current = window.setInterval(() => {
      progress = Math.min(100, progress + 7 + Math.random() * 8);
      const status = progress < 30 ? 0 : progress < 65 ? 1 : progress < 99 ? 2 : 3;
      setLaunch({ game, progress, status, done: progress >= 100 });
      if (progress >= 100 && launchTimer.current) {
        window.clearInterval(launchTimer.current);
        launchTimer.current = null;
      }
    }, 240);
  };

  const closeLaunch = () => {
    if (launchTimer.current) window.clearInterval(launchTimer.current);
    launchTimer.current = null;
    setLaunch(null);
  };

  const openTab = (next: LauncherTab) => {
    setTab(next);
    setNoticeOpen(false);
    if (next === "settings") setSettingsSection("game");
  };

  const openSettings = (section: SettingsSection) => {
    setSettingsSection(section);
    setTab("settings");
    setNoticeOpen(false);
  };

  const submitGlobalSearch = (event: React.FormEvent) => {
    event.preventDefault();
    if (!globalQuery.trim()) return;
    setModQuery(globalQuery.trim());
    setTab("mods");
  };

  return (
    <div className="l2-app">
      <header className="l2-titlebar">
        <div className="l2-titlebar-left">
          <span className="l2-titlebar-dot" />
          <span>MODSTACK Launcher</span>
          <span className="l2-titlebar-badge">DESKTOP</span>
        </div>
        <div className="l2-titlebar-center">{pageTitles[tab]} <span>·</span> {settings.resolution}</div>
        <div className="l2-window-actions">
          <button onClick={() => (window.modstack ? window.modstack.minimize() : navigate("site"))} aria-label="Свернуть" title="Свернуть"><Minus size={14} /></button>
          <button onClick={() => window.modstack?.toggleMaximize()} aria-label={maximized ? "Восстановить" : "Развернуть"} title={maximized ? "Восстановить" : "Развернуть"}><Square size={11} /></button>
          <button className="is-close" onClick={() => (window.modstack ? window.modstack.close() : navigate("site"))} aria-label="Закрыть" title="Закрыть"><X size={14} /></button>
        </div>
      </header>

      <div className="l2-layout">
        <aside className="l2-sidebar">
          <div className="l2-brand">
            <Logo />
            <span className="l2-version">3.0</span>
          </div>
          <div className="l2-sidebar-summary">
            <div className="l2-sidebar-summary-icon"><Gamepad2 size={17} /></div>
            <div><strong>{pathCount} {plural(pathCount, ["папка", "папки", "папок"])}</strong><span>{pathCount === 0 ? "добавьте путь" : pathCount === 1 ? "путь добавлен" : "пути добавлены"}</span></div>
          </div>
          <nav className="l2-nav" aria-label="Навигация лаунчера">
            <span className="l2-nav-label">БИБЛИОТЕКА</span>
            {navItems.slice(0, 3).map((item) => {
              const Icon = item.icon;
              return (
                <button key={item.id} className={`l2-nav-item ${tab === item.id ? "is-active" : ""}`} onClick={() => openTab(item.id)}>
                  {tab === item.id && <motion.span className="l2-nav-active" layoutId="l2-nav-active" transition={{ type: "spring", stiffness: 520, damping: 40 }} />}
                  <Icon size={17} /> <span>{item.label}</span>
                </button>
              );
            })}
            <span className="l2-nav-label l2-nav-label--spaced">ИНСТРУМЕНТЫ</span>
            {navItems.slice(3).map((item) => {
              const Icon = item.icon;
              return (
                <button key={item.id} className={`l2-nav-item ${tab === item.id ? "is-active" : ""}`} onClick={() => openTab(item.id)}>
                  {tab === item.id && <motion.span className="l2-nav-active" layoutId="l2-nav-active" transition={{ type: "spring", stiffness: 520, damping: 40 }} />}
                  <Icon size={17} /> <span>{item.label}</span>
                  {item.badge && <span className="l2-nav-badge">{item.badge}</span>}
                </button>
              );
            })}
          </nav>
          <div className="l2-sidebar-bottom">
            <button className="l2-storage-card" onClick={() => openSettings("system")}>
              <div className="l2-storage-head"><span><HardDrive size={14} /> Хранилище</span><strong>{storage?.label || "Диск"}</strong></div>
              <div className="l2-storage-track"><span style={{ width: `${storage?.percent ?? 0}%` }} /></div>
              <div className="l2-storage-meta"><span>{storage?.free !== undefined ? `${formatBytes(storage.free)} свободно` : "Нет данных"}</span><span>{storage?.total !== undefined ? formatBytes(storage.total) : ""}</span></div>
            </button>
            <div className="l2-sidebar-links">
              <button onClick={() => openTab("settings")}><Settings size={15} /> Настройки</button>
              <button onClick={() => navigate("site")}><ArrowLeft size={15} /> На сайт</button>
            </div>
          </div>
        </aside>

        <main className="l2-main">
          <header className="l2-topbar">
            <div className="l2-breadcrumb">
              <span>MODSTACK</span>
              <ChevronRight size={13} />
              <strong>{pageTitles[tab]}</strong>
            </div>
            <form className="l2-global-search" onSubmit={submitGlobalSearch}>
              <Search size={16} />
              <input value={globalQuery} onChange={(event) => setGlobalQuery(event.target.value)} placeholder="Найти мод" aria-label="Поиск по модам" />
              <span>Enter</span>
            </form>
            <div className="l2-topbar-actions">
              <button className="l2-icon-btn l2-donate-btn" onClick={() => setDonateOpen(true)} aria-label="Поддержать проект"><HeartHandshake size={17} /></button>
              <div className="l2-notice-wrap" ref={noticeRef}>
                <button className={`l2-icon-btn ${noticeOpen ? "is-active" : ""}`} onClick={() => setNoticeOpen((value) => !value)} aria-label={settings.notifications ? "Уведомления" : "Уведомления выключены"} aria-expanded={noticeOpen}>
                  <Bell size={18} />{settings.notifications && <span className="l2-notice-dot" />}
                </button>
                {noticeOpen && (
                  <div className="l2-notice-popover">
                    <div className="l2-notice-head"><strong>Уведомления</strong><span>{settings.notifications ? "2 подсказки" : "выключены"}</span></div>
 {!settings.notifications && <div className="l2-notice-empty">Уведомления выключены в настройках.</div>}
                    {settings.notifications && <div className="l2-notice-item is-unread"><span><Sparkles size={14} /></span><div><strong>Папки игр</strong><p>Добавьте пути к играм для проверки установки и профиля.</p></div></div>}
                    {settings.notifications && <div className="l2-notice-item"><span><ShieldCheck size={14} /></span><div><strong>Только официальные загрузчики</strong><p>Fabric, Forge, ASI Loader и FiveM без инъекций.</p></div></div>}
                  </div>
                )}
              </div>
              <AccountMenu variant="launcher" />
            </div>
          </header>

          <div className="l2-scroll">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.18 }}>
                {tab === "home" && <GamesHome onLaunch={startLaunch} onOpenFolder={setFolderGame} openSettings={openSettings} storage={storage} refreshDevice={refreshDevice} />}
                {tab === "mods" && <LauncherMods searchQuery={modQuery} setSearchQuery={setModQuery} />}
                {tab === "configs" && <LauncherConfigs onLaunch={(game) => startLaunch(game)} openTab={(next) => { if (next === "settings" || next === "store") setTab(next); }} />}
          {tab === "market" && <LauncherMarket />}
{tab === "cloud" && <LauncherCloud openTab={(next) => setTab(next)} />}
                {tab === "injectors" && <LauncherInjectors />}
                {tab === "store" && <LauncherStore />}
                {tab === "settings" && <LauncherSettings initialSection={settingsSection} onOpenFolder={setFolderGame} />}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>

      <GameFolderDialog game={folderGame} onClose={() => setFolderGame(null)} />
      {launch && <LaunchOverlay game={launch.game} progress={launch.progress} status={launch.status} done={launch.done} onClose={closeLaunch} />}
    </div>
  );
}