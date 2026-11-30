import type { CSSProperties, ReactNode } from 'react';

/* Small pieces every screen shares: buttons, figure tiles, stars, meters. */

export function Btn({ children, onClick, kind, size, disabled, style, label, className }: { children: ReactNode; onClick?: () => void; kind?: 'blue' | 'ghost' | 'on'; size?: 'small' | 'big'; disabled?: boolean; style?: CSSProperties; label?: string; className?: string }) {
  return (
    <button type="button" className={`btn${kind ? ` is-${kind}` : ''}${size ? ` is-${size}` : ''}${className ? ` ${className}` : ''}`} onClick={onClick} disabled={disabled} style={style} aria-label={label}>
      {children}
    </button>
  );
}

export function Tile({ label, value, sub, tone, style }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'good' | 'bad' | 'yellow'; style?: CSSProperties }) {
  return (
    <div className={`tile${tone ? ` is-${tone}` : ''}`} style={style}>
      <p className="tile-label">{label}</p>
      <div className="tile-value">{value}</div>
      {sub != null && <div className="tile-sub">{sub}</div>}
    </div>
  );
}

/** Reputation as stars: rounded to the half star, out of five. */
export function Stars({ value, size = 11, max = 5 }: { value: number; size?: number; max?: number }) {
  const full = Math.round(value);
  return (
    <span className="stars" role="img" aria-label={`${value.toFixed(1)} out of ${max} stars`} style={{ fontSize: size }}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={i < full ? undefined : 'off'}>★</span>
      ))}
    </span>
  );
}

export function Meter({ value, tone, style, label }: { value: number; tone?: 'yellow' | 'good' | 'bad'; style?: CSSProperties; label?: string }) {
  return (
    <div className={`meter${tone ? ` is-${tone}` : ''}`} style={style} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)} aria-label={label}>
      <i style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </div>
  );
}

export const E = ({ children, size, style }: { children: ReactNode; size?: number; style?: CSSProperties }) => (
  <span className="emoji" aria-hidden="true" style={{ fontSize: size, ...style }}>
    {children}
  </span>
);

export function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} className={`switch${on ? ' is-on' : ''}`} onClick={() => onChange(!on)} />;
}
