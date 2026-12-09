/**
 * XP-Menüleiste. Bedienung wie unter Windows: Klick öffnet, Überfahren wechselt bei offenem Menü,
 * Alt+Buchstabe öffnet direkt, Pfeiltasten wandern, Enter wählt, Esc schließt.
 * Beschriftungen markieren den Zugriffsbuchstaben mit „&“ (z. B. „&File“).
 */
import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { Bullet, CheckMark } from './icons';

export type MenuEntry =
  | { separator: true }
  | {
      separator?: false;
      label: string;
      shortcut?: string;
      hint?: string;
      disabled?: boolean;
      /** checkbox = Haken, radio = Punkt */
      check?: 'checkbox' | 'radio';
      checked?: boolean;
      onSelect: () => void;
    };

export interface MenuDef {
  label: string;
  items: MenuEntry[];
}

type Item = Exclude<MenuEntry, { separator: true }>;
const isItem = (e: MenuEntry): e is Item => !e.separator;

/** „&File“ → F unterstrichen. */
export function accelLabel(label: string): ReactNode {
  const i = label.indexOf('&');
  if (i < 0) return label;
  return (
    <>
      {label.slice(0, i)}
      <u>{label[i + 1]}</u>
      {label.slice(i + 2)}
    </>
  );
}
const accelKey = (label: string) => {
  const i = label.indexOf('&');
  return i < 0 ? '' : label[i + 1].toLowerCase();
};
const plain = (label: string) => label.replace('&', '');

export function MenuBar({ menus, onHint }: { menus: MenuDef[]; onHint?: (hint: string) => void }) {
  const [open, setOpen] = useState<number | null>(null);
  const [active, setActive] = useState(-1);
  const barRef = useRef<HTMLElement>(null);
  const topRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const close = useCallback(
    (refocus = false) => {
      const was = open;
      setOpen(null);
      setActive(-1);
      onHint?.('');
      if (refocus && was !== null) topRefs.current[was]?.focus();
    },
    [open, onHint],
  );

  const enabledIdx = (m: number) =>
    menus[m].items.map((e, i) => (isItem(e) && !e.disabled ? i : -1)).filter((i) => i >= 0);

  const openMenu = (m: number, focusFirst: boolean) => {
    setOpen(m);
    setActive(focusFirst ? (enabledIdx(m)[0] ?? -1) : -1);
  };

  // Fokus folgt dem aktiven Eintrag
  useEffect(() => {
    if (open !== null && active >= 0) itemRefs.current[active]?.focus();
  }, [open, active]);

  // Klick außerhalb schließt
  useEffect(() => {
    if (open === null) return;
    const onDown = (e: PointerEvent) => {
      if (!barRef.current?.contains(e.target as Node)) close();
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [open, close]);

  // Alt+Buchstabe öffnet ein Menü
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const m = menus.findIndex((x) => accelKey(x.label) === e.key.toLowerCase());
      if (m < 0) return;
      e.preventDefault();
      openMenu(m, true);
      topRefs.current[m]?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const choose = (item: Item) => {
    if (item.disabled) return;
    close(true);
    // erst schließen, dann ausführen – Dialoge bekommen so sauber den Fokus
    setTimeout(item.onSelect, 0);
  };

  const onMenuKey = (e: ReactKeyboardEvent) => {
    if (open === null) return;
    const ids = enabledIdx(open);
    const pos = ids.indexOf(active);
    const items = menus[open].items;
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setActive(ids[(pos + 1) % ids.length]);
        break;
      case 'ArrowUp':
        e.preventDefault();
        setActive(ids[(pos - 1 + ids.length) % ids.length]);
        break;
      case 'ArrowRight':
      case 'ArrowLeft': {
        e.preventDefault();
        const m = (open + (e.key === 'ArrowRight' ? 1 : -1) + menus.length) % menus.length;
        openMenu(m, true);
        break;
      }
      case 'Escape':
        e.preventDefault();
        e.stopPropagation();
        close(true);
        break;
      case 'Tab':
        close();
        break;
      default: {
        // Buchstabe springt zum ersten passenden Eintrag
        if (e.key.length === 1 && !e.ctrlKey && !e.altKey) {
          const k = e.key.toLowerCase();
          const hit = ids.find((i) => {
            const it = items[i];
            return isItem(it) && (accelKey(it.label) || plain(it.label)[0].toLowerCase()) === k;
          });
          if (hit !== undefined) {
            e.preventDefault();
            const it = items[hit];
            if (isItem(it)) choose(it);
          }
        }
      }
    }
  };

  return (
    <nav ref={barRef} className="xp-menubar" aria-label="Menu" onKeyDown={onMenuKey}>
      <span className="xp-grip" aria-hidden="true" />
      {menus.map((m, mi) => (
        <div key={m.label} className="xp-menu-wrap">
          <button
            ref={(el) => {
              topRefs.current[mi] = el;
            }}
            type="button"
            className="xp-menu-top"
            aria-haspopup="menu"
            aria-label={plain(m.label)}
            aria-expanded={open === mi}
            onClick={() => (open === mi ? close() : openMenu(mi, false))}
            onPointerEnter={() => {
              if (open !== null && open !== mi) openMenu(mi, false);
            }}
            onKeyDown={(e) => {
              if (open === null && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                openMenu(mi, true);
              }
            }}
          >
            {accelLabel(m.label)}
          </button>
          {open === mi && (
            <div className="xp-menu" role="menu" aria-label={plain(m.label)}>
              {m.items.map((e, i) =>
                isItem(e) ? (
                  <button
                    key={i}
                    ref={(el) => {
                      itemRefs.current[i] = el;
                    }}
                    type="button"
                    role={e.check === 'checkbox' ? 'menuitemcheckbox' : e.check === 'radio' ? 'menuitemradio' : 'menuitem'}
                    aria-checked={e.check ? !!e.checked : undefined}
                    tabIndex={-1}
                    aria-label={plain(e.label)}
                    aria-keyshortcuts={e.shortcut}
                    disabled={e.disabled}
                    className={`xp-menu-item${active === i ? ' is-active' : ''}`}
                    onPointerEnter={() => {
                      setActive(e.disabled ? -1 : i);
                      onHint?.(e.hint ?? '');
                    }}
                    onFocus={() => onHint?.(e.hint ?? '')}
                    onClick={() => choose(e)}
                  >
                    <span aria-hidden="true" style={{ display: 'flex', justifyContent: 'center' }}>
                      {e.checked ? e.check === 'radio' ? <Bullet /> : <CheckMark /> : null}
                    </span>
                    <span>{accelLabel(e.label)}</span>
                    <span className="accel">{e.shortcut}</span>
                  </button>
                ) : (
                  <div key={i} className="xp-menu-sep" role="separator" />
                ),
              )}
            </div>
          )}
        </div>
      ))}
    </nav>
  );
}
