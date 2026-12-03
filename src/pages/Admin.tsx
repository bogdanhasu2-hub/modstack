import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft, ArrowUpRight, Cable, FileArchive, Layers3, LayoutDashboard, Loader2, LogOut, Package,
  FlaskConical, RefreshCw, ScrollText, ShieldAlert, ShieldCheck, ShoppingBag, SlidersHorizontal, Users, Wallet, type LucideIcon,
} from "lucide-react";
import { useStore } from "../store";
import { api, ApiError, type AdminEntity, type AdminFile, type AdminStats } from "../lib/api";
import { EntityManager } from "./admin/EntityManager";
import { FilesManager } from "./admin/FilesManager";
import { UsersManager } from "./admin/UsersManager";
import { AuditPanel } from "./admin/AuditPanel";
import { BetaManager } from "./admin/BetaManager";
import { MarketManager } from "./admin/MarketManager";
import { Overview } from "./admin/Overview";
import { Logo } from "../components/Logo";

type Section = "overview" | "packs" | "mods" | "configs" | "market" | "injectors" | "donations" | "beta" | "files" | "users" | "audit";

const navGroups: { label: string; items: { id: Section; label: string; icon: LucideIcon }[] }[] = [
  { label: "ОБЗОР", items: [{ id: "overview", label: "Дашборд", icon: LayoutDashboard }] },
  {
    label: "КОНТЕНТ",
    items: [
      { id: "packs", label: "Сборки", icon: Layers3 },
      { id: "mods", label: "Моды", icon: Package },
      { id: "configs", label: "Конфиги", icon: SlidersHorizontal },
 { id: "market", label: "Маркет кфг", icon: ShoppingBag },
      { id: "injectors", label: "Загрузчики", icon: Cable },
      { id: "donations", label: "Донат", icon: Wallet },
 { id: "beta", label: "Бета-тест", icon: FlaskConical },
    ],
  },
  {
    label: "СИСТЕМА",
    items: [
      { id: "files", label: "Файлы", icon: FileArchive },
      { id: "users", label: "Пользователи", icon: Users },
      { id: "audit", label: "Аудит", icon: ScrollText },
    ],
  },
];

function countFor(section: Section, stats: AdminStats | null) {
  if (!stats) return null;
  if (section === "files") return stats.counts.files;
  if (section === "users") return stats.counts.users;
  if (section === "donations") return stats.counts.donations;
 if (section === "beta") return stats.counts.betaPending || stats.counts.beta;
 if (section === "market") return stats.counts.marketPending || stats.counts.market;
  if (section === "packs") return stats.counts.packs;
  if (section === "mods") return stats.counts.mods;
  if (section === "configs") return stats.counts.configs;
  if (section === "injectors") return stats.counts.injectors;
  return null;
}

export function Admin() {
  const { user, authReady, openAuth, navigate, logout, toast } = useStore();
  const [section, setSection] = useState<Section>("overview");
  const [schema, setSchema] = useState<AdminEntity[]>([]);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [files, setFiles] = useState<AdminFile[]>([]);
  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [error, setError] = useState("");

  const changeSection = (next: Section) => {
    setSection(next);
    window.scrollTo(0, 0);
  };

  const loadStats = useCallback(async () => {
    try {
      setStats(await api.adminStats());
      setError("");
    } catch (loadError) {
      setError(loadError instanceof ApiError ? loadError.message : "Не удалось получить статистику");
    } finally {
      setLoadingStats(false);
    }
  }, []);

  const loadFiles = useCallback(async () => {
    setLoadingFiles(true);
    try {
      const response = await api.adminFiles();
      setFiles(response.files);
    } catch (loadError) {
      toast(loadError instanceof ApiError ? loadError.message : "Не удалось загрузить файлы", "info");
    } finally {
      setLoadingFiles(false);
    }
  }, [toast]);

  useEffect(() => {
    if (!authReady || user?.role !== "admin") return;
    let cancelled = false;
    (async () => {
      try {
        const response = await api.adminSchema();
        if (!cancelled) setSchema(response.entities);
      } catch (loadError) {
        if (!cancelled) setError(loadError instanceof ApiError ? loadError.message : "Не удалось получить схему каталога");
      }
    })();
    void loadStats();
    void loadFiles();
    return () => { cancelled = true; };
  }, [authReady, user?.id, user?.role, loadStats, loadFiles]);

  if (!authReady) {
    return <div className="admin-gate"><Loader2 size={26} className="spin" /><span>Проверяем сессию…</span></div>;
  }

  if (!user) {
    return (
      <div className="admin-gate">
        <span className="admin-gate-mark"><ShieldAlert size={28} /></span>
        <span className="mini-eyebrow">MODSTACK / ADMIN</span>
        <h1>Нужен аккаунт<span>.</span></h1>
        <p>Войдите в аккаунт с правами администратора, чтобы управлять каталогом и файлами.</p>
        <div className="admin-gate-actions">
          <button className="button button-lime" onClick={() => openAuth("login")}>Войти <ArrowUpRight size={15} /></button>
          <button className="button button-outline" onClick={() => navigate("site")}>На сайт</button>
        </div>
      </div>
    );
  }

  if (user.role !== "admin") {
    return (
      <div className="admin-gate">
        <span className="admin-gate-mark"><ShieldAlert size={28} /></span>
        <span className="mini-eyebrow">ДОСТУП ЗАКРЫТ</span>
        <h1>Только для админов<span>.</span></h1>
        <p>У аккаунта {user.email} нет прав на панель управления. Вернитесь на сайт или напишите владельцу проекта.</p>
        <button className="button button-lime" onClick={() => navigate("site")}><ArrowLeft size={15} /> На сайт</button>
      </div>
    );
  }

  const currentEntity = schema.find((entity) => entity.key === section) || null;
  const titles: Record<Section, string> = {
    overview: "Обзор", packs: "Сборки", mods: "Моды", configs: "Конфиги", injectors: "Загрузчики",
    donations: "Донат", beta: "Бета-тест", market: "Маркет кфг", files: "Файлы", users: "Пользователи", audit: "Аудит",
  };

  const uploadFile = async (file: File) => {
    const response = await api.adminUpload(file);
    setFiles((current) => [response.file, ...current]);
    void loadStats();
    return response.file;
  };

  const leave = async () => {
    await logout();
    navigate("site");
    toast("Вы вышли из админ-панели", "info");
  };

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <button className="admin-brand" onClick={() => navigate("site")} aria-label="На сайт MODSTACK">
          <Logo />
          <span className="admin-brand-tag">CONTROL</span>
        </button>

        <nav className="admin-nav" aria-label="Админ-навигация">
          {navGroups.map((group) => (
            <div className="admin-nav-group" key={group.label}>
              <span className="admin-nav-label">{group.label}</span>
              {group.items.map((item) => {
                const Icon = item.icon;
                const count = countFor(item.id, stats);
                return (
                  <button key={item.id} className={`admin-nav-link ${section === item.id ? "is-active" : ""}`} onClick={() => changeSection(item.id)}>
                    <Icon size={16} />
                    <span>{item.label}</span>
                    {count !== null && <em>{count}</em>}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="admin-sidebar-foot">
          <div className="admin-system-status">
            <span className="admin-system-dot" />
            <div><strong>API подключён</strong><span>SQLite / Turso · 30d сессии</span></div>
          </div>
          <button className="admin-back-site" onClick={() => navigate("site")}><ArrowLeft size={14} /> Вернуться на сайт</button>
          <div className="admin-current-user">
            <span className="admin-user-avatar" style={{ background: user.avatarColor }}>{user.username.slice(0, 2).toUpperCase()}</span>
            <div><strong>{user.displayName}</strong><span>Администратор</span></div>
            <button onClick={() => void leave()} aria-label="Выйти" title="Выйти"><LogOut size={15} /></button>
          </div>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div className="admin-breadcrumb"><span>MODSTACK</span><i>/</i><strong>{titles[section]}</strong></div>
          <div className="admin-topbar-actions">
            <button className="admin-topbar-btn" onClick={() => { setLoadingStats(true); void loadStats(); void loadFiles(); }}><RefreshCw size={14} className={loadingStats ? "spin" : ""} /> Обновить</button>
            {user.role === "admin" && <span className="admin-topbar-role"><ShieldCheck size={13} /> admin</span>}
          </div>
        </header>

        <div className="admin-mobile-nav">
          {navGroups.flatMap((group) => group.items).map((item) => {
            const Icon = item.icon;
            return <button key={item.id} className={section === item.id ? "is-active" : ""} onClick={() => changeSection(item.id)}><Icon size={14} /> {item.label}</button>;
          })}
        </div>

        <div className="admin-scroll">
          {error && <div className="admin-form-error">{error}</div>}
          {section === "overview" && <Overview stats={stats} loading={loadingStats} name={user.displayName} onNavigate={changeSection} />}
          {section === "files" && <FilesManager files={files} loading={loadingFiles} refresh={loadFiles} onUpload={uploadFile} toast={toast} />}
          {section === "users" && <UsersManager currentUserId={user.id} toast={toast} />}
          {section === "beta" && <BetaManager toast={toast} />}
 {section === "market" && <MarketManager toast={toast} />}
 {section === "audit" && <AuditPanel />}
          {currentEntity && (
            <EntityManager key={currentEntity.key} entity={currentEntity} files={files} onMutated={() => void loadStats()} onUpload={uploadFile} toast={toast} />
          )}
          {!currentEntity && section !== "overview" && section !== "files" && section !== "users" && section !== "beta" && section !== "market" && section !== "audit" && (
            <div className="admin-loading admin-loading--page"><Loader2 size={22} className="spin" /> Загружаем раздел…</div>
          )}
        </div>
      </main>
    </div>
  );
}
