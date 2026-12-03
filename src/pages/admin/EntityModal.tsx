import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, FileUp, Loader2, Save, Trash2, X } from "lucide-react";
import { api, ApiError, type AdminEntity, type AdminField, type AdminFile, type AdminItem } from "../../lib/api";
import { formatBytes } from "../../lib/format";

type Draft = Record<string, any>;

function makeDraft(entity: AdminEntity, item: AdminItem | null): Draft {
  const draft: Draft = {};
  for (const field of entity.fields) {
    const raw = item ? item[field.key] : field.default;
    if (field.type === "list" || field.type === "json") {
      const value = Array.isArray(raw) ? raw : [];
      draft[field.key] = field.type === "list" ? value.join("\n") : JSON.stringify(value, null, 2);
    } else if (field.type === "number") {
      draft[field.key] = typeof raw === "number" ? raw : Number(raw ?? field.default ?? 0);
    } else if (raw === null || raw === undefined) {
      draft[field.key] = field.type === "file" ? "" : field.default ?? "";
    } else {
      draft[field.key] = String(raw);
    }
  }
  return draft;
}

export function EntityModal({
  entity,
  item,
  files,
  onClose,
  onSaved,
  onUpload,
}: {
  entity: AdminEntity;
  item: AdminItem | null;
  files: AdminFile[];
  onClose: () => void;
  onSaved: (item: AdminItem) => void;
  onUpload: (file: File) => Promise<AdminFile>;
}) {
  const [draft, setDraft] = useState<Draft>(() => makeDraft(entity, item));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const uploadRef = useRef<HTMLInputElement>(null);

  const set = (key: string, value: unknown) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  };

  const uploadFile = async (file: File) => {
    if (file.size > 12 * 1024 * 1024) {
      setError("Файл больше 12 МБ");
      return;
    }
    setUploading(true);
    setError("");
    try {
      const response = await onUpload(file);
      set("fileId", response.id);
    } catch (uploadError) {
      setError(uploadError instanceof ApiError ? uploadError.message : "Не удалось загрузить файл");
    } finally {
      setUploading(false);
      if (uploadRef.current) uploadRef.current.value = "";
    }
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (saving) return;
    const payload: Record<string, unknown> = {};
    const nextErrors: Record<string, string> = {};
    for (const field of entity.fields) {
      const value = draft[field.key];
      if (field.type === "list") {
        payload[field.key] = String(value || "").split(/\n|,/).map((part) => part.trim()).filter(Boolean);
      } else if (field.type === "json") {
        try {
          const parsed = JSON.parse(String(value || "[]"));
          if (!Array.isArray(parsed)) nextErrors[field.key] = "Нужен JSON-массив";
          payload[field.key] = parsed;
        } catch {
          nextErrors[field.key] = "Некорректный JSON";
        }
      } else if (field.type === "number") {
        payload[field.key] = Number(value || 0);
      } else if (field.type === "file") {
        payload[field.key] = value || null;
      } else {
        payload[field.key] = value;
      }
    }
    if (Object.keys(nextErrors).length) {
      setErrors(nextErrors);
      return;
    }
    setSaving(true);
    setError("");
    try {
      const response = item?.id
        ? await api.adminUpdate(entity.key, String(item.id), payload)
        : await api.adminCreate(entity.key, payload);
      onSaved(response.item);
    } catch (saveError) {
      if (saveError instanceof ApiError) {
        setError(saveError.message);
        setErrors(saveError.fields || {});
      } else {
        setError("Не удалось сохранить запись");
      }
    } finally {
      setSaving(false);
    }
  };

  const renderField = (field: AdminField) => {
    const value = draft[field.key];
    const invalid = Boolean(errors[field.key]);
    const common = { id: `admin-field-${field.key}`, name: field.key, "aria-invalid": invalid };
    if (field.type === "textarea" || field.type === "list" || field.type === "json") {
      const rows = field.type === "json" ? 8 : field.type === "list" ? 4 : field.rows || 4;
      return (
        <textarea
          {...common}
          rows={rows}
          value={value}
          maxLength={field.max}
          placeholder={field.placeholder}
          onChange={(event) => set(field.key, event.target.value)}
          className={field.type === "json" ? "is-code" : ""}
        />
      );
    }
    if (field.type === "select") {
      return (
        <select {...common} value={value} onChange={(event) => set(field.key, event.target.value)}>
          {(field.options || []).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      );
    }
    if (field.type === "color") {
      return (
        <div className="admin-color-field">
          <input type="color" value={value || "#c9ff45"} onChange={(event) => set(field.key, event.target.value)} aria-label={field.label} />
          <input {...common} value={value} maxLength={7} onChange={(event) => set(field.key, event.target.value)} />
        </div>
      );
    }
    if (field.type === "number") {
      return (
        <input
          {...common}
          type="number"
          value={value}
          min={field.min}
          max={field.max}
          step={field.step || 1}
          onChange={(event) => set(field.key, event.target.value)}
        />
      );
    }
    if (field.type === "file") {
      const selected = files.find((file) => file.id === value);
      return (
        <div className="admin-file-field">
          <select {...common} value={value} onChange={(event) => set(field.key, event.target.value)}>
            <option value="">Без файла</option>
            {files.map((file) => <option key={file.id} value={file.id}>{file.name} · {formatBytes(file.size)}</option>)}
          </select>
          <button type="button" className="button button-outline button-small" onClick={() => uploadRef.current?.click()} disabled={uploading}>
            {uploading ? <Loader2 size={14} className="spin" /> : <FileUp size={14} />} Загрузить
          </button>
          <input
            ref={uploadRef}
            type="file"
            hidden
            onChange={(event) => { const file = event.target.files?.[0]; if (file) void uploadFile(file); }}
          />
          {selected && (
            <span className="admin-file-current">
              <Check size={12} /> {selected.name}
              <button type="button" onClick={() => set(field.key, "")} aria-label="Убрать файл"><Trash2 size={12} /></button>
            </span>
          )}
        </div>
      );
    }
    return (
      <input
        {...common}
        value={value}
        maxLength={field.max}
        placeholder={field.placeholder}
        onChange={(event) => set(field.key, event.target.value)}
      />
    );
  };

  return createPortal(
    <div className="admin-drawer-layer" role="dialog" aria-modal="true" aria-label={(item ? "Редактировать " : "Добавить ") + entity.singular}>
      <button className="overlay-backdrop" onClick={onClose} aria-label="Закрыть" />
      <form className="admin-drawer" onSubmit={save} noValidate>
        <header className="admin-drawer-head">
          <div>
            <span className="mini-eyebrow">{item ? "РЕДАКТИРОВАНИЕ" : "НОВАЯ ЗАПИСЬ"}</span>
            <h2>{item ? `Изменить ${entity.singular}` : `Добавить ${entity.singular}`}</h2>
            {item && <span className="admin-drawer-id">{String(item.id)}</span>}
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Закрыть"><X size={18} /></button>
        </header>
        <div className="admin-drawer-body">
          {error && <div className="admin-form-error" role="alert">{error}</div>}
          <div className="admin-form-grid">
            {entity.fields.map((field) => (
              <label
                key={field.key}
                className={`admin-form-field ${field.type === "textarea" || field.type === "list" || field.type === "json" || field.type === "file" ? "is-wide" : ""} ${errors[field.key] ? "has-error" : ""}`}
              >
                <span className="admin-form-label">{field.label}{field.required && <i> *</i>}{(field.type === "list" || field.type === "json") && <small>{field.type === "json" ? "JSON" : "список"}</small>}</span>
                {renderField(field)}
                {field.help && <small className="admin-form-help">{field.help}</small>}
                {errors[field.key] && <small className="admin-form-error-text">{errors[field.key]}</small>}
              </label>
            ))}
          </div>
        </div>
        <footer className="admin-drawer-foot">
          <span>Изменения сразу появятся на сайте и в лаунчере</span>
          <div>
            <button type="button" className="button button-ghost" onClick={onClose}>Отмена</button>
            <button type="submit" className="button button-lime" disabled={saving}>
              {saving ? <><Loader2 size={15} className="spin" /> Сохраняем…</> : <><Save size={15} /> Сохранить</>}
            </button>
          </div>
        </footer>
      </form>
    </div>,
    document.body,
  );
}
