/** Inhalte der Reiter und das Vorschau-Display. */
import type { ReactNode } from 'react';
import { BASIC_PARAMS, DUTY_OPTIONS, EFFECT_PARAMS, layerParams, NOISE_OPTIONS, WAVE_OPTIONS, type ParamDef } from '../app/params';
import type { Recipe } from '../engine';
import { ParamSlider, type SliderHandlers } from './ParamSlider';
import { Button, Checkbox, Group, Select } from './xp/controls';
import { InfoIcon, OpenIcon, SaveIcon } from './xp/icons';

type Edit = (fn: (d: Recipe) => void) => void;

function ParamGrid({ defs, recipe, h }: { defs: readonly ParamDef[]; recipe: Recipe; h: SliderHandlers }) {
  return (
    <div className="bw-param-grid">
      {defs.map((d) => (
        <ParamSlider key={d.id} def={d} recipe={recipe} {...h} />
      ))}
    </div>
  );
}

export function BasicsTab({ recipe, h }: { recipe: Recipe; h: SliderHandlers }) {
  return <ParamGrid defs={BASIC_PARAMS} recipe={recipe} h={h} />;
}

export function EffectsTab({ recipe, h }: { recipe: Recipe; h: SliderHandlers }) {
  return <ParamGrid defs={EFFECT_PARAMS} recipe={recipe} h={h} />;
}

/** Ebenen-Reiter (Etappe 2: vorhandene Ebenen einstellen; Hinzufügen/Löschen folgt in Etappe 3). */
export function LayersTab({ recipe, h, edit }: { recipe: Recipe; h: SliderHandlers; edit: Edit }) {
  let tones = 0;
  let noises = 0;
  return (
    <div className="bw-layers">
      {recipe.layers.map((l, i) => {
        const title = l.kind === 'tone' ? `Tone ${++tones}` : `Noise ${++noises}`;
        return (
          <Group key={i} label={title} className="bw-layer">
            <div className="bw-layer-opts">
              {l.kind === 'tone' ? (
                <>
                  <label className="bw-inline">
                    Wave:
                    <Select
                      label={`${title} wave`}
                      value={l.wave}
                      options={WAVE_OPTIONS}
                      onChange={(v) => edit((d) => void ((d.layers[i] as typeof l).wave = v))}
                    />
                  </label>
                  <label className="bw-inline">
                    Pulse width:
                    <Select
                      label={`${title} pulse width`}
                      value={l.duty}
                      options={DUTY_OPTIONS.some((o) => o.value === l.duty) ? DUTY_OPTIONS : [...DUTY_OPTIONS, { value: l.duty, label: `${Math.round(l.duty * 100)}%` }]}
                      disabled={l.wave !== 'square'}
                      onChange={(v) => edit((d) => void ((d.layers[i] as typeof l).duty = v))}
                    />
                  </label>
                </>
              ) : (
                <>
                  <label className="bw-inline">
                    Color:
                    <Select
                      label={`${title} color`}
                      value={l.color}
                      options={NOISE_OPTIONS}
                      onChange={(v) => edit((d) => void ((d.layers[i] as typeof l).color = v))}
                    />
                  </label>
                  <Checkbox checked={l.trackPitch} onChange={(v) => edit((d) => void ((d.layers[i] as typeof l).trackPitch = v))}>
                    Follows pitch
                  </Checkbox>
                </>
              )}
            </div>
            <ParamGrid defs={layerParams(recipe, i)} recipe={recipe} h={h} />
          </Group>
        );
      })}
      <p className="bw-note">Adding, removing and soloing layers comes in the next version.</p>
    </div>
  );
}

export function ExportTab({ onSave, onOpen }: { onSave: () => void; onOpen: () => void }) {
  return (
    <div className="bw-info">
      <InfoIcon />
      <div>
        <p>
          <b>Audio export is on its way.</b> WAV, OGG and MP3 files with variations will be available here in a later
          version.
        </p>
        <p>Until then you can save the recipe of this sound and open it again later.</p>
        <div className="bw-row">
          <Button onClick={onSave}>
            <SaveIcon size={16} /> Save recipe...
          </Button>
          <Button onClick={onOpen}>
            <OpenIcon size={16} /> Open recipe...
          </Button>
        </div>
      </div>
    </div>
  );
}

export function WaveDisplay({
  path,
  duration,
  playId,
  playing,
  onPlay,
  onPlayEnd,
  children,
}: {
  path: string;
  duration: number;
  playId: number;
  playing: boolean;
  onPlay: () => void;
  onPlayEnd: () => void;
  children?: ReactNode;
}) {
  return (
    <div className="bw-display">
      <button type="button" className="bw-display-hit" onClick={onPlay} aria-label="Play sound (click the waveform)" data-tip="Click to play">
        <svg viewBox="0 0 600 100" preserveAspectRatio="none" aria-hidden="true">
          {[10, 20, 30, 40, 50, 60, 70, 80, 90].map((x) => (
            <line key={x} x1={x * 6} y1="0" x2={x * 6} y2="100" stroke="#0B2E0B" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          ))}
          <line x1="0" y1="25" x2="600" y2="25" stroke="#0B3B0B" vectorEffect="non-scaling-stroke" />
          <line x1="0" y1="50" x2="600" y2="50" stroke="#146314" vectorEffect="non-scaling-stroke" />
          <line x1="0" y1="75" x2="600" y2="75" stroke="#0B3B0B" vectorEffect="non-scaling-stroke" />
          <path d={path} fill="#3CFF3C" />
        </svg>
        {playing && <span key={playId} className="bw-playhead" style={{ animationDuration: `${duration}s` }} onAnimationEnd={onPlayEnd} />}
      </button>
      <span className="bw-display-time is-left">0.00 s</span>
      <span className="bw-display-time is-right">{duration.toFixed(2)} s</span>
      {children}
    </div>
  );
}
