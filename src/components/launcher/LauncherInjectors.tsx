import { useState } from "react";
import {
  Cable, Check, Download, FolderOpen, Gamepad2, Info, ShieldCheck, Terminal, Wrench,
} from "lucide-react";
import { useStore } from "../../store";
import { fileUrl } from "../../lib/api";
import { plural } from "../../lib/plural";
import type { Injector } from "../../data";

export function LauncherInjectors() {
  const { injectors, toast } = useStore();
  const [prepared, setPrepared] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(injectors[0]?.id ?? null);
  const [gameFilter, setGameFilter] = useState<string>("all");

  const games = Array.from(new Set(injectors.map((item) => item.game)));
  const visible = gameFilter === "all" ? injectors : injectors.filter((item) => item.game === gameFilter);
  const active = visible.find((item) => item.id === selected) ?? visible[0] ?? null;

 const prepare = (injector: Injector) => {
 setPrepared(injector.id);
 setSelected(injector.id);
 toast(`${injector.name}: профиль выбран. Установите ${injector.loader} отдельно.`, "info");
 };

  return (
    <div className="launcher-tab-content">
      <div className="launcher-page-head">
        <div>
          <span className="mini-eyebrow">ПРОФИЛИ ЗАГРУЗЧИКОВ · БЕЗОПАСНО</span>
          <h1>Загрузчики<span>.</span></h1>
          <p>Профили официальных загрузчиков для модов и конфигов — без внедрения в процессы.</p>
        </div>
        <span className="status-pill"><ShieldCheck size={13} /> Безопасный режим</span>
      </div>

      <section className="injector-safe-banner">
        <span className="injector-safe-icon"><ShieldCheck size={23} /></span>
        <div>
          <span className="mini-eyebrow">КАК ЭТО РАБОТАЕТ</span>
          <h2>Только официальные загрузчики.</h2>
          <p>
            MODSTACK не внедряет DLL в чужие процессы и не обходит античиты. Профиль указывает
            официальный загрузчик и файлы игры; установка остаётся за вами.
          </p>
        </div>
        <span className="injector-safe-stamp">NO DLL<br />INJECTION</span>
      </section>

      <div className="injector-stats">
        <div><Cable size={17} /><strong>{injectors.length}</strong><span>{plural(injectors.length, ["профиль", "профиля", "профилей"])}</span></div>
        <div><Gamepad2 size={17} /><strong>{new Set(injectors.map((item) => item.game)).size}</strong><span>{plural(new Set(injectors.map((item) => item.game)).size, ["игра", "игры", "игр"])}</span></div>
        <div><Wrench size={17} /><strong>{injectors.filter((item) => item.safeMode !== false).length}</strong><span>безопасных</span></div>
        <div><Check size={17} /><strong>0</strong><span>DLL-инъекций</span></div>
      </div>

      {injectors.length === 0 ? (
        <div className="launcher-empty"><Cable size={28} /><h2>Профилей пока нет</h2><p>Администратор ещё не добавил профили загрузчиков.</p></div>
      ) : (
        <>
        <div className="injector-filter" role="tablist" aria-label="Фильтр по игре">
          <button role="tab" aria-selected={gameFilter === "all"} className={gameFilter === "all" ? "is-active" : ""} onClick={() => setGameFilter("all")}>Все <b>{injectors.length}</b></button>
          {games.map((game) => (
            <button key={game} role="tab" aria-selected={gameFilter === game} className={gameFilter === game ? "is-active" : ""} onClick={() => setGameFilter(game)}>
              {game} <b>{injectors.filter((item) => item.game === game).length}</b>
            </button>
          ))}
        </div>
        <div className="injector-layout">
          <div className="injector-list">
            {visible.map((injector) => (
              <button
                key={injector.id}
                className={`injector-card ${selected === injector.id ? "is-active" : ""}`}
                onClick={() => setSelected(injector.id)}
                style={{ "--accent": injector.accent } as React.CSSProperties}
              >
                <span className="injector-card-icon"><Cable size={19} /></span>
                <span className="injector-card-copy">
                  <span className="injector-card-top"><strong>{injector.name}</strong><small>{injector.version}</small></span>
                  <span>{injector.game} · {injector.loader}</span>
                  <span className="injector-process"><Terminal size={11} /> {injector.processName}</span>
                </span>
                <span className={`injector-state ${prepared === injector.id ? "is-ready" : ""}`}>
                  {prepared === injector.id ? <><Check size={12} /> выбран</> : "safe"}
                </span>
              </button>
            ))}
            {visible.length === 0 && <div className="launcher-empty"><Cable size={24} /><p>В этой игре пока нет профилей.</p></div>}
          </div>

          {active && (
            <aside className="injector-detail" style={{ "--accent": active.accent } as React.CSSProperties}>
              <div className="injector-detail-head">
                <span className="injector-detail-mark"><Cable size={22} /></span>
                <span className="status-pill"><span /> {active.safeMode === false ? "Требует проверки" : "Безопасный режим"}</span>
              </div>
              <span className="mini-eyebrow">ПРОФИЛЬ ЗАГРУЗЧИКА</span>
              <h2>{active.name}</h2>
              <p>{active.description}</p>
              <dl className="injector-meta">
                <div><dt>Игра</dt><dd>{active.game}</dd></div>
                <div><dt>Загрузчик</dt><dd>{active.loader}</dd></div>
                <div><dt>Версия</dt><dd>{active.version}</dd></div>
                <div><dt>Процесс</dt><dd>{active.processName}</dd></div>
              </dl>
              <div className="injector-steps">
                <span><i>01</i> Установите официальный {active.loader}</span>
                <span><i>02</i> Укажите папку игры в настройках лаунчера</span>
                <span><i>03</i> Запустите игру через загрузчик — MODSTACK не вмешивается в процесс</span>
              </div>
              <div className="injector-actions">
                <button className="button button-lime" onClick={() => prepare(active)}>
                  <Wrench size={15} /> Выбрать профиль
                </button>
                {active.fileId && (
                  <a className="button button-outline" href={fileUrl("/api/files/" + active.fileId)} download>
                    <Download size={15} /> Файл профиля
                  </a>
                )}
              </div>
              <div className="injector-note"><Info size={13} /> Профиль не скачивает DLL и не запускает процессы от вашего имени.</div>
            </aside>
          )}
        </div>
        </>
      )}

      <div className="injector-help-grid">
        <div><span><FolderOpen size={18} /></span><strong>Папка игры</strong><p>Путь задаётся отдельно для каждой установки и не загружает файлы игры.</p></div>
        <div><span><ShieldCheck size={18} /></span><strong>Без обхода античитов</strong><p>Мы не поддерживаем читы и не обещаем работу в онлайн-играх с античитом.</p></div>
        <div><span><Info size={18} /></span><strong>Официальный загрузчик</strong><p>Установите загрузчик с официального сайта Fabric, ASI Loader, Steam или FiveM.</p></div>
      </div>
    </div>
  );
}
