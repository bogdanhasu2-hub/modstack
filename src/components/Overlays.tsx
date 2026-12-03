import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  Check,
  Code2,
  Coins,
  Copy,
  Download,
  FlaskConical,
  HeartHandshake,
  Server,
  Share2,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useStore } from "../store";
import { LAUNCHER_DOWNLOAD } from "../lib/api";
import type { DonationMethod } from "../data";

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

export function ProductModal() {
  const {
    productOpen,
    closeProduct,
    ownedConfigs,
    claimConfig,
    applyConfig,
    navigate,
    configProducts,
  } = useStore();
  const product = configProducts.find((item) => item.id === productOpen);
  useEscape(Boolean(productOpen), closeProduct);
  if (!product) return null;
  const owned = ownedConfigs.includes(product.id);
  const desktop = Boolean(window.modstack);

  return (
    <div className="modal-layer" role="dialog" aria-modal="true" aria-label={product.name}>
      <button className="overlay-backdrop" onClick={closeProduct} aria-label="Закрыть" />
      <article className="product-modal" style={{ "--accent": product.accent } as React.CSSProperties}>
        <button className="modal-close" onClick={closeProduct} aria-label="Закрыть"><X size={19} /></button>
        <div className="product-modal-visual">
          <div className="product-modal-visual-head">
            <span className="product-modal-tag">{product.tag}</span>
            <span className="product-modal-version">{product.version} · бесплатный профиль</span>
          </div>
          <div className="product-modal-big-stat">
            <span>FREE</span>
            <small>профиль</small>
          </div>
          <svg viewBox="0 0 420 150" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <linearGradient id={"modal-fill-" + product.id} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={product.accent} stopOpacity="0.32" />
                <stop offset="100%" stopColor={product.accent} stopOpacity="0" />
              </linearGradient>
            </defs>
            <path d="M0 116 C40 106 58 120 92 94 S142 72 178 80 215 84 245 56 296 60 325 37 370 36 420 14 L420 150 L0 150 Z" fill={"url(#modal-fill-" + product.id + ")"} />
            <path d="M0 116 C40 106 58 120 92 94 S142 72 178 80 215 84 245 56 296 60 325 37 370 36 420 14" fill="none" stroke={product.accent} strokeWidth="2.5" />
          </svg>
          <div className="product-modal-stats">
            <div><strong>{product.category}</strong><span>игра</span></div>
            <div><strong>{product.version}</strong><span>версия</span></div>
            <div><strong>0 ₽</strong><span>цена</span></div>
          </div>
        </div>
        <div className="product-modal-content">
          <span className="mini-eyebrow">КФГ · {product.category.toUpperCase()}</span>
          <h2>{product.name}</h2>
          <p className="product-modal-tagline">{product.tagline}</p>
          <p className="product-modal-description">{product.description}</p>
          <div className="product-feature-list">
            {product.features.map((feature) => (
              <span key={feature}><Check size={13} /> {feature}</span>
            ))}
          </div>
          <div className="product-code">
            <div className="product-code-head"><Code2 size={13} /> profile.cfg <span>совместимость: {product.compatibility}</span></div>
            {product.code.map((line) => <code key={line}>{line}</code>)}
          </div>
          <div className="product-modal-footer">
            <div className="product-free">
              <strong>FREE</strong>
              <span>без подписки</span>
            </div>
            <button
              className="button button-lime"
              onClick={() => {
                if (desktop) {
                  if (!owned) claimConfig(product.id);
                  applyConfig(product.id);
                  closeProduct();
                  navigate("launcher");
                } else {
                  closeProduct();
                  window.location.assign(LAUNCHER_DOWNLOAD);
                }
              }}
            >
              {desktop ? <>Применить и открыть <ArrowUpRight size={15} /></> : <><Download size={15} /> Скачать лаунчер</>}
            </button>
          </div>
          <div className="product-modal-note"><HeartHandshake size={12} /> Бесплатно · донат по желанию · без подписки</div>
        </div>
      </article>
    </div>
  );
}

export function DonateModal() {
  const { donateOpen, setDonateOpen, toast, donationMethods } = useStore();
  const [copied, setCopied] = useState<string | null>(null);
  const [shared, setShared] = useState(false);
  const close = () => setDonateOpen(false);
  useEscape(donateOpen, close);
  if (!donateOpen) return null;
  const configured = donationMethods.filter((method) => !method.demo);
  const allDemo = configured.length === 0;

  const copyAddress = async (method: DonationMethod) => {
    if (method.demo) {
      toast("Реквизиты этого способа ещё не опубликованы", "info");
      return;
    }
    try {
      await navigator.clipboard.writeText(method.address);
      setCopied(method.id);
      toast("Адрес скопирован");
      window.setTimeout(() => setCopied((current) => (current === method.id ? null : current)), 1800);
    } catch {
      toast("Не удалось скопировать — выделите адрес вручную", "info");
    }
  };

  const shareProject = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/#/`);
      setShared(true);
      toast("Ссылка на проект скопирована — отправьте другу");
      window.setTimeout(() => setShared(false), 1800);
    } catch {
      toast("Не удалось скопировать ссылку", "info");
    }
  };

  return (
    <div className="modal-layer" role="dialog" aria-modal="true" aria-label="Поддержать проект">
      <button className="overlay-backdrop" onClick={close} aria-label="Закрыть" />
      <article className="donate-modal">
        <button className="modal-close" onClick={close} aria-label="Закрыть"><X size={19} /></button>
        <div className="donate-head">
          <span className="mini-eyebrow">MODSTACK / ДОНАТ</span>
          <h2>Поддержи проект<span>.</span></h2>
          <p>
            Моды и кфг каталога бесплатны. Донат — добровольный: помогает держать
            хостинг и поддерживать разработку.
          </p>
        </div>
        <div className="donate-badges">
          <span><HeartHandshake size={13} /> без подписки</span>
          <span><ShieldCheck size={13} /> доступ не продаётся</span>
          <span><Sparkles size={13} /> хостинг</span>
        </div>
        <div className="donate-impact">
          <div><span><Server size={15} /></span><strong>Хостинг и база</strong><small>API, Turso, домен</small></div>
          <div><span><Code2 size={15} /></span><strong>Разработка</strong><small>Лаунчер и каталог</small></div>
          <div><span><ShieldCheck size={15} /></span><strong>Подпись кода</strong><small>Сертификат для Windows</small></div>
        </div>
        <div className="donate-methods">
          {donationMethods.map((method) => (
            <button
              className={"donate-method" + (method.demo ? " is-demo" : "")}
              key={method.id}
              onClick={() => void copyAddress(method)}
              aria-disabled={method.demo}
              title={method.demo ? "Адрес ещё не опубликован" : "Скопировать адрес"}
              style={{ "--accent": method.accent } as React.CSSProperties}
            >
              <span className="donate-coin">{method.name.slice(0, 1)}</span>
              <span className="donate-method-copy">
                <strong>{method.name} <small>{method.network}</small></strong>
                <span>{method.address}</span>
                {method.note ? <small className="donate-method-note">{method.note}</small> : null}
              </span>
              <span className="donate-copy">
                {method.demo ? <span className="donate-demo-tag">скоро</span> : copied === method.id ? <Check size={14} /> : <Copy size={14} />}
              </span>
            </button>
          ))}
        </div>
        <div className={"donate-beta" + (allDemo ? "" : " is-live")}>
          <span className="live-dot" />
          <div>
            <strong>{allDemo ? "Реквизиты готовятся" : "Официальные реквизиты"}</strong>
            <span>
              {allDemo
                ? "Все адреса — заглушки. Реальные переводы пока не принимаются."
                : `Готово ${configured.length} из ${donationMethods.length} способов. Неактивные карточки — заглушки.`}
            </span>
          </div>
        </div>
        <div className="donate-footer">
          <Coins size={15} />
          <span>Донат не открывает платный доступ. Это поддержка проекта, а не покупка.</span>
          <button className="donate-share" onClick={() => void shareProject()}>
            {shared ? <Check size={13} /> : <Share2 size={13} />} {shared ? "Скопировано" : "Поделиться"}
          </button>
        </div>
        <span className="donate-demo-note">{allDemo ? "Демо-режим · адреса-заглушки · статус саппортера — только косметика" : "Донат — добровольная поддержка проекта, а не покупка доступа"}</span>
      </article>
    </div>
  );
}

export function ToastStack() {
  const { toasts, dismissToast } = useStore();
  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((toast) => (
        <div className={"toast " + (toast.tone === "info" ? "toast--info" : "")} key={toast.id}>
          <span className="toast-icon">{toast.tone === "info" ? <Sparkles size={14} /> : <Check size={14} />}</span>
          <span>{toast.message}</span>
          <button onClick={() => dismissToast(toast.id)} aria-label="Закрыть уведомление"><X size={13} /></button>
        </div>
      ))}
    </div>
  );
}
