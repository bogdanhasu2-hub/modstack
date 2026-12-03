import { useCallback, useEffect, useState } from "react";
import { Check, Download, FileCode2, Loader2, RefreshCw, Search, ShieldAlert, ShoppingBag, Trash2 } from "lucide-react";
import { adminMarketFileUrl, api, ApiError, type MarketListing, type MarketStatus } from "../../lib/api";
import { formatDate } from "../../lib/format";

const STATUS_LABELS: Record<MarketStatus, string> = {
  pending: "На проверке",
  approved: "Одобрен",
  rejected: "Отклонён",
  hidden: "Скрыт",
};

const FILTERS: { value: "" | MarketStatus; label: string }[] = [
  { value: "", label: "Все статусы" },
  { value: "pending", label: "На проверке" },
  { value: "approved", label: "Одобрены" },
  { value: "rejected", label: "Отклонены" },
  { value: "hidden", label: "Скрыты" },
];

function money(value: number) {
  return value === 0 ? "Бесплатно" : value.toLocaleString("ru-RU") + " ₽";
}

function sizeLabel(bytes: number) {
  return bytes ? (bytes / 1024).toFixed(1) + " КБ" : "—";
}

export function MarketManager({ toast }: { toast: (message: string, tone?: "success" | "info") => void }) {
  const [listings, setListings] = useState<MarketListing[]>([]);
  const [summary, setSummary] = useState<Record<string, number>>({});
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"" | MarketStatus>("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const load = useCallback(async (search = query, filter = status) => {
    setLoading(true);
    try {
      const response = await api.adminMarket(search, filter);
      setListings(response.listings);
      setSummary(response.summary);
      setDrafts(Object.fromEntries(response.listings.map((item) => [item.id, item.moderatorNote || ""])));
    } catch (error) {
      toast(error instanceof ApiError ? error.message : "Не удалось загрузить маркет", "info");
    } finally {
      setLoading(false);
    }
  }, [query, status, toast]);

  useEffect(() => { void load("", ""); }, []);

  async function moderate(item: MarketListing, nextStatus: MarketStatus, note: string) {
    if (["rejected", "hidden"].includes(nextStatus) && !note.trim()) {
      toast("Для отклонения или скрытия укажите причину — её увидит автор", "info");
      return;
    }
    if (nextStatus === "hidden" && !window.confirm("Скрыть кфг с витрины? Новые покупатели не смогут его открыть, оплаченные заказы потеряют доступ.")) return;
    setBusy(item.id);
    try {
      const response = await api.adminUpdateMarket(item.id, { status: nextStatus, moderatorNote: note.trim() });
      setListings((current) => current.map((row) => row.id === item.id ? { ...row, ...response.listing } : row));
      toast("Статус публикации обновлён");
      void load(query, status);
    } catch (error) {
      toast(error instanceof ApiError ? error.message : "Не удалось обновить публикацию", "info");
    } finally {
      setBusy(null);
    }
  }

  async function saveNote(item: MarketListing) {
    const note = drafts[item.id] || "";
    if (["rejected", "hidden"].includes(item.status) && !note.trim()) {
      toast("Отклонённая или скрытая публикация должна иметь причину", "info");
      return;
    }
    setBusy(item.id);
    try {
      const response = await api.adminUpdateMarket(item.id, { status: item.status, moderatorNote: note.trim() });
      setListings((current) => current.map((row) => row.id === item.id ? { ...row, ...response.listing } : row));
      setDrafts((current) => ({ ...current, [item.id]: response.listing.moderatorNote || "" }));
      toast("Заметка сохранена");
    } catch (error) {
      toast(error instanceof ApiError ? error.message : "Не удалось сохранить заметку", "info");
    } finally {
      setBusy(null);
    }
  }

  async function remove(item: MarketListing) {
    if (!window.confirm("Удалить «" + item.title + "» вместе с заказами? Действие необратимо.")) return;
    setBusy(item.id);
    try {
      await api.adminDeleteMarket(item.id);
      setListings((current) => current.filter((row) => row.id !== item.id));
      toast("Публикация удалена");
      void load(query, status);
    } catch (error) {
      toast(error instanceof ApiError ? error.message : "Не удалось удалить публикацию", "info");
    } finally {
      setBusy(null);
    }
  }

  const pending = summary.pending || 0;

  return (
    <div className="admin-panel">
      <div className="admin-panel-head">
        <div>
          <span className="mini-eyebrow">РУЧНАЯ ПРОВЕРКА · ТОЛЬКО КОНФИГИ</span>
          <h2>Маркет кфг</h2>
          <p>Загруженные пользователями текстовые конфиги. Проверьте описание и скачайте файл перед одобрением. Читы, DLL и инжекторы запрещены.</p>
        </div>
        <div className="admin-user-stats">
          <span><ShoppingBag size={13} /> {listings.length} в выборке</span>
          <span className={pending ? "is-supporter" : ""}><ShieldAlert size={13} /> {pending} ждут</span>
          <span>{summary.approved || 0} одобрено</span>
        </div>
      </div>

      <form className="admin-toolbar" onSubmit={(event) => { event.preventDefault(); void load(query, status); }}>
        <label className="admin-search">
          <Search size={15} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Название, автор или email" />
        </label>
        <select className="admin-role-select" value={status} onChange={(event) => { const value = event.target.value as "" | MarketStatus; setStatus(value); void load(query, value); }}>
          {FILTERS.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}
        </select>
        <button className="button button-outline button-small" type="submit">Найти</button>
        <button type="button" className="icon-button" onClick={() => { setQuery(""); setStatus(""); void load("", ""); }} aria-label="Обновить">
          <RefreshCw size={15} className={loading ? "spin" : ""} />
        </button>
      </form>

      {loading ? (
        <div className="admin-loading"><Loader2 size={22} className="spin" /> Загружаем публикации…</div>
      ) : !listings.length ? (
        <div className="admin-empty"><FileCode2 size={22} /><strong>Публикаций пока нет</strong><span>Отправленные в лаунчере кфг появятся здесь для ручной проверки.</span></div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table admin-market-table">
            <thead><tr><th>Конфиг</th><th>Автор / файл</th><th>Цена и заказы</th><th>Статус</th><th>Причина / заметка</th><th className="is-actions">Действия</th></tr></thead>
            <tbody>
              {listings.map((item) => (
                <tr key={item.id}>
                  <td>
                    <div className="admin-beta-person">
                      <strong>{item.title}</strong>
                      <span>{item.game} · v{item.version}</span>
                      <small>{item.summary}</small>
                      <small title={item.description}>{item.description}</small>
                      <small>{formatDate(item.createdAt)} · {item.id}</small>
                    </div>
                  </td>
                  <td>
                    <div className="admin-beta-meta">
                      <span>@{item.seller.username} · {item.sellerEmail}</span>
                      <span>{item.contact}</span>
                      <a className="admin-market-file" href={adminMarketFileUrl(item.id)} target="_blank" rel="noreferrer"><FileCode2 size={13} /> {item.fileName} <Download size={12} /> <em>{sizeLabel(item.fileSize)}</em></a>
                    </div>
                  </td>
                  <td>
                    <div className="admin-beta-meta">
                      <strong>{money(item.priceRub)}</strong>
                      <span>{item.orders || 0} заказов · {item.paid || 0} оплачено</span>
                      <span>{item.downloads} скачиваний</span>
                    </div>
                  </td>
                  <td>
                    <select
                      className={"admin-role-select is-beta-" + item.status}
                      value={item.status}
                      disabled={busy === item.id}
                      onChange={(event) => void moderate(item, event.target.value as MarketStatus, drafts[item.id] || "")}
                    >
                      {(Object.keys(STATUS_LABELS) as MarketStatus[]).map((value) => <option value={value} key={value}>{STATUS_LABELS[value]}</option>)}
                    </select>
                  </td>
                  <td>
                    <div className="admin-beta-note">
                      <input
                        value={drafts[item.id] ?? ""}
                        onChange={(event) => setDrafts((current) => ({ ...current, [item.id]: event.target.value }))}
                        placeholder="Что исправить автору"
                        maxLength={800}
                      />
                      <button className="icon-button" type="button" disabled={busy === item.id} onClick={() => void saveNote(item)} aria-label="Сохранить заметку">
                        <Check size={14} />
                      </button>
                    </div>
                  </td>
                  <td className="is-actions">
                    <button className="icon-button is-danger" type="button" disabled={busy === item.id} onClick={() => void remove(item)} aria-label="Удалить публикацию">
                      {busy === item.id ? <Loader2 size={15} className="spin" /> : <Trash2 size={15} />}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
