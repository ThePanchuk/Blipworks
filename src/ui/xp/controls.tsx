/** XP-Bedienelemente als kleine React-Bausteine. Aussehen steckt komplett in xp.css. */
import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode } from 'react';
import { CheckMark, ChevronIcon, CloseX, DropArrow } from './icons';

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { bold?: boolean; isDefault?: boolean };

/** Normaler XP-Druckknopf. */
export function Button({ bold, isDefault, className = '', type = 'button', ...rest }: BtnProps) {
  const cls = ['xp-btn', bold && 'is-bold', isDefault && 'is-default', className].filter(Boolean).join(' ');
  return <button type={type} className={cls} {...rest} />;
}

/** Flacher Werkzeugleisten-Knopf mit Symbol. */
export function ToolButton({
  icon,
  label,
  showLabel = true,
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon: ReactNode; label: string; showLabel?: boolean }) {
  return (
    <button
      type="button"
      className={['xp-tool', !showLabel && 'icon-only', className].filter(Boolean).join(' ')}
      aria-label={label}
      {...rest}
    >
      {icon}
      {showLabel && <span>{label}</span>}
    </button>
  );
}

export function ToolSeparator() {
  return <span className="xp-tool-sep" aria-hidden="true" />;
}

/** Gruppenrahmen mit aufgesetztem Titel (statt fieldset – sieht überall gleich aus). */
export function Group({ label, children, className = '', role }: { label: string; children: ReactNode; className?: string; role?: string }) {
  const id = useId();
  return (
    <section className={`xp-group ${className}`} aria-labelledby={id} role={role}>
      <span className="xp-group-label" id={id}>
        {label}
      </span>
      {children}
    </section>
  );
}

/** Optionsfeld (Radio). Pfeiltasten wechseln innerhalb der umgebenden radiogroup. */
export function Radio({ checked, onSelect, children, disabled }: { checked: boolean; onSelect: () => void; children: ReactNode; disabled?: boolean }) {
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
    const group = e.currentTarget.closest('[role="radiogroup"]');
    if (!group) return;
    const radios = Array.from(group.querySelectorAll<HTMLButtonElement>('[role="radio"]:not(:disabled)'));
    const i = radios.indexOf(e.currentTarget);
    const next = radios[(i + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1) + radios.length) % radios.length];
    e.preventDefault();
    next.focus();
    next.click();
  };
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      tabIndex={checked ? 0 : -1}
      className="xp-radio"
      onClick={onSelect}
      onKeyDown={onKeyDown}
      disabled={disabled}
    >
      <span className="xp-radio-dot" aria-hidden="true" />
      <span className="xp-radio-label">{children}</span>
    </button>
  );
}

export function Checkbox({ checked, onChange, children, disabled }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} className="xp-check" onClick={() => onChange(!checked)} disabled={disabled}>
      <span className="xp-check-box" aria-hidden="true" style={{ color: '#21A121' }}>
        {checked && <CheckMark />}
      </span>
      <span className="xp-check-label">{children}</span>
    </button>
  );
}

export function Select<T extends string | number>({
  value,
  options,
  onChange,
  label,
  disabled,
}: {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <select
      className="xp-select"
      aria-label={label}
      value={String(value)}
      disabled={disabled}
      onChange={(e) => {
        const o = options.find((x) => String(x.value) === e.target.value);
        if (o) onChange(o.value);
      }}
    >
      {options.map((o) => (
        <option key={String(o.value)} value={String(o.value)}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

/** Reiterleiste; Pfeiltasten wechseln den Reiter (wie unter Windows). */
export function Tabs<T extends string>({
  tabs,
  active,
  onChange,
  label,
  idBase,
}: {
  tabs: readonly { id: T; label: string }[];
  active: T;
  onChange: (id: T) => void;
  label: string;
  idBase: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKeyDown = (e: KeyboardEvent, i: number) => {
    let j = -1;
    if (e.key === 'ArrowRight') j = (i + 1) % tabs.length;
    if (e.key === 'ArrowLeft') j = (i - 1 + tabs.length) % tabs.length;
    if (e.key === 'Home') j = 0;
    if (e.key === 'End') j = tabs.length - 1;
    if (j < 0) return;
    e.preventDefault();
    onChange(tabs[j].id);
    refs.current[j]?.focus();
  };
  return (
    <div role="tablist" aria-label={label} className="xp-tablist">
      {tabs.map((t, i) => (
        <button
          key={t.id}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="tab"
          id={`${idBase}-tab-${t.id}`}
          aria-controls={`${idBase}-panel`}
          aria-selected={t.id === active}
          tabIndex={t.id === active ? 0 : -1}
          className="xp-tab"
          onClick={() => onChange(t.id)}
          onKeyDown={(e) => onKeyDown(e, i)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** Kasten der blauen Aufgabenleiste, über den Kopf auf- und zuklappbar. */
export function TaskPanel({
  title,
  open,
  onToggle,
  children,
  special,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
  /** Hervorgehobener Kasten mit dunkelblauem Kopf (wie „System Tasks“ unter XP). */
  special?: boolean;
}) {
  const id = useId();
  return (
    <div className={`xp-panel${special ? ' is-special' : ''}`}>
      <button type="button" className="xp-panel-head" aria-expanded={open} aria-controls={id} onClick={onToggle}>
        <span>{title}</span>
        <span className="xp-chevron">
          <ChevronIcon up={open} color={special ? '#FFFFFF' : '#215DC6'} />
        </span>
      </button>
      {open && (
        <div className="xp-panel-body" id={id}>
          {children}
        </div>
      )}
    </div>
  );
}

export function Balloon({ title, children, onClose }: { title: ReactNode; children: ReactNode; onClose: () => void }) {
  return (
    <div className="xp-balloon" role="status">
      <b>{title}</b>
      {children}
      <button type="button" className="xp-balloon-close" aria-label="Close message" onClick={onClose}>
        <CloseX size={8} color="#000000" />
      </button>
    </div>
  );
}

export interface DropdownItem {
  label: string;
  icon?: ReactNode;
  hint?: string;
  onSelect: () => void;
}

/** XP-Knopf mit Aufklappmenü (z. B. „Add layer ▾“). Pfeiltasten, Enter und Esc wie in Menüs. */
export function DropdownButton({
  label,
  icon,
  items,
  disabled,
  tip,
  onHint,
}: {
  label: string;
  icon?: ReactNode;
  items: DropdownItem[];
  disabled?: boolean;
  tip?: string;
  onHint?: (hint: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  useEffect(() => {
    if (open) refs.current[active]?.focus();
  }, [open, active]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [open]);

  const close = (refocus: boolean) => {
    setOpen(false);
    onHint?.('');
    if (refocus) btn.current?.focus();
  };

  const onMenuKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => (a + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close(true);
    } else if (e.key === 'Tab') {
      close(false);
    }
  };

  return (
    <div className="xp-dropdown" ref={wrap}>
      <button
        ref={btn}
        type="button"
        className="xp-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={disabled}
        data-tip={tip}
        onClick={() => {
          setActive(0);
          setOpen((o) => !o);
        }}
        onKeyDown={(e) => {
          if (!open && e.key === 'ArrowDown') {
            e.preventDefault();
            setActive(0);
            setOpen(true);
          }
        }}
      >
        {icon}
        {label}
        <DropArrow />
      </button>
      {open && (
        <div className="xp-menu" role="menu" aria-label={label} onKeyDown={onMenuKey}>
          {items.map((it, i) => (
            <button
              key={it.label}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="menuitem"
              tabIndex={-1}
              className={`xp-menu-item${active === i ? ' is-active' : ''}`}
              onPointerEnter={() => {
                setActive(i);
                onHint?.(it.hint ?? '');
              }}
              onFocus={() => onHint?.(it.hint ?? '')}
              onClick={() => {
                close(true);
                it.onSelect();
              }}
            >
              <span aria-hidden="true" style={{ display: 'flex', justifyContent: 'center' }}>
                {it.icon}
              </span>
              <span>{it.label}</span>
              <span />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
