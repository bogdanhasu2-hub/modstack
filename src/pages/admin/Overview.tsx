import {
  Cable, CircleDollarSign, FileArchive, Layers3, Loader2, Package, SlidersHorizontal, TrendingUp, UserRound, Users,
} from "lucide-react";
import type { AdminStats } from "../../lib/api";
import { formatBytes, formatDate, shortDate } from "../../lib/format";

type Section = "packs" | "mods" | "configs" | "injectors" | "donations" | "files" | "users" | "audit";

export function Overview({
  stats,
  loading,
  name,
  onNavigate,
}: {
  stats: AdminStats | null;
  loading: boolean;
  name: string;
  onNavigate: (section: Section) => void;
}) {
  if (loading || !stats) {
    return <div className="admin-loading admin-loading--page"><Loader2 size={24} className="spin" /> Собираем статистику…</div>;
  }

  const cards = [
    { key: "packs" as const, label: "Сборки", value: stats.counts.packs, icon: Layers3, hint: "в каталоге" },
    { key: "mods" as const, label: "Моды", value: stats.counts.mods, icon: Package, hint: "в каталоге" },
    { key: "configs" as const, label: "Конфиги", value: stats.counts.configs, icon: SlidersHorizontal, hint: "профилей" },
    { key: "injectors" as const, label: "Загрузчики", value: stats.counts.injectors, icon: Cable, hint: "safe mode" },
  ];

  const chartMax = Math.max(1, ...stats.registrations.map((day) => day.count));

  return (
    <div className="admin-overview">
      <div className="admin-welcome">
        <div>
          <span className="mini-eyebrow">ПАНЕЛЬ УПРАВЛЕНИЯ · BETA 3.0</span>
          <h1>Привет, {name}<span>.</span></h1>
          <p>Каталог, файлы и пользователи MODSTACK в одном месте. Изменения сразу уходят на сайт и в лаунчер.</p>
        </div>
        <span className="admin-live"><span className="live-dot" /> API ONLINE</span>
      </div>

      <div className="admin-stat-grid">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button className="admin-stat-card" key={card.key} onClick={() => onNavigate(card.key)}>
              <span className="admin-stat-icon"><Icon size={18} /></span>
              <strong>{card.value}</strong>
              <span>{card.label}</span>
              <small>{card.hint}</small>
            </button>
          );
        })}
        <button className="admin-stat-card" onClick={() => onNavigate("users")}>
          <span className="admin-stat-icon"><Users size={18} /></span>
          <strong>{stats.counts.users}</strong>
          <span>Пользователи</span>
          <small>{stats.counts.admins} админ</small>
        </button>
        <button className="admin-stat-card" onClick={() => onNavigate("files")}>
          <span className="admin-stat-icon"><FileArchive size={18} /></span>
          <strong>{stats.counts.files}</strong>
          <span>Файлы</span>
          <small>{formatBytes(stats.storageBytes)}</small>
        </button>
      </div>

      <div className="admin-dashboard-grid">
        <section className="admin-card admin-chart-card">
          <div className="admin-card-head">
            <div><span className="mini-eyebrow">РЕГИСТРАЦИИ</span><h2>Последние 7 дней</h2></div>
            <span className="admin-chart-total"><TrendingUp size={14} /> {stats.registrations.reduce((sum, day) => sum + day.count, 0)} новых</span>
          </div>
          <div className="admin-chart">
            {stats.registrations.map((day) => (
              <div className="admin-chart-col" key={day.date}>
                <span className="admin-chart-value">{day.count}</span>
                <div className="admin-chart-bar" style={{ height: `${Math.max(6, (day.count / chartMax) * 100)}%` }} />
                <span className="admin-chart-label">{shortDate(day.date)}</span>
              </div>
            ))}
          </div>
          <div className="admin-chart-foot">
            <span><CircleDollarSign size={13} /> Донат: {stats.counts.donations} способа</span>
            <span>Бесплатный доступ · без подписок</span>
          </div>
        </section>

        <section className="admin-card">
          <div className="admin-card-head">
            <div><span className="mini-eyebrow">СООБЩЕСТВО</span><h2>Новые участники</h2></div>
            <button className="admin-text-link" onClick={() => onNavigate("users")}>Все <Users size={13} /></button>
          </div>
          <div className="admin-people-list">
            {stats.latestUsers.map((person) => (
              <div className="admin-person" key={person.id}>
                <span className="admin-user-avatar" style={{ background: person.avatarColor }}>{person.username.slice(0, 2).toUpperCase()}</span>
                <div><strong>{person.username}</strong><span>{person.email}</span></div>
                <span className={`admin-role ${person.role === "admin" ? "is-admin" : ""}`}>{person.role === "admin" ? "admin" : "beta"}</span>
              </div>
            ))}
            {stats.latestUsers.length === 0 && <div className="admin-empty admin-empty--small"><UserRound size={22} /><p>Пока только ваш аккаунт.</p></div>}
          </div>
        </section>
      </div>

      <div className="admin-dashboard-grid admin-dashboard-grid--bottom">
        <section className="admin-card">
          <div className="admin-card-head">
            <div><span className="mini-eyebrow">ЖУРНАЛ</span><h2>Последние действия</h2></div>
            <button className="admin-text-link" onClick={() => onNavigate("audit")}>Аудит</button>
          </div>
          <div className="admin-mini-log">
            {stats.latestLogs.map((entry, index) => (
              <div key={`${entry.created_at}-${index}`}>
                <span className={`admin-audit-dot is-${entry.action}`} />
                <strong>{entry.actor}</strong>
                <span>{entry.action} · {entry.entity}</span>
                <time>{formatDate(entry.created_at)}</time>
              </div>
            ))}
            {stats.latestLogs.length === 0 && <p className="admin-muted">Журнал пуст.</p>}
          </div>
        </section>

        <section className="admin-card admin-quick-card">
          <span className="mini-eyebrow">БЫСТРЫЕ ДЕЙСТВИЯ</span>
          <h2>Что добавим?</h2>
          <div className="admin-quick-actions">
            <button onClick={() => onNavigate("packs")}><Layers3 size={16} /> Новая сборка</button>
            <button onClick={() => onNavigate("mods")}><Package size={16} /> Новый мод</button>
            <button onClick={() => onNavigate("configs")}><SlidersHorizontal size={16} /> Новый кфг</button>
            <button onClick={() => onNavigate("injectors")}><Cable size={16} /> Профиль загрузчика</button>
          </div>
          <div className="admin-system-note">
            <span><span className="live-dot" /> Turso / libSQL</span>
            <span>Файлы в BLOB · сессии 30 дней</span>
          </div>
        </section>
      </div>
    </div>
  );
}
