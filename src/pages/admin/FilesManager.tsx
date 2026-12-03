import { useRef, useState } from "react";
import { Check, Copy, Download, FileArchive, FileText, Image as ImageIcon, Loader2, Pencil, RefreshCw, Trash2, UploadCloud, X } from "lucide-react";
import { api, ApiError, fileUrl, type AdminFile } from "../../lib/api";
import { formatBytes, formatDate } from "../../lib/format";

function fileIcon(mime: string) {
  if (mime.startsWith("image/")) return <ImageIcon size={18} />;
  if (mime.includes("zip") || mime.includes("rar") || mime.includes("7z")) return <FileArchive size={18} />;
  return <FileText size={18} />;
}

export function FilesManager({
  files,
  loading,
  refresh,
  onUpload,
  toast,
}: {
  files: AdminFile[];
  loading: boolean;
  refresh: () => Promise<void>;
  onUpload: (file: File) => Promise<AdminFile>;
  toast: (message: string, tone?: "success" | "info") => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [savingName, setSavingName] = useState(false);

  const upload = async (selected: FileList | File[]) => {
    const list = Array.from(selected);
    if (!list.length || uploading) return;
    const tooBig = list.find((file) => file.size > 12 * 1024 * 1024);
    if (tooBig) {
      toast(`${tooBig.name}: максимум 12 МБ`, "info");
      return;
    }
    setUploading(true);
    let uploaded = 0;
    try {
      for (const file of list) {
        await onUpload(file);
        uploaded += 1;
      }
      toast(uploaded === 1 ? "Файл загружен" : `Загружено файлов: ${uploaded}`);
      await refresh();
    } catch (error) {
      toast(error instanceof ApiError ? error.message : "Не удалось загрузить файл", "info");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const copy = async (file: AdminFile) => {
    try {
      const url = fileUrl(file.url);
      await navigator.clipboard.writeText(url.startsWith("http") ? url : new URL(url, window.location.origin).href);
      toast("Ссылка на файл скопирована");
    } catch {
      toast("Не удалось скопировать ссылку", "info");
    }
  };

  const rename = async (file: AdminFile) => {
    const name = editing?.name.trim();
    if (!name || savingName) return;
    if (name === file.name) { setEditing(null); return; }
    setSavingName(true);
    try {
      await api.adminRenameFile(file.id, name);
      setEditing(null);
      await refresh();
      toast("Название файла обновлено");
    } catch (error) {
      toast(error instanceof ApiError ? error.message : "Не удалось переименовать файл", "info");
    } finally {
      setSavingName(false);
    }
  };

  const remove = async (file: AdminFile) => {
    if (!window.confirm(`Удалить файл «${file.name}»? Он открепится от всех записей.`)) return;
    try {
      await api.adminDeleteFile(file.id);
      toast("Файл удалён", "info");
      await refresh();
    } catch (error) {
      toast(error instanceof ApiError ? error.message : "Не удалось удалить файл", "info");
    }
  };

  const total = files.reduce((sum, file) => sum + Number(file.size || 0), 0);

  return (
    <div className="admin-panel">
      <div className="admin-panel-head">
        <div>
          <span className="mini-eyebrow">ХРАНИЛИЩЕ · TURSO BLOBS</span>
          <h2>Файлы</h2>
          <p>Загружайте архивы, конфиги и изображения. Лимит одного файла — 12 МБ.</p>
        </div>
        <span className="admin-storage-pill">{files.length} файлов · {formatBytes(total)}</span>
      </div>

      <div
        className={`admin-dropzone ${dragging ? "is-dragging" : ""} ${uploading ? "is-uploading" : ""}`}
        onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => { event.preventDefault(); setDragging(false); void upload(event.dataTransfer.files); }}
        onClick={() => !uploading && inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") inputRef.current?.click(); }}
      >
        <span className="admin-dropzone-icon">{uploading ? <Loader2 size={26} className="spin" /> : <UploadCloud size={26} />}</span>
        <strong>{uploading ? "Загружаем в базу…" : "Перетащите файл или нажмите"}</strong>
        <span>ZIP, CFG, ASI, PNG · до 12 МБ · хранится в Turso</span>
        <input ref={inputRef} type="file" hidden multiple onChange={(event) => { if (event.target.files) void upload(event.target.files); }} />
      </div>

      <div className="admin-toolbar">
        <span className="admin-count">Всего: {files.length}</span>
        <button className="button button-outline button-small" onClick={() => void refresh()} disabled={loading}>
          <RefreshCw size={14} className={loading ? "spin" : ""} /> Обновить
        </button>
      </div>

      {loading ? (
        <div className="admin-loading"><Loader2 size={22} className="spin" /> Читаем файлы…</div>
      ) : files.length === 0 ? (
        <div className="admin-empty"><FileText size={26} /><h3>Файлов пока нет</h3><p>Загрузите первый архив или конфиг.</p></div>
      ) : (
        <div className="admin-file-list">
          {files.map((file) => (
            <div className="admin-file-row" key={file.id}>
              <span className="admin-file-icon">{fileIcon(file.mime)}</span>
              <div className="admin-file-main">
                {editing?.id === file.id ? (
                  <div className="admin-file-rename">
                    <input
                      autoFocus
                      value={editing.name}
                      maxLength={180}
                      onChange={(event) => setEditing({ id: file.id, name: event.target.value })}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") { event.preventDefault(); void rename(file); }
                        if (event.key === "Escape") setEditing(null);
                      }}
                      aria-label="Новое название файла"
                    />
                    <button className="icon-button" onClick={() => void rename(file)} disabled={savingName} aria-label="Сохранить название">
                      {savingName ? <Loader2 size={15} className="spin" /> : <Check size={15} />}
                    </button>
                    <button className="icon-button" onClick={() => setEditing(null)} aria-label="Отменить переименование"><X size={15} /></button>
                  </div>
                ) : (
                  <strong>{file.name}</strong>
                )}
                <span>{formatBytes(file.size)} · {file.mime} · {formatDate(file.createdAt || file.created_at)}</span>
                <code>{file.id}</code>
              </div>
              <div className="admin-file-actions">
                <button className="icon-button" onClick={() => setEditing({ id: file.id, name: file.name })} aria-label="Переименовать"><Pencil size={15} /></button>
                <a href={fileUrl(file.url)} download className="icon-button" aria-label="Скачать"><Download size={15} /></a>
                <button className="icon-button" onClick={() => void copy(file)} aria-label="Скопировать ссылку"><Copy size={15} /></button>
                <button className="icon-button is-danger" onClick={() => void remove(file)} aria-label="Удалить"><Trash2 size={15} /></button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
