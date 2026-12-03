import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, FileText, Loader2, Pencil, Plus, RefreshCw, Search, Trash2 } from "lucide-react";
import { api, ApiError, fileUrl, type AdminEntity, type AdminFile, type AdminItem } from "../../lib/api";
import { EntityModal } from "./EntityModal";

function itemTitle(item: AdminItem) {
  return String(item.title || item.name || item.id);
}

function itemMeta(item: AdminItem) {
  return String(item.game || item.category || item.network || item.summary || item.tagline || "");
}

export function EntityManager({
  entity,
  files,
  onMutated,
  onUpload,
  toast,
}: {
  entity: AdminEntity;
  files: AdminFile[];
  onMutated: () => void;
  onUpload: (file: File) => Promise<AdminFile>;
  toast: (message: string, tone?: "success" | "info") => void;
}) {
  const [items, setItems] = useState<AdminItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<AdminItem | null>(null);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await api.adminList(entity.key);
      setItems(response.items);
    } catch (loadError) {
      setError(loadError instanceof ApiError ? loadError.message : "Не удалось загрузить записи");
    } finally {
      setLoading(false);
    }
  }, [entity.key]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { setQuery(""); }, [entity.key]);

  const filtered = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return items;
    return items.filter((item) => Object.values(item).some((value) => String(value ?? "").toLowerCase().includes(search)));
  }, [items, query]);

  const remove = async (item: AdminItem) => {
    if (!window.confirm(`Удалить «${itemTitle(item)}»? Это действие нельзя отменить.`)) return;
    try {
      await api.adminDelete(entity.key, String(item.id));
      setItems((current) => current.filter((row) => row.id !== item.id));
      toast(`${entity.label}: запись удалена`, "info");
      onMutated();
    } catch (deleteError) {
      toast(deleteError instanceof ApiError ? deleteError.message : "Не удалось удалить запись", "info");
    }
  };

  const onSaved = (saved: AdminItem) => {
    setItems((current) => current.some((item) => item.id === saved.id)
      ? current.map((item) => item.id === saved.id ? saved : item)
      : [saved, ...current]);
    setOpen(false);
    setEditing(null);
    toast(editing ? "Запись обновлена" : "Запись создана");
    onMutated();
  };

  return (
    <div className="admin-panel">
      <div className="admin-panel-head">
        <div>
          <span className="mini-eyebrow">КОНТЕНТ · {entity.label.toUpperCase()}</span>
          <h2>{entity.label}</h2>
          <p>Названия, описания, порядок и файлы — всё меняется без пересборки сайта.</p>
        </div>
        <button className="button button-lime" onClick={() => { setEditing(null); setOpen(true); }}>
          <Plus size={16} /> Добавить {entity.singular}
        </button>
      </div>

      <div className="admin-toolbar">
        <label className="admin-search">
          <Search size={15} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Поиск: ${entity.label.toLowerCase()}`} />
        </label>
        <span className="admin-count">{filtered.length} из {items.length}</span>
        <button className="icon-button" onClick={() => void load()} aria-label="Обновить"><RefreshCw size={15} className={loading ? "spin" : ""} /></button>
      </div>

      {error && <div className="admin-form-error">{error}</div>}

      {loading ? (
        <div className="admin-loading"><Loader2 size={22} className="spin" /> Загружаем {entity.label.toLowerCase()}…</div>
      ) : filtered.length === 0 ? (
        <div className="admin-empty">
          <FileText size={26} />
          <h3>{query ? "Ничего не найдено" : `Пока нет записей в «${entity.label}»`}</h3>
          <p>{query ? "Попробуйте другой запрос." : "Добавьте первую запись — она сразу появится в каталоге."}</p>
          {!query && <button className="button button-lime" onClick={() => { setEditing(null); setOpen(true); }}><Plus size={15} /> Добавить</button>}
        </div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Название</th>
                <th>Версия</th>
                <th>Статус</th>
                <th>Файл</th>
                <th>Порядок</th>
                <th className="is-actions">Действия</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={String(item.id)}>
                  <td>
                    <div className="admin-item-main">
                      <span className="admin-item-accent" style={{ background: item.accent || item.tone || "#c9ff45" }} />
                      <div>
                        <strong>{itemTitle(item)}</strong>
                        <span>{itemMeta(item)} <em>· {String(item.id)}</em></span>
                      </div>
                    </div>
                  </td>
                  <td className="admin-mono">{item.version || "—"}</td>
                  <td><span className={`admin-status ${item.status === "active" ? "is-active" : "is-draft"}`}>{item.status === "active" ? "Опубликовано" : "Черновик"}</span></td>
                  <td>{item.fileId ? <a className="admin-file-link" href={fileUrl("/api/files/" + item.fileId)} download><Download size={13} /> файл</a> : <span className="admin-muted">—</span>}</td>
                  <td className="admin-mono">{item.sortOrder ?? 0}</td>
                  <td className="is-actions">
                    <div className="admin-row-actions">
                      <button onClick={() => { setEditing(item); setOpen(true); }} aria-label="Редактировать"><Pencil size={14} /></button>
                      <button className="is-danger" onClick={() => void remove(item)} aria-label="Удалить"><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {open && (
        <EntityModal
          key={editing?.id || "new"}
          entity={entity}
          item={editing}
          files={files}
          onClose={() => { setOpen(false); setEditing(null); }}
          onSaved={onSaved}
          onUpload={onUpload}
        />
      )}
    </div>
  );
}
