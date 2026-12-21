/** Blipworks player – plays Blipworks recipes directly in your web game. See README.md. MIT licence. */

/** A recipe as an object, for example the parsed content of a .blip file. */
export type RecipeData = object;

/** A sound pack as an object, for example the parsed content of a file saved with “Save sounds for a web game”. */
export interface PackData {
  blipworks: number;
  sounds: Record<string, RecipeData>;
  samples?: Record<string, object>;
}

export interface PlayerOptions {
  /** Use the AudioContext of your game instead of a new one. */
  context?: AudioContext;
  /** Where the sound goes, for example your own effects bus. Default: the speakers. */
  output?: AudioNode;
  /** Overall volume, 1 = 100 %. */
  volume?: number;
  /** How many sounds can play at the same time (default 32). When full, the oldest one stops. */
  maxVoices?: number;
}

export interface LoadOptions {
  /** Prepare several slightly different versions, so repeated sounds don't get boring: a number for all, or per name. */
  variations?: number | Record<string, number>;
  /** How different the variations are (default “subtle”). */
  spread?: 'subtle' | 'clear';
  /** For a loading bar. */
  onProgress?: (done: number, total: number) => void;
}

export interface PlayOptions {
  /** 1 = 100 % (default). */
  volume?: number;
  /** Speed and pitch, 1 = normal, 2 = one octave up. */
  rate?: number;
  /** −1 = left, 0 = center, 1 = right. */
  pan?: number;
  /** Repeat until stopped. Default: as set in the recipe (“Seamless loop”). */
  loop?: boolean;
}

/** One playing sound. */
export interface Voice {
  readonly playing: boolean;
  /** Resolves when the sound is over or was stopped. */
  readonly ended: Promise<void>;
  /** Fade in seconds. */
  stop(fade?: number): void;
  setVolume(volume: number, fade?: number): void;
  setRate(rate: number, fade?: number): void;
  setPan(pan: number): void;
}

export class BlipPlayer {
  constructor(options?: PlayerOptions);
  readonly context: AudioContext;
  /** Names of all loaded sounds. */
  readonly names: string[];
  /** Overall volume, 1 = 100 %. */
  volume: number;
  muted: boolean;
  /**
   * Loads sounds and renders them once; playing them afterwards costs almost nothing.
   * - `load('sounds.json')` – a sound pack, by address or as an object
   * - `load({ coin: 'coin.blip', hit: recipeObject })` – single recipes under your own names
   * Resolves with the names that were loaded.
   */
  load(source: string | PackData | Record<string, string | RecipeData>, options?: LoadOptions): Promise<string[]>;
  has(name: string): boolean;
  /** Plays a sound. An unknown name logs a warning and stays silent. */
  play(name: string, options?: PlayOptions): Voice;
  /** Stops everything. Fade in seconds. */
  stopAll(fade?: number): void;
  /** Browsers keep audio locked until the first input. The player unlocks it by itself; call this only for special cases. */
  unlock(): void;
  /** Stops everything and frees the memory. */
  dispose(): void;
}
