export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <a className="logo" href="#/" aria-label="MODSTACK — на главную">
      <span className="logo-mark" aria-hidden="true">
        <span />
      </span>
      {!compact && (
        <span className="logo-word">
          MODSTACK<sup>®</sup>
        </span>
      )}
    </a>
  );
}
