/** Titelleiste und Dialogfenster im XP-Stil. */
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Button } from './controls';
import { AppIcon, CloseX, WarningIcon } from './icons';

export function TitleBar({
  title,
  onMinimize,
  onMaximize,
  onClose,
  maximized,
  inactive,
  small,
}: {
  title: ReactNode;
  onMinimize?: () => void;
  onMaximize?: () => void;
  onClose?: () => void;
  maximized?: boolean;
  inactive?: boolean;
  small?: boolean;
}) {
  return (
    <div className={`xp-titlebar${inactive ? ' is-inactive' : ''}`} onDoubleClick={onMaximize} style={small ? { height: 26 } : undefined}>
      {!small && <AppIcon />}
      <span className="xp-titlebar-text">{title}</span>
      {onMinimize && (
        <button type="button" className="xp-capbtn" aria-label="Minimize" data-tip="Minimize" onClick={onMinimize}>
          <span style={{ width: 7, height: 3, background: '#FFFFFF', marginTop: 8 }} />
        </button>
      )}
      {onMaximize && (
        <button type="button" className="xp-capbtn" aria-label={maximized ? 'Restore' : 'Maximize'} data-tip={maximized ? 'Restore Down' : 'Maximize'} onClick={onMaximize}>
          {maximized ? (
            <svg width="11" height="11" viewBox="0 0 11 11" aria-hidden="true">
              <path d="M3 1h7v6M1 4h6v6H1z" fill="none" stroke="#FFFFFF" strokeWidth="1.2" />
              <path d="M1 4h6M3 1h7" stroke="#FFFFFF" strokeWidth="2" />
            </svg>
          ) : (
            <span style={{ width: 10, height: 9, border: '1px solid #FFFFFF', borderTopWidth: 3 }} />
          )}
        </button>
      )}
      {onClose && (
        <button type="button" className="xp-capbtn is-close" aria-label="Close" data-tip="Close" onClick={onClose}>
          <CloseX />
        </button>
      )}
    </div>
  );
}

/**
 * Modaler XP-Dialog. Esc schließt, der Fokus bleibt im Dialog und springt
 * beim Schließen dorthin zurück, wo er vorher war.
 */
export function Dialog({
  title,
  onClose,
  children,
  buttons,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  buttons: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current;
    const first = el?.querySelector<HTMLElement>('.is-default, textarea, input, button:not(.xp-capbtn)');
    first?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
      if (e.key === 'Tab' && el) {
        const items = Array.from(el.querySelectorAll<HTMLElement>('button:not(:disabled), textarea, input, select'));
        if (!items.length) return;
        const i = items.indexOf(document.activeElement as HTMLElement);
        if (e.shiftKey && i <= 0) {
          e.preventDefault();
          items[items.length - 1].focus();
        } else if (!e.shiftKey && i === items.length - 1) {
          e.preventDefault();
          items[0].focus();
        }
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      prev?.focus?.();
    };
  }, [onClose]);
  return (
    <div className="xp-modal-layer">
      <div ref={ref} className={`xp-dialog${wide ? ' is-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <TitleBar title={<span id={titleId}>{title}</span>} onClose={onClose} small />
        <div className="xp-dialog-body">{children}</div>
        <div className="xp-dialog-buttons">{buttons}</div>
      </div>
    </div>
  );
}

/** Nachfrage „Yes / No“. */
export function ConfirmDialog({ title, children, onYes, onClose }: { title: string; children: ReactNode; onYes: () => void; onClose: () => void }) {
  return (
    <Dialog
      title={title}
      onClose={onClose}
      buttons={
        <>
          <Button isDefault onClick={onYes}>
            Yes
          </Button>
          <Button onClick={onClose}>No</Button>
        </>
      }
    >
      <div className="bw-info">
        <WarningIcon size={32} />
        <div>{children}</div>
      </div>
    </Dialog>
  );
}

/** Fragt einen kurzen Text ab. `check` liefert eine Fehlermeldung oder ''. */
export function PromptDialog({
  title,
  label,
  initial = '',
  maxLength,
  check,
  onSubmit,
  onClose,
}: {
  title: string;
  label: string;
  initial?: string;
  maxLength: number;
  check: (text: string) => string;
  onSubmit: (text: string) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState(initial);
  const [error, setError] = useState('');
  const errorId = useId();
  const submit = () => {
    const e = check(text);
    if (e) setError(e);
    else onSubmit(text);
  };
  return (
    <Dialog
      title={title}
      onClose={onClose}
      buttons={
        <>
          <Button isDefault onClick={submit}>
            OK
          </Button>
          <Button onClick={onClose}>Cancel</Button>
        </>
      }
    >
      <label className="xp-prompt">
        {label}
        <input
          className="xp-input"
          value={text}
          maxLength={maxLength}
          aria-invalid={error !== ''}
          aria-describedby={error ? errorId : undefined}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => {
            setText(e.target.value);
            setError('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              submit();
            }
          }}
        />
      </label>
      {error && (
        <div className="bw-info is-error" role="alert" id={errorId}>
          <WarningIcon size={20} />
          <span>{error}</span>
        </div>
      )}
    </Dialog>
  );
}
