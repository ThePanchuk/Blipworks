/**
 * Symbole im Stil von Windows XP, komplett selbst gezeichnet (keine fremden Grafiken).
 * XP-Regeln, an die sich alle Symbole halten:
 *  - Licht kommt von oben links: Verläufe von hell (oben links) nach satt (unten rechts),
 *  - Umrisse in einer dunklen Variante der Füllfarbe, nie reines Schwarz,
 *  - Glanzlicht auf runden Formen, weicher Schlagschatten nach unten rechts,
 *  - Gegenstände leicht räumlich (Würfel, Ordner, Diskette).
 * Werkzeugleiste: 24 px, Aufgabenleiste und Listen: 16 px.
 */
import { useId, type ReactElement, type ReactNode } from 'react';
import type { CategoryId, LayerKind } from '../../engine';

type P = { size?: number };
type Stop = [offset: number, color: string, opacity?: number];

function useUid(): string {
  return 'i' + useId().replace(/[^a-zA-Z0-9_-]/g, '');
}

function Lin({ id, stops, x1 = 0, y1 = 0, x2 = 0, y2 = 1 }: { id: string; stops: Stop[]; x1?: number; y1?: number; x2?: number; y2?: number }) {
  return (
    <linearGradient id={id} x1={x1} y1={y1} x2={x2} y2={y2}>
      {stops.map(([o, c, a], i) => (
        <stop key={i} offset={o} stopColor={c} stopOpacity={a ?? 1} />
      ))}
    </linearGradient>
  );
}

function Rad({ id, stops, cx = 0.35, cy = 0.3, r = 0.75 }: { id: string; stops: Stop[]; cx?: number; cy?: number; r?: number }) {
  return (
    <radialGradient id={id} cx={cx} cy={cy} r={r}>
      {stops.map(([o, c, a], i) => (
        <stop key={i} offset={o} stopColor={c} stopOpacity={a ?? 1} />
      ))}
    </radialGradient>
  );
}

/** Rahmen für ein Symbol: eindeutige IDs für Verläufe und ein weicher XP-Schlagschatten. */
function Icon({ size, vb = 24, shadow = true, children }: { size: number; vb?: number; shadow?: boolean; children: (u: string) => ReactNode }) {
  const u = useUid();
  return (
    <svg width={size} height={size} viewBox={`0 0 ${vb} ${vb}`} aria-hidden="true" focusable="false" className="xp-icon">
      {shadow && (
        <defs>
          <filter id={`${u}sh`} x="-20%" y="-20%" width="150%" height="150%">
            <feDropShadow dx={vb / 32} dy={vb / 28} stdDeviation={vb / 48} floodColor="#000000" floodOpacity="0.28" />
          </filter>
        </defs>
      )}
      <g filter={shadow ? `url(#${u}sh)` : undefined}>{children(u)}</g>
    </svg>
  );
}

/** Glänzende Kugel (Play, Stop, Info). */
function Orb({ u, light, mid, dark, line }: { u: string; light: string; mid: string; dark: string; line: string }) {
  return (
    <>
      <defs>
        <Rad id={`${u}orb`} stops={[[0, light], [0.55, mid], [1, dark]]} cx={0.4} cy={0.35} r={0.7} />
        <Lin id={`${u}gl`} stops={[[0, '#FFFFFF', 0.9], [1, '#FFFFFF', 0.05]]} />
      </defs>
      <circle cx="12" cy="12" r="10.5" fill={`url(#${u}orb)`} stroke={line} strokeWidth="1" />
      <ellipse cx="11" cy="7" rx="7" ry="4.2" fill={`url(#${u}gl)`} />
    </>
  );
}

// ---------------------------------------------------------------- Programm

/** Blipworks: Metall-Lautsprecher mit orangen Schallwellen. */
export function AppIcon({ size = 16 }: P): ReactElement {
  return (
    <Icon size={size}>
      {(u) => (
        <>
          <defs>
            <Lin id={`${u}b`} stops={[[0, '#FFFFFF'], [0.5, '#C9D2DF'], [1, '#8492A9']]} x2={1} y2={1} />
            <Lin id={`${u}c`} stops={[[0, '#7E8CA3'], [1, '#3F4B60']]} x2={1} />
            <Lin id={`${u}w`} stops={[[0, '#FFD27A'], [1, '#E46A00']]} />
          </defs>
          <path d="M3 8.5h4l6-5v17l-6-5H3z" fill={`url(#${u}b)`} stroke="#4A566C" strokeLinejoin="round" />
          <path d="M7 8.5v7" stroke={`url(#${u}c)`} strokeWidth="1.2" />
          <path d="M15.5 8.5a4.5 4.5 0 0 1 0 7" fill="none" stroke="#A44A00" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M15.5 8.5a4.5 4.5 0 0 1 0 7" fill="none" stroke={`url(#${u}w)`} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M18.2 5.5a8.5 8.5 0 0 1 0 13" fill="none" stroke="#A44A00" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M18.2 5.5a8.5 8.5 0 0 1 0 13" fill="none" stroke={`url(#${u}w)`} strokeWidth="1.8" strokeLinecap="round" />
        </>
      )}
    </Icon>
  );
}

// ---------------------------------------------------------------- Werkzeugleiste

export function PlayIcon({ size = 24 }: P): ReactElement {
  return (
    <Icon size={size}>
      {(u) => (
        <>
          <Orb u={u} light="#B8F79E" mid="#43B93A" dark="#1B7A17" line="#14590F" />
          <defs>
            <Lin id={`${u}t`} stops={[[0, '#FFFFFF'], [1, '#D9EFD5']]} />
          </defs>
          <path d="M9.3 6.8v10.4l8.2-5.2z" fill={`url(#${u}t)`} stroke="#1B6B16" strokeWidth="0.8" strokeLinejoin="round" />
        </>
      )}
    </Icon>
  );
}

export function StopIcon({ size = 24 }: P): ReactElement {
  return (
    <Icon size={size}>
      {(u) => (
        <>
          <Orb u={u} light="#C2DAFF" mid="#3F7EE8" dark="#1A47B0" line="#123A8F" />
          <defs>
            <Lin id={`${u}t`} stops={[[0, '#FFFFFF'], [1, '#D6E2F7']]} />
          </defs>
          <rect x="7.6" y="7.6" width="8.8" height="8.8" rx="1.2" fill={`url(#${u}t)`} stroke="#183F95" strokeWidth="0.8" />
        </>
      )}
    </Icon>
  );
}

/** Generate: räumlicher Würfel. */
export function DiceIcon({ size = 24 }: P): ReactElement {
  return (
    <Icon size={size}>
      {(u) => (
        <>
          <defs>
            <Lin id={`${u}t`} stops={[[0, '#FFFFFF'], [1, '#E8EDF7']]} />
            <Lin id={`${u}l`} stops={[[0, '#F2F5FB'], [1, '#CDD6E8']]} x2={1} y2={1} />
            <Lin id={`${u}r`} stops={[[0, '#D3DBEC'], [1, '#A9B6D2']]} x2={1} y2={1} />
            <Rad id={`${u}p`} stops={[[0, '#FF6E6E'], [1, '#B50E1E']]} />
          </defs>
          <path d="M12 2.2l9 4.4-9 4.6-9-4.6z" fill={`url(#${u}t)`} />
          <path d="M3 6.6l9 4.6v10.3l-9-4.7z" fill={`url(#${u}l)`} />
          <path d="M12 11.2l9-4.6v10.2l-9 4.7z" fill={`url(#${u}r)`} />
          <path d="M12 2.2l9 4.4v10.2l-9 4.7-9-4.7V6.6z M3 6.6l9 4.6 9-4.6 M12 11.2v10.3" fill="none" stroke="#56698F" strokeWidth="0.9" strokeLinejoin="round" />
          <ellipse cx="12" cy="6.7" rx="1.7" ry="0.95" fill={`url(#${u}p)`} />
          <ellipse cx="5.8" cy="10.9" rx="1" ry="1.25" fill={`url(#${u}p)`} />
          <ellipse cx="9.3" cy="16.6" rx="1" ry="1.25" fill={`url(#${u}p)`} />
          <ellipse cx="14.4" cy="12.4" rx="1" ry="1.25" fill={`url(#${u}p)`} />
          <ellipse cx="16.5" cy="14.4" rx="1" ry="1.25" fill={`url(#${u}p)`} />
          <ellipse cx="18.7" cy="16.3" rx="1" ry="1.25" fill={`url(#${u}p)`} />
        </>
      )}
    </Icon>
  );
}

/** Funkeln mit vier Zacken. */
function Sparkle({ x, y, r, fill, line }: { x: number; y: number; r: number; fill: string; line?: string }) {
  const k = r * 0.28;
  return (
    <path
      d={`M${x} ${y - r}L${x + k} ${y - k}L${x + r} ${y}L${x + k} ${y + k}L${x} ${y + r}L${x - k} ${y + k}L${x - r} ${y}L${x - k} ${y - k}z`}
      fill={fill}
      stroke={line}
      strokeWidth={line ? 0.6 : 0}
      strokeLinejoin="round"
    />
  );
}

/** Mutate: Zauberstab mit goldenem Stern. */
export function WandIcon({ size = 24 }: P): ReactElement {
  return (
    <Icon size={size}>
      {(u) => (
        <>
          <defs>
            <Lin id={`${u}w`} stops={[[0, '#5A5F70'], [0.5, '#22252E'], [1, '#0B0C10']]} x2={1} y2={0} />
            <Rad id={`${u}s`} stops={[[0, '#FFFBD0'], [0.5, '#FFD21F'], [1, '#D98E00']]} cx={0.45} cy={0.4} r={0.65} />
          </defs>
          <path d="M3.2 19.4l10-10 1.6 1.6-10 10z" fill={`url(#${u}w)`} stroke="#0B0C10" strokeWidth="0.6" strokeLinejoin="round" />
          <path d="M11.4 11.2l1.8-1.8 1.6 1.6-1.8 1.8z" fill="#FFFFFF" stroke="#7D8194" strokeWidth="0.5" />
          <path
            d="M16.8 1.8l1.35 3.3 3.55.3-2.7 2.3.85 3.45-3.05-1.85-3.05 1.85.85-3.45-2.7-2.3 3.55-.3z"
            fill={`url(#${u}s)`}
            stroke="#A86A00"
            strokeWidth="0.8"
            strokeLinejoin="round"
          />
          <Sparkle x={7} y={5.2} r={2.2} fill="#9CC8FF" line="#3D73C9" />
          <Sparkle x={20.6} y={14.6} r={1.8} fill="#FFFFFF" line="#3D73C9" />
        </>
      )}
    </Icon>
  );
}

/** Rückgängig: blauer, gebogener XP-Pfeil. Redo ist das Spiegelbild. */
export function UndoIcon({ size = 24, redo = false }: P & { redo?: boolean }): ReactElement {
  return (
    <Icon size={size}>
      {(u) => (
        <g transform={redo ? 'translate(24 0) scale(-1 1)' : undefined}>
          <defs>
            <Lin id={`${u}a`} stops={[[0, '#9CC6FF'], [1, '#2463DA']]} />
          </defs>
          <path d="M19.5 19.5c0-7.5-4.5-10.5-10.5-9" fill="none" stroke="#0E3A93" strokeWidth="5.4" strokeLinecap="round" />
          <path d="M19.5 19.5c0-7.5-4.5-10.5-10.5-9" fill="none" stroke={`url(#${u}a)`} strokeWidth="3.4" strokeLinecap="round" />
          <path d="M2.6 11.2l7.6-6.4.6 11.6z" fill={`url(#${u}a)`} stroke="#0E3A93" strokeWidth="1" strokeLinejoin="round" />
        </g>
      )}
    </Icon>
  );
}

/** Blatt Papier mit Eselsohr (Grundlage für New und Export). */
function Page({ u }: { u: string }) {
  return (
    <>
      <defs>
        <Lin id={`${u}pg`} stops={[[0, '#FFFFFF'], [1, '#DCE4F2']]} x2={1} y2={1} />
        <Lin id={`${u}pf`} stops={[[0, '#F5F7FB'], [1, '#B9C6DE']]} x2={1} y2={1} />
      </defs>
      <path d="M5 2.5h9.5l4.5 4.5v14.5H5z" fill={`url(#${u}pg)`} stroke="#6E80A3" strokeLinejoin="round" />
      <path d="M14.5 2.5V7H19z" fill={`url(#${u}pf)`} stroke="#6E80A3" strokeLinejoin="round" />
    </>
  );
}

export function NewIcon({ size = 24 }: P): ReactElement {
  return (
    <Icon size={size}>
      {(u) => (
        <>
          <Page u={u} />
          <path d="M8 15h1.6l1.2-3.4 2 6 1.3-3.6 .9 1H16.5" fill="none" stroke="#E07800" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round" />
          <defs>
            <Rad id={`${u}st`} stops={[[0, '#FFFFFF'], [0.45, '#FFF07A'], [1, '#F2B400']]} cx={0.5} cy={0.5} r={0.6} />
          </defs>
          <path
            d="M5 1l1 2.6 2.7-.8-1.5 2.4 2.4 1.4-2.8.4.3 2.8L5 8l-2.1 1.8.3-2.8-2.8-.4L2.8 5.2 1.3 2.8 4 3.6z"
            fill={`url(#${u}st)`}
            stroke="#C58A00"
            strokeWidth="0.6"
            strokeLinejoin="round"
          />
        </>
      )}
    </Icon>
  );
}

export function OpenIcon({ size = 24 }: P): ReactElement {
  return (
    <Icon size={size}>
      {(u) => (
        <>
          <defs>
            <Lin id={`${u}b`} stops={[[0, '#F9DC82'], [1, '#E0A93A']]} />
            <Lin id={`${u}f`} stops={[[0, '#FFF2BF'], [0.5, '#FBD873'], [1, '#EDB441']]} />
          </defs>
          <path d="M2 5.5h6.5l2 2H19v3H2z" fill={`url(#${u}b)`} stroke="#A9741C" strokeLinejoin="round" />
          <path d="M2 5.5V20h17V10.5" fill={`url(#${u}b)`} stroke="#A9741C" strokeLinejoin="round" />
          <path d="M6.5 8.5h11.5v6H6.5z" fill="#FFFFFF" stroke="#9AA6BD" strokeWidth="0.7" />
          <path d="M2 20l3.6-8.8H23L19 20z" fill={`url(#${u}f)`} stroke="#A9741C" strokeLinejoin="round" />
        </>
      )}
    </Icon>
  );
}

/** Speichern: blaue Diskette mit Metallschieber und Etikett. */
export function SaveIcon({ size = 24 }: P): ReactElement {
  return (
    <Icon size={size}>
      {(u) => (
        <>
          <defs>
            <Lin id={`${u}d`} stops={[[0, '#7FA2EC'], [0.4, '#3E68C9'], [1, '#22429A']]} x2={1} y2={1} />
            <Lin id={`${u}m`} stops={[[0, '#FFFFFF'], [0.5, '#D4D8DF'], [1, '#9BA3B1']]} x2={1} />
            <Lin id={`${u}l`} stops={[[0, '#FFFFFF'], [1, '#E3E8F2']]} />
          </defs>
          <path d="M3 3.5a1 1 0 0 1 1-1h14l3 3v15a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z" fill={`url(#${u}d)`} stroke="#172F72" strokeLinejoin="round" />
          <rect x="7" y="2.5" width="10" height="6.5" fill={`url(#${u}m)`} stroke="#5D6676" strokeWidth="0.8" />
          <rect x="13.2" y="3.6" width="2.2" height="4.2" fill="#3E4655" />
          <rect x="5.5" y="12" width="13" height="8.5" rx="0.6" fill={`url(#${u}l)`} stroke="#7B8AAB" strokeWidth="0.7" />
          <path d="M7.5 14.6h9M7.5 16.6h9M7.5 18.6h6" stroke="#9AAACF" strokeWidth="0.8" />
        </>
      )}
    </Icon>
  );
}

export function ExportIcon({ size = 24 }: P): ReactElement {
  return (
    <Icon size={size}>
      {(u) => (
        <>
          <Page u={u} />
          <path d="M7.5 10.5v6M9.8 9v9M12.1 11.5v4" stroke="#3A7BD5" strokeWidth="1.4" strokeLinecap="round" />
          <defs>
            <Lin id={`${u}ar`} stops={[[0, '#A6F08F'], [1, '#2C9A22']]} />
          </defs>
          <path d="M12.5 15.2h5v-3.2l5.5 5-5.5 5v-3.2h-5z" fill={`url(#${u}ar)`} stroke="#1A6512" strokeWidth="0.9" strokeLinejoin="round" />
        </>
      )}
    </Icon>
  );
}

export function InfoIcon({ size = 32 }: P): ReactElement {
  return (
    <Icon size={size}>
      {(u) => (
        <>
          <Orb u={u} light="#CFE2FF" mid="#3F7EE8" dark="#1846B0" line="#123A8F" />
          <circle cx="12" cy="7.3" r="1.7" fill="#FFFFFF" />
          <path d="M10.3 10.5h3v7h1.4v1.6H9.6v-1.6H11v-5.4h-.7z" fill="#FFFFFF" />
        </>
      )}
    </Icon>
  );
}

/** Warnung: gelbes Dreieck mit Ausrufezeichen (für Fehlermeldungen). */
export function WarningIcon({ size = 32 }: P): ReactElement {
  return (
    <Icon size={size}>
      {(u) => (
        <>
          <defs>
            <Lin id={`${u}y`} stops={[[0, '#FFF6B5'], [0.5, '#FFD833'], [1, '#E8A400']]} x2={0.4} y2={1} />
          </defs>
          <path d="M12 2.2L22.6 20.5H1.4z" fill={`url(#${u}y)`} stroke="#A06A00" strokeWidth="1" strokeLinejoin="round" />
          <path d="M10.9 8h2.2l-.4 7.2h-1.4z" fill="#262626" />
          <circle cx="12" cy="17.6" r="1.2" fill="#262626" />
        </>
      )}
    </Icon>
  );
}

// ---------------------------------------------------------------- Kategorien (16 px)

function CoinIco({ u }: { u: string }) {
  return (
    <>
      <defs>
        <Rad id={`${u}g`} stops={[[0, '#FFF8C4'], [0.5, '#F7CB2D'], [1, '#C48A00']]} cx={0.38} cy={0.32} r={0.75} />
        <Lin id={`${u}i`} stops={[[0, '#D79E00'], [1, '#FFE68A']]} x2={1} y2={1} />
      </defs>
      <circle cx="12" cy="12" r="10" fill={`url(#${u}g)`} stroke="#8F6200" strokeWidth="1.2" />
      <circle cx="12" cy="12" r="6.8" fill="none" stroke={`url(#${u}i)`} strokeWidth="1.4" />
      <path d="M12 7.5l1.3 3 3.2.2-2.5 2 .8 3.1-2.8-1.7-2.8 1.7.8-3.1-2.5-2 3.2-.2z" fill="#FFF3B0" stroke="#B07D00" strokeWidth="0.6" strokeLinejoin="round" />
    </>
  );
}

function JumpIco({ u }: { u: string }) {
  return (
    <>
      <defs>
        <Rad id={`${u}b`} stops={[[0, '#FFD0C8'], [0.45, '#F04A3A'], [1, '#A3140B']]} cx={0.38} cy={0.32} r={0.75} />
      </defs>
      <path d="M2.5 21.5c2-9 5-13 8-13" fill="none" stroke="#6E7E9E" strokeWidth="1.4" strokeDasharray="2 1.6" strokeLinecap="round" />
      <path d="M1.5 22h21" stroke="#5C8A3A" strokeWidth="2" strokeLinecap="round" />
      <circle cx="15.5" cy="7.5" r="6" fill={`url(#${u}b)`} stroke="#7E0E06" strokeWidth="1" />
      <ellipse cx="14" cy="5.2" rx="2.8" ry="1.6" fill="#FFFFFF" opacity="0.6" />
    </>
  );
}

function LaserIco({ u }: { u: string }) {
  return (
    <>
      <defs>
        <Lin id={`${u}r`} stops={[[0, '#FF9AA8'], [0.5, '#FF2442'], [1, '#B3001B']]} x2={0} y2={1} />
      </defs>
      <g transform="rotate(-35 12 12)">
        <rect x="0.5" y="9" width="17" height="6" rx="3" fill={`url(#${u}r)`} stroke="#8A0014" strokeWidth="0.9" />
        <rect x="2" y="11" width="14" height="2" rx="1" fill="#FFFFFF" opacity="0.85" />
      </g>
      <Sparkle x={18.5} y={6} r={5} fill="#FFF7C2" line="#E08A00" />
      <circle cx="18.5" cy="6" r="1.4" fill="#FFFFFF" />
    </>
  );
}

function ExplosionIco({ u }: { u: string }) {
  return (
    <>
      <defs>
        <Rad id={`${u}e`} stops={[[0, '#FFFBD6'], [0.35, '#FFE14A'], [0.7, '#FF8A1C'], [1, '#D9360B']]} cx={0.5} cy={0.5} r={0.55} />
      </defs>
      <path
        d="M12 1l2.2 5.3 5.2-3-1.2 5.8 5.3 1.2-4.6 3.4 4 4.2-5.8-.2.4 5.6-4.5-3.8-3.6 4.4-.6-5.7-5.6 1.4 3.2-4.8L1 11.3l5.5-1.8-2.6-5.2 5.6 2z"
        fill={`url(#${u}e)`}
        stroke="#9C2A05"
        strokeWidth="0.9"
        strokeLinejoin="round"
      />
    </>
  );
}

function HitIco({ u }: { u: string }) {
  return (
    <>
      <defs>
        <Lin id={`${u}h`} stops={[[0, '#FFFFFF'], [1, '#FFE27A']]} />
      </defs>
      <path
        d="M5 3l4.5 5 2-6 2 6.2L19 3.5l-1.8 6.8 5.3.7-5 3.3 3.5 5.2-6.2-2.2L13.5 23l-2.7-6-5.3 4.3 1.6-6.4L1.5 14l5-3.2z"
        fill={`url(#${u}h)`}
        stroke="#D01F12"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <path d="M9.5 10.5l5 4M14.5 10.5l-5 4" stroke="#D01F12" strokeWidth="1.6" strokeLinecap="round" />
    </>
  );
}

function PowerupIco({ u }: { u: string }) {
  return (
    <>
      <defs>
        <Lin id={`${u}a`} stops={[[0, '#C4FFAE'], [0.5, '#4CC93E'], [1, '#1E8418']]} x2={1} y2={1} />
      </defs>
      <path d="M12 1.5l9 9.5h-5.2v11H8.2V11H3z" fill={`url(#${u}a)`} stroke="#14600F" strokeWidth="1" strokeLinejoin="round" />
      <path d="M12 4.3l5.4 5.7" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.7" strokeLinecap="round" />
      <Sparkle x={20} y={19} r={3.2} fill="#FFF7B5" line="#C98A00" />
    </>
  );
}

function UiIco({ u }: { u: string }) {
  return (
    <>
      <defs>
        <Lin id={`${u}k`} stops={[[0, '#FFFFFF'], [0.86, '#ECEBE6'], [1, '#D6D0C5']]} />
      </defs>
      <rect x="1.5" y="4" width="16" height="9" rx="2" fill={`url(#${u}k)`} stroke="#003C74" />
      <path d="M4.5 8.5h10" stroke="#7A8AA6" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M11 9.5v12.2l3-3 2.2 4.6 2.2-1-2.2-4.5h4.3z" fill="#FFFFFF" stroke="#000000" strokeWidth="1" strokeLinejoin="round" />
    </>
  );
}

function MagicIco({ u }: { u: string }) {
  return (
    <>
      <defs>
        <Rad id={`${u}p`} stops={[[0, '#F4D6FF'], [0.5, '#A64DF0'], [1, '#5E1798']]} cx={0.38} cy={0.4} r={0.7} />
        <Lin id={`${u}c`} stops={[[0, '#D9A066'], [1, '#8A5424']]} x2={1} />
      </defs>
      <path d="M9.5 2.5h5v2.5h-5z" fill={`url(#${u}c)`} stroke="#5E3510" strokeWidth="0.8" />
      <path d="M10 5h4v3.6a7 7 0 1 1-4 0z" fill={`url(#${u}p)`} stroke="#4A0F7A" strokeWidth="1" strokeLinejoin="round" />
      <ellipse cx="9.6" cy="13" rx="2" ry="3" fill="#FFFFFF" opacity="0.45" />
      <circle cx="13.5" cy="16.5" r="1.1" fill="#FFFFFF" opacity="0.8" />
      <circle cx="11.6" cy="18.8" r="0.7" fill="#FFFFFF" opacity="0.8" />
      <Sparkle x={20} y={4} r={3} fill="#FFFFFF" line="#8A3FD0" />
    </>
  );
}

// ---------------------------------------------------------------- Geräusch-Kategorien (Etappe 5)

/** Schritte: zwei braune Schuhsohlen, versetzt. */
function FootstepsIco({ u }: { u: string }) {
  const sole = (x: number, y: number, rot: number) => (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <path d="M0-6.5c2.6 0 3.4 2 3.2 4.2-.2 2-1.2 3-1.2 4.3H-2c0-1.3-1-2.3-1.2-4.3-.2-2.2.6-4.2 3.2-4.2z" fill={`url(#${u}s)`} stroke="#5A3410" strokeWidth="0.8" />
      <rect x="-2.1" y="3" width="4.2" height="3.6" rx="1.8" fill={`url(#${u}s)`} stroke="#5A3410" strokeWidth="0.8" />
      <path d="M-1.4-4.3c.5-.8 1.6-1 2.4-.5" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.6" fill="none" strokeLinecap="round" />
    </g>
  );
  return (
    <>
      <defs>
        <Lin id={`${u}s`} stops={[[0, '#E3B47A'], [0.55, '#A8682A'], [1, '#6E3F12']]} x2={1} y2={1} />
      </defs>
      {sole(7.5, 14, -12)}
      {sole(16.5, 9, 12)}
    </>
  );
}

/** Tür: Holztür im Rahmen, leicht geöffnet, goldener Knauf. */
function DoorIco({ u }: { u: string }) {
  return (
    <>
      <defs>
        <Lin id={`${u}f`} stops={[[0, '#C9D2DF'], [1, '#7C8AA0']]} x2={1} />
        <Lin id={`${u}d`} stops={[[0, '#E7B677'], [0.5, '#B9773A'], [1, '#7A4718']]} x2={1} y2={0.4} />
      </defs>
      <rect x="4" y="1.5" width="15" height="21" rx="1" fill="#2B2F3A" stroke="#4F5A6E" />
      <path d="M5 2.5l11.5 1.6v17.2L5 22z" fill={`url(#${u}d)`} stroke="#5E3510" strokeWidth="0.9" strokeLinejoin="round" />
      <path d="M7.2 5.2l6.8.9v5.4l-6.8-.4zM7.2 13l6.8.2v5.6l-6.8.5z" fill="none" stroke="#6E3F12" strokeWidth="0.7" opacity="0.8" />
      <circle cx="14.3" cy="12.8" r="1.2" fill="#FFD84A" stroke="#9A6A00" strokeWidth="0.6" />
      <path d="M6 3.6l4 .5" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.6" strokeLinecap="round" />
    </>
  );
}

/** Schuss: Messing-Patrone mit Bewegungsstrichen. */
function GunshotIco({ u }: { u: string }) {
  return (
    <>
      <defs>
        <Lin id={`${u}c`} stops={[[0, '#FFF1B8'], [0.45, '#E2B23A'], [1, '#9C6A00']]} x2={0} y2={1} />
        <Lin id={`${u}t`} stops={[[0, '#F2C8A6'], [0.5, '#C0763E'], [1, '#7C3E12']]} x2={0} y2={1} />
      </defs>
      <g transform="rotate(-30 12 12)">
        <path d="M8 8.5h8.5c2.8 0 5 1.6 5.5 3.5-.5 1.9-2.7 3.5-5.5 3.5H8z" fill={`url(#${u}t)`} stroke="#5E2A08" strokeWidth="0.9" strokeLinejoin="round" />
        <rect x="2" y="8" width="7" height="8" rx="0.8" fill={`url(#${u}c)`} stroke="#7A5200" strokeWidth="0.9" />
        <path d="M3 9.6h5" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.7" strokeLinecap="round" />
      </g>
      <path d="M1.5 20.5l3-1.7M3 23l3-1.7M1 17.8l2.2-1.3" stroke="#7A8AA6" strokeWidth="1.2" strokeLinecap="round" />
    </>
  );
}

/** Glas: Weinglas mit Sprung und abspringender Scherbe. */
function GlassIco({ u }: { u: string }) {
  return (
    <>
      <defs>
        <Lin id={`${u}g`} stops={[[0, '#F4FBFF', 0.95], [0.6, '#A9D8F5', 0.85], [1, '#5FA3D6', 0.9]]} x2={1} y2={1} />
      </defs>
      <path d="M5 2h11l-.6 6.3A4.9 4.9 0 0 1 10.5 13a4.9 4.9 0 0 1-4.9-4.7z" fill={`url(#${u}g)`} stroke="#2F6E9E" strokeWidth="0.9" strokeLinejoin="round" />
      <path d="M10.5 13v6.5M7 21.5h7" stroke="#2F6E9E" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M12.5 2.5l-1.4 3 1.6 1.2-1.5 2.8" fill="none" stroke="#1D4F78" strokeWidth="0.8" strokeLinejoin="round" />
      <path d="M7 3.6c-.2 1.6 0 3.2.6 4.4" stroke="#FFFFFF" strokeWidth="1" opacity="0.8" strokeLinecap="round" />
      <path d="M18.5 3.5l3.2 1.2-1.6 2.6z" fill={`url(#${u}g)`} stroke="#2F6E9E" strokeWidth="0.7" strokeLinejoin="round" />
      <path d="M19 9.5l2.4.6-1.5 1.6z" fill={`url(#${u}g)`} stroke="#2F6E9E" strokeWidth="0.7" strokeLinejoin="round" />
    </>
  );
}

/** Wasser: glänzender blauer Tropfen. */
function WaterIco({ u }: { u: string }) {
  return (
    <>
      <defs>
        <Rad id={`${u}w`} stops={[[0, '#D8F1FF'], [0.5, '#3D9BF0'], [1, '#0B4FA8']]} cx={0.38} cy={0.55} r={0.7} />
      </defs>
      <path d="M12 1.5C9 6.5 4.8 10.6 4.8 15.3a7.2 7.2 0 0 0 14.4 0C19.2 10.6 15 6.5 12 1.5z" fill={`url(#${u}w)`} stroke="#0A3C80" strokeWidth="1" strokeLinejoin="round" />
      <path d="M8.3 14c-.3 2 .6 3.8 2.2 4.6" stroke="#FFFFFF" strokeWidth="1.5" opacity="0.8" strokeLinecap="round" fill="none" />
    </>
  );
}

/** Wind: drei geschwungene Luftlinien. */
function WindIco({ u }: { u: string }) {
  return (
    <>
      <defs>
        <Lin id={`${u}a`} stops={[[0, '#FFFFFF'], [1, '#8FB4E0']]} x2={1} />
      </defs>
      {[
        'M2 8h11.5a3 3 0 1 0-3-3',
        'M2 12.5h17a3 3 0 1 1-3 3',
        'M4 17h7.5a2.3 2.3 0 1 1-2.3 2.3',
      ].map((d, k) => (
        <g key={k}>
          <path d={d} fill="none" stroke="#3A5F94" strokeWidth="3" strokeLinecap="round" />
          <path d={d} fill="none" stroke={`url(#${u}a)`} strokeWidth="1.6" strokeLinecap="round" />
        </g>
      ))}
    </>
  );
}

/** Regen: graue Wolke mit blauen Tropfen. */
function RainIco({ u }: { u: string }) {
  return (
    <>
      <defs>
        <Lin id={`${u}c`} stops={[[0, '#FFFFFF'], [1, '#A9B4C4']]} />
        <Lin id={`${u}d`} stops={[[0, '#9FD3FF'], [1, '#1E6FD0']]} />
      </defs>
      <path d="M6.5 13.5a4 4 0 0 1-.4-8A5.5 5.5 0 0 1 16.6 4.4a4.6 4.6 0 0 1 1.6 9.1z" fill={`url(#${u}c)`} stroke="#5F6D82" strokeLinejoin="round" />
      {[
        [7, 16],
        [12, 17.5],
        [17, 16],
        [9.5, 20.5],
        [14.5, 21],
      ].map(([x, y], k) => (
        <path key={k} d={`M${x} ${y - 1.8}c-.9 1.3-1.3 2-1.3 2.6a1.3 1.3 0 0 0 2.6 0c0-.6-.4-1.3-1.3-2.6z`} fill={`url(#${u}d)`} stroke="#0F4A96" strokeWidth="0.5" />
      ))}
    </>
  );
}

/** Feuer: Flamme mit hellem Kern. */
function FireIco({ u }: { u: string }) {
  return (
    <>
      <defs>
        <Lin id={`${u}o`} stops={[[0, '#FFE14A'], [0.5, '#FF8A1C'], [1, '#D9360B']]} x2={0} y2={1} />
        <Lin id={`${u}i`} stops={[[0, '#FFFFFF'], [1, '#FFE680']]} x2={0} y2={1} />
      </defs>
      <path d="M12 1.5c1 3.6 5.8 5.8 6.5 10.6.8 5.4-2.8 10.4-6.5 10.4S4.7 19 5.4 14c.4-2.8 2-4.2 2.6-6.2 1 1.4 1.3 2.8 1.2 4.2C10.8 9.6 10 5 12 1.5z" fill={`url(#${u}o)`} stroke="#9C2A05" strokeWidth="0.9" strokeLinejoin="round" />
      <path d="M12 11c.8 2 3.2 3.3 3.2 6.2A3.2 3.2 0 0 1 12 20.6a3.2 3.2 0 0 1-3.2-3.4c0-1.6 1-2.4 1.5-3.6.6.6.8 1.3.8 2 .8-1.4.4-3 .9-4.6z" fill={`url(#${u}i)`} />
    </>
  );
}

/** Motor: Metall-Zahnrad. */
function EngineIco({ u }: { u: string }) {
  const teeth = Array.from({ length: 8 }, (_, k) => k * 45);
  return (
    <>
      <defs>
        <Rad id={`${u}m`} stops={[[0, '#FFFFFF'], [0.5, '#B9C3D1'], [1, '#5C6A80']]} cx={0.35} cy={0.3} r={0.8} />
      </defs>
      <g stroke="#3E4757" strokeWidth="0.9" strokeLinejoin="round" fill={`url(#${u}m)`}>
        {teeth.map((a) => (
          <rect key={a} x="10.2" y="1.2" width="3.6" height="5" rx="0.6" transform={`rotate(${a} 12 12)`} />
        ))}
        <circle cx="12" cy="12" r="7.6" />
      </g>
      <circle cx="12" cy="12" r="3" fill="#E9EDF3" stroke="#3E4757" strokeWidth="0.9" />
      <path d="M7.5 8.5a6 6 0 0 1 3.2-2.4" stroke="#FFFFFF" strokeWidth="1.2" opacity="0.8" strokeLinecap="round" fill="none" />
    </>
  );
}

const CATEGORY_DRAW: Record<CategoryId, (p: { u: string }) => ReactElement> = {
  coin: CoinIco,
  jump: JumpIco,
  laser: LaserIco,
  explosion: ExplosionIco,
  hit: HitIco,
  powerup: PowerupIco,
  ui: UiIco,
  magic: MagicIco,
  footsteps: FootstepsIco,
  door: DoorIco,
  gunshot: GunshotIco,
  glass: GlassIco,
  water: WaterIco,
  wind: WindIco,
  rain: RainIco,
  fire: FireIco,
  engine: EngineIco,
};

export function CategoryIcon({ id, size = 16 }: P & { id: CategoryId }): ReactElement {
  const Draw = CATEGORY_DRAW[id];
  return <Icon size={size}>{(u) => <Draw u={u} />}</Icon>;
}

// ---------------------------------------------------------------- Ebenen und Listen-Werkzeuge

/** Bildschirm-Kachel, auf der eine Welle gezeichnet ist (Grundlage der Ebenen-Symbole). */
function Screen({ u, top, bottom, line, children }: { u: string; top: string; bottom: string; line: string; children: ReactNode }) {
  return (
    <>
      <defs>
        <Lin id={`${u}sc`} stops={[[0, top], [1, bottom]]} x2={0.6} y2={1} />
        <Lin id={`${u}sg`} stops={[[0, '#FFFFFF', 0.55], [1, '#FFFFFF', 0]]} />
      </defs>
      <rect x="2" y="3" width="20" height="18" rx="3" fill={`url(#${u}sc)`} stroke={line} />
      {children}
      <path d="M3 6a2.5 2.5 0 0 1 2.5-2.5h13A2.5 2.5 0 0 1 21 6v3H3z" fill={`url(#${u}sg)`} />
    </>
  );
}

function ToneLayerIco({ u }: { u: string }) {
  return (
    <Screen u={u} top="#6FA8FF" bottom="#1C4FC2" line="#103A94">
      <path d="M4 12c2-6 4-6 6 0s4 6 6 0 3-5 4-3" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
    </Screen>
  );
}

function NoiseLayerIco({ u }: { u: string }) {
  const bars = [6, 13, 9, 16, 7, 14, 10, 17, 8, 12, 15, 9];
  return (
    <Screen u={u} top="#B9C2CF" bottom="#5D6878" line="#3E4757">
      {bars.map((h, k) => (
        <rect key={k} x={4 + k * 1.4} y={12 - h / 3} width="0.9" height={(h * 2) / 3} fill="#FFFFFF" />
      ))}
    </Screen>
  );
}

function FmLayerIco({ u }: { u: string }) {
  return (
    <Screen u={u} top="#FFB36B" bottom="#D24E00" line="#8F3300">
      <path d="M4 12c1-5 1.5-5 2.5 0s1.5 5 2.5 0 1-5 2 0 3 5 4 0 3-6 5-2" fill="none" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
    </Screen>
  );
}

function ModalLayerIco({ u }: { u: string }) {
  return (
    <>
      <defs>
        <Lin id={`${u}bl`} stops={[[0, '#FFF3B0'], [0.45, '#F4C430'], [1, '#B37A00']]} x2={1} y2={0.3} />
      </defs>
      <path d="M12 2.5c-4 0-6 3-6 7.5 0 3.5-1.5 5.5-3.5 7h19c-2-1.5-3.5-3.5-3.5-7 0-4.5-2-7.5-6-7.5z" fill={`url(#${u}bl)`} stroke="#8A5A00" strokeLinejoin="round" />
      <rect x="10.8" y="1" width="2.4" height="2.2" rx="1" fill="#B37A00" />
      <circle cx="12" cy="19.8" r="2.2" fill="#8A5A00" />
      <path d="M8.5 6.5c-.8 1.3-1 2.6-1 4" stroke="#FFFFFF" strokeWidth="1.3" strokeLinecap="round" opacity="0.8" />
    </>
  );
}

/** Streu-Ebene: Bildschirm mit verstreuten Tropfen und Funken. */
function ScatterLayerIco({ u }: { u: string }) {
  const dots: [number, number, number][] = [
    [5.5, 9, 1.1], [9, 14.5, 0.8], [11.5, 8, 1.3], [14.5, 15.5, 1], [17.5, 10, 0.8], [7.5, 18, 0.7], [18.5, 17.5, 1.1], [13.5, 11.5, 0.6],
  ];
  return (
    <Screen u={u} top="#7FE0C8" bottom="#13876C" line="#0A5C49">
      {dots.map(([x, y, r], k) => (
        <circle key={k} cx={x} cy={y} r={r} fill="#FFFFFF" />
      ))}
    </Screen>
  );
}

/** Sample-Ebene: silbernes Mikrofon mit Gitterkorb. */
function SampleLayerIco({ u }: { u: string }) {
  return (
    <>
      <defs>
        <Rad id={`${u}h`} stops={[[0, '#FFFFFF'], [0.5, '#C9D2DF'], [1, '#6B7890']]} cx={0.35} cy={0.3} r={0.8} />
        <Lin id={`${u}b`} stops={[[0, '#5A6476'], [0.5, '#2B313C'], [1, '#14181F']]} x2={1} y2={0} />
      </defs>
      <path d="M6 11.5a6 6 0 0 0 12 0" fill="none" stroke="#4F5A6E" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M12 17.5v3.5M8.5 22h7" stroke="#4F5A6E" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="8" y="1.5" width="8" height="14" rx="4" fill={`url(#${u}h)`} stroke="#3E4757" />
      <path d="M8.6 5.5h6.8M8.3 8h7.4M8.3 10.5h7.4M8.6 13h6.8" stroke="#6B7890" strokeWidth="0.7" opacity="0.8" />
      <rect x="10.2" y="14.2" width="3.6" height="3.4" rx="0.6" fill={`url(#${u}b)`} />
      <ellipse cx="10.4" cy="4" rx="1.3" ry="1.8" fill="#FFFFFF" opacity="0.8" />
    </>
  );
}

const LAYER_DRAW: Record<LayerKind, (p: { u: string }) => ReactElement> = {
  tone: ToneLayerIco,
  noise: NoiseLayerIco,
  fm: FmLayerIco,
  modal: ModalLayerIco,
  scatter: ScatterLayerIco,
  sample: SampleLayerIco,
};

export function LayerIcon({ kind, size = 16 }: P & { kind: LayerKind }): ReactElement {
  const Draw = LAYER_DRAW[kind];
  return <Icon size={size}>{(u) => <Draw u={u} />}</Icon>;
}

/** Hinzufügen: grünes, glänzendes Plus. */
export function AddIcon({ size = 16 }: P): ReactElement {
  return (
    <Icon size={size}>
      {(u) => (
        <>
          <defs>
            <Lin id={`${u}a`} stops={[[0, '#C9FFB4'], [0.5, '#4CC93E'], [1, '#1E8418']]} x2={1} y2={1} />
          </defs>
          <path d="M9 2.5h6v6.5h6.5v6H15v6.5H9V15H2.5V9H9z" fill={`url(#${u}a)`} stroke="#14600F" strokeLinejoin="round" />
          <path d="M10.3 4v6.3H4" fill="none" stroke="#FFFFFF" strokeWidth="1.1" opacity="0.7" />
        </>
      )}
    </Icon>
  );
}

/** Löschen: rotes XP-Kreuz. */
export function DeleteIcon({ size = 16 }: P): ReactElement {
  return (
    <Icon size={size}>
      {(u) => (
        <>
          <defs>
            <Lin id={`${u}d`} stops={[[0, '#FFB2A3'], [0.5, '#E8361E'], [1, '#A1140A']]} x2={1} y2={1} />
          </defs>
          <path
            d="M6 2.5l6 6 6-6 3.5 3.5-6 6 6 6-3.5 3.5-6-6-6 6-3.5-3.5 6-6-6-6z"
            fill={`url(#${u}d)`}
            stroke="#7A0E06"
            strokeLinejoin="round"
          />
        </>
      )}
    </Icon>
  );
}

/** Duplizieren: zwei hintereinander liegende Blätter. */
export function CopyIcon({ size = 16 }: P): ReactElement {
  return (
    <Icon size={size}>
      {(u) => (
        <>
          <defs>
            <Lin id={`${u}p`} stops={[[0, '#FFFFFF'], [1, '#DCE4F2']]} x2={1} y2={1} />
          </defs>
          <path d="M3 2.5h9l3 3v11H3z" fill={`url(#${u}p)`} stroke="#6E80A3" strokeLinejoin="round" />
          <path d="M9 7.5h9l3 3v11H9z" fill={`url(#${u}p)`} stroke="#6E80A3" strokeLinejoin="round" />
          <path d="M11.5 13h7M11.5 15.5h7M11.5 18h5" stroke="#9AAACF" strokeWidth="1" />
        </>
      )}
    </Icon>
  );
}

/** Gelber Ordner: zu, offen oder mit Stern für „neu“. */
export function FolderIcon({ size = 16, open = false, add = false }: P & { open?: boolean; add?: boolean }): ReactElement {
  return (
    <Icon size={size}>
      {(u) => (
        <>
          <defs>
            <Lin id={`${u}b`} stops={[[0, '#F9DC82'], [1, '#E0A93A']]} />
            <Lin id={`${u}f`} stops={[[0, '#FFF6CF'], [0.5, '#FBD873'], [1, '#EDB441']]} />
          </defs>
          <path d="M2 5.5a1 1 0 0 1 1-1h6l2 2.5h9a1 1 0 0 1 1 1V20H2z" fill={`url(#${u}b)`} stroke="#A9741C" strokeLinejoin="round" />
          {open ? (
            <path d="M2 20l3.4-9.5H23.2L20 20z" fill={`url(#${u}f)`} stroke="#A9741C" strokeLinejoin="round" />
          ) : (
            <path d="M2 9.5h19V20H2z" fill={`url(#${u}f)`} stroke="#A9741C" strokeLinejoin="round" />
          )}
          {add && (
            <>
              <defs>
                <Rad id={`${u}s`} stops={[[0, '#FFFFFF'], [0.45, '#FFF07A'], [1, '#F2B400']]} cx={0.5} cy={0.5} r={0.6} />
              </defs>
              <path
                d="M17.5 1l1.4 3.4 3.5-1-2 3 3 1.8-3.5.5.4 3.6-2.8-2.3-2.7 2.3.4-3.6-3.6-.5 3.1-1.8-2-3 3.5 1z"
                fill={`url(#${u}s)`}
                stroke="#C58A00"
                strokeWidth="0.8"
                strokeLinejoin="round"
              />
            </>
          )}
        </>
      )}
    </Icon>
  );
}

/** Umbenennen: Eingabefeld mit Textmarke. */
export function RenameIcon({ size = 16 }: P): ReactElement {
  return (
    <Icon size={size}>
      {(u) => (
        <>
          <defs>
            <Lin id={`${u}r`} stops={[[0, '#FFFFFF'], [1, '#DCE6F8']]} />
          </defs>
          <rect x="1.5" y="6.5" width="21" height="11" fill={`url(#${u}r)`} stroke="#4A6EA9" />
          <rect x="4" y="9.5" width="8" height="5" fill="#316AC5" />
          <path d="M13 3.5c1.6 0 2.5.6 2.5 1.8v13.4c0 1.2-.9 1.8-2.5 1.8M18 3.5c-1.6 0-2.5.6-2.5 1.8M18 20.5c-1.6 0-2.5-.6-2.5-1.8" fill="none" stroke="#1B1B1B" strokeWidth="1.5" strokeLinecap="round" />
        </>
      )}
    </Icon>
  );
}

/** Spiel im Webbrowser: Fenster mit Spielfeld und Klangwellen. */
export function WebGameIcon({ size = 16 }: P): ReactElement {
  return (
    <Icon size={size}>
      {(u) => (
        <>
          <defs>
            <Lin id={`${u}t`} stops={[[0, '#5AA0FF'], [1, '#0A4AD6']]} />
            <Lin id={`${u}s`} stops={[[0, '#EAF4FF'], [1, '#A9CFF5']]} />
            <Lin id={`${u}g`} stops={[[0, '#7FD64F'], [1, '#2F8F1D']]} />
          </defs>
          <rect x="1.5" y="2.5" width="21" height="17" rx="1.5" fill={`url(#${u}s)`} stroke="#1D3F8A" />
          <path d="M2 8V4a1 1 0 0 1 1-1h18a1 1 0 0 1 1 1v4z" fill={`url(#${u}t)`} />
          <rect x="17" y="4.2" width="3" height="2.4" fill="#E8553A" />
          <path d="M2 15.5h20V18a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z" fill={`url(#${u}g)`} />
          <circle cx="8" cy="12" r="2.6" fill="#FFCF3F" stroke="#A66A00" />
          <path d="M13 10a3 3 0 0 1 0 4.4M15.8 9a5.4 5.4 0 0 1 0 6" fill="none" stroke="#D65F00" strokeWidth="1.6" strokeLinecap="round" />
        </>
      )}
    </Icon>
  );
}

/** Pfeil nach oben/unten zum Verschieben. */
export function MoveIcon({ size = 16, down = false }: P & { down?: boolean }): ReactElement {
  return (
    <Icon size={size}>
      {(u) => (
        <g transform={down ? 'rotate(180 12 12)' : undefined}>
          <defs>
            <Lin id={`${u}m`} stops={[[0, '#A9CCFF'], [1, '#2463DA']]} x2={1} y2={1} />
          </defs>
          <path d="M12 2.5l8.5 9H15v10H9v-10H3.5z" fill={`url(#${u}m)`} stroke="#0E3A93" strokeLinejoin="round" />
        </g>
      )}
    </Icon>
  );
}

/** Kleines Dreieck für Aufklapp-Knöpfe. */
export function DropArrow(): ReactElement {
  return (
    <svg width="7" height="4" viewBox="0 0 7 4" aria-hidden="true">
      <path d="M0 0h7L3.5 4z" fill="currentColor" />
    </svg>
  );
}

// ---------------------------------------------------------------- kleine Glyphen (ohne Schatten)

export function ChevronIcon({ up, color = '#215DC6' }: { up: boolean; color?: string }): ReactElement {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" style={up ? undefined : { transform: 'rotate(180deg)' }}>
      <path d="M1.5 5l3.5-3.5L8.5 5M1.5 9l3.5-3.5L8.5 9" fill="none" stroke={color} strokeWidth="1.5" />
    </svg>
  );
}

export function CheckMark(): ReactElement {
  return (
    <svg width="9" height="9" viewBox="0 0 9 9" aria-hidden="true">
      <path d="M1 4.5l2.2 2.2L8 1.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

export function Bullet(): ReactElement {
  return (
    <svg width="7" height="7" viewBox="0 0 7 7" aria-hidden="true">
      <circle cx="3.5" cy="3.5" r="3" fill="currentColor" />
    </svg>
  );
}

export function CloseX({ size = 11, color = '#FFFFFF' }: P & { color?: string }): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 11 11" aria-hidden="true">
      <path d="M1.5 1.5l8 8M9.5 1.5l-8 8" stroke={color} strokeWidth="2" />
    </svg>
  );
}
