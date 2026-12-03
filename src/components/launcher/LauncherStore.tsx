import { useState } from "react";
import {
  Check,
  Coins,
  Copy,
  HeartHandshake,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { useStore } from "../../store";
import type { DonationMethod } from "../../data";

export function LauncherStore() {
  const { toast, donationMethods, setBetaOpen } = useStore();
  const [copied, setCopied] = useState<string | null>(null);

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

 return (
    <div className="launcher-tab-content">
      <div className="launcher-page-head">
        <div>
          <span className="mini-eyebrow">SUPPORT · DONATE</span>
          <h1>Поддержать проект<span>.</span></h1>
          <p>Каталог MODSTACK бесплатный. В маркете цену своего кфг назначает автор, а MODSTACK не берёт комиссию. Донат — на хостинг, домен и разработку.</p>
        </div>
        <span className="status-pill"><span /> {allDemo ? "Реквизиты готовятся" : "Реквизиты опубликованы"}</span>
      </div>

      <section className="store-banner">
        <div className="store-banner-copy">
          <span className="store-banner-label"><Sparkles size={13} /> FREE · NO SUBSCRIPTIONS</span>
          <h2>Каталог бесплатный.<br />Навсегда.</h2>
          <p>
            Никаких подписок, платных кфг и скрытых платежей. Донат — добровольная
            поддержка хостинга, домена и разработки. Он не открывает платный доступ.
          </p>
          <div className="store-banner-actions">
            <span><Check size={14} /> без подписки</span>
            <span><ShieldCheck size={14} /> доступ не продаётся</span>
          </div>
        </div>
        <div className="store-banner-code">
          <div className="store-code-top"><Coins size={13} /> support.crypto <span>{allDemo ? "demo" : "live"}</span></div>
          <div className="store-code-body">
            <span><i>01</i> access = <b>free</b></span>
            <span><i>02</i> subscription = <em>"none"</em></span>
            <span><i>03</i> donation = <b>optional</b></span>
            <span className="is-highlight"><i>04</i> project = <b>free</b></span>
            <span><i>05</i> payments = <em>"crypto"</em></span>
          </div>
          <div className="store-code-result"><span>FREE</span><small>навсегда</small><span className="code-rating"><HeartHandshake size={11} /> support</span></div>
        </div>
      </section>

      <section className="launcher-section">
        <div className="launcher-section-head">
          <div><span className="mini-eyebrow">КРИПТА</span><h2>Выберите сеть</h2></div>
          <span className="section-note">донат по желанию</span>
        </div>
        <div className="donate-grid">
          {donationMethods.map((method) => (
            <button
                           key={method.id}
              onClick={() => void copyAddress(method)}
 className={"donate-method" + (method.demo ? " is-demo" : "")}
 aria-disabled={method.demo}
 title={method.demo ? "Адрес ещё не опубликован" : "Скопировать адрес"}
              style={{ "--accent": method.accent } as React.CSSProperties}
            >
              <span className="donate-coin">{method.name.slice(0, 1)}</span>
              <span className="donate-method-copy">
                <strong>{method.name} <small>{method.network}</small></strong>
                <span>{method.address}</span>
                <small className="donate-method-note">{method.note}</small>
              </span>
              <span className="donate-copy">{method.demo ? <span className="donate-demo-tag">скоро</span> : copied === method.id ? <Check size={14} /> : <Copy size={14} />}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="donate-beta-panel">
        <span className="donate-beta-icon"><Users size={22} /></span>
        <div>
          <span className="mini-eyebrow">БЕТА-ТЕСТ</span>
          <h2>Проверь лаунчер первым</h2>
          <p>Заявка попадает в ручную очередь. Если подойдёшь — админ напишет на контакт из формы. Доступ бесплатный.</p>
        </div>
        <button className="button button-lime" onClick={() => setBetaOpen(true)}>
 К заявке <Users size={15} />
 </button>
      </section>

      <div className="store-trust-row">
        <div><span className="trust-icon"><Check size={18} /></span><div><strong>Каталог бесплатный</strong><p>Моды и кфг MODSTACK доступны без оплаты.</p></div></div>
        <div><span className="trust-icon"><HeartHandshake size={18} /></span><div><strong>Донат по желанию</strong><p>Крипта поддерживает хостинг и разработку.</p></div></div>
        <div><span className="trust-icon"><ShieldCheck size={18} /></span><div><strong>Без подписок</strong><p>Никаких автосписаний и платных уровней.</p></div></div>
      </div>
    </div>
  );
}
