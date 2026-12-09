/**
 * Etappe 1: Prüfstand für die Engine – Kategorien anhören, Generate/Mutate, Rezept als JSON
 * ansehen und von Hand ändern. Die eigentliche XP-Oberfläche folgt in Etappe 2.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CATEGORIES,
  freshSeed,
  generate,
  mutate,
  parseRecipe,
  presetRecipe,
  render,
  serializeRecipe,
  waveformPath,
  type CategoryId,
  type Mode,
  type Recipe,
} from '../engine';
import { playSamples } from '../audio/player';
import './bench.css';

export function Bench() {
  const [recipe, setRecipe] = useState<Recipe>(() => presetRecipe('coin', 'retro'));
  const [count, setCount] = useState(1);
  const [json, setJson] = useState(() => serializeRecipe(presetRecipe('coin', 'retro')));
  const [error, setError] = useState('');

  const result = useMemo(() => {
    const t0 = performance.now();
    const res = render(recipe);
    return { ...res, ms: performance.now() - t0 };
  }, [recipe]);
  const path = useMemo(() => waveformPath(result.samples, 600, 100), [result]);

  const apply = useCallback((r: Recipe, play = true) => {
    setRecipe(r);
    setJson(serializeRecipe(r));
    setError('');
    if (play) {
      const res = render(r);
      playSamples(res.samples, res.sampleRate);
    }
  }, []);

  const play = useCallback(() => playSamples(result.samples, result.sampleRate), [result]);
  const named = (r: Recipe, n: number) => ({ ...r, name: `${r.name.replace(/ \d+$/, '')} ${String(n).padStart(2, '0')}` });

  const pick = (category: CategoryId) => {
    const n = count + 1;
    setCount(n);
    apply(named(presetRecipe(category, recipe.mode), n));
  };
  const setMode = (mode: Mode) => {
    const n = count + 1;
    setCount(n);
    apply(named(presetRecipe(recipe.category, mode), n));
  };
  const onGenerate = () => {
    const n = count + 1;
    setCount(n);
    apply(named(generate(recipe.category, recipe.mode, freshSeed()), n));
  };
  const onMutate = () => apply({ ...mutate(recipe, freshSeed()), name: recipe.name });
  const onApplyJson = () => {
    try {
      apply(parseRecipe(json));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        play();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [play]);

  // Test-Zugang für automatische Browser-Prüfungen (nur mit ?test)
  useEffect(() => {
    if (!new URLSearchParams(location.search).has('test')) return;
    (window as unknown as Record<string, unknown>).__bw = { recipe, result, apply, render, generate, mutate, presetRecipe };
  }, [recipe, result, apply]);

  return (
    <div className="bench">
      <header>
        <h1>Blipworks</h1>
        <span className="sub">Engine test bench · stage 1</span>
      </header>

      <div className="row" role="group" aria-label="Sound style">
        <button aria-pressed={recipe.mode === 'retro'} onClick={() => setMode('retro')}>Retro 8-bit</button>
        <button aria-pressed={recipe.mode === 'realistic'} onClick={() => setMode('realistic')}>Realistic</button>
      </div>

      <div className="row wrap" role="group" aria-label="Category">
        {CATEGORIES.map((c) => (
          <button key={c.id} aria-pressed={recipe.category === c.id} onClick={() => pick(c.id)} title={c.hint}>
            {c.label}
          </button>
        ))}
      </div>

      <section className="display" aria-label="Preview">
        <svg viewBox="0 0 600 100" preserveAspectRatio="none" role="img" aria-label="Waveform">
          <line x1="0" y1="50" x2="600" y2="50" stroke="#146314" />
          <path d={path} fill="#3CFF3C" />
        </svg>
      </section>

      <div className="row">
        <button className="primary" onClick={play}>Play (Space)</button>
        <button onClick={onGenerate}>Generate</button>
        <button onClick={onMutate}>Mutate</button>
        <span className="stats">
          {recipe.name} · {result.duration.toFixed(2)} s · rendered in {result.ms.toFixed(1)} ms
        </span>
      </div>

      <label className="json">
        Recipe (JSON, editable)
        <textarea value={json} onChange={(e) => setJson(e.target.value)} spellCheck={false} rows={18} />
      </label>
      <div className="row">
        <button onClick={onApplyJson}>Apply recipe</button>
        {error && <span className="error" role="alert">{error}</span>}
      </div>
    </div>
  );
}
