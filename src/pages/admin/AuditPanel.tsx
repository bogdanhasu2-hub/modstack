import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, RefreshCw, ScrollText, Search } from "lucide-react";
import { api, ApiError, type AdminLog } from "../../lib/api";
import { formatDate } from "../../lib/format";

const actionLabels: Record<string, string> = {
  create: "создал",
  update: "обновил",
  delete: "удалил",
  upload: "загрузил",
  login: "вход в аккаунт",
  register: "зарегистрировал аккаунт",
  "reset-password": "сбросил пароль",
  ban: "заблокировал",
};

const entityLabels: Record<string, string> = {
  packs: "сборку",
  mods: "мод",
  configs: "конфиг",
  injectors: "загрузчик",
  donations: "донат",
  user: "пользователя",
  file: "файл",
};

function describe(entry: AdminLog) {
  if (entry.action === "login") return "вход в аккаунт";
  return `${actionLabels[entry.action] || entry.action} ${entityLabels[entry.entity] || entry.entity}`;
}

export function AuditPanel() {
  const [entries, setEntries] = useState<AdminLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.adminAudit();
      setEntries(response.entries);
    } catch (loadError) {
      setError(loadError instanceof ApiError ? loadError.message : "Не удалось загрузить журнал");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return entries;
    return entries.filter((entry) => `${entry.actor} ${entry.action} ${entry.entity} ${entry.entity_id || ""}`.toLowerCase().includes(search));
  }, [entries, query]);

  return (
    <div className="admin-panel">
      <div className="admin-panel-head">
        <div>
          <span className="mini-eyebrow">БЕЗОПАСНОСТЬ · ЖУРНАЛ ДЕЙСТВИЙ</span>
          <h2>Аудит</h2>
          <p>Каждое изменение каталога, файла и пользователя записывается в базу.</p>
        </div>
        <button className="button button-outline button-small" onClick={() => void load()}>
          <RefreshCw size={14} className={loading ? "spin" : ""} /> Обновить
        </button>
      </div>

      <div className="admin-toolbar">
        <label className="admin-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Действие, пользователь или ID" /></label>
        <span className="admin-count">{filtered.length} записей</span>
      </div>

      {error && <div className="admin-form-error">{error}</div>}

      {loading ? (
        <div className="admin-loading"><Loader2 size={22} className="spin" /> Читаем журнал…</div>
      ) : filtered.length === 0 ? (
        <div className="admin-empty"><ScrollText size={26} /><h3>Записей нет</h3><p>Действия появятся здесь после первых изменений.</p></div>
      ) : (
        <div className="admin-audit-list">
          {filtered.map((entry, index) => (
            <div className="admin-audit-row" key={`${entry.created_at}-${index}`}>
              <span className={`admin-audit-dot is-${entry.action}`} />
              <div className="admin-audit-main">
                <strong>{entry.actor}</strong>
                <span>{describe(entry)} {entry.action !== "login" && entry.entity_id && <code>{entry.entity_id}</code>}</span>
              </div>
              <time>{formatDate(entry.created_at)}</time>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
