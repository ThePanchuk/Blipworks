/** Eine Reglerzeile: Beschriftung · XP-Trackbar · Wert. */
import { useEffect, useId, useRef } from 'react';
import { fromSlider, sliderAttrs, toSlider, type ParamDef } from '../app/params';
import type { Recipe } from '../engine';

export interface SliderHandlers {
  /** Wert ändert sich (während des Ziehens laufend). */
  onChange: (def: ParamDef, value: number) => void;
  /** Regler losgelassen bzw. Taste losgelassen – Zeitpunkt zum Vorhören. */
  onCommit: () => void;
  onHint: (hint: string) => void;
}

export function ParamSlider({ def, recipe, onChange, onCommit, onHint }: { def: ParamDef; recipe: Recipe } & SliderHandlers) {
  const id = useId();
  const ref = useRef<HTMLInputElement>(null);
  const value = def.get(recipe);
  const disabled = def.disabled?.(recipe) ?? false;
  const text = def.format(value, recipe);

  // Das native „change“-Ereignis kommt genau beim Loslassen – mit Maus, Finger oder Tastatur.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.addEventListener('change', onCommit);
    return () => el.removeEventListener('change', onCommit);
  }, [onCommit]);

  return (
    <div className="bw-param" onPointerEnter={() => onHint(def.hint)} onPointerLeave={() => onHint('')}>
      <label htmlFor={id} className={disabled ? 'is-disabled' : undefined}>
        {def.label}:
      </label>
      <input
        ref={ref}
        id={id}
        type="range"
        className="xp-trackbar"
        {...sliderAttrs(def)}
        value={toSlider(def, value)}
        disabled={disabled}
        aria-valuetext={text}
        onChange={(e) => onChange(def, fromSlider(def, Number(e.target.value)))}
        onFocus={() => onHint(def.hint)}
        onBlur={() => onHint('')}
      />
      <output htmlFor={id} className={disabled ? 'is-disabled' : undefined}>
        {disabled ? '—' : text}
      </output>
    </div>
  );
}
