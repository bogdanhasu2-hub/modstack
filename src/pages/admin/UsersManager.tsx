import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Check, Copy, HeartHandshake, KeyRound, Loader2, RefreshCw, Search, Shield, ShieldOff, UserRound, X } from "lucide-react";
import { api, ApiError, type AdminUser } from "../../lib/api";
import { formatDate } from "../../lib/format";

export function UsersManager({
  currentUserId,
  toast,
}: {
  currentUserId: string;
  toast: (message: string, tone?: "success" | "info") => void;
}) {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [password, setPassword] = useState<{ username: string; value: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async (search = query) => {
    setLoading(true);
    try {
      const response = await api.adminUsers(search);
      setUsers(response.users);
    } catch (error) {
      toast(error instanceof ApiError ? error.message : "Не удалось загрузить пользователей", "info");
    } finally {
      setLoading(false);
    }
  }, [query, toast]);

  useEffect(() => { void load(""); }, []);

  const patch = async (user: AdminUser, body: Record<string, unknown>, message: string) => {
    setBusy(user.id);
    try {
      const response = await api.adminUpdateUser(user.id, body);
      setUsers((current) => current.map((item) => item.id === user.id ? response.user : item));
      toast(message);
    } catch (error) {
      toast(error instanceof ApiError ? error.message : "Не удалось обновить пользователя", "info");
    } finally {
      setBusy(null);
    }
  };

  const resetPassword = async (user: AdminUser) => {
    if (!window.confirm(`Сбросить пароль для ${user.username}? Все сессии будут завершены.`)) return;
    setBusy(user.id);
    try {
      const response = await api.adminResetPassword(user.id);
      setPassword({ username: user.username, value: response.password });
      setCopied(false);
    } catch (error) {
      toast(error instanceof ApiError ? error.message : "Не удалось сбросить пароль", "info");
    } finally {
      setBusy(null);
    }
  };

  const copyPassword = async () => {
    if (!password) return;
    try {
      await navigator.clipboard.writeText(password.value);
      setCopied(true);
      toast("Новый пароль скопирован");
    } catch {
      toast("Скопируйте пароль вручную", "info");
    }
  };

  const admins = users.filter((user) => user.role === "admin").length;
  const banned = users.filter((user) => user.banned).length;
  const supporters = users.filter((user) => user.supporter).length;

  return (
    <div className="admin-panel">
      <div className="admin-panel-head">
        <div>
          <span className="mini-eyebrow">ДОСТУП · РОЛИ · БЛОКИРОВКИ</span>
          <h2>Пользователи</h2>
          <p>Регистрации, роли администраторов, блокировки и сброс паролей.</p>
        </div>
        <div className="admin-user-stats">
          <span><UserRound size={13} /> {users.length} всего</span>
          <span><Shield size={13} /> {admins} админ</span>
          <span className="is-supporter"><HeartHandshake size={13} /> {supporters} саппорт</span>
          <span className="is-danger"><ShieldOff size={13} /> {banned} бан</span>
        </div>
      </div>

      <form className="admin-toolbar" onSubmit={(event) => { event.preventDefault(); void load(query); }}>
        <label className="admin-search">
          <Search size={15} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Email или ник" />
        </label>
        <button className="button button-outline button-small" type="submit">Найти</button>
        <button type="button" className="icon-button" onClick={() => { setQuery(""); void load(""); }} aria-label="Обновить">
          <RefreshCw size={15} className={loading ? "spin" : ""} />
        </button>
      </form>

      {loading ? (
        <div className="admin-loading"><Loader2 size={22} className="spin" /> Загружаем пользователей…</div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table admin-users-table">
            <thead><tr><th>Пользователь</th><th>Роль</th><th>Регистрация</th><th>Статус</th><th className="is-actions">Действия</th></tr></thead>
            <tbody>
              {users.map((user) => {
                const self = user.id === currentUserId;
                return (
                  <tr key={user.id} className={user.banned ? "is-banned" : ""}>
                    <td>
                      <div className="admin-item-main">
                        <span className="admin-user-avatar" style={{ background: user.avatarColor }}>{user.username.slice(0, 2).toUpperCase()}</span>
                        <div><strong>{user.username} {self && <em className="admin-you">вы</em>}{user.supporter && <em className="admin-supporter">supporter</em>}</strong><span>{user.email} · {user.displayName}</span></div>
                      </div>
                    </td>
                    <td>
                      <select
                        className="admin-role-select"
                        value={user.role}
                        disabled={self || busy === user.id}
                        onChange={(event) => void patch(user, { role: event.target.value }, `Роль ${user.username} изменена`)}
                      >
                        <option value="user">Участник</option>
                        <option value="admin">Админ</option>
                      </select>
                    </td>
                    <td className="admin-muted">{formatDate(user.createdAt)}</td>
                    <td><span className={`admin-status ${user.banned ? "is-banned" : "is-active"}`}>{user.banned ? "Заблокирован" : "Активен"}</span></td>
                    <td className="is-actions">
                      <div className="admin-row-actions">
                        <button
                          className={user.supporter ? "is-supporter" : ""}
                          disabled={busy === user.id}
                          onClick={() => void patch(user, { supporter: !user.supporter }, user.supporter ? "Статус саппортера снят" : "Статус саппортера выдан")}
                          aria-label={user.supporter ? "Снять статус саппортера" : "Отметить как саппортера"}
                          title={user.supporter ? "Снять статус саппортера" : "Отметить как саппортера"}
                        ><HeartHandshake size={14} /></button>
                        <button onClick={() => void resetPassword(user)} disabled={busy === user.id} aria-label="Сбросить пароль" title="Сбросить пароль"><KeyRound size={14} /></button>
                        <button
                          className={user.banned ? "" : "is-danger"}
                          disabled={self || busy === user.id}
                          onClick={() => void patch(user, { banned: !user.banned }, user.banned ? "Пользователь разблокирован" : "Пользователь заблокирован")}
                          aria-label={user.banned ? "Разблокировать" : "Заблокировать"}
                          title={self ? "Нельзя заблокировать себя" : user.banned ? "Разблокировать" : "Заблокировать"}
                        >{user.banned ? <Shield size={14} /> : <ShieldOff size={14} />}</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {users.length === 0 && <div className="admin-empty"><UserRound size={26} /><h3>Пользователи не найдены</h3><p>Измените запрос или зарегистрируйте аккаунт на сайте.</p></div>}
        </div>
      )}

      {password && createPortal(
        <div className="modal-layer" role="dialog" aria-modal="true" aria-label="Новый пароль">
          <button className="overlay-backdrop" onClick={() => setPassword(null)} aria-label="Закрыть" />
          <div className="admin-password-modal">
            <button className="modal-close" onClick={() => setPassword(null)} aria-label="Закрыть"><X size={18} /></button>
            <span className="admin-password-icon"><KeyRound size={23} /></span>
            <span className="mini-eyebrow">ПАРОЛЬ СБРОШЕН</span>
            <h2>{password.username}</h2>
            <p>Покажите пароль пользователю один раз. Все активные сессии уже завершены.</p>
            <div className="admin-password-value"><code>{password.value}</code><button onClick={() => void copyPassword()}>{copied ? <Check size={16} /> : <Copy size={16} />}</button></div>
            <button className="button button-lime" onClick={() => setPassword(null)}>Я сохранил пароль</button>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
