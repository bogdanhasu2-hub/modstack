import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  BadgeCheck,
  Ban,
  Check,
  Clock3,
  Copy,
  Download,
  FileCode2,
  Loader2,
  PackageOpen,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  ShoppingBag,
  Store,
  Upload,
  UserRound,
  X,
} from "lucide-react";
import { api, ApiError, downloadMarketFile, type MarketListing, type MarketOrder } from "../../lib/api";
import { formatBytes } from "../../lib/device";
import { useStore } from "../../store";

type MarketView = "catalog" | "sell" | "mine" | "orders";

const GAME_OPTIONS = ["GTA V", "Roblox", "Standoff 2", "Minecraft", "CS2", "Dota 2", "Rust"];
const VIEWS: { id: MarketView; label: string; icon: typeof Store }[] = [
  { id: "catalog", label: "Витрина", icon: Store },
  { id: "sell", label: "Продать кфг", icon: Upload },
  { id: "mine", label: "Мои публикации", icon: PackageOpen },
  { id: "orders", label: "Заказы", icon: ShoppingBag },
];

const STATUS_LABELS: Record<string, string> = {
  pending: "На проверке",
  approved: "Одобрен",
  rejected: "Отклонён",
  hidden: "Скрыт",
  requested: "Запрос отправлен",
  paid: "Оплачен",
  cancelled: "Отменён",
};

function money(value: number) {
  return value === 0 ? "Бесплатно" : value.toLocaleString("ru-RU") + " ₽";
}

function shortDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("ru-RU", { day: "2-digit", month: "short" });
}

function StatusPill({ status }: { status: string }) {
  return <span className={"market-status is-" + status}>{STATUS_LABELS[status] || status}</span>;
}

function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="market-empty">
      <PackageOpen size={28} />
      <strong>{title}</strong>
      <p>{text}</p>
      {action}
    </div>
  );
}

export function LauncherMarket() {
  const { user, openAuth, toast } = useStore();
  const [view, setView] = useState<MarketView>("catalog");
  const [listings, setListings] = useState<MarketListing[]>([]);
  const [mine, setMine] = useState<MarketListing[]>([]);
  const [orders, setOrders] = useState<{ purchases: MarketOrder[]; sales: MarketOrder[] }>({ purchases: [], sales: [] });
  const [game, setGame] = useState("");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [buying, setBuying] = useState<MarketListing | null>(null);
  const [buyMessage, setBuyMessage] = useState("");
  const [showRules, setShowRules] = useState(false);
  const [form, setForm] = useState({ title: "", game: "GTA V", priceRub: "0", version: "1.0", contact: "", summary: "", description: "" });
  const [file, setFile] = useState<File | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [formBusy, setFormBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadCatalog = useCallback(async () => {
    const result = await api.market({ game: game || undefined, q: query.trim() || undefined });
    setListings(result.listings);
  }, [game, query]);

  const loadPrivate = useCallback(async () => {
    if (!user) { setMine([]); setOrders({ purchases: [], sales: [] }); return; }
    const [own, allOrders] = await Promise.all([api.marketMine(), api.marketOrders()]);
    setMine(own.listings);
    setOrders(allOrders);
  }, [user]);

  const refresh = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError("");
    try {
      await Promise.all([loadCatalog(), loadPrivate()]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Не удалось загрузить маркет");
    } finally {
      setLoading(false);
    }
  }, [loadCatalog, loadPrivate]);

  useEffect(() => { void refresh(); }, [refresh]);

  useEffect(() => {
    if (view === "catalog" || !user) return;
    void loadPrivate().catch((caught) => setError(caught instanceof Error ? caught.message : "Не удалось загрузить данные"));
  }, [view, user, loadPrivate]);



  async function download(item: Pick<MarketListing, "id" | "fileName">) {
    setBusy("download:" + item.id);
    try {
      const result = await downloadMarketFile(item.id, item.fileName);
      if (result === "saved" && user) {
        toast("Конфиг сохранён. Файл можно открыть в проводнике", "success");
        void loadCatalog().catch(() => undefined);
      }
    } catch (caught) {
      toast(caught instanceof Error ? caught.message : "Не удалось скачать файл", "info");
    } finally {
      setBusy("");
    }
  }

  function openBuy(item: MarketListing) {
    if (!user) { openAuth("login"); return; }
    setBuying(item);
    setBuyMessage("");
  }

  async function sendOrder() {
    if (!buying) return;
    setBusy("order");
    try {
      await api.marketRequestOrder(buying.id, buyMessage);
      toast("Запрос отправлен продавцу. Оплата — напрямую автору после согласования", "success");
      setBuying(null);
      await refresh(true);
    } catch (caught) {
      toast(caught instanceof Error ? caught.message : "Не удалось отправить запрос", "info");
    } finally {
      setBusy("");
    }
  }

  async function updateOrder(order: MarketOrder, status: "paid" | "cancelled") {
    if (status === "paid" && !window.confirm("Подтвердить, что оплата от покупателя действительно получена? После этого он сможет скачать файл.")) return;
    setBusy("order:" + order.id);
    try {
      await api.marketUpdateOrder(order.id, status);
      toast(status === "paid" ? "Оплата подтверждена, покупатель получил доступ" : "Заказ отменён", "success");
      await loadPrivate();
    } catch (caught) {
      toast(caught instanceof Error ? caught.message : "Не удалось обновить заказ", "info");
    } finally {
      setBusy("");
    }
  }

  async function withdraw(item: MarketListing) {
    if (!window.confirm("Удалить публикацию? Файл и заявка будут удалены.")) return;
    setBusy("withdraw:" + item.id);
    try {
      await api.marketWithdraw(item.id);
      toast("Публикация удалена", "success");
      await loadPrivate();
    } catch (caught) {
      toast(caught instanceof Error ? caught.message : "Не удалось удалить публикацию", "info");
    } finally {
      setBusy("");
    }
  }

  async function copyContact(contact: string) {
    try {
      await navigator.clipboard.writeText(contact);
      toast("Контакт скопирован", "success");
    } catch {
      toast("Не удалось скопировать контакт", "info");
    }
  }

  async function submitListing(event: FormEvent) {
    event.preventDefault();
    if (!user) { openAuth("login"); return; }
    const fields: Record<string, string> = {};
    if (form.title.trim().length < 4) fields.title = "Минимум 4 символа";
    if (form.summary.trim().length < 12) fields.summary = "Расскажите о конфиге подробнее";
    if (form.description.trim().length < 30) fields.description = "Минимум 30 символов";
    if (form.contact.trim().length < 3) fields.contact = "Укажите способ связи";
    if (!file) fields.file = "Выберите файл конфига";
    if (Object.keys(fields).length) { setFormErrors(fields); return; }
    const body = new FormData();
    body.append("title", form.title.trim());
    body.append("game", form.game);
    body.append("priceRub", form.priceRub || "0");
    body.append("version", form.version.trim() || "1.0");
    body.append("contact", form.contact.trim());
    body.append("summary", form.summary.trim());
    body.append("description", form.description.trim());
    if (file) body.append("file", file);
    setFormBusy(true);
    setFormErrors({});
    try {
      await api.marketSubmit(body);
      toast("Заявка отправлена модератору. Публикация появится после проверки", "success");
      setForm({ title: "", game: form.game, priceRub: "0", version: "1.0", contact: "", summary: "", description: "" });
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      await loadPrivate();
      setView("mine");
    } catch (caught) {
      if (caught instanceof ApiError) setFormErrors(caught.fields);
      toast(caught instanceof Error ? caught.message : "Не удалось отправить заявку", "info");
    } finally {
      setFormBusy(false);
    }
  }

  function paidAction(item: MarketListing) {
    if (item.status !== "approved") return null;
    if (item.isOwner || item.priceRub === 0 || item.canDownload) {
      return (
        <button className="market-primary" onClick={() => void download(item)} disabled={busy === "download:" + item.id}>
          {busy === "download:" + item.id ? <Loader2 className="spin" size={15} /> : <Download size={15} />}
          {item.priceRub === 0 ? "Скачать" : "Скачать доступный файл"}
        </button>
      );
    }
    if (item.viewerOrderStatus === "paid") return <span className="market-note is-ok"><Check size={14} /> Оплата подтверждена — обновите витрину</span>;
    if (item.viewerOrderStatus === "requested") return <span className="market-note"><Clock3 size={14} /> Запрос у продавца</span>;
    return (
      <button className="market-primary" onClick={() => openBuy(item)}>
        <ShoppingBag size={15} /> Запросить покупку
      </button>
    );
  }

  return (
    <section className="market-shell">
      <header className="market-header">
        <div>
          <span className="market-kicker"><ShieldCheck size={13} /> Ручная модерация · синхрон с сайтом</span>
          <h1>Маркет конфигов</h1>
          <p>Только текстовые игровые кфг. Читы, DLL, инжекторы и обход античитов запрещены и не проходят проверку.</p>
        </div>
        <div className="market-header-actions">
          <button className="market-ghost" onClick={() => void refresh()} disabled={loading}><RefreshCw className={loading ? "spin" : ""} size={15} /> Обновить</button>
          <button className="market-ghost" onClick={() => setShowRules((value) => !value)}><AlertTriangle size={15} /> Правила</button>
        </div>
      </header>

      {showRules && (
        <div className="market-rules">
          <div><ShieldCheck size={17} /><strong>Что можно продавать</strong><span>Текстовые настройки графики, управления и геймплея для семи поддерживаемых игр.</span></div>
          <div><Ban size={17} /><strong>Что запрещено</strong><span>Читы, aimbot, wallhack, DLL/ASI, инжекторы, обход античитов и любые исполняемые файлы.</span></div>
          <div><UserRound size={17} /><strong>Оплата напрямую автору</strong><span>MODSTACK не проводит платежи и не удерживает комиссию. Покупатель и продавец договариваются сами.</span></div>
        </div>
      )}

      <nav className="market-tabs" aria-label="Разделы маркета">
        {VIEWS.map((item) => {
          const Icon = item.icon;
          return (
            <button key={item.id} className={view === item.id ? "is-active" : ""} onClick={() => setView(item.id)}>
              <Icon size={15} /> {item.label}
              {item.id === "orders" && orders.sales.some((order) => order.status === "requested") && <span className="market-dot" />}
            </button>
          );
        })}
      </nav>

      {error && <div className="market-alert"><AlertTriangle size={16} /> {error}</div>}

      {view === "catalog" && (
        <div className="market-catalog">
          <div className="market-toolbar">
            <label className="market-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Поиск по названию или автору" /></label>
            <select value={game} onChange={(event) => setGame(event.target.value)} aria-label="Игра">
              <option value="">Все игры</option>
              {GAME_OPTIONS.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
            <span className="market-sync"><BadgeCheck size={14} /> Общая витрина с сайтом</span>
          </div>
          {loading ? (
            <div className="market-loading"><Loader2 className="spin" size={20} /> Загружаем витрину…</div>
          ) : listings.length === 0 ? (
            <EmptyState title="Пока нет одобренных кфг" text="Станьте первым автором: загрузите конфиг, и модератор проверит его перед публикацией." action={<button className="market-primary" onClick={() => user ? setView("sell") : openAuth("login")}><Plus size={15} /> Предложить кфг</button>} />
          ) : (
            <div className="market-grid">
              {listings.map((item) => (
                <article className="market-card" key={item.id}>
                  <div className="market-card-top">
                    <span className="market-game">{item.game}</span>
                    <span className={"market-price " + (item.priceRub === 0 ? "is-free" : "")}>{money(item.priceRub)}</span>
                  </div>
                  <h3>{item.title}</h3>
                  <p>{item.summary}</p>
                  <div className="market-meta">
                    <span className="market-author"><span className="market-avatar" style={{ "--avatar": item.seller.avatarColor } as CSSProperties} /> {item.seller.username}</span>
                    <span><FileCode2 size={13} /> {item.version}</span>
                    <span><Download size={13} /> {item.downloads}</span>
                  </div>
                  <div className="market-contact"><span>Связь с автором</span><button onClick={() => void copyContact(item.contact)} title="Скопировать контакт">{item.contact} <Copy size={12} /></button></div>
                  <details className="market-details">
                    <summary>Описание и файл</summary>
                    <p>{item.description}</p>
                    <span>{item.fileName} · {formatBytes(item.fileSize)} · {shortDate(item.createdAt)}</span>
                  </details>
                  <div className="market-card-foot">
                    {paidAction(item)}
                    <button className="market-icon-link" onClick={() => void copyContact(item.contact)} aria-label="Скопировать контакт"><ArrowUpRight size={15} /></button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {view === "sell" && (
        <div className="market-sell-layout">
          <form className="market-form" onSubmit={(event) => void submitListing(event)}>
            <div className="market-form-head"><div><span className="market-kicker"><Upload size={13} /> Новая публикация</span><h2>Загрузить кфг</h2></div><StatusPill status="pending" /></div>
            {!user && <div className="market-alert"><UserRound size={16} /> Войдите в аккаунт, чтобы загрузить конфиг. <button type="button" onClick={() => openAuth("login")}>Войти</button></div>}
            <div className="market-form-grid">
              <label><span>Название</span><input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} maxLength={80} placeholder="Например, «Чистый FPS для CS2»" />{formErrors.title && <em>{formErrors.title}</em>}</label>
              <label><span>Игра</span><select value={form.game} onChange={(event) => setForm({ ...form, game: event.target.value })}>{GAME_OPTIONS.map((name) => <option key={name}>{name}</option>)}</select></label>
              <label><span>Цена, ₽ <small>0 — бесплатно</small></span><input type="number" min="0" max="50000" step="1" value={form.priceRub} onChange={(event) => setForm({ ...form, priceRub: event.target.value })} />{formErrors.priceRub && <em>{formErrors.priceRub}</em>}</label>
              <label><span>Версия</span><input value={form.version} onChange={(event) => setForm({ ...form, version: event.target.value })} maxLength={20} placeholder="1.0" /></label>
              <label className="is-wide"><span>Контакт для покупателей</span><input value={form.contact} onChange={(event) => setForm({ ...form, contact: event.target.value })} maxLength={120} placeholder="Telegram @nick, Discord или email" />{formErrors.contact && <em>{formErrors.contact}</em>}</label>
              <label className="is-wide"><span>Короткое описание</span><input value={form.summary} onChange={(event) => setForm({ ...form, summary: event.target.value })} maxLength={200} placeholder="Что настраивает конфиг и для какого железа" />{formErrors.summary && <em>{formErrors.summary}</em>}</label>
              <label className="is-wide"><span>Подробное описание</span><textarea rows={5} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} maxLength={2600} placeholder="Что внутри, как установить, с чем совместим. Не указывайте читы и обход античитов." />{formErrors.description && <em>{formErrors.description}</em>}</label>
            </div>
            <label className="market-drop">
              <input ref={fileRef} type="file" accept=".cfg,.ini,.toml,.json,.txt" onChange={(event) => setFile(event.target.files?.[0] || null)} />
              <Upload size={22} />
              <strong>{file ? file.name : "Выберите текстовый конфиг"}</strong>
              <span>{file ? formatBytes(file.size) : ".cfg, .ini, .toml, .json или .txt · до 2 МБ"}</span>
            </label>
            {formErrors.file && <div className="market-field-error">{formErrors.file}</div>}
            <div className="market-submit-row">
              <p><ShieldCheck size={14} /> Файл проверяет человек. Публикация появится только после одобрения. Исполняемые файлы отклоняются автоматически.</p>
              <button className="market-primary" disabled={formBusy || !user}>{formBusy ? <Loader2 className="spin" size={15} /> : <Send size={15} />} Отправить на модерацию</button>
            </div>
          </form>
          <aside className="market-side">
            <h3>Как это работает</h3>
            <ol>
              <li><span>1</span><div><strong>Загрузка</strong><p>Текстовый кфг до 2 МБ и контакт для покупателей.</p></div></li>
              <li><span>2</span><div><strong>Проверка</strong><p>Модератор читает описание и файл, отклоняет читы и бинарники.</p></div></li>
              <li><span>3</span><div><strong>Публикация</strong><p>Одобренный кфг появляется здесь и на сайте.</p></div></li>
              <li><span>4</span><div><strong>Сделка</strong><p>Покупатель отправляет запрос, платит напрямую вам. Вы подтверждаете оплату в «Заказах».</p></div></li>
            </ol>
            <div className="market-side-warn"><AlertTriangle size={16} /><p>MODSTACK не гарантирует сделку и не возвращает деньги. Не передавайте доступ к аккаунтам и не отправляйте файлы вне маркета.</p></div>
          </aside>
        </div>
      )}

      {view === "mine" && (
        <div className="market-section">
          <div className="market-section-head"><div><span className="market-kicker"><PackageOpen size={13} /> Автор</span><h2>Мои публикации</h2></div>{user && <button className="market-primary" onClick={() => setView("sell")}><Plus size={15} /> Добавить кфг</button>}</div>
          {!user ? <EmptyState title="Нужен аккаунт" text="Войдите, чтобы загружать конфиги и видеть решение модератора." action={<button className="market-primary" onClick={() => openAuth("login")}>Войти</button>} /> : mine.length === 0 ? <EmptyState title="Публикаций пока нет" text="Загрузите первый конфиг — после проверки он появится в общей витрине." action={<button className="market-primary" onClick={() => setView("sell")}><Upload size={15} /> Загрузить кфг</button>} /> : (
            <div className="market-mine-list">
              {mine.map((item) => (
                <article className="market-mine-row" key={item.id}>
                  <div className="market-mine-main">
                    <div className="market-mine-title"><h3>{item.title}</h3><StatusPill status={item.status} /></div>
                    <p>{item.game} · {money(item.priceRub)} · {item.fileName} · {formatBytes(item.fileSize)}</p>
                    {item.moderatorNote && <div className={"market-modnote " + (item.status === "rejected" || item.status === "hidden" ? "is-bad" : "")}><strong>Модератор:</strong> {item.moderatorNote}</div>}
                    <div className="market-mine-stats"><span><ShoppingBag size={13} /> Заказов: {item.orders || 0}</span><span><Clock3 size={13} /> Новых: {item.requested || 0}</span><span><Check size={13} /> Оплачено: {item.paid || 0}</span></div>
                  </div>
                  <div className="market-mine-actions">
                    {item.status === "approved" && <button className="market-ghost" onClick={() => void download(item)}><Download size={14} /> Файл</button>}
                    {["pending", "rejected"].includes(item.status) && <button className="market-ghost is-danger" onClick={() => void withdraw(item)} disabled={busy === "withdraw:" + item.id}><X size={14} /> Удалить</button>}
                    {(item.requested || 0) > 0 && <button className="market-primary" onClick={() => setView("orders")}>Заказы <ArrowUpRight size={14} /></button>}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {view === "orders" && (
        <div className="market-orders-layout">
          <section className="market-section">
            <div className="market-section-head"><div><span className="market-kicker"><ShoppingBag size={13} /> Покупатель</span><h2>Мои покупки</h2></div></div>
            {!user ? <EmptyState title="Нужен аккаунт" text="Войдите, чтобы видеть запросы и покупки." action={<button className="market-primary" onClick={() => openAuth("login")}>Войти</button>} /> : orders.purchases.length === 0 ? <EmptyState title="Покупок пока нет" text="Найдите платный кфг в витрине и отправьте запрос автору." /> : (
              <div className="market-order-list">
                {orders.purchases.map((order) => (
                  <article className="market-order-row" key={order.id}>
                    <div><div className="market-mine-title"><h3>{order.listing.title}</h3><StatusPill status={order.status} /></div><p>{order.listing.game} · {money(order.priceRub)} · автор {order.listing.seller?.username || "—"}</p><span className="market-order-date">{shortDate(order.createdAt)}</span></div>
                    <div className="market-order-actions">
                      {order.status === "paid" && order.listing.status === "approved" && <button className="market-primary" onClick={() => void download({ id: order.listing.id, fileName: order.listing.fileName })}><Download size={14} /> Скачать</button>}
                      {order.status === "requested" && <button className="market-ghost is-danger" onClick={() => void updateOrder(order, "cancelled")} disabled={busy === "order:" + order.id}>Отменить</button>}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
          <section className="market-section">
            <div className="market-section-head"><div><span className="market-kicker"><UserRound size={13} /> Продавец</span><h2>Заказы на мои кфг</h2></div></div>
            {!user ? <EmptyState title="Нужен аккаунт" text="Войдите, чтобы принимать заказы." action={<button className="market-primary" onClick={() => openAuth("login")}>Войти</button>} /> : orders.sales.length === 0 ? <EmptyState title="Заказов пока нет" text="Когда покупатель отправит запрос, он появится здесь. Оплату подтверждаете вы — только после реального получения денег." /> : (
              <div className="market-order-list">
                {orders.sales.map((order) => (
                  <article className="market-order-row" key={order.id}>
                    <div>
                      <div className="market-mine-title"><h3>{order.listing.title}</h3><StatusPill status={order.status} /></div>
                      <p>{order.listing.game} · {money(order.priceRub)} · покупатель <strong>{order.buyer?.username}</strong> ({order.buyer?.email})</p>
                      {order.message && <div className="market-buyer-message">«{order.message}»</div>}
                      <span className="market-order-date">{shortDate(order.createdAt)}</span>
                    </div>
                    <div className="market-order-actions">
                      {order.status === "requested" && <><button className="market-primary" onClick={() => void updateOrder(order, "paid")} disabled={busy === "order:" + order.id}><Check size={14} /> Оплата получена</button><button className="market-ghost is-danger" onClick={() => void updateOrder(order, "cancelled")} disabled={busy === "order:" + order.id}>Отклонить</button></>}
                      {order.status === "paid" && <button className="market-ghost" onClick={() => void updateOrder(order, "cancelled")} disabled={busy === "order:" + order.id}>Отменить доступ</button>}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {buying && (
        <div className="market-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setBuying(null); }}>
          <div className="market-modal" role="dialog" aria-modal="true" aria-labelledby="market-buy-title">
            <button className="market-modal-close" onClick={() => setBuying(null)} aria-label="Закрыть"><X size={17} /></button>
            <span className="market-kicker"><ShoppingBag size={13} /> Запрос продавцу</span>
            <h2 id="market-buy-title">{buying.title}</h2>
            <p>{buying.summary}</p>
            <div className="market-buy-summary"><span>Игра</span><strong>{buying.game}</strong><span>Цена</span><strong>{money(buying.priceRub)}</strong><span>Контакт автора</span><button onClick={() => void copyContact(buying.contact)}>{buying.contact} <Copy size={12} /></button></div>
            <label className="market-modal-message"><span>Сообщение автору <small>необязательно</small></span><textarea rows={3} maxLength={400} value={buyMessage} onChange={(event) => setBuyMessage(event.target.value)} placeholder="Как с вами связаться и какой конфиг нужен" /></label>
            <div className="market-modal-warn"><AlertTriangle size={16} /><p>Сначала свяжитесь с автором и договоритесь об оплате. MODSTACK не принимает деньги. После подтверждения оплаты продавец откроет скачивание.</p></div>
            <button className="market-primary is-wide" onClick={() => void sendOrder()} disabled={busy === "order"}>{busy === "order" ? <Loader2 className="spin" size={15} /> : <Send size={15} />} Отправить запрос</button>
          </div>
        </div>
      )}
    </section>
  );
}
