/** Entwicklerseite (?icons): alle Symbole in 16, 24 und 48 px zum Prüfen nebeneinander. */
import type { ReactElement } from 'react';
import { CATEGORY_IDS, LAYER_KINDS } from '../engine';
import {
  AddIcon,
  AppIcon,
  CopyIcon,
  DeleteIcon,
  LayerIcon,
  MoveIcon,
  CategoryIcon,
  DiceIcon,
  ExportIcon,
  FolderIcon,
  InfoIcon,
  NewIcon,
  OpenIcon,
  PlayIcon,
  RenameIcon,
  WebGameIcon,
  SaveIcon,
  StopIcon,
  UndoIcon,
  WandIcon,
  WarningIcon,
} from './xp/icons';

const ICONS: [string, (size: number) => ReactElement][] = [
  ['App', (s) => <AppIcon size={s} />],
  ['Play', (s) => <PlayIcon size={s} />],
  ['Stop', (s) => <StopIcon size={s} />],
  ['Generate', (s) => <DiceIcon size={s} />],
  ['Mutate', (s) => <WandIcon size={s} />],
  ['Undo', (s) => <UndoIcon size={s} />],
  ['Redo', (s) => <UndoIcon size={s} redo />],
  ['New', (s) => <NewIcon size={s} />],
  ['Open', (s) => <OpenIcon size={s} />],
  ['Save', (s) => <SaveIcon size={s} />],
  ['Export', (s) => <ExportIcon size={s} />],
  ['Info', (s) => <InfoIcon size={s} />],
  ['Warning', (s) => <WarningIcon size={s} />],
  ['Add', (s) => <AddIcon size={s} />],
  ['Duplicate', (s) => <CopyIcon size={s} />],
  ['Delete', (s) => <DeleteIcon size={s} />],
  ['Folder', (s) => <FolderIcon size={s} />],
  ['Folder open', (s) => <FolderIcon size={s} open />],
  ['New folder', (s) => <FolderIcon size={s} add />],
  ['Rename', (s) => <RenameIcon size={s} />],
  ['Web game', (s) => <WebGameIcon size={s} />],
  ['Move up', (s) => <MoveIcon size={s} />],
  ['Move down', (s) => <MoveIcon size={s} down />],
  ...LAYER_KINDS.map((k): [string, (size: number) => ReactElement] => [`layer ${k}`, (s) => <LayerIcon kind={k} size={s} />]),
  ...CATEGORY_IDS.map((id): [string, (size: number) => ReactElement] => [id, (s) => <CategoryIcon id={id} size={s} />]),
];

export function IconSheet() {
  return (
    <div style={{ background: '#ECE9D8', minHeight: '100vh', padding: 16, display: 'flex', flexWrap: 'wrap', gap: 10, alignContent: 'flex-start' }}>
      {ICONS.map(([name, draw]) => (
        <div key={name} style={{ width: 120, background: '#FFFFFF', border: '1px solid #ACA899', padding: 8, display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center' }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
            {draw(16)}
            {draw(24)}
            {draw(48)}
          </div>
          <span>{name}</span>
        </div>
      ))}
    </div>
  );
}
