import {
  ArrowUpRight,
  Check,
  ChevronRight,
  Code2,
  Download,
  Gauge,
  HeartHandshake,
  Layers3,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Zap,
} from "lucide-react";
import { useStore } from "../../store";
import { plural } from "../../lib/plural";

export function LauncherConfigs({
  onLaunch,
  openTab,
}: {
  onLaunch: (game: string) => void;
  openTab: (tab: "store" | "settings") => void;
}) {
  const { ownedProducts, activeConfig, applyConfig, openProduct, claimConfig, configProducts, settings } = useStore();
  const activeProduct = configProducts.find((product) => product.id === activeConfig);
  const activeStats = activeProduct
    ? [
        { label: "Правки", value: String(activeProduct.code.length) },
        { label: "Игра", value: activeProduct.category },
        { label: "Режим", value: activeProduct.tag },
      ]
    : [
        { label: "Правки", value: "0" },
        { label: "Режим", value: "Vanilla" },
        { label: "Источник", value: "Игра" },
      ];
  const recommendations = configProducts.filter((product) => !ownedProducts.some((owned) => owned.id === product.id)).slice(0, 3);

  return (
    <div className="launcher-tab-content">
      <div className="launcher-page-head">
        <div>
          <span className="mini-eyebrow">ПРОФИЛИ · {ownedProducts.length + 1}</span>
          <h1>Конфиги<span>.</span></h1>
          <p>Готовые профили для стабильного FPS и красивой картинки.</p>
        </div>
        <button className="button button-outline" onClick={() => openTab("store")}>
          <HeartHandshake size={15} /> Поддержать проект
        </button>
      </div>

      <div className="configs-hero-grid">
        <section className={`active-config-card ${activeProduct ? "has-product" : ""}`} style={{ "--accent": activeProduct?.accent ?? "#c9ff45" } as React.CSSProperties}>
          <div className="active-config-top">
            <span className="mini-eyebrow">АКТИВНЫЙ ПРОФИЛЬ</span>
            <span className="status-pill"><span /> {activeProduct ? "Применён" : "Базовый"}</span>
          </div>
          <div className="active-config-title">
            <span className="active-config-icon">{activeProduct ? <Sparkles size={22} /> : <Layers3 size={22} />}</span>
            <div>
              <h2>{activeProduct?.name ?? "VANILLA+"}</h2>
              <p>{activeProduct?.tagline ?? "Базовый сбалансированный профиль"}</p>
            </div>
          </div>
          <div className="active-config-stats">
            {activeStats.map((stat) => (
              <div key={stat.label}><strong>{stat.value}</strong><span>{stat.label}</span></div>
            ))}
          </div>
          <div className="config-code-window">
            <div className="code-window-head">
              <span><Code2 size={13} /> config.toml</span>
              <span className="code-status"><span /> {activeProduct ? "applied" : "default"}</span>
            </div>
            <pre>
              {(activeProduct?.code ?? [
                "graphics.preset = \"balanced\"",
                "fps.limit = 120",
                "input.raw = true",
                "hud.scale = 1.0",
              ]).map((line) => <code key={line}>{line}</code>)}
            </pre>
          </div>
          <div className="active-config-actions">
            <button className="button button-lime" onClick={() => onLaunch(activeProduct?.category ?? "GTA V")}><Play size={14} fill="currentColor" /> Играть с профилем</button>
            {activeProduct && (
              <button className="button button-ghost button-small" onClick={() => applyConfig(null)}><RotateCcw size={14} /> Сбросить</button>
            )}
          </div>
        </section>

        <aside className="config-system-card">
          <div className="panel-heading">
            <div><span className="mini-eyebrow">КОНФИГ</span><h3>Активный профиль</h3></div>
            <span className="health-dot" />
          </div>
          <div className="config-system-metric">
            <span>Правки профиля</span>
            <strong>{activeProduct ? activeProduct.code.length : 4} <small>{plural(activeProduct ? activeProduct.code.length : 4, ["строка", "строки", "строк"])}</small></strong>
            <div className="sparkline">
              {[24, 36, 30, 48, 42, 60, 54, 72, 66, 84, 78, 92].map((height, index) => (
                <span key={index} style={{ height: `${height}%` }} />
              ))}
            </div>
          </div>
          <div className="config-system-list">
            <div><span><ShieldCheck size={14} /> Совместимость</span><strong>{activeProduct ? "по каталогу" : "базовая"}</strong></div>
            <div><span><Gauge size={14} /> Профиль</span><strong>{activeProduct ? "активен" : "vanilla"}</strong></div>
            <div><span><Download size={14} /> Каталог</span><strong>{settings.autoUpdates ? "авто" : "вручную"}</strong></div>
          </div>
          <button className="panel-link" onClick={() => openTab("settings")}>Настройки графики <ChevronRight size={14} /></button>
        </aside>
      </div>

      <section className="launcher-section">
        <div className="launcher-section-head">
          <div><span className="mini-eyebrow">В БИБЛИОТЕКЕ</span><h2>Мои конфиги</h2></div>
          <span className="section-note">{ownedProducts.length} доступно</span>
        </div>
        {ownedProducts.length > 0 ? (
          <div className="owned-config-grid">
            {ownedProducts.map((product, index) => (
              <article className={`owned-config-card ${activeConfig === product.id ? "is-active" : ""}`} key={product.id} style={{ "--accent": product.accent } as React.CSSProperties}>
                <div className="owned-config-head">
                  <span className="owned-config-tag">{product.tag}</span>
                  <span className="owned-config-version">{product.version}</span>
                </div>
                <div className="owned-config-visual">
                  <svg viewBox="0 0 280 80" preserveAspectRatio="none" aria-hidden="true">
                    <defs>
                      <linearGradient id={`owned-fill-${product.id}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={product.accent} stopOpacity="0.3" />
                        <stop offset="100%" stopColor={product.accent} stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <path d={`M0 ${62 - index * 5} C40 ${50 - index * 4} 55 60 80 44 S120 28 145 35 180 42 205 22 245 20 280 8 L280 80 L0 80 Z`} fill={`url(#owned-fill-${product.id})`} />
                    <path d={`M0 ${62 - index * 5} C40 ${50 - index * 4} 55 60 80 44 S120 28 145 35 180 42 205 22 245 20 280 8`} fill="none" stroke={product.accent} strokeWidth="2" />
                  </svg>
                  <span>{product.category}</span>
                </div>
                <div className="owned-config-copy">
                  <h3>{product.name}</h3>
                  <p>{product.tagline}</p>
                  <span className="owned-config-compat">{product.compatibility}</span>
                </div>
                <div className="owned-config-footer">
                  {activeConfig === product.id ? (
                    <span className="active-label"><Check size={13} /> Активен</span>
                  ) : (
                    <button className="button button-outline button-small" onClick={() => applyConfig(product.id)}>Применить</button>
                  )}
                  <button className="text-link" onClick={() => openProduct(product.id)}>Детали <ArrowUpRight size={13} /></button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="empty-library-card">
            <span className="empty-library-icon"><SlidersHorizontal size={22} /></span>
            <div><h3>Пока только базовый профиль</h3><p>Добавьте кфг из каталога — он появится здесь и применится в один клик.</p></div>
            <button className="button button-lime" onClick={() => document.getElementById("all-configs")?.scrollIntoView({ behavior: "smooth" })}>Смотреть кфг <ArrowUpRight size={14} /></button>
          </div>
        )}
      </section>

      <section className="launcher-section" id="all-configs">
        <div className="launcher-section-head">
          <div><span className="mini-eyebrow">КАТАЛОГ</span><h2>Ещё конфиги</h2></div>
          <span className="section-note">без подписки</span>
        </div>
        <div className="recommend-config-grid">
          {recommendations.map((product) => (
            <article className="recommend-config" key={product.id} style={{ "--accent": product.accent } as React.CSSProperties}>
              <div className="recommend-config-head">
                <span className="recommend-config-icon"><Zap size={17} /></span>
                <span className="recommend-config-price">FREE</span>
              </div>
              <h3>{product.name}</h3>
              <p>{product.tagline}</p>
              <div className="recommend-config-foot">
                <button className="text-link" onClick={() => openProduct(product.id)}>Подробнее <ArrowUpRight size={13} /></button>
                <button className="install-mini" onClick={() => claimConfig(product.id)}><Plus size={13} /> Добавить</button>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
