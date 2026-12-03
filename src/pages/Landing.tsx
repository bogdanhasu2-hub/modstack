import { useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Check,
  ChevronRight,
  CircleCheck,
 CloudUpload,
  Cpu,
  Download,
 FlaskConical,
 ExternalLink,
  HeartHandshake,
  Layers3,
  Menu,
  MonitorDown,
  PackageCheck,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  WandSparkles,
  X,
  Zap,
} from "lucide-react";
import { type ConfigProduct, type Pack } from "../data";
import { useStore } from "../store";
import { Logo } from "../components/Logo";
import { AccountMenu } from "../components/AccountMenu";
import { SiteMarket } from "../components/SiteMarket";
import { ModIcon } from "../components/ModIcon";
import { PackArt } from "../components/PackArt";
import { LAUNCHER_DOWNLOAD } from "../lib/api";
import { plural } from "../lib/plural";

const navItems = [
  { label: "Сборки", anchor: "packs" },
  { label: "Моды", anchor: "mods" },
  { label: "Конфиги", anchor: "configs" },
  { label: "Маркет", anchor: "market" },
];

const marqueeItems = [
  "GTA V",
  "ROBLOX",
  "STANDOFF 2",
  "MINECRAFT",
  "CS2",
  "DOTA 2",
  "RUST",
  "КФГ",
  "БЕЗ ПОДПИСОК",
];

function useReveal() {
  useEffect(() => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const items = Array.from(document.querySelectorAll<HTMLElement>(".reveal"));
    if (reduceMotion) {
      items.forEach((item) => item.classList.add("is-visible"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 },
    );
    items.forEach((item) => observer.observe(item));
    return () => observer.disconnect();
  }, []);
}

function Header() {
  const { setDonateOpen } = useStore();
  const [open, setOpen] = useState(false);

  const go = (anchor: string) => {
    setOpen(false);
    document.getElementById(anchor)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <>
      <div className="site-announce">
        <div className="site-announce-inner">
          <span><span className="live-dot" /> MODSTACK BETA 3.0</span>
          <span>Каталог MODSTACK бесплатно · донат по желанию</span>
          <span>Windows 10/11 · x64</span>
        </div>
      </div>
      <header className="site-header">
        <div className="site-header-inner">
          <Logo />
          <nav className={`site-nav ${open ? "is-open" : ""}`} aria-label="Основная навигация">
            {navItems.map((item) => (
              <button key={item.label} className="nav-link" onClick={() => go(item.anchor)}>
                {item.label}
              </button>
            ))}
            <a
              className="mobile-launcher-link"
              href={LAUNCHER_DOWNLOAD}
              download
              onClick={() => setOpen(false)}
            >
              Скачать для Windows <Download size={15} />
            </a>
          </nav>
          <div className="header-actions">
            <AccountMenu />
            <button className="cart-trigger" onClick={() => setDonateOpen(true)} aria-label="Поддержать проект">
              <HeartHandshake size={18} />
            </button>
            <a className="button button-lime header-cta" href={LAUNCHER_DOWNLOAD} download>
              Скачать
              <Download size={16} />
            </a>
            <button
              className="menu-toggle"
              onClick={() => setOpen((value) => !value)}
              aria-expanded={open}
              aria-label={open ? "Закрыть меню" : "Открыть меню"}
            >
              {open ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </header>
    </>
  );
}

function HeroLauncher() {
 const { mods, configProducts } = useStore();
 const gameMeta = (game: string) => {
 const modCount = mods.filter((mod) => mod.category === game).length;
 return `${modCount} ${plural(modCount, ["мод", "мода", "модов"])} · ${configProducts.filter((item) => item.category === game).length} кфг`;
 };
 const library = [
  { name: "GTA V", tone: "#c9ff45", icon: Layers3 },
  { name: "Minecraft", tone: "#9fe8b5", icon: Sparkles },
  { name: "CS2", tone: "#6fd8ff", icon: Zap },
  { name: "Rust", tone: "#ff9366", icon: ShieldCheck },
 ];

 return (
  <div className="hero-visual">
   <div className="hero-orbit hero-orbit--one" />
   <div className="hero-orbit hero-orbit--two" />
   <div className="hero-window">
    <div className="window-bar">
     <div className="window-dots">
      <span />
      <span />
      <span />
     </div>
     <span className="window-title">MODSTACK / LAUNCHER</span>
     <span className="window-status"><span /> ONLINE</span>
    </div>
    <div className="hero-window-body">
     <aside className="hero-rail" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((item) => (
       <span key={item} className={item === 0 ? "active" : ""}>
        {item === 0 ? <Layers3 size={17} /> : item === 1 ? <PackageCheck size={17} /> : item === 2 ? <WandSparkles size={17} /> : item === 3 ? <HeartHandshake size={17} /> : <Cpu size={17} />}
       </span>
      ))}
     </aside>
     <div className="hero-app-main">
      <div className="hero-app-head">
       <div>
        <span className="mini-eyebrow">ИГРОВАЯ БИБЛИОТЕКА</span>
        <div className="hero-pack-name">Во что играем?</div>
       </div>
       <span className="status-pill"><span /> 7 игр</span>
      </div>
      <div className="hero-lib-grid">
       {library.map(({ name, tone, icon: Icon }) => (
        <div className="hero-lib-card" key={name} style={{ "--tone": tone } as React.CSSProperties}>
         <span className="hero-lib-icon"><Icon size={16} /></span>
         <span className="hero-lib-game">{name}</span>
         <span className="hero-lib-meta">{gameMeta(name)}</span>
        </div>
       ))}
      </div>
      <div className="hero-app-footer">
       <div className="hero-metric">
        <span>ДИСК C:</span>
        <strong>локальные пути</strong>
         
       </div>
       <div className="hero-metric">
        <span>ИГРЫ</span>
        <strong>7 игр</strong>
        <span className="mini-text-button">автопоиск</span>
       </div>
       <a className="play-button" href={LAUNCHER_DOWNLOAD} download>
        <Download size={18} />
        <span>Скачать</span>
       </a>
      </div>
     </div>
    </div>
   </div>
     </div>
 );
}

function StatItem({ value, label }: { value: string; label: string }) {
  return (
    <div className="stat-item">
      <strong>{value}</strong>
      <span>{label}</span>
    </div>
  );
}

function PackCard({ pack, index }: { pack: Pack; index: number }) {
 const { mods } = useStore();
 const sourceItems = (pack.manifest || []).flatMap((id) => {
 const found = mods.find((mod) => mod.id === id);
 return found ? [found] : [];
 });
 const sourceUrl = sourceItems.find((mod) => mod.sourceUrl)?.sourceUrl;
  return (
    <article className={`pack-card reveal ${index === 0 ? "pack-card--spotlight" : ""}`} style={{ "--accent": pack.accent } as React.CSSProperties}>
      <div className="pack-card-art">
        <PackArt variant={pack.art} />
        <div className="pack-card-shade" />
        <div className="pack-card-top">
          <span className="pack-index">0{index + 1}</span>
          {index === 0 && <span className="editor-badge"><Sparkles size={12} /> Выбор редакции</span>}
        </div>
        <div className="pack-card-heading">
          <div className="pack-card-tags"><span>{pack.game}</span>{pack.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>
          <h3>{pack.title}</h3>
          <p>{pack.subtitle}</p>
        </div>
      </div>
      <div className="pack-card-body">
        <p className="pack-description">{pack.description}</p>
        {sourceItems.length > 0 && (
 <div className="pack-manifest">
 <span>Состав</span>
 <p>{sourceItems.slice(0, 4).map((mod) => mod.name).join(" · ")}{sourceItems.length > 4 ? " · +" + (sourceItems.length - 4) : ""}</p>
 </div>
 )}
 <div className="pack-specs">
          <span><Layers3 size={14} /> {pack.mods} модов</span>
          <span><Cpu size={14} /> {pack.loader}</span>
          <span><MonitorDown size={14} /> {pack.size}</span>
          <span><Sparkles size={14} /> v{pack.version}</span>
        </div>
        <div className="pack-card-footer">
          <span className="pack-downloads"><Layers3 size={14} /> витрина каталога</span>
          {sourceUrl && <a className="pack-source" href={sourceUrl} target="_blank" rel="noreferrer"><ExternalLink size={13} /> GitHub <ArrowUpRight size={11} /></a>}
 <a className="button button-outline" href={LAUNCHER_DOWNLOAD} download>
            Скачать лаунчер <Download size={15} />
          </a>
        </div>
      </div>
    </article>
  );
}

function ControlSection() {
  const features = [
    {
      icon: <ShieldCheck size={20} />,
      title: "Один каталог",
      text: "Моды, конфиги и загрузчики для семи игр — с фильтрами по игре и категории.",
    },
    {
      icon: <Cpu size={20} />,
      title: "Готовые конфиги",
      text: "Профили для FPS, сенсы и HUD. Выбор и сброс — в один клик, без ручного редактирования.",
    },
    {
      icon: <Zap size={20} />,
      title: "Профили загрузчиков",
      text: "Fabric, ASI Loader, FiveM и Source 2 — только официальные загрузчики, без инъекций.",
    },
  ];

  return (
    <section className="control-section section-shell" id="how">
      <div className="control-intro reveal">
        <span className="section-kicker">// ПОЧЕМУ MODSTACK</span>
        <h2>Все игры.<br />Один <span>лаунчер.</span></h2>
        <p>
          GTA V, Roblox, Standoff 2, Minecraft, CS2, Dota 2 и Rust — в одном месте.
          Мы собираем моды, конфиги и профили в одном месте, вы выбираете игру и папку.
        </p>
        <div className="control-proof">
          <span><Check size={14} /> 7 игр в каталоге</span>
          <span><Check size={14} /> 0 DLL-инъекций</span>
        </div>
      </div>
      <div className="feature-list reveal">
        {features.map((feature, index) => (
          <div className="feature-row" key={feature.title}>
            <span className="feature-number">0{index + 1}</span>
            <span className="feature-icon">{feature.icon}</span>
            <div>
              <h3>{feature.title}</h3>
              <p>{feature.text}</p>
            </div>
            <ArrowUpRight size={18} className="feature-arrow" />
          </div>
        ))}
      </div>
    </section>
  );
}

function ModsSection() {
  const { mods, modCategories } = useStore();
  const [category, setCategory] = useState("Все");
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);

  useEffect(() => { setShowAll(false); }, [category, query]);

  const filtered = useMemo(() => {
    return mods.filter((mod) => {
      const categoryMatch = category === "Все" || mod.category === category;
      const queryMatch =
        !query.trim() ||
        `${mod.name} ${mod.summary} ${mod.category}`.toLowerCase().includes(query.toLowerCase());
      return categoryMatch && queryMatch;
    });
  }, [category, query, mods]);

  const visible = showAll ? filtered : filtered.slice(0, 8);

  return (
    <section className="mods-section section-shell" id="mods">
      <div className="section-heading reveal">
        <div>
          <span className="section-kicker">// КАТАЛОГ МОДОВ</span>
          <h2>Моды для<br /><span className="hl">каждой игры.</span></h2>
        </div>
        <div className="heading-side">
          <p>Моды и кфг включаются отдельно для каждой игры. Официальные — бесплатно.</p>
          <a className="text-link" href={LAUNCHER_DOWNLOAD} download>
            Скачать лаунчер <Download size={15} />
          </a>
        </div>
      </div>

      <div className="mod-toolbar reveal">
        <div className="filter-chips">
          {modCategories.map((item) => (
            <button
              key={item}
              className={`chip ${category === item ? "is-active" : ""}`}
              onClick={() => setCategory(item)}
            >
              {item}
            </button>
          ))}
          {(category !== "Все" || query.trim()) && (
            <button className="chip chip--reset" onClick={() => { setCategory("Все"); setQuery(""); }}>
              <X size={11} /> Сбросить
            </button>
          )}
        </div>
        <div className="mod-toolbar-side">
          <span className="mod-count" aria-live="polite">
            {filtered.length === mods.length
              ? `${mods.length} ${plural(mods.length, ["мод", "мода", "модов"])}`
              : `${filtered.length} из ${mods.length}`}
          </span>
          <label className="search-field">
            <Search size={16} />
            <input
              type="search"
              placeholder="Найти мод"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Поиск модов"
            />
          </label>
        </div>
      </div>

      <div className="mods-grid reveal">
        {visible.map((mod) => {
          return (
            <article className="mod-card" key={mod.id}>
              <div className="mod-card-top">
                <ModIcon name={mod.icon} tone={mod.tone} />
                <div className="mod-meta">
                  <span>{mod.category}</span>
                  <span>v{mod.version}</span>
                </div>
              </div>
              <div className="mod-card-copy">
                <h3>{mod.name}</h3>
                <p>{mod.summary}</p>
              </div>
              <div className="mod-card-footer">
                <span className="downloads"><CircleCheck size={13} /> {mod.license || "в каталоге"}</span>
                {mod.sourceUrl && (
 <a className="mod-source" href={mod.sourceUrl} target="_blank" rel="noreferrer" aria-label={"Открыть источник " + mod.name} title="Официальный GitHub">
 <ExternalLink size={14} />
 </a>
 )}
 <a
                  className="mod-install"
                  href={LAUNCHER_DOWNLOAD}
                  download
                  aria-label="Скачать лаунчер"
                  title="Скачать лаунчер"
                >
                  <Download size={16} />
                </a>
              </div>
            </article>
          );
        })}
      </div>
      {filtered.length === 0 && (
        <div className="empty-search">
          <Search size={22} />
          <p>Ничего не нашлось. Попробуйте другой запрос.</p>
          <button className="text-link" onClick={() => { setQuery(""); setCategory("Все"); }}>Сбросить фильтры</button>
        </div>
      )}
      {!showAll && filtered.length > 8 && (
        <div className="section-more">
          <button className="button button-outline" onClick={() => setShowAll(true)}>
            Показать все моды <Plus size={15} />
          </button>
        </div>
      )}
    </section>
  );
}

function ConfigVisual({ product, index }: { product: ConfigProduct; index: number }) {
  const lines = [
    "M0 64 C32 64 35 47 62 48 S96 55 118 40 145 41 160 26 191 35 212 18 244 31 280 12",
    "M0 58 C30 50 44 61 68 47 S105 29 124 38 150 55 176 35 201 15 226 28 257 31 280 9",
    "M0 66 C27 60 46 64 65 52 S99 38 121 44 151 50 172 33 205 22 234 27 260 24 280 14",
    "M0 54 C32 49 51 57 73 42 S104 34 128 40 155 43 179 27 210 29 233 15 261 20 280 6",
  ];
  return (
    <div className="config-visual" style={{ "--accent": product.accent } as React.CSSProperties}>
      <div className="config-visual-head">
        <span>СОСТАВ ПРОФИЛЯ</span>
        <span className="config-stat">{product.code.length} {plural(product.code.length, ["правка", "правки", "правок"])}</span>
      </div>
      <svg viewBox="0 0 280 78" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id={`config-fill-${product.id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={product.accent} stopOpacity="0.28" />
            <stop offset="100%" stopColor={product.accent} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={`${lines[index % lines.length]} L280 78 L0 78 Z`} fill={`url(#config-fill-${product.id})`} />
        <path d={lines[index % lines.length]} fill="none" stroke={product.accent} strokeWidth="2" />
        <g stroke="currentColor" strokeOpacity="0.14">
          <path d="M0 20H280M0 40H280M0 60H280" />
          <path d="M70 0V78M140 0V78M210 0V78" />
        </g>
      </svg>
      <div className="config-visual-foot">
        <span>CFG</span>
        <div className="config-bar"><span style={{ width: `${30 + product.code.length * 12}%` }} /></div>
        <span>FREE</span>
      </div>
    </div>
  );
}

function ConfigCard({ product, index }: { product: ConfigProduct; index: number }) {
  const { openProduct } = useStore();

  return (
    <article className="config-card" style={{ "--accent": product.accent } as React.CSSProperties}>
      <button className="config-card-hit" onClick={() => openProduct(product.id)} aria-label={`Подробнее о ${product.name}`} />
      <div className="config-card-head">
        <span className="config-tag">{product.tag}</span>
        <span className="config-version">{product.version} · {product.category}</span>
      </div>
      <ConfigVisual product={product} index={index} />
      <div className="config-card-copy">
        <h3>{product.name}</h3>
        <p>{product.tagline}</p>
      </div>
      <div className="config-card-footer">
        <div className="config-free">
          <strong>FREE</strong>
          <span>без подписки</span>
        </div>
        <a className="button button-dark button-small" href={LAUNCHER_DOWNLOAD} download>
          Скачать лаунчер <Download size={14} />
        </a>
      </div>
    </article>
  );
}

function ConfigShop() {
  const { configProducts } = useStore();
  const products = configProducts.slice(0, 4);

  return (
    <section className="config-shop" id="configs">
      <div className="config-shop-inner section-shell">
        <div className="config-shop-intro reveal">
          <span className="section-kicker section-kicker--dark">// КАТАЛОГ КФГ · FREE</span>
          <h2>Конфиги,<br />которые<br /><em>работают.</em></h2>
          <p>
            Готовые пресеты для FPS, сенсы и HUD. Без случайных файлов из интернета и
            инструкций «попробуй поменять вот эту строчку».
          </p>
          <div className="shop-benefits">
            <span><Check size={14} /> Кфг MODSTACK бесплатно</span>
            <span><Check size={14} /> Без подписок и скрытых списаний</span>
            <span><Check size={14} /> Донат — по желанию</span>
          </div>
          <a className="text-link text-link--dark" href={LAUNCHER_DOWNLOAD} download>
            Скачать лаунчер <Download size={16} />
          </a>
          <div className="shop-aside-mark" aria-hidden="true">КФГ</div>
        </div>
        <div className="config-grid reveal">
          {products.map((product, index) => (
            <ConfigCard product={product} index={index} key={product.id} />
          ))}
        </div>
      </div>
    </section>
  );
}

function CloudSection() {
 return (
 <section className="cloud-site section-shell" id="cloud">
 <div className="cloud-site-copy reveal">
 <span className="section-kicker">// ОБЛАКО · ПАПКА → СЕРВЕР</span>
 <h2>Кидайте файлы<br /><em>в папку.</em></h2>
 <p>
 Лаунчер следит за папкой MODSTACK в «Документах». Появился новый кфг или
 архив мода — он сам уходит в облако, а в лаунчере остаётся аккуратная
 библиотека без ручных загрузок и «скинь мне в личку».
 </p>
 <div className="cloud-site-steps">
 <div><span>01</span><strong>Выберите папку</strong><p>Один раз укажите папку синхронизации в лаунчере.</p></div>
 <div><span>02</span><strong>Киньте файл</strong><p>.cfg, .ini, .toml, .json или архив мода до 20 МБ.</p></div>
 <div><span>03</span><strong>Готово</strong><p>Файл в облаке и может уйти в маркет конфигов.</p></div>
 </div>
 <a className="button button-lime button-large" href={LAUNCHER_DOWNLOAD} download>
 <CloudUpload size={18} /> Скачать лаунчер
 </a>
 </div>
 <div className="cloud-site-card reveal" aria-hidden="true">
 <div className="cloud-site-card-head"><span><CloudUpload size={16} /> MODSTACK CLOUD</span><span className="cloud-live-dot">SYNC</span></div>
 <div className="cloud-site-file"><span className="cloud-site-file-icon">CFG</span><div><strong>fps-boost.cfg</strong><p>GTA V · конфиг</p></div><span className="cloud-site-ok"><Check size={13} /></span></div>
 <div className="cloud-site-file"><span className="cloud-site-file-icon is-mod">ZIP</span><div><strong>nve-pack.zip</strong><p>GTA V · мод</p></div><span className="cloud-site-ok"><Check size={13} /></span></div>
 <div className="cloud-site-file is-pending"><span className="cloud-site-file-icon">INI</span><div><strong>sensitivity.ini</strong><p>CS2 · синхронизация</p></div><span className="cloud-site-sync">···</span></div>
 <div className="cloud-site-meter"><span /></div>
 <p className="cloud-site-note"><ShieldCheck size={13} /> Проверка форматов · без DLL и EXE · лимит 250 МБ</p>
 </div>
 </section>
 );
}

function FinalCta() {
  const { setDonateOpen, setBetaOpen, packs, mods, games } = useStore();
  const totalMods = mods.length;
  return (
    <section className="final-cta section-shell reveal" id="launcher">
      <div className="cta-grid" aria-hidden="true" />
      <div className="cta-content">
        <span className="section-kicker">// ВСЁ ГОТОВО</span>
        <h2>СОБЕРИ.<br /><span>ЗАПУСТИ.</span></h2>
        <p>Скачайте лаунчер, добавьте папку игры и выберите профиль.</p>
        <div className="cta-actions">
          <a className="button button-lime button-large" href={LAUNCHER_DOWNLOAD} download>
            <MonitorDown size={18} /> Скачать для Windows
          </a>
          <button className="button button-ghost button-large" onClick={() => setDonateOpen(true)}>
            <HeartHandshake size={18} /> Поддержать
          </button>
 <button className="button button-ghost button-large" onClick={() => setBetaOpen(true)}>
 <FlaskConical size={18} /> Бета-тест
 </button>
          <span className="cta-note"><span className="live-dot" /> Windows 10/11 · x64 · бесплатно</span>
        </div>
      </div>
      <div className="cta-side">
        <div className="cta-stat"><strong>{totalMods}</strong><span>модов в каталоге</span></div>
        <div className="cta-stat"><strong>{packs.length}</strong><span>{plural(packs.length, ["пример сборки", "примера сборок", "примеров сборок"])}</span></div>
        <div className="cta-stat"><strong>{games.length}</strong><span>игр в одном лаунчере</span></div>
        <div className="cta-side-note">
          <ShieldCheck size={18} />
          <span>Официальные загрузчики.<br />Файлы не загружаются на сервер.</span>
        </div>
      </div>
    </section>
  );
}

function Footer() {
 const { setBetaOpen } = useStore();
  return (
    <footer className="site-footer">
      <div className="footer-top section-shell">
        <div className="footer-brand">
          <Logo />
          <p>Сборки, моды и конфиги<br />в одном лаунчере.</p>
          <div className="footer-status"><span className="live-dot" /> Бета 3.0 · набор тестеров</div>
        </div>
        <div className="footer-links">
          <div>
            <span>ПРОДУКТ</span>
            <a href="#packs">Сборки</a>
            <a href="#mods">Моды</a>
            <a href="#configs">Каталог КФГ</a>
          <a href="#market">Маркет кфг</a>
            <a href="#launcher">Лаунчер</a>
          </div>
          <div>
            <span>РАЗДЕЛЫ</span>
            <a href="#mods">Каталог модов</a>
            <a href="#configs">Готовые кфг</a>
          <a href="#market">Маркет от игроков</a>
            <a href="#how">Как это работает</a>
            <a href="#how">Безопасность</a>
          </div>
          <div>
            <span>ЛАУНЧЕР</span>
            <a href="#launcher">Скачать лаунчер</a>
            <a href="#packs">Сборки</a>
            <a href="#launcher">Донат</a>
 <a href="#launcher" onClick={(event) => { event.preventDefault(); setBetaOpen(true); }}>Бета-тест</a>
            <a href="#launcher">Демо-версия</a>
          </div>
        </div>
      </div>
      <div className="footer-bottom section-shell">
        <span>© 2026 MODSTACK. Бесплатный проект.</span>
        <span>Сделано для тех, кто собирает своё. Без «10 минут — и готово».</span>
      </div>
    </footer>
  );
}

export function Landing() {
  useReveal();
  const { packs, mods, games } = useStore();
  const totalMods = mods.length;

  return (
    <div className="site">
      <Header />
      <main>
        <section className="hero section-shell">
          <div className="hero-glow" aria-hidden="true" />
          <div className="hero-copy">
            <div className="hero-eyebrow">
              <span className="live-dot" />
              <span>Сборки, моды и кфг · Windows 10/11</span>
              <span className="eyebrow-version">v3.1</span>
            </div>
            <h1>
              ТВОЯ ИГРА.
              <br />
              ТВОИ <em>МОДЫ.</em>
            </h1>
            <p className="hero-lead">
              Моды, сборки и готовые кфг для GTA V, Roblox, Standoff 2, Minecraft, CS2, Dota 2 и Rust.
              Каталог — бесплатно, без подписок и платных разблокировок. В маркете цену назначает автор.
            </p>
            <div className="hero-actions">
              <a className="button button-lime button-large" href={LAUNCHER_DOWNLOAD} download>
                <MonitorDown size={18} /> Скачать для Windows
              </a>
            </div>
            <div className="hero-stats">
              <StatItem value={String(totalMods)} label="модов" />
              <StatItem value={String(packs.length)} label={plural(packs.length, ["пример сборки", "примера сборок", "примеров сборок"])} />
              <StatItem value={String(games.length)} label="игр" />
              <div className="hero-note">
                <ShieldCheck size={16} />
                <span>Только официальные<br />загрузчики без инъекций</span>
              </div>
            </div>
          </div>
          <HeroLauncher />
        </section>

        <div className="marquee" aria-hidden="true">
          <div className="marquee-track">
            {[...marqueeItems, ...marqueeItems].map((item, index) => (
              <span key={`${item}-${index}`}>
                {item} <Sparkles size={13} />
              </span>
            ))}
          </div>
        </div>

        <section className="packs-section section-shell" id="packs">
          <div className="section-heading reveal">
            <div>
              <span className="section-kicker">// СБОРКИ ДЛЯ ВАШИХ ИГР</span>
              <h2>Сборки для игр.<br /><span className="hl">Скачайте лаунчер.</span></h2>
            </div>
            <div className="heading-side">
              <p>GTA V, Roblox, Standoff 2, Minecraft, CS2, Dota 2 и Rust. Примеры сборок и отдельные моды — бесплатно.</p>
            </div>
          </div>
          <div className="packs-grid">
            {packs.map((pack, index) => <PackCard key={pack.id} pack={pack} index={index} />)}
          </div>
        </section>

        <ControlSection />

        <ModsSection />

        <ConfigShop />
<CloudSection />
        <SiteMarket />

        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
