/**
 * Gelbe XP-Tooltips statt der Browser-Tooltips. Jedes Element mit `data-tip="…"` bekommt nach
 * kurzem Verweilen einen Tooltip unter dem Mauszeiger – wie unter Windows XP.
 */
import { useEffect, useRef, useState } from 'react';

const DELAY = 550;

export function TooltipLayer() {
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
  const timer = useRef(0);
  const current = useRef<Element | null>(null);
  const pos = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const hide = () => {
      clearTimeout(timer.current);
      current.current = null;
      setTip(null);
    };
    const onOver = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const el = (e.target as Element | null)?.closest?.('[data-tip]') ?? null;
      if (el === current.current) return;
      hide();
      if (!el) return;
      current.current = el;
      timer.current = window.setTimeout(() => {
        const text = el.getAttribute('data-tip');
        if (text && current.current === el) setTip({ text, x: pos.current.x, y: pos.current.y });
      }, DELAY);
    };
    const onMove = (e: PointerEvent) => {
      pos.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener('pointerover', onOver);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerdown', hide, true);
    window.addEventListener('keydown', hide, true);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('blur', hide);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener('pointerover', onOver);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', hide, true);
      window.removeEventListener('keydown', hide, true);
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('blur', hide);
    };
  }, []);

  if (!tip) return null;
  // nicht über den Fensterrand hinaus
  const left = Math.min(tip.x + 2, window.innerWidth - 260);
  const top = tip.y + 22 > window.innerHeight - 30 ? tip.y - 26 : tip.y + 22;
  return (
    <div className="xp-tooltip" role="tooltip" style={{ left: Math.max(4, left), top }}>
      {tip.text}
    </div>
  );
}
