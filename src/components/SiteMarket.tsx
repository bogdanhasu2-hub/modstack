import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Clock3,
  Copy,
  Download,
  FileCode2,
  Loader2,
  PackageOpen,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Upload,
  UserRound,
  X,
} from "lucide-react";
import { api, downloadMarketFile, type MarketListing } from "../lib/api";
import { useStore } from "../store";

const GAMES = ["GTA V", "Roblox", "Standoff 2", "Minecraft", "CS2", "Dota 2", "Rust"];

function money(value: number) {
  return value === 0 ? "Бесплатно" : value.toLocaleString("ru-RU") + " ₽";
}

function sizeLabel(bytes: number) {
  if (!bytes) return "—";
  if (bytes < 1024) return bytes + " Б";
  return (bytes / 1024).toFixed(1) + " КБ";
}

export function SiteMarket() {
  const { user, openAuth, toast, navigate } = useStore();
  const [listings, setListings] = useState<MarketListing[]>([]);
  const [game, setGame] = useState("");
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const requestRef = useRef(0);
  const [buying, setBuying] = useState<MarketListing | null>(null);
  const [message, setMessage] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setAppliedQuery(query.trim()), 280);
    return () => window.clearTimeout(timer);
  }, [query]);

  const load = useCallback(async () => {
    const requestId = ++requestRef.current;
    setLoading(true);
    setError("");
    try {
      const result = await api.market({ game: game || undefined, q: appliedQuery || undefined });
      if (requestId !== requestRef.current) return;
      setListings(result.listings);
    } catch (caught) {
      if (requestId !== requestRef.current) return;
      setError(caught instanceof Error ? caught.message : "Не удалось загрузить маркет");
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }, [game, appliedQuery]);

  useEffect(() => { void load(); }, [load, user?.id]);

  useEffect(() => {
    if (!buying) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setBuying(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [buying]);

  async function download(item: Pick<MarketListing, "id" | "fileName">) {
    setBusy("download:" + item.id);
    try {
      const result = await downloadMarketFile(item.id, item.fileName);
      if (result === "saved") toast("Конфиг скачан", "success");
    } catch (caught) {
      toast(caught instanceof Error ? caught.message : "Не удалось скачать файл", "info");
    } finally {
      setBusy("");
    }
  }

  async function copyContact(contact: string) {
    try {
      await navigator.clipboard.writeText(contact);
      toast("Контакт автора скопирован", "success");
    } catch {
      toast("Не удалось скопировать контакт", "info");
    }
  }

  function startBuy(item: MarketListing) {
    if (!user) { openAuth("login"); return; }
    setBuying(item);
    setMessage("");
    setSent(false);
  }

  async function sendOrder() {
    if (!buying) return;
    setBusy("order");
    try {
      await api.marketRequestOrder(buying.id, message);
      setSent(true);
      toast("Запрос отправлен. Свяжитесь с автором и оплатите напрямую", "success");
      await load();
    } catch (caught) {
      toast(caught instanceof Error ? caught.message : "Не удалось отправить запрос", "info");
    } finally {
      setBusy("");
    }
  }

  return (
    <section className="site-market" id="market">
      <div className="site-market-inner section-shell">
        <div className="site-market-head reveal">
          <div>
            <span className="section-kicker">// МАРКЕТ КФГ · ОБЩИЙ С ЛАУНЧЕРОМ</span>
            <h2>Конфиги<br />от <em>игроков.</em></h2>
          </div>
          <div className="site-market-copy">
            <p>Пользовательские настройки после ручной проверки. Витрина синхронизирована с лаунчером: покупки и статусы заказов видны в обоих местах.</p>
            <div className="site-market-safety"><ShieldCheck size={16} /> Только текстовые кфг. Читы, DLL и инжекторы запрещены.</div>
            <div className="site-market-actions">
              <button className="button button-dark" onClick={() => navigate("launcher")}><Upload size={16} /> Загрузить кфг</button>
              <button className="text-link text-link--dark" onClick={() => void load()} disabled={loading}><RefreshCw className={loading ? "spin" : ""} size={15} /> Обновить</button>
            </div>
          </div>
        </div>
        <div className="site-market-bar reveal">
          <div className="site-market-filters">
            <button className={game === "" ? "is-active" : ""} onClick={() => setGame("")}>Все игры</button>
            {GAMES.map((name) => <button key={name} className={game === name ? "is-active" : ""} onClick={() => setGame(name)}>{name}</button>)}
          </div>
          <div className="site-market-bar-side">
            <label className="search-field search-field--compact site-market-search">
              <Search size={15} />
              <input
                type="search"
                placeholder="Найти кфг"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label="Поиск по конфигам"
              />
            </label>
            <span className="site-market-count" aria-live="polite">{listings.length} кфг</span>
            <span className="site-market-sync"><span className="live-dot" /> Синхронизировано с лаунчером</span>
          </div>
        </div>
        {error && <div className="site-market-alert"><AlertTriangle size={16} /> {error}</div>}
        {loading ? (
          <div className="site-market-loading"><Loader2 className="spin" size={20} /> Загружаем витрину…</div>
        ) : listings.length === 0 ? (
          <div className="site-market-empty">
            <PackageOpen size={30} />
            {game || appliedQuery ? (
              <>
                <h3>Ничего не нашлось</h3>
                <p>Попробуйте другую игру или запрос. Не «просто добавь мод» — фильтры иногда реально помогают.</p>
                <button className="button button-dark" onClick={() => { setGame(""); setQuery(""); setAppliedQuery(""); }}><RefreshCw size={15} /> Сбросить фильтры</button>
              </>
            ) : (
              <>
                <h3>Витрина ждёт первых авторов</h3>
                <p>Загрузите текстовый конфиг в лаунчере. После проверки он появится здесь и в приложении. Пока тихо, как в лобби в 7 утра.</p>
                <button className="button button-dark" onClick={() => navigate("launcher")}><Upload size={16} /> Открыть лаунчер</button>
              </>
            )}
          </div>
        ) : (
          <div className="site-market-grid">
            {listings.map((item) => (
              <article className="site-market-card" key={item.id}>
                <div className="site-market-card-top"><span>{item.game}</span><strong className={item.priceRub === 0 ? "is-free" : ""}>{money(item.priceRub)}</strong></div>
                <h3>{item.title}</h3>
                <p>{item.summary}</p>
                <div className="site-market-author"><span className="site-market-avatar" style={{ background: item.seller.avatarColor }} /> {item.seller.username} <span>·</span> {item.version}</div>
                <div className="site-market-file"><FileCode2 size={14} /> {item.fileName}<span>{sizeLabel(item.fileSize)}</span></div>
                <details className="site-market-details"><summary>Описание и контакт</summary><p>{item.description}</p><button onClick={() => void copyContact(item.contact)}>{item.contact} <Copy size={12} /></button></details>
                <div className="site-market-foot">
                  {item.isOwner ? (
                    <span className="site-market-note"><UserRound size={14} /> Ваш конфиг</span>
                  ) : item.canDownload || item.priceRub === 0 ? (
                    <button className="site-market-buy" onClick={() => void download(item)} disabled={busy === "download:" + item.id}>{busy === "download:" + item.id ? <Loader2 className="spin" size={15} /> : <Download size={15} />} Скачать</button>
                  ) : item.viewerOrderStatus === "paid" ? (
                    <button className="site-market-buy" onClick={() => void download(item)}><Download size={15} /> Скачать</button>
                  ) : item.viewerOrderStatus === "requested" ? (
                    <span className="site-market-note"><Clock3 size={14} /> Запрос у автора</span>
                  ) : (
                    <button className="site-market-buy" onClick={() => startBuy(item)}><ShoppingBag size={15} /> Купить</button>
                  )}
                  <button className="site-market-contact" onClick={() => void copyContact(item.contact)} aria-label="Скопировать контакт"><ArrowUpRight size={16} /></button>
                </div>
              </article>
            ))}
          </div>
        )}
        <div className="site-market-disclaimer reveal"><AlertTriangle size={15} /> Оплата проходит напрямую между покупателем и автором. MODSTACK не проводит платежи, не удерживает комиссию и не гарантирует сделку.</div>
      </div>

      {buying && (
        <div className="site-market-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setBuying(null); }}>
          <div className="site-market-modal" role="dialog" aria-modal="true" aria-labelledby="site-market-buy-title">
            <button className="site-market-modal-close" onClick={() => setBuying(null)} aria-label="Закрыть"><X size={18} /></button>
            <span className="section-kicker">// ЗАПРОС ПОКУПКИ</span>
            <h3 id="site-market-buy-title">{buying.title}</h3>
            <div className="site-market-buy-grid"><span>Игра</span><strong>{buying.game}</strong><span>Цена</span><strong>{money(buying.priceRub)}</strong><span>Контакт автора</span><button onClick={() => void copyContact(buying.contact)}>{buying.contact} <Copy size={12} /></button></div>
            {sent ? (
              <div className="site-market-sent"><Check size={20} /><div><strong>Запрос отправлен</strong><p>Свяжитесь с автором по контакту выше, обсудите оплату и дождитесь подтверждения. После него файл появится в «Скачать».</p></div></div>
            ) : (
              <>
                <label className="site-market-message"><span>Сообщение автору <small>необязательно</small></span><textarea rows={3} maxLength={400} value={message} onChange={(event) => setMessage(event.target.value)} placeholder="Как с вами связаться" /></label>
                <div className="site-market-modal-warn"><AlertTriangle size={16} /> Не переводите деньги до согласования деталей. MODSTACK не возвращает средства и не участвует в споре.</div>
                <button className="site-market-buy is-wide" onClick={() => void sendOrder()} disabled={busy === "order"}>{busy === "order" ? <Loader2 className="spin" size={15} /> : <ShoppingBag size={15} />} Отправить запрос</button>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
