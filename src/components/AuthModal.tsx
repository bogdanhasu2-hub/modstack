import { useEffect, useState } from "react";
import {
  ArrowRight, Check, Cloud, Eye, EyeOff, Lock, Mail, ShieldCheck, Sparkles, UserRound, Users, X,
} from "lucide-react";
import { useStore } from "../store";

function useEscape(active: boolean, onClose: () => void) {
  useEffect(() => {
    if (!active) return;
    const listener = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, [active, onClose]);
}

export function AuthModal() {
  const { authOpen, authView, closeAuth, login, register, toast } = useStore();
  const [view, setView] = useState(authView);
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [terms, setTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!authOpen) return;
    setView(authView);
    setError("");
    setFields({});
  }, [authOpen, authView]);

  useEscape(authOpen, closeAuth);
  if (!authOpen) return null;

  const switchView = (next: "login" | "register") => {
    setView(next);
    setError("");
    setFields({});
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    setError("");
    setFields({});
    if (view === "register") {
      if (password !== confirm) {
        setFields({ confirm: "Пароли не совпадают" });
        return;
      }
      if (!terms) {
        setError("Подтвердите, что вам 13+ и вы принимаете правила проекта");
        return;
      }
    }
    setLoading(true);
    const result = view === "login"
      ? await login(email.trim(), password)
      : await register(email.trim(), username.trim(), password);
    setLoading(false);
    if (!result.ok) {
      setError(result.error);
      setFields(result.fields || {});
      return;
    }
    closeAuth();
    setPassword("");
    setConfirm("");
    toast(view === "login" ? "С возвращением в MODSTACK" : "Аккаунт создан — добро пожаловать в бету");
  };

  return (
    <div className="modal-layer auth-layer" role="dialog" aria-modal="true" aria-label="Аккаунт MODSTACK">
      <button className="overlay-backdrop" onClick={closeAuth} aria-label="Закрыть" />
      <article className="auth-modal">
        <button className="modal-close auth-close" onClick={closeAuth} aria-label="Закрыть"><X size={19} /></button>
        <aside className="auth-aside">
          <div className="auth-aside-grid" aria-hidden="true" />
          <span className="auth-aside-eyebrow"><span className="live-dot" /> MODSTACK ACCOUNT</span>
          <div className="auth-aside-copy">
            <span className="auth-aside-mark">M.</span>
            <h2>Один аккаунт.<br /><em>Все игры.</em></h2>
            <p>Сборки, моды и кфг синхронизируются между сайтом и лаунчером. Бесплатно, без подписки.</p>
          </div>
          <div className="auth-benefits">
            <span><Cloud size={15} /> Библиотека в облаке</span>
            <span><Users size={15} /> Доступ к закрытой бете</span>
            <span><ShieldCheck size={15} /> Без платёжных данных</span>
          </div>
          <div className="auth-aside-foot">
            <span><Sparkles size={14} /> Каталог MODSTACK бесплатно</span>
            <span>v3.0 / 2026</span>
          </div>
        </aside>
        <div className="auth-main">
          <div className="auth-tabs" role="tablist">
            <button className={view === "login" ? "is-active" : ""} onClick={() => switchView("login")} role="tab">Вход</button>
            <button className={view === "register" ? "is-active" : ""} onClick={() => switchView("register")} role="tab">Регистрация</button>
          </div>
          <div className="auth-head">
            <span className="mini-eyebrow">{view === "login" ? "С ВОЗВРАЩЕНИЕМ" : "НОВЫЙ ПРОФИЛЬ"}</span>
            <h2>{view === "login" ? "Войти в MODSTACK" : "Создать аккаунт"}</h2>
            <p>{view === "login" ? "Продолжите с той же библиотекой и настройками." : "Займёт меньше минуты. Без карты и подписок."}</p>
          </div>
          <form className="auth-form" onSubmit={submit} noValidate>
            {error && <div className="auth-error" role="alert">{error}</div>}
            <label className={`auth-field ${fields.email ? "has-error" : ""}`}>
              <span>{view === "login" ? "Email или ник" : "Email"}</span>
              <div className="auth-input">
                {view === "login" ? <UserRound size={16} /> : <Mail size={16} />}
                <input
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder={view === "login" ? "you@modstack.ru или ник" : "you@modstack.ru"}
                  autoComplete={view === "login" ? "username" : "email"}
                  autoFocus
                />
              </div>
              {fields.email && <small>{fields.email}</small>}
            </label>
            {view === "register" && (
              <label className={`auth-field ${fields.username ? "has-error" : ""}`}>
                <span>Ник в лаунчере</span>
                <div className="auth-input">
                  <UserRound size={16} />
                  <input
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    placeholder="modstack_player"
                    autoComplete="username"
                  />
                </div>
                {fields.username && <small>{fields.username}</small>}
              </label>
            )}
            <label className={`auth-field ${fields.password ? "has-error" : ""}`}>
              <span>Пароль</span>
              <div className="auth-input">
                <Lock size={16} />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={view === "register" ? "Минимум 8 символов" : "••••••••"}
                  autoComplete={view === "login" ? "current-password" : "new-password"}
                />
                <button type="button" className="auth-eye" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}>
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {fields.password && <small>{fields.password}</small>}
            </label>
            {view === "register" && (
              <>
                <label className={`auth-field ${fields.confirm ? "has-error" : ""}`}>
                  <span>Повторите пароль</span>
                  <div className="auth-input">
                    <Lock size={16} />
                    <input
                      type={showPassword ? "text" : "password"}
                      value={confirm}
                      onChange={(event) => setConfirm(event.target.value)}
                      placeholder="Ещё раз"
                      autoComplete="new-password"
                    />
                  </div>
                  {fields.confirm && <small>{fields.confirm}</small>}
                </label>
                <label className="auth-check">
                  <input type="checkbox" checked={terms} onChange={(event) => setTerms(event.target.checked)} />
                  <span>Мне 13+, я принимаю <a href="#rules" onClick={(event) => event.preventDefault()}>правила проекта</a> и согласен на обработку данных для аккаунта.</span>
                </label>
              </>
            )}
            <button className="button button-lime auth-submit" type="submit" disabled={loading}>
              {loading ? "Подключаемся…" : view === "login" ? "Войти" : "Создать аккаунт"}
              {!loading && <ArrowRight size={16} />}
            </button>
            {view === "login" && <button type="button" className="auth-forgot" onClick={() => setError("Восстановление пароля появится в следующем обновлении. Напишите администратору.")}>Забыли пароль?</button>}
          </form>
          <div className="auth-foot">
            <span><ShieldCheck size={13} /> Пароль хранится в виде scrypt-хеша</span>
            <button onClick={closeAuth}>Продолжить без аккаунта</button>
          </div>
        </div>
      </article>
    </div>
  );
}
