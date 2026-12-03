import { useMemo, useState } from "react";
import {
  Check,
  FolderDown,
  Gauge,
 ExternalLink,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { ModIcon } from "../ModIcon";
import { useStore } from "../../store";
import { plural } from "../../lib/plural";

export function LauncherMods({
  searchQuery,
  setSearchQuery,
}: {
  searchQuery: string;
  setSearchQuery: (value: string) => void;
}) {
  const { libraryMods, enabledMods, toggleMod, installMod, toast, mods, modCategories, settings } = useStore();
  const [category, setCategory] = useState("Все");
  const [checking, setChecking] = useState(false);
  const [checked, setChecked] = useState(false);
 const [issues, setIssues] = useState(0);

  const installedMods = useMemo(
    () => mods.filter((mod) => libraryMods.includes(mod.id)),
    [libraryMods, mods],
  );

  const visibleInstalled = installedMods.filter((mod) => {
    const matchCategory = category === "Все" || mod.category === category;
    const query = searchQuery.trim().toLowerCase();
    const matchQuery = !query || `${mod.name} ${mod.summary} ${mod.category}`.toLowerCase().includes(query);
    return matchCategory && matchQuery;
  });

  const available = mods.filter((mod) => !libraryMods.includes(mod.id)).slice(0, 4);

 const checkConflicts = () => {
 if (checking) return;
 setChecking(true);
 setChecked(false);
 window.setTimeout(() => {
 const enabled = new Set(enabledMods);
 const enabledItems = mods.filter((mod) => enabled.has(mod.id));
 const duplicateNames = enabledItems.length - new Set(enabledItems.map((mod) => mod.name.trim().toLowerCase())).size;
 const missing = enabledMods.filter((id) => !mods.some((mod) => mod.id === id)).length;
 const nextIssues = duplicateNames + missing;
 setIssues(nextIssues);
 setChecking(false);
 setChecked(true);
 toast(nextIssues
 ? `Проверка каталога: ${nextIssues} ${plural(nextIssues, ["замечание", "замечания", "замечаний"])}`
 : "Проверка каталога завершена: ошибок нет");
 }, 450);
 };

  return (
    <div className="launcher-tab-content">
      <div className="launcher-page-head">
        <div>
          <span className="mini-eyebrow">БИБЛИОТЕКА · {libraryMods.length} {plural(libraryMods.length, ["МОД", "МОДА", "МОДОВ"])}</span>
          <h1>Моды<span>.</span></h1>
          <p>Включайте и выключайте моды без переустановки игры.</p>
        </div>
        <button className="button button-outline" onClick={checkConflicts} disabled={checking}>
          {checking ? <Loader2 size={15} className="spin" /> : <RefreshCw size={15} />}
          {checking ? "Проверяем…" : "Проверить каталог"}
        </button>
      </div>

      <div className="mod-summary-grid">
        <div className="summary-tile">
          <span className="summary-icon summary-icon--lime"><ShieldCheck size={18} /></span>
          <div><strong>{checking ? "Проверяем…" : checked ? (issues ? "Есть замечания" : "Каталог в порядке") : "Проверка не запускалась"}</strong><span>{checking ? "Сверяем метаданные…" : checked ? `${issues} ${plural(issues, ["ошибка", "ошибки", "ошибок"])} в метаданных` : "нажмите «Проверить каталог»"}</span></div>
          <span className={`summary-status ${checked && !issues ? "is-ok" : ""}`}>{checking ? <Loader2 size={12} className="spin" /> : checked ? (issues ? "!" : <Check size={12} />) : "—"}{checked && !issues ? "OK" : ""}</span>
        </div>
        <div className="summary-tile">
          <span className="summary-icon"><Gauge size={18} /></span>
          <div><strong>{libraryMods.length === 0 ? "Нет модов" : `${enabledMods.length} из ${libraryMods.length}`}</strong><span>{libraryMods.length === 0 ? "добавьте из каталога" : "модов включено"}</span></div>
           
        </div>
        <div className="summary-tile">
          <span className="summary-icon"><Sparkles size={18} /></span>
          <div><strong>{settings.autoUpdates ? "Каталог обновляется" : "Каталог вручную"}</strong><span>{settings.autoUpdates ? "в фоне каждые 5 минут" : "включить можно в настройках"}</span></div>
          <span className={`summary-status ${settings.autoUpdates ? "is-ok" : ""}`}>{settings.autoUpdates ? <Check size={12} /> : null}{settings.autoUpdates ? "ON" : "OFF"}</span>
        </div>
      </div>

      <section className="launcher-section">
        <div className="launcher-section-head launcher-section-head--wrap">
          <div>
            <span className="mini-eyebrow">УСТАНОВЛЕННЫЕ</span>
            <h2>Моя библиотека</h2>
          </div>
          <div className="catalog-tools">
            <div className="filter-chips filter-chips--compact">
              {modCategories.map((item) => (
                <button key={item} className={`chip ${category === item ? "is-active" : ""}`} onClick={() => setCategory(item)}>
                  {item}
                </button>
              ))}
            </div>
            <label className="search-field search-field--compact">
              <Search size={15} />
              <input value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Найти мод" />
            </label>
          </div>
        </div>
        <div className="installed-mod-list">
          {visibleInstalled.map((mod) => {
            const enabled = enabledMods.includes(mod.id);
            return (
              <div className={`installed-mod-row ${enabled ? "" : "is-disabled"}`} key={mod.id}>
                <ModIcon name={mod.icon} tone={mod.tone} />
                <div className="installed-mod-copy">
                  <div className="installed-mod-title">
                    <strong>{mod.name}</strong>
                    <span className="mod-version">v{mod.version}</span>
                    {enabled && <span className="mod-ok"><Check size={10} /> в каталоге</span>}
                  </div>
                  <p>{mod.summary}</p>
                  <div className="installed-mod-meta">
                    <span>{mod.category}</span>
                    <span>{mod.license || mod.kind || "open source"}</span>
 <span>обновлён {mod.updated}</span>
                  </div>
                </div>
                <div className="installed-mod-actions">
                  <button
                    className={`switch ${enabled ? "is-on" : ""}`}
                    role="switch"
                    aria-checked={enabled}
                    aria-label={`${enabled ? "Выключить" : "Включить"} ${mod.name}`}
                    onClick={() => toggleMod(mod.id)}
                  >
                    <span />
                  </button>
                  <button className="icon-button" aria-label={`Настройки ${mod.name}`}><SlidersHorizontal size={16} /></button>
                </div>
              </div>
            );
          })}
          {libraryMods.length === 0 && (
            <div className="launcher-empty">
              <Sparkles size={28} />
              <h2>Библиотека пуста</h2>
              <p>Добавьте мод из каталога ниже — он появится здесь.</p>
            </div>
          )}
          {libraryMods.length > 0 && visibleInstalled.length === 0 && (
            <div className="empty-search"><Search size={20} /><p>Среди установленных модов ничего не найдено.</p><button className="text-link" onClick={() => { setSearchQuery(""); setCategory("Все"); }}>Сбросить фильтры</button></div>
          )}
        </div>
      </section>

      <section className="launcher-section">
        <div className="launcher-section-head">
          <div>
            <span className="mini-eyebrow">РЕКОМЕНДУЕМ</span>
            <h2>Добавить в библиотеку</h2>
          </div>
          <span className="section-note">Рекомендации каталога</span>
        </div>
        <div className="available-mods-grid">
          {available.map((mod) => (
            <article className="available-mod-card" key={mod.id}>
              <div className="available-mod-head">
                <ModIcon name={mod.icon} tone={mod.tone} />
                <span className="available-mod-category">{mod.category}</span>
              </div>
              <strong>{mod.name}</strong>
              <p>{mod.summary}</p>
              <div className="available-mod-source">
 {mod.author && <span>{mod.author}</span>}
 {mod.license && <span>{mod.license}</span>}
 {mod.kind && <span>{mod.kind}</span>}
 </div>
 <div className="available-mod-footer">
                <span><Check size={12} /> {mod.license || "в каталоге"}</span>
                {mod.sourceUrl && <a className="available-mod-source-link" href={mod.sourceUrl} target="_blank" rel="noreferrer" aria-label={"Открыть источник " + mod.name} title="Официальный GitHub"><ExternalLink size={14} /></a>}
 <button className="install-mini" onClick={() => installMod(mod.id)}><Plus size={14} /> Установить</button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <div className="launcher-tip launcher-tip--quiet">
        <span className="tip-icon"><FolderDown size={17} /></span>
        <div>
          <strong>Файлы модов хранятся локально</strong>
          <span>Путь: %APPDATA%/MODSTACK/mods · профили: profiles/&lt;game&gt;</span>
        </div>
      </div>
    </div>
  );
}
