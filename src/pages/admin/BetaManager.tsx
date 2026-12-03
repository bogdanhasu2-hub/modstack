import { useCallback, useEffect, useState } from "react";
import { Check, FlaskConical, Loader2, RefreshCw, Search, Trash2 } from "lucide-react";
import { api, ApiError, type BetaApplication, type BetaStatus } from "../../lib/api";
import { formatDate } from "../../lib/format";

const STATUS_LABELS: Record<BetaStatus, string> = {
  new: "Новая",
  review: "На рассмотрении",
  invited: "Приглашена",
  declined: "Отклонена",
};

const FILTERS: { value: "" | BetaStatus; label: string }[] = [
  { value: "", label: "Все статусы" },
  { value: "new", label: "Новые" },
  { value: "review", label: "На рассмотрении" },
  { value: "invited", label: "Приглашены" },
  { value: "declined", label: "Отклонены" },
];

export function BetaManager({ toast }: { toast: (message: string, tone?: "success" | "info") => void }) {
  const [apps, setApps] = useState<BetaApplication[]>([]);
  const [summary, setSummary] = useState<Record<string, number>>({});
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"" | BetaStatus>("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const load = useCallback(async (search = query, filter = status) => {
    setLoading(true);
    try {
      const response = await api.adminBeta(search, filter);
      setApps(response.applications);
      setSummary(response.summary);
      setDrafts(Object.fromEntries(response.applications.map((item) => [item.id, item.adminNote || ""])));
    } catch (error) {
      toast(error instanceof ApiError ? error.message : "Не удалось загрузить заявки", "info");
    } finally {
      setLoading(false);
    }
  }, [query, status, toast]);

  useEffect(() => { void load("", ""); }, []);

  const patch = async (application: BetaApplication, next: { status?: BetaStatus; adminNote?: string }, message: string) => {
    setBusy(application.id);
    try {
      const response = await api.adminUpdateBeta(application.id, next);
      setApps((current) => current.map((item) => item.id === application.id ? response.application : item));
      if (next.adminNote !== undefined) {
        setDrafts((current) => ({ ...current, [application.id]: response.application.adminNote || "" }));
      }
      toast(message);
      void load(query, status);
    } catch (error) {
      toast(error instanceof ApiError ? error.message : "Не удалось обновить заявку", "info");
    } finally {
      setBusy(null);
    }
  };

  const remove = async (application: BetaApplication) => {
    if (!window.confirm(`Удалить заявку ${application.email}? Это действие нельзя отменить.`)) return;
    setBusy(application.id);
    try {
      await api.adminDeleteBeta(application.id);
      setApps((current) => current.filter((item) => item.id !== application.id));
      toast("Заявка удалена");
      void load(query, status);
    } catch (error) {
      toast(error instanceof ApiError ? error.message : "Не удалось удалить заявку", "info");
    } finally {
      setBusy(null);
    }
  };

  const pending = (summary.new || 0) + (summary.review || 0);

  return (
    <div className="admin-panel">
      <div className="admin-panel-head">
        <div>
          <span className="mini-eyebrow">РУЧНАЯ ОЧЕРЕДЬ · БЕЗ ПИСЕМ</span>
          <h2>Бета-тест</h2>
          <p>Заявки с сайта и лаунчера. Связь с тестировщиками — вручную по указанному контакту.</p>
        </div>
        <div className="admin-user-stats">
          <span><FlaskConical size={13} /> {apps.length} в выборке</span>
          <span className="is-supporter"><Check size={13} /> {pending} ждут</span>
          <span>{summary.invited || 0} приглашены</span>
        </div>
      </div>

      <form className="admin-toolbar" onSubmit={(event) => { event.preventDefault(); void load(query, status); }}>
        <label className="admin-search">
          <Search size={15} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Email, контакт или конфигурация" />
        </label>
        <select className="admin-role-select" value={status} onChange={(event) => { const value = event.target.value as "" | BetaStatus; setStatus(value); void load(query, value); }}>
          {FILTERS.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}
        </select>
        <button className="button button-outline button-small" type="submit">Найти</button>
        <button type="button" className="icon-button" onClick={() => { setQuery(""); setStatus(""); void load("", ""); }} aria-label="Обновить">
          <RefreshCw size={15} className={loading ? "spin" : ""} />
        </button>
      </form>

      {loading ? (
        <div className="admin-loading"><Loader2 size={22} className="spin" /> Загружаем заявки…</div>
      ) : !apps.length ? (
        <div className="admin-empty"><FlaskConical size={22} /><strong>Заявок пока нет</strong><span>Новые заявки появятся здесь после отправки с сайта или из лаунчера.</span></div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table admin-beta-table">
            <thead><tr><th>Заявитель</th><th>Платформа / игры</th><th>ПК и цель</th><th>Статус</th><th>Заметка</th><th className="is-actions">Действия</th></tr></thead>
            <tbody>
              {apps.map((application) => (
                <tr key={application.id}>
                  <td>
                    <div className="admin-beta-person">
                      <strong>{application.email}</strong>
                      <span>{application.contact || "контакт не указан"}</span>
                      <small>{formatDate(application.createdAt)} · {application.id}</small>
 <small>Согласие: {application.consentedAt ? formatDate(application.consentedAt) : "не зафиксировано"}</small>
                    </div>
                  </td>
                  <td>
                    <div className="admin-beta-meta">
                      <span>{application.platform}</span>
                      <div className="admin-beta-games">{application.games.map((game) => <em key={game}>{game}</em>)}</div>
                    </div>
                  </td>
                  <td>
                    <div className="admin-beta-specs">
                      <span>{application.specs || "ПК не указан"}</span>
                      <small title={application.message}>{application.message || "Без комментария"}</small>
                    </div>
                  </td>
                  <td>
                    <select
                      className={"admin-role-select is-beta-" + application.status}
                      value={application.status}
                      disabled={busy === application.id}
                      onChange={(event) => void patch(application, { status: event.target.value as BetaStatus }, "Статус заявки обновлён")}
                    >
                      {(Object.keys(STATUS_LABELS) as BetaStatus[]).map((value) => <option value={value} key={value}>{STATUS_LABELS[value]}</option>)}
                    </select>
                  </td>
                  <td>
                    <div className="admin-beta-note">
                      <input
                        value={drafts[application.id] ?? ""}
                        onChange={(event) => setDrafts((current) => ({ ...current, [application.id]: event.target.value }))}
                        placeholder="Комментарий админа"
                        maxLength={600}
                      />
                      <button
                        className="icon-button"
                        type="button"
                        disabled={busy === application.id}
                        onClick={() => void patch(application, { adminNote: drafts[application.id] || "" }, "Заметка сохранена")}
                        aria-label="Сохранить заметку"
                      >
                        <Check size={14} />
                      </button>
                    </div>
                  </td>
                  <td className="is-actions">
                    <button className="icon-button is-danger" type="button" disabled={busy === application.id} onClick={() => void remove(application)} aria-label="Удалить заявку">
                      {busy === application.id ? <Loader2 size={15} className="spin" /> : <Trash2 size={15} />}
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
