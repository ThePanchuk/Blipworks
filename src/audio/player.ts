/**
 * Spielt gerenderte Samples ab. Die Klangerzeugung passiert vorher in der Engine –
 * Web Audio dient hier nur als Lautsprecher-Ausgang.
 */
let ctx: AudioContext | null = null;
let current: AudioBufferSourceNode | null = null;

/** loop = true: endlos wiederholen (nahtlose Schleifen), bis stopPlayback kommt. */
export function playSamples(samples: Float32Array, sampleRate: number, loop = false): void {
  const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!C) return;
  ctx ??= new C();
  void ctx.resume();
  stopPlayback();
  const buf = ctx.createBuffer(1, samples.length, sampleRate);
  buf.copyToChannel(new Float32Array(samples), 0);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = loop;
  src.connect(ctx.destination);
  src.onended = () => {
    if (current === src) current = null;
  };
  src.start();
  current = src;
}

export function stopPlayback(): void {
  if (!current) return;
  try {
    current.stop();
  } catch {
    // war schon zu Ende
  }
  current = null;
}
