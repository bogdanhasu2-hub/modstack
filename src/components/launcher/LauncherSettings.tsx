import { useEffect, useMemo, useState } from "react";
import * as Slider from "@radix-ui/react-slider";
import * as Switch from "@radix-ui/react-switch";
import * as Tabs from "@radix-ui/react-tabs";
import { motion } from "motion/react";
import {
  Check,
  ChevronDown,
  Cpu,
  FolderCog,
  FolderOpen,
  Info,
  Loader2,
  MemoryStick,
  Monitor,
  Palette,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
 ShieldCheck,
} from "lucide-react";
import { useStore } from "../../store";
import { formatBytes, useDeviceInfo } from "../../lib/device";
import { gameMeta } from "../../lib/games";

export type SettingsSection = "game" | "folders" | "appearance" | "system";

const accents = [
  { id: "lime", label: "Лайм", color: "#c9ff45" },
  { id: "ice", label: "Лёд", color: "#73ddff" },
  { id: "ember", label: "Янтарь", color: "#ff9b5e" },
  { id: "violet", label: "Фиалка", color: "#b89dff" },
  { id: "rose", label: "Роза", color: "#ff7fb6" },
] as const;

const resolutions = ["1280 × 720", "1920 × 1080", "2560 × 1440", "3840 × 2160"];
const javaVersions = ["Java 21", "Java 17", "Java 8", "Автоопределение"];

function SwitchRow({
  title,
  hint,
  checked,
  onChange,
}: {
  title: string;
  hint: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="l2-setting-row">
      <div className="l2-setting-copy"><strong>{title}</strong><span>{hint}</span></div>
      <Switch.Root className="l2-switch" checked={checked} onCheckedChange={onChange} aria-label={title}>
        <Switch.Thumb className="l2-switch-thumb" />
      </Switch.Root>
    </div>
  );
}

function settingPanel(section: SettingsSection, children: React.ReactNode) {
  return (
    <Tabs.Content value={section} asChild>
      <motion.div className="l2-settings-panel" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.18 }}>
        {children}
      </motion.div>
    </Tabs.Content>
  );
}

export function LauncherSettings({
  initialSection = "game",
  onOpenFolder,
}: {
  initialSection?: SettingsSection;
  onOpenFolder: (game: string) => void;
}) {
  const { settings, updateSettings, games, toast } = useStore();
  const [section, setSection] = useState<SettingsSection>(initialSection);
  const [scanning, setScanning] = useState(false);
  const [appPaths, setAppPaths] = useState<{ userData: string; mods: string; cache: string } | null>(null);
  const configuredCount = games.filter((game) => Boolean(settings.gamePaths[game])).length;
  const storageTarget = settings.modsPath || Object.values(settings.gamePaths)[0] || appPaths?.userData || "";
  const { storage, system, refresh } = useDeviceInfo(storageTarget);

  useEffect(() => setSection(initialSection), [initialSection]);

  useEffect(() => {
    let alive = true;
    window.modstack?.getAppPaths?.().then((paths) => { if (alive) setAppPaths(paths); }).catch(() => undefined);
    return () => { alive = false; };
  }, []);

  const maxRam = useMemo(() => {
    const totalGb = system?.memory ? Math.floor(system.memory / 1024 ** 3) : 16;
    return Math.max(4, Math.min(64, totalGb - 2)) * 1024;
  }, [system]);
  const ramValue = Math.min(settings.ram, maxRam);
  const ramPercent = ((ramValue - 2048) / Math.max(1, maxRam - 2048)) * 100;

  const chooseModsFolder = async () => {
    if (!window.modstack?.pickModsFolder) {
      toast("Выбор папки доступен в Windows-лаунчере", "info");
      return;
    }
    try {
      const folder = await window.modstack.pickModsFolder();
      if (!folder) return;
      updateSettings({ modsPath: folder });
      toast("Папка для модов обновлена", "success");
      await refresh();
    } catch {
      toast("Не удалось выбрать папку", "info");
    }
  };

  const openModsFolder = async () => {
    const folder = settings.modsPath || appPaths?.mods;
    if (!window.modstack?.openModsFolder || !folder) {
      toast("Открытие папки доступно в Windows-лаунчере", "info");
      return;
    }
    const result = await window.modstack.openModsFolder(folder);
    if (!result.ok) toast(result.error || "Не удалось открыть папку", "info");
  };

  const detectAll = async () => {
    if (!window.modstack?.detectGames) {
      toast("Автопоиск доступен в Windows-лаунчере", "info");
      return;
    }
    setScanning(true);
    try {
      const result = await window.modstack.detectGames();
      const entries = Object.entries(result.detected || {});
      const additions = entries.filter(([game]) => !settings.gamePaths[game]);
      if (additions.length) {
        updateSettings({ gamePaths: { ...settings.gamePaths, ...Object.fromEntries(additions) } });
        toast(`Добавлено папок: ${additions.length}`, "success");
        await refresh();
      } else {
        toast(entries.length ? "Все найденные папки уже настроены" : "Стандартные папки не найдены", "info");
      }
    } catch {
      toast("Не удалось выполнить автопоиск", "info");
    } finally {
      setScanning(false);
    }
  };

  const openData = async () => {
    const result = await window.modstack?.openDataFolder?.();
    if (result && !result.ok) toast(result.error || "Не удалось открыть папку", "info");
  };

  return (
    <motion.div className="l2-page l2-settings-page" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.22 }}>
      <div className="l2-settings-head">
        <div>
          <span className="l2-eyebrow">// НАСТРОЙКИ</span>
          <h1>Под себя<span>.</span></h1>
          <p>Отдельные папки, живой диск и оформление — без перезапуска.</p>
        </div>
        <span className="l2-autosave"><Check size={14} /> Сохраняется автоматически</span>
      </div>

      <Tabs.Root className="l2-settings-layout" value={section} onValueChange={(value) => setSection(value as SettingsSection)} orientation="vertical">
        <Tabs.List className="l2-settings-nav" aria-label="Разделы настроек">
          <Tabs.Trigger value="game"><SlidersHorizontal size={17} /><span><strong>Игровой профиль</strong><small>Память и запуск</small></span></Tabs.Trigger>
          <Tabs.Trigger value="folders"><FolderOpen size={17} /><span><strong>Папки игр</strong><small>{configuredCount} из {games.length} настроено</small></span></Tabs.Trigger>
          <Tabs.Trigger value="appearance"><Palette size={17} /><span><strong>Внешний вид</strong><small>Тема и плотность</small></span></Tabs.Trigger>
          <Tabs.Trigger value="system"><Monitor size={17} /><span><strong>Система</strong><small>Диск и устройство</small></span></Tabs.Trigger>
        </Tabs.List>

        <div className="l2-settings-content">
          {settingPanel("game", (
            <>
              <div className="l2-panel-head"><div><span className="l2-eyebrow">ПРОИЗВОДИТЕЛЬНОСТЬ</span><h2>Игровой профиль</h2></div><span className="l2-chip"><MemoryStick size={13} /> {system ? formatBytes(system.memory) : "Память ПК"}</span></div>
              <section className="l2-setting-card">
                <div className="l2-setting-row l2-setting-row--slider">
                  <div className="l2-setting-copy"><strong>Лимит памяти</strong><span>Сколько ОЗУ отдавать игре. Не больше объёма памяти минус 2 ГБ для системы.</span></div>
                  <div className="l2-ram-value">{Math.round(ramValue / 1024)} <small>ГБ</small></div>
                </div>
                <Slider.Root className="l2-slider" min={2048} max={maxRam} step={512} value={[ramValue]} onValueChange={([value]) => updateSettings({ ram: value })} aria-label="Лимит памяти">
                  <Slider.Track className="l2-slider-track"><Slider.Range className="l2-slider-range" /></Slider.Track>
                  <Slider.Thumb className="l2-slider-thumb" />
                </Slider.Root>
                <div className="l2-slider-labels"><span>2 ГБ</span><span>{Math.round(maxRam / 1024)} ГБ</span></div>
              </section>

              <section className="l2-setting-card">
                <div className="l2-setting-row">
                  <div className="l2-setting-copy"><strong>Разрешение игры</strong><span>Целевое разрешение для профиля запуска.</span></div>
                  <div className="l2-select">
                    <select value={settings.resolution} onChange={(event) => updateSettings({ resolution: event.target.value })} aria-label="Разрешение игры">
                      {resolutions.map((value) => <option key={value}>{value}</option>)}
                    </select>
                    <ChevronDown size={14} />
                  </div>
                </div>
                <div className="l2-setting-row">
                  <div className="l2-setting-copy"><strong>Java для запуска</strong><span>Среда для Minecraft, Fabric и Forge.</span></div>
                  <div className="l2-select">
                    <select value={settings.java} onChange={(event) => updateSettings({ java: event.target.value })} aria-label="Java для запуска">
                      {javaVersions.map((value) => <option key={value}>{value}</option>)}
                    </select>
                    <ChevronDown size={14} />
                  </div>
                </div>
              </section>

              <section className="l2-setting-card">
                <SwitchRow title="Автообновление каталога" hint="Обновлять каталог в фоне каждые 5 минут." checked={settings.autoUpdates} onChange={(value) => updateSettings({ autoUpdates: value })} />
                <SwitchRow title="Сворачивать после профиля" hint="Скрывает окно после завершения демо-профиля." checked={settings.closeOnLaunch} onChange={(value) => updateSettings({ closeOnLaunch: value })} />
                <SwitchRow title="Уведомления" hint="Показывать подсказки в шапке лаунчера." checked={settings.notifications} onChange={(value) => updateSettings({ notifications: value })} />
              </section>
            </>
          ))}

          {settingPanel("folders", (
            <>
              <div className="l2-panel-head">
                <div><span className="l2-eyebrow">ПУТИ НА УСТРОЙСТВЕ</span><h2>Папки игр</h2></div>
                <button className="l2-btn l2-btn-ghost" onClick={() => void detectAll()} disabled={scanning}>
                  {scanning ? <Loader2 size={15} className="spin" /> : <Sparkles size={15} />}
                  {scanning ? "Сканируем…" : "Найти все игры"}
                </button>
              </div>
              <p className="l2-panel-lead">Каждая игра получает собственную папку. Автопоиск проверяет Steam-библиотеки и стандартные каталоги, не сканируя весь диск.</p>
              <div className="l2-game-path-list">
                {games.map((game) => {
                  const meta = gameMeta(game);
                  const Icon = meta.icon;
                  const path = settings.gamePaths[game];
                  return (
                    <div className="l2-game-path-row" key={game} style={{ "--game": meta.accent } as React.CSSProperties}>
                      <span className="l2-game-path-icon"><Icon size={28} /></span>
                      <div className="l2-game-path-copy">
                        <strong>{game}</strong>
                        <span title={path || undefined}>{path || "Папка не выбрана — нажмите «Указать»"}</span>
                      </div>
                      <span className={`l2-path-state ${path ? "is-ready" : ""}`}>{path ? "Готово" : "Нет пути"}</span>
                      <button className="l2-btn l2-btn-ghost l2-btn-sm" onClick={() => onOpenFolder(game)}><FolderCog size={14} /> {path ? "Изменить" : "Указать"}</button>
                      {path && <button className="l2-icon-btn l2-btn-sm" onClick={() => void window.modstack?.openGameFolder(path)} aria-label={`Открыть папку ${game}`} title="Открыть папку"><FolderOpen size={15} /></button>}
                    </div>
                  );
                })}
              </div>

              <section className="l2-setting-card l2-setting-card--path">
                <div className="l2-panel-head l2-panel-head--compact">
                  <div><span className="l2-eyebrow">ОБЩАЯ ПАПКА</span><h2>Моды и конфиги</h2></div>
                </div>
                <div className="l2-path-box">
                  <FolderOpen size={17} />
                  <code title={settings.modsPath || appPaths?.mods}>{settings.modsPath || appPaths?.mods || "Папка по умолчанию"}</code>
                  <button className="l2-text-link" onClick={() => void chooseModsFolder()}>Выбрать</button>
                  <button className="l2-text-link" onClick={() => void openModsFolder()}>Открыть</button>
                </div>
                <p className="l2-hint"><Info size={13} /> Путь хранится в настройках профиля; сами файлы не синхронизируются между устройствами.</p>
              </section>
            </>
          ))}

          {settingPanel("appearance", (
            <>
              <div className="l2-panel-head"><div><span className="l2-eyebrow">КАСТОМИЗАЦИЯ</span><h2>Внешний вид</h2></div><span className="l2-chip"><Palette size={13} /> Живой предпросмотр</span></div>
              <section className="l2-setting-card">
                <div className="l2-setting-copy l2-setting-copy--block"><strong>Акцентный цвет</strong><span>Кнопки, активный пункт меню и подсветка карточек.</span></div>
                <div className="l2-accent-picker" role="radiogroup" aria-label="Акцентный цвет">
                  {accents.map((item) => (
                    <button key={item.id} type="button" role="radio" aria-checked={settings.accent === item.id} className={`l2-accent ${settings.accent === item.id ? "is-active" : ""}`} style={{ "--swatch": item.color } as React.CSSProperties} onClick={() => updateSettings({ accent: item.id })}>
                      <span className="l2-accent-dot" />{item.label}{settings.accent === item.id && <Check size={13} />}
                    </button>
                  ))}
                </div>
              </section>
              <section className="l2-setting-card">
                <div className="l2-setting-row">
                  <div className="l2-setting-copy"><strong>Плотность</strong><span>Компактный режим помещает больше контента.</span></div>
                  <div className="l2-segmented">
                    <button className={settings.density === "comfortable" ? "is-active" : ""} onClick={() => updateSettings({ density: "comfortable" })}>Свободно</button>
                    <button className={settings.density === "compact" ? "is-active" : ""} onClick={() => updateSettings({ density: "compact" })}>Компактно</button>
                  </div>
                </div>
                <SwitchRow title="Меньше анимаций" hint="Отключает движение карточек и переходов." checked={settings.reduceMotion} onChange={(value) => updateSettings({ reduceMotion: value })} />
                <SwitchRow title="Фоновая подсветка" hint="Мягкое свечение за контентом лаунчера." checked={settings.ambient} onChange={(value) => updateSettings({ ambient: value })} />
              </section>
              <div className="l2-theme-preview">
                <div className="l2-theme-preview-top"><span /><span /><span /><small>Предпросмотр</small></div>
                <div className="l2-theme-preview-body"><div className="l2-theme-preview-side" /><div className="l2-theme-preview-main"><span /><span /><button /></div></div>
              </div>
            </>
          ))}

          {settingPanel("system", (
            <>
              <div className="l2-panel-head">
                <div><span className="l2-eyebrow">УСТРОЙСТВО</span><h2>Система и диск</h2></div>
                <button className="l2-btn l2-btn-ghost l2-btn-sm" onClick={() => void refresh()}><RefreshCw size={14} /> Обновить</button>
              </div>
              <div className="l2-system-grid">
                <section className="l2-system-card">
                  <span className="l2-system-icon"><Cpu size={19} /></span>
                  <span className="l2-eyebrow">ПРОЦЕССОР</span>
                  <strong>{system?.cpuModel || "Определяется…"}</strong>
                  <small>{system ? `${system.cores} логических ядер · ${system.arch}` : "Нет данных"}</small>
                </section>
                <section className="l2-system-card">
                  <span className="l2-system-icon"><MemoryStick size={19} /></span>
                  <span className="l2-eyebrow">ОПЕРАТИВНАЯ ПАМЯТЬ</span>
                  <strong>{system ? formatBytes(system.memory) : "—"}</strong>
                  <small>Лимит игры: {Math.round(ramValue / 1024)} ГБ</small>
                </section>
                <section className="l2-system-card">
                  <span className="l2-system-icon"><Monitor size={19} /></span>
                  <span className="l2-eyebrow">СИСТЕМА</span>
                  <strong>{system ? (system.platform === "win32" ? "Windows" : system.platform) : "Windows"}</strong>
                  <small>{system ? `${system.release} · ${system.arch}` : "Определяется…"}</small>
                </section>
              </div>

              <section className="l2-storage-panel">
                <div className="l2-storage-panel-head">
                  <div><span className="l2-eyebrow">ДИСК</span><h2>{storage?.label || "Нет данных"}</h2></div>
                  <strong>{storage?.percent ?? 0}<small>% занято</small></strong>
                </div>
                <div className="l2-storage-bar"><span style={{ width: `${storage?.percent ?? 0}%` }} /></div>
                <div className="l2-storage-facts">
                  <div><span>Занято</span><strong>{formatBytes(storage?.used)}</strong></div>
                  <div><span>Свободно</span><strong>{formatBytes(storage?.free)}</strong></div>
                  <div><span>Всего</span><strong>{formatBytes(storage?.total)}</strong></div>
                </div>
                {!storage?.ok && <p className="l2-hint"><Info size={13} /> Данные диска доступны в Windows-лаунчере.</p>}
              </section>

              <section className="l2-setting-card">
                <div className="l2-setting-row">
                  <div className="l2-setting-copy"><strong>Данные лаунчера</strong><span title={appPaths?.userData}>{appPaths?.userData || "Папка приложения"}</span></div>
                  <button className="l2-btn l2-btn-ghost l2-btn-sm" onClick={() => void openData()}><FolderOpen size={14} /> Открыть</button>
                </div>
                <div className="l2-setting-row">
                  <div className="l2-setting-copy"><strong>Кэш</strong><span title={appPaths?.cache}>{appPaths?.cache || "Системный кэш"}</span></div>
                  <span className="l2-chip">Управляется системой</span>
                </div>
              </section>

<section className="l2-setting-card">
<div className="l2-setting-row">
<div className="l2-setting-copy"><strong>Защита лаунчера</strong><span>ASAR-контроль целостности, отключённый Node.js в окне, проверка IPC и запрет лишних разрешений.</span></div>
<span className="l2-chip"><ShieldCheck size={12} /> включена</span>
</div>
<div className="l2-setting-row">
<div className="l2-setting-copy"><strong>Сессия</strong><span>Токен хранится зашифрованным через Windows DPAPI и не остаётся в localStorage.</span></div>
<span className="l2-chip">DPAPI</span>
</div>
</section>
            </>
          ))}
        </div>
      </Tabs.Root>
    </motion.div>
  );
}
