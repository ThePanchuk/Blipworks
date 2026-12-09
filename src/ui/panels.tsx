/** Inhalte der Reiter und das Vorschau-Display. */
import type { KeyboardEvent, ReactNode } from 'react';
import {
  BASIC_PARAMS,
  DUTY_OPTIONS,
  FILTER_OPTIONS,
  FILTER_PARAMS,
  GRAIN_OPTIONS,
  GRIT_PARAMS,
  MOTION_OPTIONS,
  MOTION_PARAMS,
  setFilterType,
  SPACE_PARAMS,
  LAYER_KIND_HINT,
  LAYER_KIND_LABEL,
  layerEnvParams,
  layerName,
  layerParams,
  layerPitchParams,
  MATERIAL_OPTIONS,
  NOISE_OPTIONS,
  WAVE_OPTIONS,
  type ParamDef,
} from '../app/params';
import {
  channelsUsed,
  getSample,
  waveformPath,
  type SampleLayer,
  CONSOLE,
  consoleLimits,
  layerStatus,
  LAYER_KINDS,
  MAX_LAYERS,
  type FmLayer,
  type Layer,
  type LayerKind,
  type ModalLayer,
  type NoiseLayer,
  type Recipe,
  type ScatterLayer,
  type ToneLayer,
} from '../engine';
import { ParamSlider, type SliderHandlers } from './ParamSlider';
import { Button, Checkbox, DropdownButton, Group, Select } from './xp/controls';
import { AddIcon, CopyIcon, DeleteIcon, InfoIcon, LayerIcon, MoveIcon, OpenIcon, SaveIcon, WarningIcon } from './xp/icons';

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

export function BasicsTab({ recipe, h, onLoop }: { recipe: Recipe; h: SliderHandlers; onLoop: (on: boolean) => void }) {
  return (
    <div className="bw-basics">
      <div className="bw-row bw-loop">
        <span data-tip="The end flows straight back into the start, so the sound can repeat forever without a gap.">
          <Checkbox checked={recipe.loop} onChange={onLoop}>
            Seamless loop
          </Checkbox>
        </span>
        <span className="bw-note">
          {recipe.loop
            ? 'Plays again and again at a steady level – press Stop or Esc to end it.'
            : 'For wind, rain, fire, engines and other sounds that keep going.'}
        </span>
      </div>
      <ParamGrid defs={BASIC_PARAMS} recipe={recipe} h={h} />
    </div>
  );
}

/** Gelbe Hinweisleiste wie die Informationsleiste in XP-Programmen. */
export function InfoBar({ children, action, warn }: { children: ReactNode; action?: ReactNode; warn?: boolean }) {
  return (
    <div className="bw-infobar" role="note">
      {warn ? <WarningIcon size={16} /> : <InfoIcon size={16} />}
      <span>{children}</span>
      {action}
    </div>
  );
}

export function EffectsTab({
  recipe,
  h,
  edit,
  onLimits,
}: {
  recipe: Recipe;
  h: SliderHandlers;
  edit: Edit;
  onLimits: (on: boolean) => void;
}) {
  const limits = consoleLimits(recipe);
  return (
    <div className="bw-effects">
      {limits && (
        <InfoBar action={<Button onClick={() => onLimits(false)}>Turn limits off</Button>}>
          Console limits are on: an 8-bit sound chip has no filter, drive, room or movement. Bitcrush, sample rate and echo still work.
        </InfoBar>
      )}
      <Group label="Filter">
        <label className="bw-inline bw-filter-type">
          Type:
          <Select
            label="Filter type"
            value={recipe.filter.type}
            options={FILTER_OPTIONS}
            disabled={limits}
            onChange={(v) => edit((d) => setFilterType(d, v))}
          />
        </label>
        <ParamGrid defs={FILTER_PARAMS} recipe={recipe} h={h} />
      </Group>
      <Group label="Lo-fi">
        <ParamGrid defs={GRIT_PARAMS} recipe={recipe} h={h} />
      </Group>
      <Group label="Echo and room">
        <ParamGrid defs={SPACE_PARAMS} recipe={recipe} h={h} />
      </Group>
      <Group label="Movement">
        <label className="bw-inline bw-filter-type">
          Shape:
          <Select
            label="Movement shape"
            value={recipe.motion.shape}
            options={MOTION_OPTIONS}
            disabled={limits}
            onChange={(v) => edit((d) => void (d.motion.shape = v))}
          />
        </label>
        <ParamGrid defs={MOTION_PARAMS} recipe={recipe} h={h} />
      </Group>
    </div>
  );
}

export interface LayerActions {
  select: (id: string) => void;
  add: (kind: LayerKind) => void;
  /** Aufnahme wählen: neue Sample-Ebene (ohne id) oder neue Aufnahme für die Ebene id. */
  pickSample: (id?: string) => void;
  duplicate: (id: string) => void;
  remove: (id: string) => void;
  move: (id: string, dir: -1 | 1) => void;
  mute: (id: string) => void;
  solo: (id: string) => void;
}

const WAVE_LABEL = Object.fromEntries(WAVE_OPTIONS.map((o) => [o.value, o.label])) as Record<string, string>;
const NOISE_LABEL = Object.fromEntries(NOISE_OPTIONS.map((o) => [o.value, o.label])) as Record<string, string>;
const MATERIAL_LABEL = Object.fromEntries(MATERIAL_OPTIONS.map((o) => [o.value, o.label])) as Record<string, string>;
const GRAIN_LABEL: Record<ScatterLayer['grain'], string> = { tick: 'Ticks', drop: 'Drops', ping: 'Pings' };

function layerSummary(l: Layer): string {
  switch (l.kind) {
    case 'tone':
      return WAVE_LABEL[l.wave];
    case 'noise':
      return `${NOISE_LABEL[l.color]} noise`;
    case 'fm':
      return `${WAVE_LABEL[l.wave]} ${l.ratio.toFixed(2)}:1`;
    case 'modal':
      return MATERIAL_LABEL[l.material];
    case 'scatter':
      return `${GRAIN_LABEL[l.grain]} ${l.density < 10 ? l.density.toFixed(1) : Math.round(l.density)}/s`;
    case 'sample':
      return l.name ? (l.name.length > 14 ? `${l.name.slice(0, 13)}…` : l.name) : 'no file';
  }
}

/** Kleine Wellenform der ganzen Aufnahme; der gewählte Ausschnitt ist hell hervorgehoben. */
function SampleView({ l }: { l: SampleLayer }) {
  const s = getSample(l.sample);
  if (!s) return null;
  const path = waveformPath(s.data, 400, 60, 160);
  return (
    <div className="bw-sample-view" aria-label={`Waveform of ${s.name}, ${(s.data.length / s.rate).toFixed(2)} seconds`} role="img">
      <svg viewBox="0 0 400 60" preserveAspectRatio="none" aria-hidden="true">
        <rect x={l.start * 400} y="0" width={(l.end - l.start) * 400} height="60" fill="#0E3D0E" />
        <path d={path} fill="#3CFF3C" />
        {/* außerhalb des Ausschnitts abgedunkelt */}
        <rect x="0" y="0" width={l.start * 400} height="60" fill="#000" opacity="0.65" />
        <rect x={l.end * 400} y="0" width={(1 - l.end) * 400} height="60" fill="#000" opacity="0.65" />
        <line x1={l.start * 400} x2={l.start * 400} y1="0" y2="60" stroke="#FFE14A" vectorEffect="non-scaling-stroke" />
        <line x1={l.end * 400} x2={l.end * 400} y1="0" y2="60" stroke="#FFE14A" vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="bw-display-time is-right">{(s.data.length / s.rate).toFixed(2)} s</span>
    </div>
  );
}

/** Layers-Reiter: Liste der Ebenen links, Eigenschaften der gewählten Ebene rechts. */
export function LayersTab({
  recipe,
  selected,
  h,
  edit,
  actions,
}: {
  recipe: Recipe;
  selected: string | null;
  h: SliderHandlers;
  edit: Edit;
  actions: LayerActions;
}) {
  const i = Math.max(0, recipe.layers.findIndex((l) => l.id === selected));
  const l = recipe.layers[i];
  const status = layerStatus(recipe);
  const limits = consoleLimits(recipe);
  const lStatus = status.get(l.id);
  const full = recipe.layers.length >= MAX_LAYERS;
  const name = layerName(recipe, i);
  const setOn = (fn: (d: Layer) => void) =>
    edit((d) => {
      const x = d.layers[i];
      if (x) fn(x);
    });

  const onListKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const j = Math.min(recipe.layers.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)));
    actions.select(recipe.layers[j].id);
    e.currentTarget.querySelectorAll<HTMLButtonElement>('.bw-layer-pick')[j]?.focus();
  };

  return (
    <div className="bw-layers">
      <div className="bw-row bw-layer-tools">
        <DropdownButton
          label="Add layer"
          icon={<AddIcon />}
          disabled={full}
          tip={full ? `A sound can have up to ${MAX_LAYERS} layers.` : 'Add a new layer to this sound.'}
          onHint={h.onHint}
          items={LAYER_KINDS.map((k) => ({
            label: k === 'sample' ? 'Sample from file...' : LAYER_KIND_LABEL[k],
            icon: <LayerIcon kind={k} />,
            hint: LAYER_KIND_HINT[k],
            onSelect: () => (k === 'sample' ? actions.pickSample() : actions.add(k)),
          }))}
        />
        <Button disabled={full} onClick={() => actions.duplicate(l.id)} data-tip="Duplicate the selected layer">
          <CopyIcon /> Duplicate
        </Button>
        <Button disabled={recipe.layers.length <= 1} onClick={() => actions.remove(l.id)} data-tip="Delete the selected layer">
          <DeleteIcon /> Delete
        </Button>
        <span className="bw-tool-gap" />
        <Button className="is-icon" aria-label="Move layer up" data-tip="Move up" disabled={i === 0} onClick={() => actions.move(l.id, -1)}>
          <MoveIcon />
        </Button>
        <Button
          className="is-icon"
          aria-label="Move layer down"
          data-tip="Move down"
          disabled={i === recipe.layers.length - 1}
          onClick={() => actions.move(l.id, 1)}
        >
          <MoveIcon down />
        </Button>
        <span className="bw-note">
          {recipe.layers.length} of {MAX_LAYERS} layers
          {limits && ` · ${channelsUsed(recipe)} of ${CONSOLE.channels} chip channels`}
        </span>
      </div>

      <div className="bw-layer-split">
        <div className="bw-layerlist" role="group" aria-label="Layers" onKeyDown={onListKey}>
          {recipe.layers.map((x, k) => (
            <div key={x.id} className={`bw-layerrow${x.id === l.id ? ' is-selected' : ''}${status.get(x.id)?.plays ? '' : ' is-silent'}`}>
              <button
                type="button"
                className="bw-layer-pick"
                aria-pressed={x.id === l.id}
                tabIndex={x.id === l.id ? 0 : -1}
                onClick={() => actions.select(x.id)}
              >
                <LayerIcon kind={x.kind} />
                <span className="bw-layer-name">
                  {layerName(recipe, k)}
                  {status.get(x.id)?.note && (
                    <span className="bw-layer-flag" data-tip={status.get(x.id)?.note ?? undefined}>
                      {status.get(x.id)?.plays ? <InfoIcon size={12} /> : <WarningIcon size={12} />}
                    </span>
                  )}
                </span>
                <span className="bw-layer-sum">
                  {layerSummary(x)} · {Math.round(x.level * 100)}%
                </span>
              </button>
              <button
                type="button"
                className="xp-btn is-mini"
                aria-pressed={x.mute}
                aria-label={`Mute ${layerName(recipe, k)}`}
                data-tip="Mute: silence this layer"
                onClick={() => actions.mute(x.id)}
              >
                M
              </button>
              <button
                type="button"
                className="xp-btn is-mini is-solo"
                aria-pressed={x.solo}
                aria-label={`Solo ${layerName(recipe, k)}`}
                data-tip="Solo: hear only the layers marked solo"
                onClick={() => actions.solo(x.id)}
              >
                S
              </button>
            </div>
          ))}
        </div>

        <div className="bw-layer-props">
          <Group label={`${name} – ${LAYER_KIND_LABEL[l.kind]}`}>
            <p className="bw-note bw-kind-hint">{LAYER_KIND_HINT[l.kind]}</p>
            {lStatus?.note && <InfoBar warn={!lStatus.plays}>{lStatus.note}</InfoBar>}
            <div className="bw-layer-opts">
              {l.kind === 'tone' && (
                <>
                  <label className="bw-inline">
                    Wave:
                    <Select label={`${name} wave`} value={l.wave} options={WAVE_OPTIONS} onChange={(v) => setOn((d) => void ((d as ToneLayer).wave = v))} />
                  </label>
                  <label className="bw-inline">
                    Pulse width:
                    <Select
                      label={`${name} pulse width`}
                      value={l.duty}
                      options={DUTY_OPTIONS.some((o) => o.value === l.duty) ? DUTY_OPTIONS : [...DUTY_OPTIONS, { value: l.duty, label: `${Math.round(l.duty * 100)}%` }]}
                      disabled={l.wave !== 'square'}
                      onChange={(v) => setOn((d) => void ((d as ToneLayer).duty = v))}
                    />
                  </label>
                </>
              )}
              {l.kind === 'noise' && (
                <>
                  <label className="bw-inline">
                    Color:
                    <Select label={`${name} color`} value={l.color} options={NOISE_OPTIONS} onChange={(v) => setOn((d) => void ((d as NoiseLayer).color = v))} />
                  </label>
                  <Checkbox checked={l.trackPitch} onChange={(v) => setOn((d) => void ((d as NoiseLayer).trackPitch = v))}>
                    Follows pitch
                  </Checkbox>
                </>
              )}
              {l.kind === 'fm' && (
                <label className="bw-inline">
                  Wave:
                  <Select label={`${name} wave`} value={l.wave} options={WAVE_OPTIONS} onChange={(v) => setOn((d) => void ((d as FmLayer).wave = v))} />
                </label>
              )}
              {l.kind === 'scatter' && (
                <label className="bw-inline">
                  Sound:
                  <Select
                    label={`${name} sound`}
                    value={l.grain}
                    options={GRAIN_OPTIONS}
                    onChange={(v) => setOn((d) => void ((d as ScatterLayer).grain = v))}
                  />
                </label>
              )}
              {l.kind === 'sample' && (
                <>
                  <div className="bw-row bw-sample-file">
                    <span>
                      File: <b>{l.name || '(none)'}</b>
                    </span>
                    <Button onClick={() => actions.pickSample(l.id)} data-tip="Choose a WAV, OGG or MP3 file (or drop one onto the window)">
                      <OpenIcon size={16} /> {l.sample ? 'Replace...' : 'Choose file...'}
                    </Button>
                  </div>
                  <SampleView l={l} />
                  <div className="bw-row">
                    <Checkbox checked={l.reverse} onChange={(v) => setOn((d) => void ((d as SampleLayer).reverse = v))}>
                      Backwards
                    </Checkbox>
                    <span data-tip="Repeats the cut part for as long as the layer's envelope lasts.">
                      <Checkbox checked={l.loop} onChange={(v) => setOn((d) => void ((d as SampleLayer).loop = v))}>
                        Loop
                      </Checkbox>
                    </span>
                    <span data-tip="Pitch sweeps, jumps and vibrato change the playback speed.">
                      <Checkbox checked={l.trackPitch} onChange={(v) => setOn((d) => void ((d as SampleLayer).trackPitch = v))}>
                        Follows pitch
                      </Checkbox>
                    </span>
                  </div>
                </>
              )}
              {l.kind === 'modal' && (
                <label className="bw-inline">
                  Material:
                  <Select
                    label={`${name} material`}
                    value={l.material}
                    options={MATERIAL_OPTIONS}
                    onChange={(v) => setOn((d) => void ((d as ModalLayer).material = v))}
                  />
                </label>
              )}
            </div>
            <ParamGrid defs={layerParams(recipe, i)} recipe={recipe} h={h} />
          </Group>

          <Group label="Pitch">
            <Checkbox checked={l.pitch !== null} onChange={(own) => setOn((d) => void (d.pitch = own ? structuredClone(recipe.pitch) : null))}>
              Own pitch for this layer
            </Checkbox>
            {l.pitch ? (
              <ParamGrid defs={layerPitchParams(i)} recipe={recipe} h={h} />
            ) : (
              <p className="bw-note">Follows the main pitch from the Basics tab.</p>
            )}
          </Group>

          <Group label="Envelope">
            <Checkbox
              checked={l.env !== null}
              onChange={(own) =>
                setOn((d) => void (d.env = own ? { delay: 0, attack: recipe.attack, sustain: recipe.sustain, length: recipe.length } : null))
              }
            >
              Own envelope and start delay
            </Checkbox>
            {l.env ? (
              <ParamGrid defs={layerEnvParams(i)} recipe={recipe} h={h} />
            ) : (
              <p className="bw-note">
                {recipe.loop ? 'Plays steadily through the whole loop.' : 'Follows the main length, attack and hold from the Basics tab.'}
              </p>
            )}
          </Group>
        </div>
      </div>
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
  loop,
  children,
}: {
  loop?: boolean;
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
        {playing && <span key={playId} className="bw-playhead" style={{ animationDuration: `${duration}s`, animationIterationCount: loop ? 'infinite' : 1 }} onAnimationEnd={onPlayEnd} />}
      </button>
      <span className="bw-display-time is-left">0.00 s</span>
      <span className="bw-display-time is-right">{duration.toFixed(2)} s</span>
      {children}
    </div>
  );
}
