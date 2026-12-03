import { useEffect, useRef, useState } from "react";
import { ChevronDown, HeartHandshake, LayoutDashboard, LogOut, ShieldCheck, UserRound } from "lucide-react";
import { useStore } from "../store";

export function AccountMenu({ variant = "site" }: { variant?: "site" | "launcher" }) {
  const { user, openAuth, logout, navigate, toast } = useStore();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!user) {
    return (
      <button className={`account-trigger account-trigger--${variant}`} onClick={() => openAuth("login")}>
        <UserRound size={16} />
        <span>Войти</span>
      </button>
    );
  }

  const initials = (user.displayName || user.username || "M").slice(0, 2).toUpperCase();

  return (
    <div className={`account-menu account-menu--${variant}`} ref={root}>
      <button className="account-trigger is-signed" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <span className="account-avatar" style={{ background: user.avatarColor }}>{initials}</span>
        <span className="account-name">{user.displayName}</span>
        <ChevronDown size={14} className={open ? "is-open" : ""} />
      </button>
      {open && (
        <div className="account-popover">
          <div className="account-popover-head">
            <span className="account-avatar account-avatar--large" style={{ background: user.avatarColor }}>{initials}</span>
            <div>
              <strong>{user.displayName}</strong>
              <span>{user.email}</span>
            </div>
          </div>
          <div className="account-role">
            <ShieldCheck size={14} />
            {user.role === "admin" ? "Администратор" : "Участник беты"}
          </div>
          {user.supporter && (
            <div className="account-role account-role--supporter">
              <HeartHandshake size={14} /> Саппортер · только косметический статус
            </div>
          )}
          {user.role === "admin" && (
            <button className="account-action" onClick={() => { setOpen(false); navigate("admin"); }}>
              <LayoutDashboard size={15} /> Админ-панель
            </button>
          )}
          <button className="account-action account-action--danger" onClick={async () => {
            setOpen(false);
            await logout();
            toast("Вы вышли из аккаунта", "info");
          }}>
            <LogOut size={15} /> Выйти
          </button>
        </div>
      )}
    </div>
  );
}
