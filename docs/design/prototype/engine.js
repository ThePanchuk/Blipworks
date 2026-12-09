class Component extends DCLogic {
  state = this.initState();
  initState() {
    return { mode: 'retro', cat: 'coin', tab: '__FIRST__', p: this.preset('coin', 'retro'), pitch: 50, size: 50,
      wavePath: 'M0 50 L600 50', dur: '0.00', name: 'Coin 01', count: 1, toast: '', fmt: 'WAV', vars: 3 };
  }
  componentDidMount() { this.sched(this.state); }
  componentWillUnmount() { clearTimeout(this.tm); clearTimeout(this.tt); if (this.ac) this.ac.close(); }
  cats() {
    return [
      { id: 'coin', label: 'Coin', hint: 'Pickup, reward', no: '01' },
      { id: 'jump', label: 'Jump', hint: 'Hop, bounce', no: '02' },
      { id: 'laser', label: 'Laser', hint: 'Shot, zap', no: '03' },
      { id: 'boom', label: 'Explosion', hint: 'Blast, impact', no: '04' },
      { id: 'hit', label: 'Hit', hint: 'Hurt, punch', no: '05' },
      { id: 'power', label: 'Power-up', hint: 'Level up, heal', no: '06' },
      { id: 'ui', label: 'UI Click', hint: 'Menu, button', no: '07' },
      { id: 'magic', label: 'Magic', hint: 'Spell, sparkle', no: '08' }
    ];
  }
  D() { return { w: 'square', f0: 440, f1: 440, j: 0, ja: 0, len: .3, att: .003, tone: .6, noise: 0, lp: 16000, lp1: 0, vib: 0, drive: 0, crush: 0, space: 0 }; }
  preset(c, m) {
    const R = {
      coin: { f0: 988, f1: 988, j: 1.335, ja: .07, len: .38, crush: .6 },
      jump: { f0: 260, f1: 640, len: .26, crush: .55 },
      laser: { f0: 1500, f1: 160, len: .22, crush: .5 },
      boom: { tone: 0, noise: .9, lp: 5000, lp1: 150, len: .9, crush: .7 },
      hit: { f0: 320, f1: 70, noise: .5, lp: 6000, lp1: 500, len: .16, crush: .7 },
      power: { f0: 220, f1: 900, vib: 30, len: .6, crush: .5 },
      ui: { f0: 1500, f1: 1500, len: .05, crush: .6, tone: .45 },
      magic: { w: 'triangle', f0: 600, f1: 1600, vib: 45, len: .75, crush: .35 }
    };
    const Q = {
      coin: { w: 'sine', f0: 2093, f1: 2093, j: 1.5, ja: .06, len: .7, tone: .5, space: .35 },
      jump: { w: 'sine', f0: 180, f1: 420, len: .3, tone: .25, noise: .6, lp: 700, lp1: 3200, space: .1 },
      laser: { w: 'sawtooth', f0: 1800, f1: 140, len: .35, lp: 4000, lp1: 800, drive: .25, space: .3 },
      boom: { w: 'sine', f0: 70, f1: 28, tone: .7, noise: 1, lp: 1400, lp1: 90, len: 1.8, drive: .45, space: .35, att: .004 },
      hit: { w: 'sine', f0: 150, f1: 55, tone: .8, noise: .6, lp: 2600, lp1: 300, len: .2, drive: .3, space: .1 },
      power: { w: 'triangle', f0: 300, f1: 1200, vib: 8, len: .8, space: .45 },
      ui: { w: 'sine', f0: 1900, f1: 1300, len: .045, tone: .6, noise: .15, lp: 7000 },
      magic: { w: 'triangle', f0: 900, f1: 1800, vib: 25, len: 1.1, space: .6, tone: .45 }
    };
    return Object.assign(this.D(), (m === 'retro' ? R : Q)[c]);
  }
  jit(p, a) {
    const r = () => 1 + (Math.random() * 2 - 1) * a, q = Object.assign({}, p);
    q.f0 = Math.min(4000, Math.max(30, q.f0 * r())); q.f1 = Math.min(4000, Math.max(25, q.f1 * r()));
    q.len = Math.max(.03, q.len * r()); q.vib *= r(); q.lp = Math.min(16000, q.lp * r()); if (q.lp1) q.lp1 *= r();
    return q;
  }
  eff(s) {
    const k = Math.pow(2, (s.pitch - 50) / 25), L = Math.pow(2, (s.size - 50) / 35), p = s.p;
    return Object.assign({}, p, { f0: p.f0 * k, f1: p.f1 * k, len: p.len * L, ja: p.ja * L });
  }
  build(ctx, p, out, t) {
    const L = p.len, end = t + L;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(0.7, t + Math.max(.001, Math.min(p.att, L * .6)));
    amp.gain.exponentialRampToValueAtTime(0.0001, end);
    const f = ctx.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.setValueAtTime(Math.min(p.lp, ctx.sampleRate / 2 - 100), t);
    if (p.lp1) f.frequency.exponentialRampToValueAtTime(Math.min(p.lp1, ctx.sampleRate / 2 - 100), end);
    if (p.tone > 0) {
      const o = ctx.createOscillator(); o.type = p.w; o.frequency.setValueAtTime(p.f0, t);
      if (p.j) o.frequency.setValueAtTime(p.f0 * p.j, t + p.ja);
      else if (Math.abs(p.f1 - p.f0) > 1) o.frequency.exponentialRampToValueAtTime(Math.max(20, p.f1), end);
      if (p.vib > .5) { const v = ctx.createOscillator(), vg = ctx.createGain(); v.frequency.value = 12; vg.gain.value = p.vib; v.connect(vg); vg.connect(o.frequency); v.start(t); v.stop(end); }
      const g = ctx.createGain(); g.gain.value = p.tone; o.connect(g); g.connect(f); o.start(t); o.stop(end + .02);
    }
    if (p.noise > 0) {
      const n = Math.ceil(ctx.sampleRate * (L + .05)), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = p.noise; s.connect(g); g.connect(f); s.start(t);
    }
    let last = f;
    if (p.drive > 0 || p.crush > 0) {
      const ws = ctx.createWaveShaper(), c = new Float32Array(1024), steps = p.crush > 0 ? Math.round(Math.pow(2, 7 - p.crush * 5)) : 0, k = 1 + p.drive * 12;
      for (let i = 0; i < 1024; i++) { let y = Math.tanh((i / 511.5 - 1) * k) / Math.tanh(k); if (steps) y = Math.round(y * steps) / steps; c[i] = y; }
      ws.curve = c; f.connect(ws); last = ws;
    }
    last.connect(amp); amp.connect(out);
    if (p.space > 0) {
      const sr = ctx.sampleRate, n = Math.floor(sr * 1.6), ir = ctx.createBuffer(2, n, sr), cv = ctx.createConvolver(), sg = ctx.createGain();
      for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3); }
      cv.buffer = ir; sg.gain.value = p.space * .6; amp.connect(cv); cv.connect(sg); sg.connect(out);
    }
    return L + (p.space > 0 ? 1.6 : .05);
  }
  play(s) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    this.ac = this.ac || new C(); this.ac.resume();
    const g = this.ac.createGain(); g.gain.value = .8; g.connect(this.ac.destination);
    this.build(this.ac, this.eff(s || this.state), g, this.ac.currentTime + .03);
  }
  async wave(s) {
    if (typeof OfflineAudioContext === 'undefined') return;
    const p = this.eff(s), sr = 11025, dur = p.len + (p.space > 0 ? 1.6 : .05);
    const oc = new OfflineAudioContext(1, Math.ceil(sr * dur), sr);
    this.build(oc, p, oc.destination, 0);
    const d = (await oc.startRendering()).getChannelData(0), N = 160, step = Math.max(1, Math.floor(d.length / N)), m = [];
    let peak = .0001;
    for (let i = 0; i < N; i++) { let a = 0; for (let j = i * step; j < (i + 1) * step && j < d.length; j++) { const v = Math.abs(d[j]); if (v > a) a = v; } m.push(a); if (a > peak) peak = a; }
    const X = i => (i * 600 / (N - 1)).toFixed(1);
    let path = 'M0 50';
    for (let i = 0; i < N; i++) path += ' L' + X(i) + ' ' + (50 - m[i] / peak * 46).toFixed(1);
    for (let i = N - 1; i >= 0; i--) path += ' L' + X(i) + ' ' + (50 + m[i] / peak * 46).toFixed(1);
    this.setState({ wavePath: path + ' Z', dur: (p.len).toFixed(2) });
  }
  set(patch, play) { const ns = Object.assign({}, this.state, patch); this.setState(patch); if (play) this.play(ns); this.sched(ns); }
  sched(s) { clearTimeout(this.tm); this.tm = setTimeout(() => this.wave(s), 90); }
  label(c) { return this.cats().find(x => x.id === c).label; }
  nm(c, n) { return this.label(c) + ' ' + String(n).padStart(2, '0'); }
  pick(c) { const n = this.state.count + 1; this.set({ cat: c, p: this.preset(c, this.state.mode), pitch: 50, size: 50, count: n, name: this.nm(c, n) }, true); }
  mode(m) { const s = this.state, n = s.count + 1; this.set({ mode: m, p: this.preset(s.cat, m), pitch: 50, size: 50, count: n, name: this.nm(s.cat, n) }, true); }
  gen() {
    const s = this.state, n = s.count + 1; let q = this.jit(this.preset(s.cat, s.mode), .35);
    if (s.mode === 'retro' && Math.random() < .35) q.w = ['square', 'triangle', 'sawtooth'][Math.floor(Math.random() * 3)];
    this.set({ p: q, count: n, name: this.nm(s.cat, n) }, true);
  }
  mut() { this.set({ p: this.jit(this.state.p, .1) }, true); }
  setP(k, v) { this.set({ p: Object.assign({}, this.state.p, { [k]: v }) }); }
  sliders() {
    const s = this.state, p = s.p, self = this, st = Math.round((s.pitch - 50) / 25 * 12);
    const mk = (key, label, lo, hi, val, disp, apply) => ({ key, label, lo, hi, val: Math.max(0, Math.min(100, Math.round(val))), disp, set: e => apply(+e.target.value), done: () => self.play() });
    return {
      basics: [
        mk('pitch', 'Pitch', 'Lower', 'Higher', s.pitch, (st > 0 ? '+' : '') + st + ' st', v => self.set({ pitch: v })),
        mk('size', 'Length', 'Shorter', 'Longer', s.size, Math.round(self.eff(s).len * 1000) + ' ms', v => self.set({ size: v })),
        mk('att', 'Attack', 'Snappy', 'Soft', Math.log(p.att / .001) / Math.log(200) * 100, Math.max(1, Math.round(p.att * 1000)) + ' ms', v => self.setP('att', .001 * Math.pow(200, v / 100))),
        mk('vib', 'Vibrato', 'Steady', 'Wobbly', p.vib / 60 * 100, Math.round(p.vib) + ' Hz', v => self.setP('vib', v * .6))
      ],
      fx: [
        mk('lp', 'Brightness', 'Dark', 'Bright', Math.log(p.lp / 200) / Math.log(80) * 100, p.lp >= 1000 ? (p.lp / 1000).toFixed(1) + ' kHz' : Math.round(p.lp) + ' Hz', v => { const q = self.state.p, lp = 200 * Math.pow(80, v / 100); self.set({ p: Object.assign({}, q, { lp: lp, lp1: q.lp1 ? q.lp1 * lp / q.lp : 0 }) }); }),
        mk('drive', 'Drive', 'Clean', 'Dirty', p.drive * 100, Math.round(p.drive * 100) + '%', v => self.setP('drive', v / 100)),
        mk('crush', 'Bitcrush', 'Smooth', 'Crunchy', p.crush * 100, p.crush > 0 ? Math.round(8 - p.crush * 5) + ' bit' : 'off', v => self.setP('crush', v / 100)),
        mk('space', 'Room', 'Dry', 'Echo', p.space * 100, Math.round(p.space * 100) + '%', v => self.setP('space', v / 100))
      ],
      tone: mk('tone', 'Tone', '', '', p.tone * 100, Math.round(p.tone * 100) + '%', v => self.setP('tone', v / 100)),
      noise: mk('noise', 'Noise', '', '', p.noise * 100, Math.round(p.noise * 100) + '%', v => self.setP('noise', v / 100))
    };
  }
  renderVals() {
    const T = __THEME__, TABS = __TABS__;
    const s = this.state, self = this, isRetro = s.mode === 'retro', A = isRetro ? T.retro : T.real, sl = this.sliders();
    const on = a => a ? { bg: T.selBg || A, fg: T.selFg || T.onAcc, bd: T.selBd || A, sel: true, unsel: false } : { bg: T.idleBg, fg: T.idleFg, bd: T.idleBd, sel: false, unsel: true };
    const v = {
      accent: A, onAccent: T.onAcc, isRetro: isRetro, isReal: !isRetro,
      modeName: isRetro ? 'Retro 8-bit' : 'Realistic',
      modeNote: isRetro ? 'Console-style waves, bitcrushed, tiny and punchy.' : 'Layered noise, filters and room – closer to real life.',
      setRetro: () => self.mode('retro'), setReal: () => self.mode('realistic'), retro: on(isRetro), real: on(!isRetro),
      cats: this.cats().map(c => Object.assign({}, c, on(c.id === s.cat), { active: c.id === s.cat, pick: () => self.pick(c.id) })),
      tabs: TABS.map(t => Object.assign({ id: t[0], label: t[1], no: t[2] || '', sel: t[0] === s.tab, pick: () => self.setState({ tab: t[0] }) }, on(t[0] === s.tab))),
      basics: sl.basics, fx: sl.fx, toneSl: sl.tone, noiseSl: sl.noise, allSl: sl.basics.concat(sl.fx),
      waves: [['square', 'Square'], ['triangle', 'Triangle'], ['sawtooth', 'Saw'], ['sine', 'Sine']].map(w => Object.assign({ label: w[1], pick: () => self.setP('w', w[0]) }, on(s.p.w === w[0]))),
      name: s.name, catLabel: this.label(s.cat), dur: s.dur, wavePath: s.wavePath,
      play: () => self.play(), gen: () => self.gen(), mut: () => self.mut(),
      fmts: ['WAV', 'OGG'].map(f => Object.assign({ label: f, pick: () => self.setState({ fmt: f }) }, on(f === s.fmt))),
      varsList: [1, 3, 5, 10].map(n => Object.assign({ label: String(n), pick: () => self.setState({ vars: n }) }, on(n === s.vars))),
      exportLabel: 'Export ' + s.vars + ' ' + (s.vars > 1 ? 'variations' : 'file') + ' as ' + s.fmt,
      doExport: () => { self.setState({ toast: 'Preview only: exporting arrives with the desktop app.' }); clearTimeout(self.tt); self.tt = setTimeout(() => self.setState({ toast: '' }), 2600); },
      toast: s.toast, hasToast: !!s.toast,
      nextTab: () => { const i = TABS.findIndex(t => t[0] === s.tab); self.setState({ tab: TABS[(i + 1) % TABS.length][0] }); },
      nextLabel: s.tab === TABS[TABS.length - 1][0] ? 'Start over' : 'Next: ' + TABS[(TABS.findIndex(t => t[0] === s.tab) + 1) % TABS.length][1]
    };
    TABS.forEach(t => { v['tab_' + t[0]] = t[0] === s.tab; });
    return v;
  }
}
