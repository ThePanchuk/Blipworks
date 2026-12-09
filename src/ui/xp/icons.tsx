/** Eigene, im XP-Stil gezeichnete Symbole (keine fremden Grafiken). */
import type { ReactElement } from 'react';

type P = { size?: number };

export function AppIcon({ size = 16 }: P): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true">
      <rect x="1" y="1" width="14" height="14" rx="2" fill="#FFB000" stroke="#8A4B00" />
      <path d="M3 8h2l1.5-4 3 8 1.5-4h2" fill="none" stroke="#5A2E00" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export function PlayIcon({ size = 22 }: P): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" aria-hidden="true">
      <defs>
        <radialGradient id="ic-play" cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#7DE27D" />
          <stop offset="1" stopColor="#1E8E1E" />
        </radialGradient>
      </defs>
      <circle cx="11" cy="11" r="10" fill="url(#ic-play)" stroke="#16661A" />
      <path d="M8.5 6.5v9l7-4.5z" fill="#FFFFFF" />
    </svg>
  );
}

export function StopIcon({ size = 22 }: P): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" aria-hidden="true">
      <defs>
        <radialGradient id="ic-stop" cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#8FB2F7" />
          <stop offset="1" stopColor="#2552B8" />
        </radialGradient>
      </defs>
      <circle cx="11" cy="11" r="10" fill="url(#ic-stop)" stroke="#183C8C" />
      <rect x="7" y="7" width="8" height="8" rx="1" fill="#FFFFFF" />
    </svg>
  );
}

export function DiceIcon({ size = 22 }: P): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" aria-hidden="true">
      <rect x="2" y="2" width="18" height="18" rx="4" fill="#FFFFFF" stroke="#4A6FB5" />
      <circle cx="7" cy="7" r="1.8" fill="#C8102E" />
      <circle cx="11" cy="11" r="1.8" fill="#C8102E" />
      <circle cx="15" cy="15" r="1.8" fill="#C8102E" />
    </svg>
  );
}

export function WandIcon({ size = 22 }: P): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" aria-hidden="true">
      <path d="M4 18L14 8" stroke="#6B4A1E" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M16 2l1 3 3 1-3 1-1 3-1-3-3-1 3-1z" fill="#F2B705" stroke="#B07D00" strokeWidth="0.6" />
    </svg>
  );
}

export function UndoIcon({ size = 22, redo = false }: P & { redo?: boolean }): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" aria-hidden="true" style={redo ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M8 6H4V2" fill="none" stroke="#1F5FAD" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M4.5 6.5A7.5 7.5 0 1 1 6 17" fill="none" stroke="#2F7FE0" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function NewIcon({ size = 22 }: P): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" aria-hidden="true">
      <path d="M5 2h8l4 4v14H5z" fill="#FFFFFF" stroke="#7A8AA6" />
      <path d="M13 2v4h4" fill="#E6ECF7" stroke="#7A8AA6" />
      <path d="M8 13h2l1-3 2 6 1-3h1" fill="none" stroke="#E08A00" strokeWidth="1.4" />
    </svg>
  );
}

export function OpenIcon({ size = 22 }: P): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" aria-hidden="true">
      <path d="M2 6h6l2 2h8v10H2z" fill="#F7D774" stroke="#B88A1C" />
      <path d="M2 18l3-7h16l-3 7z" fill="#FBE59C" stroke="#B88A1C" />
    </svg>
  );
}

export function SaveIcon({ size = 22 }: P): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" aria-hidden="true">
      <rect x="3" y="2" width="16" height="18" rx="1" fill="#3C64C8" stroke="#1E3A8A" />
      <rect x="6" y="2" width="10" height="6" fill="#FFFFFF" />
      <rect x="12" y="3" width="2" height="4" fill="#3C64C8" />
      <rect x="6" y="12" width="10" height="7" fill="#DDE6F8" />
    </svg>
  );
}

export function ExportIcon({ size = 22 }: P): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" aria-hidden="true">
      <path d="M4 3h10l4 4v12H4z" fill="#FFFFFF" stroke="#7A8AA6" />
      <path d="M7 15V9m3 6V7m3 8v-4" stroke="#2FA82F" strokeWidth="1.8" />
      <path d="M12 17h7m-3-3l3 3-3 3" fill="none" stroke="#C8102E" strokeWidth="1.6" />
    </svg>
  );
}

export function InfoIcon({ size = 32 }: P): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <radialGradient id="ic-info" cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#9CC2FF" />
          <stop offset="1" stopColor="#1C55C9" />
        </radialGradient>
      </defs>
      <circle cx="16" cy="16" r="14" fill="url(#ic-info)" stroke="#123E9A" />
      <circle cx="16" cy="9.5" r="2.2" fill="#FFFFFF" />
      <rect x="14" y="13.5" width="4" height="11" rx="1" fill="#FFFFFF" />
    </svg>
  );
}

export function ChevronIcon({ up }: { up: boolean }): ReactElement {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" style={up ? undefined : { transform: 'rotate(180deg)' }}>
      <path d="M1.5 5l3.5-3.5L8.5 5M1.5 9l3.5-3.5L8.5 9" fill="none" stroke="#215DC6" strokeWidth="1.5" />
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
