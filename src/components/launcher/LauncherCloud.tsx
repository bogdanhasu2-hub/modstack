import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import {
  Archive,
  Check,
  CloudUpload,
  Download,
  FileCode2,
  FolderOpen,
  Loader2,
  RefreshCw,
  Store,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { api, downloadCloudFile, fileUrl, type CloudFile, type CloudQuota } from "../../lib/api";
import { useStore } from "../../store";
import { formatBytes } from "../../lib/device";
import { plural } from "../../lib/plural";

const desktop = typeof window !== "undefined" && window.location.protocol === "file:";
const STORAGE_KEY = "modstack-cloud-folder";
const AUTO_KEY = "modstack-cloud-auto";
const GAMES = ["GTA V", "Roblox", "Standoff 2", "Minecraft", "CS2", "Dota 2", "Rust"];

function kindOf(name: string): "mod" | "config" {
  return /\.(zip|rar|7z|pak|rpf|oiv)$/i.test(name) ? "mod" : "config";
}

function fileFromBase64(name: string, data: string) {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return new File([bytes], name);
}

export function LauncherCloud({ openTab }: { openTab: (tab: "market") => void }) {
  const { toast } = useStore();
  const [files, setFiles] = useState<CloudFile[]>([]);
  const [quota, setQuota] = useState<CloudQuota>({ used: 0, limit: 1, files: 0, maxFile: 20 * 1024 * 1024 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [game, setGame] = useState("GTA V");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState("");
  const [folder, setFolder] = useState(() => (typeof localStorage !== "undefined" ? localStorage.getItem(STORAGE_KEY) || "" : ""));
  const [autoSync, setAutoSync] = useState(() => (typeof localStorage !== "undefined" ? localStorage.getItem(AUTO_KEY) !== "0" : true));
  const [lastSync, setLastSync] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const running = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const data = await api.cloud();
      setFiles(data.files);
      setQuota(data.quota);
      setError("");
      return data.files;
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Облако недоступно");
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (!desktop || folder || !window.modstack?.defaultCloudFolder) return;
    let alive = true;
    void window.modstack.defaultCloudFolder().then((path) => {
      if (!alive || !path) return;
      setFolder(path);
      localStorage.setItem(STORAGE_KEY, path);
    }).catch(() => {});
    return () => { alive = false; };
  }, [folder]);

  const upload = useCallback(async (file: File, sourcePath = "", kindOverride?: "mod" | "config") => {
    const kind = kindOverride || kindOf(file.name);
    const formNote = note.trim();
    const result = await api.cloudUpload(file, { game, kind, note: formNote, sourcePath });
    return result;
  }, [game, note]);

  const uploadMany = useCallback(async (items: File[]) => {
    if (!items.length || running.current) return;
    running.current = true;
    let added = 0;
    let duplicates = 0;
    try {
      for (let index = 0; index < items.length; index += 1) {
        const item = items[index];
        setBusy(`Загрузка ${index + 1} / ${items.length}: ${item.name}`);
        try {
          const result = await upload(item);
          if (result.duplicate) duplicates += 1;
          else added += 1;
        } catch (issue) {
          toast(issue instanceof Error ? issue.message : "Не удалось загрузить " + item.name);
        }
      }
      await load();
      if (added) toast(`${added} ${plural(added, ["файл", "файла", "файлов"])} в облаке`);
      if (duplicates) toast(`${duplicates} уже были в облаке`, "info");
    } finally {
      running.current = false;
      setBusy("");
    }
  }, [load, toast, upload]);

  const syncFolder = useCallback(async (silent = false) => {
    if (!desktop || !window.modstack || !folder || running.current) return;
    running.current = true;
    try {
      if (!silent) setBusy("Сканируем папку…");
      const scan = await window.modstack.scanCloudFolder(folder);
      const known = new Set((await load()).map((item) => item.sha256));
      const pending = scan.files.filter((item) => !known.has(item.sha256));
      if (!pending.length) {
        setLastSync(new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }));
        if (!silent) toast("Папка синхронизирована: новых файлов нет", "info");
        return;
      }
      let added = 0;
      for (let index = 0; index < pending.length; index += 1) {
        const item = pending[index];
        setBusy(`Отправка ${index + 1} / ${pending.length}: ${item.name}`);
        try {
          const read = await window.modstack.readCloudFile(item.path);
          const result = await upload(fileFromBase64(read.name, read.data), item.relative, item.kind);
          if (!result.duplicate) added += 1;
        } catch (issue) {
          toast(issue instanceof Error ? issue.message : "Пропущен " + item.name);
        }
      }
      await load();
      setLastSync(new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }));
      if (added) toast(`Из папки в облако: ${added} ${plural(added, ["файл", "файла", "файлов"])}`);
      else if (!silent) toast("Новые файлы уже есть в облаке", "info");
    } catch (issue) {
      if (!silent) toast(issue instanceof Error ? issue.message : "Не удалось прочитать папку");
    } finally {
      running.current = false;
      setBusy("");
    }
  }, [folder, load, toast, upload]);

  useEffect(() => {
    if (!desktop || !folder || !autoSync) return;
    void syncFolder(true);
    const timer = window.setInterval(() => { void syncFolder(true); }, 20000);
    const onFocus = () => { void syncFolder(true); };
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [autoSync, folder, syncFolder]);

  useEffect(() => {
    if (!desktop || !folder || !autoSync || !window.modstack?.watchCloudFolder) return;
    void window.modstack.watchCloudFolder(folder);
    const off = window.modstack.onCloudChanged?.(() => { void syncFolder(true); });
    return () => { off?.(); };
  }, [autoSync, folder, syncFolder]);

  const chooseFolder = async () => {
    if (!window.modstack?.pickCloudFolder) return;
    const picked = await window.modstack.pickCloudFolder();
    if (!picked) return;
    setFolder(picked);
    localStorage.setItem(STORAGE_KEY, picked);
    setBusy("Сканируем папку…");
    window.setTimeout(() => { void syncFolder(false); }, 50);
  };

  const toggleAuto = () => {
    const next = !autoSync;
    setAutoSync(next);
    localStorage.setItem(AUTO_KEY, next ? "1" : "0");
  };

  const remove = async (file: CloudFile) => {
    if (!window.confirm(`Удалить «${file.name}» из облака?`)) return;
    try {
      await api.cloudDelete(file.id);
      setFiles((current) => current.filter((item) => item.id !== file.id));
      await load();
      toast("Файл удалён из облака", "info");
    } catch (issue) {
      toast(issue instanceof Error ? issue.message : "Не удалось удалить файл");
    }
  };

  const download = async (file: CloudFile) => {
    try {
      await downloadCloudFile(file.id, file.name);
    } catch (issue) {
      toast(issue instanceof Error ? issue.message : "Не удалось скачать файл");
    }
  };

  const publish = async (file: CloudFile) => {
    try {
      await api.cloudPublish(file.id, note.trim());
      toast("Конфиг отправлен в маркет на проверку");
      openTab("market");
    } catch (issue) {
      toast(issue instanceof Error ? issue.message : "Не удалось отправить в маркет");
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    const items = Array.from(event.dataTransfer.files || []).filter((file) => {
      const extension = file.name.split(".").pop()?.toLowerCase();
      return ["cfg", "ini", "toml", "json", "txt", "yaml", "yml", "xml", "lua", "zip", "rar", "7z", "pak", "rpf", "oiv"].includes(extension || "");
    });
    if (!items.length) {
      toast("Поддерживаются конфиги и архивы модов", "info");
      return;
    }
    void uploadMany(items);
  };

  const usedPercent = Math.min(100, Math.round((quota.used / Math.max(1, quota.limit)) * 100));
  const grouped = useMemo(() => ({
    configs: files.filter((file) => file.kind === "config").length,
    mods: files.filter((file) => file.kind === "mod").length,
  }), [files]);

  return (
    <div className="launcher-tab-content cloud-page">
      <div className="launcher-page-head">
        <div>
          <span className="mini-eyebrow">ОБЛАКО · {files.length} {plural(files.length, ["ФАЙЛ", "ФАЙЛА", "ФАЙЛОВ"])}</span>
          <h1>Облако<span>.</span></h1>
          <p>Кидайте моды и конфиги в папку — лаунчер сам отправит новое в облако.</p>
        </div>
        <button className="button button-outline" onClick={() => { void load(); }} disabled={loading}>
          {loading ? <Loader2 size={15} className="spin" /> : <RefreshCw size={15} />}
          Обновить
        </button>
      </div>

      {error && <div className="cloud-alert"><CloudUpload size={17} /><span>{error}</span></div>}

      <div className="cloud-hero-grid">
        <section
          className={`cloud-dropzone ${dragOver ? "is-over" : ""}`}
          onDragOver={(event) => { event.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
        >
          <span className="cloud-drop-icon"><UploadCloud size={24} /></span>
          <div>
            <span className="mini-eyebrow">DRAG & DROP</span>
            <h2>Перетащите файлы сюда</h2>
            <p>.cfg, .ini, .toml, .json, .txt, .zip, .rar, .7z, .pak. До 20 МБ на файл.</p>
          </div>
          <div className="cloud-drop-actions">
            <button className="button button-lime" onClick={() => inputRef.current?.click()}>
              <UploadCloud size={15} /> Выбрать файлы
            </button>
            {desktop && (
              <button className="button button-ghost" onClick={() => { void chooseFolder(); }}>
                <FolderOpen size={15} /> {folder ? "Сменить папку" : "Выбрать папку"}
              </button>
            )}
          </div>
          <input
            ref={inputRef}
            className="visually-hidden"
            type="file"
            multiple
            accept=".cfg,.ini,.toml,.json,.txt,.yaml,.yml,.xml,.lua,.zip,.rar,.7z,.pak,.rpf,.oiv"
            onChange={(event) => {
              const items = Array.from(event.target.files || []);
              event.target.value = "";
              void uploadMany(items);
            }}
          />
        </section>

        <aside className="cloud-side-card">
          <div className="panel-heading">
            <div><span className="mini-eyebrow">ХРАНИЛИЩЕ</span><h3>Ваш лимит</h3></div>
            <span className={`summary-status ${usedPercent > 85 ? "" : "is-ok"}`}>{usedPercent}%</span>
          </div>
          <div className="cloud-meter"><span style={{ width: `${usedPercent}%` }} /></div>
          <p className="cloud-meter-copy">{formatBytes(quota.used)} из {formatBytes(quota.limit)} · {grouped.configs} кфг / {grouped.mods} модов</p>
          <div className="cloud-quick-facts">
            <div><strong>{formatBytes(quota.maxFile)}</strong><span>макс. файл</span></div>
            <div><strong>KV</strong><span>хранилище</span></div>
            <div><strong>{files.length}</strong><span>записей</span></div>
          </div>
        </aside>
      </div>

      {desktop && (
        <section className="launcher-section">
          <div className="launcher-section-head launcher-section-head--wrap">
            <div><span className="mini-eyebrow">АВТОСИНХРОНИЗАЦИЯ</span><h2>Папка → облако</h2></div>
            <button className={`switch ${autoSync ? "is-on" : ""}`} role="switch" aria-checked={autoSync} aria-label="Автосинхронизация" onClick={toggleAuto}><span /></button>
          </div>
          <div className="cloud-sync-card">
            <span className="cloud-sync-icon">{folder ? <Check size={18} /> : <FolderOpen size={18} />}</span>
            <div className="cloud-sync-copy">
              <strong>{folder || "Папка не выбрана"}</strong>
              <p>{folder ? `Проверка каждые 20 секунд${lastSync ? ` · последняя ${lastSync}` : ""}` : "Выберите папку, куда вы кидаете моды и конфиги."}</p>
            </div>
            <div className="cloud-sync-actions">
              {folder && <button className="button button-ghost button-small" onClick={() => { void window.modstack?.openCloudFolder?.(folder); }}><FolderOpen size={14} /> Открыть</button>}
              <button className="button button-outline button-small" onClick={() => { void syncFolder(false); }} disabled={Boolean(busy) || !folder}>Синхронизировать</button>
            </div>
          </div>
        </section>
      )}

      <section className="launcher-section">
        <div className="launcher-section-head launcher-section-head--wrap">
          <div><span className="mini-eyebrow">МОИ ФАЙЛЫ</span><h2>В облаке</h2></div>
          <div className="cloud-meta-row">
            <label className="cloud-inline-select">
              <span>Игра</span>
              <select value={game} onChange={(event) => setGame(event.target.value)}>
                {GAMES.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label className="search-field search-field--compact">
              <input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Комментарий к загрузке" maxLength={80} />
            </label>
          </div>
        </div>

        {busy && <div className="cloud-busy"><Loader2 size={15} className="spin" /><span>{busy}</span></div>}

        {loading && !files.length ? (
          <div className="launcher-empty"><Loader2 size={26} className="spin" /><h2>Загружаем облако</h2><p>Секунду…</p></div>
        ) : files.length ? (
          <div className="cloud-file-list">
            {files.map((file) => (
              <article className="cloud-file-row" key={file.id}>
                <span className={`cloud-file-icon ${file.kind === "mod" ? "is-mod" : ""}`}>{file.kind === "mod" ? <Archive size={18} /> : <FileCode2 size={18} />}</span>
                <div className="cloud-file-copy">
                  <div className="cloud-file-title">
                    <strong>{file.name}</strong>
                    <span className={`mod-version`}>{file.kind === "mod" ? "MOD" : "CFG"}</span>
                    {file.game && <span className="cloud-file-game">{file.game}</span>}
                  </div>
                  <p>{file.note || file.sourcePath || "Файл из папки лаунчера"}</p>
                  <div className="cloud-file-meta">
                    <span>{formatBytes(file.size)}</span>
                    <span>{new Date(file.createdAt).toLocaleDateString("ru-RU")}</span>
                    <span>sha256 {file.sha256.slice(0, 10)}…</span>
                  </div>
                </div>
                <div className="cloud-file-actions">
                  {file.kind === "config" && (
                    <button className="icon-button" title="Отправить в маркет" aria-label="Отправить в маркет" onClick={() => { void publish(file); }}><Store size={15} /></button>
                  )}
                  <button className="icon-button" title="Скачать" aria-label={"Скачать " + file.name} onClick={() => { void download(file); }}><Download size={15} /></button>
                  <button className="icon-button icon-button--danger" title="Удалить" aria-label={"Удалить " + file.name} onClick={() => { void remove(file); }}><Trash2 size={15} /></button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="launcher-empty">
            <CloudUpload size={28} />
            <h2>Облако пока пустое</h2>
            <p>Перетащите файлы или выберите папку — новые моды и кфг появятся здесь автоматически.</p>
          </div>
        )}
      </section>
    </div>
  );
}
