import { useEffect, useState, type FormEvent } from "react";
import { Check, FlaskConical, LoaderCircle, ShieldCheck, X } from "lucide-react";
import { api, ApiError, type BetaApplication, type BetaStatus } from "../lib/api";
import { games as gameList } from "../data";
import { useStore } from "../store";

const PLATFORMS = ["Windows 10", "Windows 11", "Windows 10/11", "Другая ОС"];

const STATUS: Record<BetaStatus, { label: string; title: string; text: string }> = {
  new: {
    label: "В очереди",
    title: "Заявка принята",
    text: "Она попала в ручную очередь. Когда подойдёт время, админ напишет на контакт, который вы указали.",
  },
  review: {
    label: "На рассмотрении",
    title: "Заявку смотрят",
    text: "Админ проверяет заявку. Автоматических писем нет — ответ придёт на указанный контакт.",
  },
  invited: {
    label: "Приглашение",
    title: "Вас пригласили в бету",
    text: "Проверьте контакт, который оставили в заявке. Админ отправит инструкцию вручную.",
  },
  declined: {
    label: "Отклонена",
    title: "В этот раз не подошло",
    text: "Можно подать новую заявку: например, уточнить конфигурацию ПК или игры.",
  },
};

export function BetaModal() {
  const { betaOpen, setBetaOpen, user, toast } = useStore();
  const [application, setApplication] = useState<BetaApplication | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [readyToApply, setReadyToApply] = useState(false);
  const [email, setEmail] = useState("");
  const [contact, setContact] = useState("");
  const [platform, setPlatform] = useState(PLATFORMS[0]);
  const [selectedGames, setSelectedGames] = useState<string[]>([]);
  const [specs, setSpecs] = useState("");
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const [website, setWebsite] = useState("");

  const close = () => setBetaOpen(false);

  useEffect(() => {
    if (!betaOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setBetaOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [betaOpen, setBetaOpen]);

  useEffect(() => {
    if (!betaOpen) return;
    setError("");
    setReadyToApply(false);
    if (!user) {
      setApplication(null);
      setEmail("");
      return;
    }
    let alive = true;
    setLoading(true);
    api.betaMe()
      .then((result) => {
        if (!alive) return;
        setApplication(result.application);
        if (result.application) {
          setEmail(result.application.email);
          setContact(result.application.contact);
        } else {
          setEmail((current) => current || user.email);
        }
      })
      .catch((problem) => {
        if (alive && !(problem instanceof ApiError && problem.status === 401)) {
          setError("Не удалось проверить статус заявки. Можно подать новую.");
        }
      })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [betaOpen, user]);

  const toggleGame = (game: string) => {
    setSelectedGames((current) => current.includes(game) ? current.filter((item) => item !== game) : [...current, game]);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Укажите корректный email.");
      return;
    }
    if (!selectedGames.length) {
      setError("Выберите хотя бы одну игру.");
      return;
    }
    if (!consent) {
      setError("Подтвердите согласие на обработку email.");
      return;
    }
    setBusy(true);
    try {
      const result = await api.applyBeta({
        email: email.trim(),
        contact: contact.trim(),
        platform,
        games: selectedGames,
        specs: specs.trim(),
        message: message.trim(),
        consent,
        website,
      });
      setApplication(result.application);
      setReadyToApply(false);
      toast("Заявка в бету отправлена");
    } catch (problem) {
      if (problem instanceof ApiError && problem.status === 409) {
        setError("Заявка с этим email уже в очереди. Проверьте статус ниже.");
        try {
          const current = await api.betaMe();
          setApplication(current.application);
        } catch {
          // The conflict is still explained above.
        }
      } else {
        setError(problem instanceof Error ? problem.message : "Не удалось отправить заявку");
      }
    } finally {
      setBusy(false);
    }
  };

  if (!betaOpen) return null;

  const showStatus = application && application.status !== "declined" && !readyToApply;
  const status = application ? STATUS[application.status] : null;

  return (
    <div className="modal-layer" role="dialog" aria-modal="true" aria-label="Заявка в бету">
      <button className="overlay-backdrop" onClick={close} aria-label="Закрыть" />
      <article className="beta-modal">
        <button className="modal-close" onClick={close} aria-label="Закрыть"><X size={19} /></button>
        <div className="beta-head">
          <span className="mini-eyebrow"><FlaskConical size={13} /> MODSTACK / BETA</span>
          <h2>Заявка в бету<span>.</span></h2>
          <p>
            Бета бесплатная. Это ручная очередь: админ читает заявку и пишет на указанный контакт.
            Автоматических писем и гарантированного доступа нет.
          </p>
        </div>

        {loading ? (
          <div className="beta-loading"><LoaderCircle size={18} /> Проверяем статус заявки…</div>
        ) : showStatus && application && status ? (
          <div className="beta-status-card">
            <div className="beta-status-top">
              <span className={"beta-status-pill is-" + application.status}>{status.label}</span>
              <span className="beta-status-date">{new Date(application.createdAt).toLocaleDateString("ru-RU")}</span>
            </div>
            <h3>{status.title}</h3>
            <p>{status.text}</p>
            <dl className="beta-summary">
              <div><dt>Email</dt><dd>{application.email}</dd></div>
              {application.contact ? <div><dt>Контакт</dt><dd>{application.contact}</dd></div> : null}
              <div><dt>Платформа</dt><dd>{application.platform}</dd></div>
              <div><dt>Игры</dt><dd>{application.games.join(", ")}</dd></div>
            </dl>
            <div className="beta-honesty"><ShieldCheck size={14} /> Ответ приходит вручную. Следите за контактом, который указали.</div>
          </div>
        ) : (
          <>
            {application?.status === "declined" ? (
              <div className="beta-declined">
                <strong>Предыдущая заявка отклонена.</strong>
                <span>Можно уточнить данные и отправить новую.</span>
              </div>
            ) : null}
            {error ? <div className="beta-error" role="alert">{error}</div> : null}
            <form className="beta-form" onSubmit={(event) => void submit(event)}>
              <div className="beta-grid">
                <label className="beta-field">
                  <span>Email *</span>
                  <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" maxLength={160} required />
                </label>
                <label className="beta-field">
                  <span>Контакт для ответа</span>
                  <input value={contact} onChange={(event) => setContact(event.target.value)} placeholder="Telegram / Discord / email" maxLength={120} />
                </label>
              </div>
              <label className="beta-field">
                <span>Платформа *</span>
                <select value={platform} onChange={(event) => setPlatform(event.target.value)}>
                  {PLATFORMS.map((item) => <option value={item} key={item}>{item}</option>)}
                </select>
              </label>
              <fieldset className="beta-games">
                <legend>В какие игры играете *</legend>
                <div>
                  {gameList.map((game) => (
                    <button
                      type="button"
                      key={game}
                      className={"beta-game" + (selectedGames.includes(game) ? " is-active" : "")}
                      onClick={() => toggleGame(game)}
                      aria-pressed={selectedGames.includes(game)}
                    >
                      {selectedGames.includes(game) ? <Check size={12} /> : null} {game}
                    </button>
                  ))}
                </div>
              </fieldset>
              <label className="beta-field">
                <span>Конфигурация ПК</span>
                <textarea value={specs} onChange={(event) => setSpecs(event.target.value)} rows={2} maxLength={300} placeholder="CPU, GPU, RAM, версия Windows" />
              </label>
              <label className="beta-field">
                <span>Что хотите проверить</span>
                <textarea value={message} onChange={(event) => setMessage(event.target.value)} rows={3} maxLength={1000} placeholder="Например: запуск Minecraft, выбор папки игры, настройки лаунчера" />
              </label>
              <label className="beta-consent">
                <input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
                <span>Согласен на обработку email для связи по заявке. Данные не публикуются.</span>
              </label>
              <label className="beta-honeypot" aria-hidden="true">
                Website
                <input tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
              </label>
              <div className="beta-actions">
                <button className="button button-lime button-large" type="submit" disabled={busy}>
                  {busy ? <LoaderCircle size={16} className="spin" /> : <FlaskConical size={16} />} {busy ? "Отправляем…" : "Отправить заявку"}
                </button>
                <span>Очередь ручная · без оплаты · без гарантии доступа</span>
              </div>
            </form>
          </>
        )}
      </article>
    </div>
  );
}
