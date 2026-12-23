export type CellValue = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export type DrumInstrumentId = 'kick' | 'hihat' | 'snare' | 'rim' | 'crash' | 'ride' | 'tom1' | 'tom2' | 'floortom' | 'hhfoot';
export type GridState = Record<DrumInstrumentId, CellValue[]>;
export type DrumTimbreId = 'rock' | 'jazz' | 'eletronica';
export type AcousticStudyKitId = 'studio' | 'jazz' | 'fusion';
export type DrumPieceEqKey = 'kick' | 'snare' | 'hihat' | 'toms';

export interface PieceEqSettings {
  lowGain: number;  // -12 to +12 dB
  midGain: number;  // -12 to +12 dB
  highGain: number; // -12 to +12 dB
  volume: number;   // 0.2 to 1.6
}

export type DrumEqMap = Record<DrumPieceEqKey, PieceEqSettings>;

export const DEFAULT_DRUM_EQ: DrumEqMap = {
  kick: { lowGain: 0, midGain: 0, highGain: 0, volume: 1 },
  snare: { lowGain: 0, midGain: 0, highGain: 0, volume: 1 },
  hihat: { lowGain: 0, midGain: 0, highGain: 0, volume: 1 },
  toms: { lowGain: 0, midGain: 0, highGain: 0, volume: 1 },
};

const DRUM_EQ_STORAGE_KEY = 'batera_drum_eq_by_kit_v1';
const LEGACY_DRUM_EQ_STORAGE_KEY = 'batera_drum_eq_v1';

export type DrumEqByKitMap = Record<AcousticStudyKitId, DrumEqMap>;

function cloneDefaultEq(): DrumEqMap {
  return {
    kick: { ...DEFAULT_DRUM_EQ.kick },
    snare: { ...DEFAULT_DRUM_EQ.snare },
    hihat: { ...DEFAULT_DRUM_EQ.hihat },
    toms: { ...DEFAULT_DRUM_EQ.toms },
  };
}

function normalizeDrumEq(raw?: Partial<DrumEqMap> | null): DrumEqMap {
  return {
    kick: { ...DEFAULT_DRUM_EQ.kick, ...(raw?.kick || {}) },
    snare: { ...DEFAULT_DRUM_EQ.snare, ...(raw?.snare || {}) },
    hihat: { ...DEFAULT_DRUM_EQ.hihat, ...(raw?.hihat || {}) },
    toms: { ...DEFAULT_DRUM_EQ.toms, ...(raw?.toms || {}) },
  };
}

function loadInitialDrumEqByKit(): DrumEqByKitMap {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const rawByKit = window.localStorage.getItem(DRUM_EQ_STORAGE_KEY);
      if (rawByKit) {
        const parsed = JSON.parse(rawByKit) as Partial<Record<AcousticStudyKitId, Partial<DrumEqMap>>>;
        return {
          studio: normalizeDrumEq(parsed.studio),
          jazz: normalizeDrumEq(parsed.jazz),
          fusion: normalizeDrumEq(parsed.fusion),
        };
      }
      // Migrate legacy single-kit EQ if present
      const legacyRaw = window.localStorage.getItem(LEGACY_DRUM_EQ_STORAGE_KEY);
      if (legacyRaw) {
        const legacy = normalizeDrumEq(JSON.parse(legacyRaw) as Partial<DrumEqMap>);
        return {
          studio: legacy,
          jazz: cloneDefaultEq(),
          fusion: cloneDefaultEq(),
        };
      }
    }
  } catch {
    // Ignore storage errors
  }
  return {
    studio: cloneDefaultEq(),
    jazz: cloneDefaultEq(),
    fusion: cloneDefaultEq(),
  };
}

let activeDrumEqByKit: DrumEqByKitMap = loadInitialDrumEqByKit();

export function getDrumEq(kitId: AcousticStudyKitId = activeAcousticKitId): DrumEqMap {
  return normalizeDrumEq(activeDrumEqByKit[kitId]);
}

export function getAllDrumEqByKit(): DrumEqByKitMap {
  return {
    studio: normalizeDrumEq(activeDrumEqByKit.studio),
    jazz: normalizeDrumEq(activeDrumEqByKit.jazz),
    fusion: normalizeDrumEq(activeDrumEqByKit.fusion),
  };
}

export const DRUM_TIMBRES: Array<{ id: DrumTimbreId; label: string }> = [
  { id: 'rock', label: 'Rock' },
  { id: 'jazz', label: 'Jazz' },
  { id: 'eletronica', label: 'Eletrônica' },
];

export const ACOUSTIC_STUDY_KITS: Array<{
  id: AcousticStudyKitId;
  label: string;
  subtitle: string;
  profile: TimbreProfile;
}> = [
  {
    id: 'studio',
    label: 'Estúdio Maple',
    subtitle: 'Encorpado e natural',
    profile: {
      kickPitchMult: 1,
      kickDecayMult: 1,
      kickClickGain: 1,
      snareRate: 1,
      useSynthSnare: false,
      snarePitchMult: 1,
      tomPitchMult: 1,
      tomDecayMult: 1,
      cymbalFreqMult: 1,
      roomGain: 0.12,
    },
  },
  {
    id: 'jazz',
    label: 'Jazz Vintage',
    subtitle: 'Aberto, quente e acústico',
    profile: {
      kickPitchMult: 1.24,
      kickDecayMult: 1.25,
      kickClickGain: 0.55,
      snareRate: 1,
      useSynthSnare: false,
      snarePitchMult: 1.08,
      tomPitchMult: 1.22,
      tomDecayMult: 1.15,
      cymbalFreqMult: 0.88,
      roomGain: 0.2,
    },
  },
  {
    id: 'fusion',
    label: 'Funk / Fusion',
    subtitle: 'Seco, estalado e definido',
    profile: {
      kickPitchMult: 1.08,
      kickDecayMult: 0.85,
      kickClickGain: 1.2,
      snareRate: 1,
      useSynthSnare: false,
      snarePitchMult: 1.12,
      tomPitchMult: 1.08,
      tomDecayMult: 0.85,
      cymbalFreqMult: 1.12,
      roomGain: 0.08,
    },
  },
];

const STUDY_KIT_STORAGE_KEY = 'batera_study_acoustic_kit';
let activeAcousticKitId: AcousticStudyKitId = (() => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const saved = window.localStorage.getItem(STUDY_KIT_STORAGE_KEY);
      if (saved === 'studio' || saved === 'jazz' || saved === 'fusion') {
        return saved;
      }
    }
  } catch {
    // Ignore storage access errors
  }
  return 'studio';
})();

export function getActiveAcousticKit(): AcousticStudyKitId {
  return activeAcousticKitId;
}

function applyCurrentKitEqToLiveContexts() {
  const eq = activeDrumEqByKit[activeAcousticKitId];
  for (const ctx of liveAudioContexts) {
    if (ctx.state === 'closed') {
      liveAudioContexts.delete(ctx);
      continue;
    }
    const bus = busMap.get(ctx);
    if (bus) {
      (['kick', 'snare', 'hihat', 'toms'] as DrumPieceEqKey[]).forEach((p) => {
        applyEqToChannel(bus.eqChannels[p], eq[p], ctx.currentTime);
      });
    }
  }
}

export function setActiveAcousticKit(kitId: AcousticStudyKitId): void {
  activeAcousticKitId = kitId;
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STUDY_KIT_STORAGE_KEY, kitId);
    }
  } catch {
    // Ignore storage access errors
  }
  applyCurrentKitEqToLiveContexts();
}

function getActiveAcousticKitProfile(): TimbreProfile {
  return (
    ACOUSTIC_STUDY_KITS.find((k) => k.id === activeAcousticKitId)?.profile ||
    ACOUSTIC_STUDY_KITS[0].profile
  );
}

interface KitSampleBuffers {
  kick: AudioBuffer | null;
  snareForte: AudioBuffer | null;
  snareLeve: AudioBuffer | null;
  hihat: AudioBuffer | null;
  hihatAccent: AudioBuffer | null;
  hihatOpen: AudioBuffer | null;
}

const kitBuffersMap = new WeakMap<AudioContext, Partial<Record<AcousticStudyKitId, KitSampleBuffers>>>();
const kitLoadingMap = new WeakMap<AudioContext, Partial<Record<AcousticStudyKitId, Promise<void>>>>();

async function fetchAndDecodeAudio(ctx: AudioContext, url: string): Promise<AudioBuffer | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const arr = await res.arrayBuffer();
    return await ctx.decodeAudioData(arr);
  } catch {
    return null;
  }
}

export async function preloadAcousticKitSamples(
  ctx: AudioContext,
  kitId: AcousticStudyKitId = activeAcousticKitId
): Promise<void> {
  let ctxKits = kitBuffersMap.get(ctx);
  if (!ctxKits) {
    ctxKits = {};
    kitBuffersMap.set(ctx, ctxKits);
  }
  if (ctxKits[kitId]) return;

  let ctxLoading = kitLoadingMap.get(ctx);
  if (!ctxLoading) {
    ctxLoading = {};
    kitLoadingMap.set(ctx, ctxLoading);
  }
  if (ctxLoading[kitId]) {
    await ctxLoading[kitId];
    return;
  }

  const base = `/kits/${kitId}`;
  const promise = (async () => {
    const [kick, snareForte, snareLeve, hihat, hihatAccent, hihatOpen] = await Promise.all([
      kitId === 'jazz' ? fetchAndDecodeAudio(ctx, `${base}/kick.wav?v=3`) : Promise.resolve(null),
      fetchAndDecodeAudio(ctx, `${base}/snare-forte.wav?v=2`),
      fetchAndDecodeAudio(ctx, `${base}/snare-leve.wav?v=2`),
      fetchAndDecodeAudio(ctx, `${base}/hihat.wav?v=2`),
      fetchAndDecodeAudio(ctx, `${base}/hihat-accent.wav?v=2`),
      fetchAndDecodeAudio(ctx, `${base}/hihat-open.wav?v=2`),
    ]);
    ctxKits![kitId] = { kick, snareForte, snareLeve, hihat, hihatAccent, hihatOpen };
  })();

  ctxLoading[kitId] = promise;
  await promise;
}

function getLoadedKitBuffers(
  ctx: AudioContext,
  kitId: AcousticStudyKitId = activeAcousticKitId
): KitSampleBuffers | null {
  const ctxKits = kitBuffersMap.get(ctx);
  if (ctxKits?.[kitId]) return ctxKits[kitId]!;
  void preloadAcousticKitSamples(ctx, kitId);
  return null;
}

function playRecordedSample(
  ctx: AudioContext,
  bus: DrumBus,
  now: number,
  buffer: AudioBuffer,
  gainVal: number,
  piece: DrumPieceEqKey = 'snare'
) {
  const src = ctx.createBufferSource();
  const gain = ctx.createGain();
  src.buffer = buffer;
  gain.gain.setValueAtTime(gainVal, now);
  src.connect(gain);
  gain.connect(bus.eqChannels[piece].input);
  src.start(now);
}

interface TimbreProfile {
  kickPitchMult: number;
  kickDecayMult: number;
  kickClickGain: number;
  snareRate: number;
  useSynthSnare: boolean;
  snarePitchMult: number;
  tomPitchMult: number;
  tomDecayMult: number;
  cymbalFreqMult: number;
  roomGain: number;
}

const TIMBRE_PROFILES: Record<DrumTimbreId, TimbreProfile> = {
  rock: {
    kickPitchMult: 1,
    kickDecayMult: 1,
    kickClickGain: 1,
    snareRate: 1,
    useSynthSnare: false,
    snarePitchMult: 1,
    tomPitchMult: 1,
    tomDecayMult: 1,
    cymbalFreqMult: 1,
    roomGain: 0.14,
  },
  jazz: {
    kickPitchMult: 1.24,
    kickDecayMult: 1.25,
    kickClickGain: 0.55,
    snareRate: 1.15,
    useSynthSnare: false,
    snarePitchMult: 1.18,
    tomPitchMult: 1.3,
    tomDecayMult: 1.28,
    cymbalFreqMult: 1.12,
    roomGain: 0.26,
  },
  eletronica: {
    kickPitchMult: 0.78,
    kickDecayMult: 1.55,
    kickClickGain: 1.15,
    snareRate: 1,
    useSynthSnare: true,
    snarePitchMult: 0.92,
    tomPitchMult: 0.84,
    tomDecayMult: 0.85,
    cymbalFreqMult: 1.22,
    roomGain: 0.04,
  },
};

interface EqChannelNodes {
  input: BiquadFilterNode;
  low: BiquadFilterNode;
  mid: BiquadFilterNode;
  high: BiquadFilterNode;
  gain: GainNode;
}

interface DrumBus {
  input: GainNode;
  roomSend: GainNode;
  noiseBuffer: AudioBuffer;
  softClipCurve: Float32Array<ArrayBuffer>;
  eqChannels: Record<DrumPieceEqKey, EqChannelNodes>;
}

const busMap = new WeakMap<AudioContext, DrumBus>();
const liveAudioContexts = new Set<AudioContext>();

const EQ_FREQS: Record<DrumPieceEqKey, { low: number; mid: number; high: number }> = {
  kick: { low: 90, mid: 650, high: 3800 },
  snare: { low: 180, mid: 1200, high: 4800 },
  hihat: { low: 350, mid: 2600, high: 8000 },
  toms: { low: 130, mid: 900, high: 4500 },
};

function applyEqToChannel(ch: EqChannelNodes, s: PieceEqSettings, now: number) {
  ch.low.gain.setTargetAtTime(s.lowGain, now, 0.015);
  ch.mid.gain.setTargetAtTime(s.midGain, now, 0.015);
  ch.high.gain.setTargetAtTime(s.highGain, now, 0.015);
  ch.gain.gain.setTargetAtTime(s.volume, now, 0.015);
}

function persistDrumEqByKit() {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(DRUM_EQ_STORAGE_KEY, JSON.stringify(activeDrumEqByKit));
    }
  } catch {
    // Ignore storage errors
  }
}

export function setPieceEq(
  piece: DrumPieceEqKey,
  patch: Partial<PieceEqSettings>,
  kitId: AcousticStudyKitId = activeAcousticKitId
): DrumEqMap {
  activeDrumEqByKit = {
    ...activeDrumEqByKit,
    [kitId]: {
      ...activeDrumEqByKit[kitId],
      [piece]: { ...activeDrumEqByKit[kitId][piece], ...patch },
    },
  };
  persistDrumEqByKit();
  if (kitId === activeAcousticKitId) {
    applyCurrentKitEqToLiveContexts();
  }
  return getDrumEq(kitId);
}

export function resetDrumEq(kitId: AcousticStudyKitId = activeAcousticKitId): DrumEqMap {
  activeDrumEqByKit = {
    ...activeDrumEqByKit,
    [kitId]: cloneDefaultEq(),
  };
  persistDrumEqByKit();
  if (kitId === activeAcousticKitId) {
    applyCurrentKitEqToLiveContexts();
  }
  return getDrumEq(kitId);
}

export function hydrateDrumEqByKit(
  raw: Partial<Record<AcousticStudyKitId, Partial<DrumEqMap>>> | Partial<DrumEqMap>
): DrumEqMap {
  const maybeByKit = raw as Partial<Record<AcousticStudyKitId, Partial<DrumEqMap>>>;
  if (maybeByKit.studio || maybeByKit.jazz || maybeByKit.fusion) {
    activeDrumEqByKit = {
      studio: normalizeDrumEq(maybeByKit.studio),
      jazz: normalizeDrumEq(maybeByKit.jazz),
      fusion: normalizeDrumEq(maybeByKit.fusion),
    };
  } else {
    // Legacy single-kit format from cloud
    const single = normalizeDrumEq(raw as Partial<DrumEqMap>);
    activeDrumEqByKit = {
      ...activeDrumEqByKit,
      [activeAcousticKitId]: single,
    };
  }
  persistDrumEqByKit();
  applyCurrentKitEqToLiveContexts();
  return getDrumEq(activeAcousticKitId);
}

function createSoftClipCurve(amount = 2.2): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / samples - 1;
    curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
  }
  return curve;
}

function createRoomImpulse(ctx: AudioContext): AudioBuffer {
  const duration = 0.34;
  const length = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    const t = i / length;
    // Fast initial reflection + natural exponential room decay
    const env = Math.pow(1 - t, 2.8);
    data[i] = (Math.random() * 2 - 1) * env;
  }
  return buffer;
}

function createNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * 1.8);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

function getDrumBus(ctx: AudioContext): DrumBus {
  const existing = busMap.get(ctx);
  if (existing) return existing;

  const input = ctx.createGain();
  input.gain.value = 0.92;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -14;
  compressor.knee.value = 12;
  compressor.ratio.value = 3.5;
  compressor.attack.value = 0.003;
  compressor.release.value = 0.14;

  // Warmth / room send
  const roomSend = ctx.createGain();
  roomSend.gain.value = 0.14;

  const convolver = ctx.createConvolver();
  convolver.buffer = createRoomImpulse(ctx);

  const roomFilter = ctx.createBiquadFilter();
  roomFilter.type = 'lowpass';
  roomFilter.frequency.value = 3800;

  input.connect(compressor);
  roomSend.connect(convolver);
  convolver.connect(roomFilter);
  roomFilter.connect(compressor);
  compressor.connect(ctx.destination);

  const createEqChannel = (piece: DrumPieceEqKey): EqChannelNodes => {
    const freqs = EQ_FREQS[piece];
    const s = activeDrumEqByKit[activeAcousticKitId][piece];

    const low = ctx.createBiquadFilter();
    low.type = 'lowshelf';
    low.frequency.value = freqs.low;
    low.gain.value = s.lowGain;

    const mid = ctx.createBiquadFilter();
    mid.type = 'peaking';
    mid.frequency.value = freqs.mid;
    mid.Q.value = 1.0;
    mid.gain.value = s.midGain;

    const high = ctx.createBiquadFilter();
    high.type = 'highshelf';
    high.frequency.value = freqs.high;
    high.gain.value = s.highGain;

    const gain = ctx.createGain();
    gain.gain.value = s.volume;

    low.connect(mid);
    mid.connect(high);
    high.connect(gain);
    gain.connect(input);
    gain.connect(roomSend);

    return { input: low, low, mid, high, gain };
  };

  const bus: DrumBus = {
    input,
    roomSend,
    noiseBuffer: createNoiseBuffer(ctx),
    softClipCurve: createSoftClipCurve(2.0),
    eqChannels: {
      kick: createEqChannel('kick'),
      snare: createEqChannel('snare'),
      hihat: createEqChannel('hihat'),
      toms: createEqChannel('toms'),
    },
  };
  busMap.set(ctx, bus);
  liveAudioContexts.add(ctx);
  return bus;
}

function playMetallicBank(
  ctx: AudioContext,
  bus: DrumBus,
  now: number,
  freqs: number[],
  filterFreq: number,
  filterType: BiquadFilterType,
  q: number,
  duration: number,
  gainVal: number
) {
  const sum = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(filterFreq, now);
  filter.Q.setValueAtTime(q, now);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, now);
  env.gain.linearRampToValueAtTime(gainVal, now + 0.003);
  env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  sum.connect(filter);
  filter.connect(env);
  env.connect(bus.eqChannels.toms.input);

  freqs.forEach((f) => {
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(f, now);
    const oscGain = ctx.createGain();
    oscGain.gain.value = 1 / freqs.length;
    osc.connect(oscGain);
    oscGain.connect(sum);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  });
}

function playAcousticKick(
  ctx: AudioContext,
  bus: DrumBus,
  now: number,
  val: CellValue,
  profile: TimbreProfile = TIMBRE_PROFILES.rock
) {
  const vol = val === 2 ? 1.05 : 0.88;
  const kPitch = profile.kickPitchMult;
  const kDecay = profile.kickDecayMult;

  // 1. Sub/shell body with punchy pitch envelope + soft saturation
  const bodyOsc = ctx.createOscillator();
  const shaper = ctx.createWaveShaper();
  shaper.curve = bus.softClipCurve;
  const bodyGain = ctx.createGain();

  bodyOsc.type = 'sine';
  bodyOsc.frequency.setValueAtTime(125 * kPitch, now);
  bodyOsc.frequency.exponentialRampToValueAtTime(52 * kPitch, now + 0.038 * kDecay);
  bodyOsc.frequency.exponentialRampToValueAtTime(38 * kPitch, now + 0.24 * kDecay);

  bodyGain.gain.setValueAtTime(0.001, now);
  bodyGain.gain.linearRampToValueAtTime(vol * 0.95, now + 0.004);
  bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.27 * kDecay);

  bodyOsc.connect(shaper);
  shaper.connect(bodyGain);
  bodyGain.connect(bus.eqChannels.kick.input);
  bodyOsc.start(now);
  bodyOsc.stop(now + 0.28 * kDecay);

  // 2. Acoustic shell/beater slap (triangle 180Hz -> 62Hz through warm 420Hz lowpass)
  const slapOsc = ctx.createOscillator();
  slapOsc.type = 'triangle';
  slapOsc.frequency.setValueAtTime(180 * kPitch, now);
  slapOsc.frequency.exponentialRampToValueAtTime(62 * kPitch, now + 0.022 * kDecay);
  const slapLp = ctx.createBiquadFilter();
  slapLp.type = 'lowpass';
  slapLp.frequency.setValueAtTime(420 * kPitch, now);
  const slapGain = ctx.createGain();
  slapGain.gain.setValueAtTime(vol * 0.28, now);
  slapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.042 * kDecay);
  slapOsc.connect(slapLp);
  slapLp.connect(slapGain);
  slapGain.connect(bus.eqChannels.kick.input);
  slapOsc.start(now);
  slapOsc.stop(now + 0.045 * kDecay);

  // 3. Beater-on-head transient (felt click)
  const clickNoise = ctx.createBufferSource();
  clickNoise.buffer = bus.noiseBuffer;
  const clickFilter = ctx.createBiquadFilter();
  clickFilter.type = 'bandpass';
  clickFilter.frequency.setValueAtTime(1900 * kPitch, now);
  clickFilter.Q.setValueAtTime(1.4, now);
  const clickGain = ctx.createGain();
  clickGain.gain.setValueAtTime(vol * 0.48 * profile.kickClickGain, now);
  clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.018);
  clickNoise.connect(clickFilter);
  clickFilter.connect(clickGain);
  clickGain.connect(bus.eqChannels.kick.input);
  clickNoise.start(now);
  clickNoise.stop(now + 0.022);
}

function playAcousticSnare(
  ctx: AudioContext,
  bus: DrumBus,
  now: number,
  val: CellValue,
  snareForteBuffer: AudioBuffer | null,
  snareLeveBuffer: AudioBuffer | null,
  profile: TimbreProfile = TIMBRE_PROFILES.rock
) {
  const sampleBuffer = val === 3 ? snareLeveBuffer || snareForteBuffer : snareForteBuffer;
  if (sampleBuffer && !profile.useSynthSnare) {
    const src = ctx.createBufferSource();
    const gain = ctx.createGain();
    src.buffer = sampleBuffer;
    const rate = (val === 2 ? 1.02 : 1) * profile.snareRate;
    if (rate !== 1) {
      src.playbackRate.setValueAtTime(rate, now);
    }
    // Natural acoustic dynamics using the real recorded snare WAVs
    gain.gain.setValueAtTime(val === 2 ? 1.28 : val === 3 ? 0.36 : 0.62, now);
    src.connect(gain);
    gain.connect(bus.eqChannels.snare.input);
    src.start(now);
    return;
  }

  // Fallback / electronic snare synthesis
  const vol = val === 2 ? 1.15 : val === 3 ? 0.22 : 0.46;
  const sPitch = profile.snarePitchMult;
  const body = ctx.createOscillator();
  const bodyGain = ctx.createGain();
  body.type = profile.useSynthSnare ? 'triangle' : 'sine';
  body.frequency.setValueAtTime(198 * sPitch, now);
  body.frequency.exponentialRampToValueAtTime(126 * sPitch, now + 0.075);
  bodyGain.gain.setValueAtTime(vol * 0.65, now);
  bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
  body.connect(bodyGain);
  bodyGain.connect(bus.eqChannels.snare.input);
  body.start(now);
  body.stop(now + 0.12);

  const noise = ctx.createBufferSource();
  noise.buffer = bus.noiseBuffer;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(profile.useSynthSnare ? 2200 : 1800, now);
  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(vol * (profile.useSynthSnare ? 0.92 : 0.78), now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  noise.connect(hp);
  hp.connect(nGain);
  nGain.connect(bus.eqChannels.snare.input);
  noise.start(now);
  noise.stop(now + 0.17);
}

function playAcousticRim(ctx: AudioContext, bus: DrumBus, now: number, val: CellValue) {
  const vol = val === 2 ? 0.95 : val === 3 ? 0.3 : 0.72;

  // Maple/steel hoop woody resonance
  [445, 890].forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.85, now + 0.032);
    gain.gain.setValueAtTime(vol * (idx === 0 ? 0.45 : 0.22), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    osc.connect(gain);
    gain.connect(bus.eqChannels.snare.input);
    osc.start(now);
    osc.stop(now + 0.042);
  });

  // Dry stick click
  const noise = ctx.createBufferSource();
  noise.buffer = bus.noiseBuffer;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(2400, now);
  bp.Q.setValueAtTime(2.6, now);
  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(vol * 0.8, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);
  noise.connect(bp);
  bp.connect(nGain);
  nGain.connect(bus.eqChannels.snare.input);
  noise.start(now);
  noise.stop(now + 0.03);
}

function playAcousticHiHat(
  ctx: AudioContext,
  bus: DrumBus,
  now: number,
  hhVal: CellValue,
  hhFootVal: CellValue,
  freqMult = 1
) {
  const isOpen = hhVal === 2;
  const isAccented = hhVal === 6;
  const isFootOnly = hhVal === 0 && hhFootVal > 0;
  const duration = isOpen ? 0.45 : isFootOnly ? 0.095 : isAccented ? 0.125 : 0.075;
  const vol = isOpen ? 0.44 : isFootOnly ? 0.32 : isAccented ? 0.55 : 0.34;

  // 1. Acoustic bronze body resonance (natural mid-low cymbal warmth, zero synth buzz)
  const body = ctx.createBufferSource();
  body.buffer = bus.noiseBuffer;
  const bodyBp = ctx.createBiquadFilter();
  bodyBp.type = 'bandpass';
  bodyBp.frequency.setValueAtTime((isFootOnly ? 1450 : 1850) * freqMult, now);
  bodyBp.Q.setValueAtTime(2.4, now);
  const bodyGain = ctx.createGain();
  bodyGain.gain.setValueAtTime(vol * (isAccented ? 0.48 : 0.28), now);
  bodyGain.gain.exponentialRampToValueAtTime(0.001, now + duration * 0.65);
  body.connect(bodyBp);
  bodyBp.connect(bodyGain);
  bodyGain.connect(bus.eqChannels.hihat.input);
  body.start(now);
  body.stop(now + duration * 0.7);

  // 2. Wood-tip / shoulder stick transient on bronze cymbal
  if (!isFootOnly) {
    const tip = ctx.createBufferSource();
    tip.buffer = bus.noiseBuffer;
    const tipBp = ctx.createBiquadFilter();
    tipBp.type = 'bandpass';
    tipBp.frequency.setValueAtTime((isAccented ? 3900 : 5100) * freqMult, now);
    tipBp.Q.setValueAtTime(isAccented ? 1.5 : 2.2, now);
    const tipGain = ctx.createGain();
    tipGain.gain.setValueAtTime(vol * (isAccented ? 0.92 : 0.68), now);
    tipGain.gain.exponentialRampToValueAtTime(0.001, now + (isAccented ? 0.022 : 0.013));
    tip.connect(tipBp);
    tipBp.connect(tipGain);
    tipGain.connect(bus.eqChannels.hihat.input);
    tip.start(now);
    tip.stop(now + 0.026);
  }

  // 3. Multi-band acoustic bronze shimmer & air
  const sizzleBands = isAccented
    ? [
        { freq: 6200 * freqMult, q: 0.75, gain: 0.58 },
        { freq: 9800 * freqMult, q: 0.7, gain: 0.46 },
      ]
    : [
        { freq: (isFootOnly ? 4400 : 7000) * freqMult, q: 0.85, gain: 0.52 },
        { freq: 10800 * freqMult, q: 0.75, gain: 0.36 },
      ];

  for (const band of sizzleBands) {
    const noise = ctx.createBufferSource();
    noise.buffer = bus.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(band.freq, now);
    bp.Q.setValueAtTime(band.q, now);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(vol * band.gain, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(bus.eqChannels.hihat.input);
    noise.start(now);
    noise.stop(now + duration + 0.02);
  }
}

function playAcousticCrash(ctx: AudioContext, bus: DrumBus, now: number, val: CellValue) {
  const vol = val === 2 ? 0.52 : 0.42;
  const duration = 1.3;

  playMetallicBank(
    ctx,
    bus,
    now,
    [242, 348, 488, 614, 792, 996],
    4200,
    'highpass',
    0.7,
    duration,
    vol * 0.38
  );

  const noise = ctx.createBufferSource();
  noise.buffer = bus.noiseBuffer;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(4800, now);
  bp.Q.setValueAtTime(0.55, now);
  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(0.001, now);
  nGain.gain.linearRampToValueAtTime(vol * 0.85, now + 0.008);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  noise.connect(bp);
  bp.connect(nGain);
  nGain.connect(bus.eqChannels.toms.input);
  noise.start(now);
  noise.stop(now + duration + 0.02);

  // Warm low-mid bronze wash
  const bodyNoise = ctx.createBufferSource();
  bodyNoise.buffer = bus.noiseBuffer;
  const bodyBp = ctx.createBiquadFilter();
  bodyBp.type = 'bandpass';
  bodyBp.frequency.setValueAtTime(2200, now);
  bodyBp.Q.setValueAtTime(0.85, now);
  const bodyGain = ctx.createGain();
  bodyGain.gain.setValueAtTime(0.001, now);
  bodyGain.gain.linearRampToValueAtTime(vol * 0.42, now + 0.012);
  bodyGain.gain.exponentialRampToValueAtTime(0.001, now + duration * 0.85);
  bodyNoise.connect(bodyBp);
  bodyBp.connect(bodyGain);
  bodyGain.connect(bus.eqChannels.toms.input);
  bodyNoise.start(now);
  bodyNoise.stop(now + duration);
}

function playAcousticRide(ctx: AudioContext, bus: DrumBus, now: number, val: CellValue) {
  const isAccent = val === 2;
  const vol = isAccent ? 0.38 : 0.28;

  // Defined stick ping on bronze bow/bell
  [2760, 4180].forEach((freq, idx) => {
    const ping = ctx.createOscillator();
    const pingGain = ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(freq, now);
    pingGain.gain.setValueAtTime(vol * (isAccent ? 0.45 : 0.3) * (idx === 0 ? 1 : 0.6), now);
    pingGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    ping.connect(pingGain);
    pingGain.connect(bus.eqChannels.toms.input);
    ping.start(now);
    ping.stop(now + 0.2);
  });

  // Shimmer wash
  playMetallicBank(
    ctx,
    bus,
    now,
    [320, 465, 620, 810, 1040],
    5600,
    'highpass',
    0.8,
    0.52,
    vol * 0.28
  );

  const noise = ctx.createBufferSource();
  noise.buffer = bus.noiseBuffer;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(6400, now);
  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(vol * 0.48, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
  noise.connect(hp);
  hp.connect(nGain);
  nGain.connect(bus.eqChannels.toms.input);
  noise.start(now);
  noise.stop(now + 0.47);
}

function playAcousticTom(
  ctx: AudioContext,
  bus: DrumBus,
  now: number,
  startFreq: number,
  endFreq: number,
  decay: number,
  attackFreq: number,
  val: CellValue
) {
  if (val === 0) return;
  const vol = val === 2 ? 0.92 : val === 3 ? 0.28 : 0.72;

  // Fundamental drumhead
  const osc1 = ctx.createOscillator();
  const shaper = ctx.createWaveShaper();
  shaper.curve = bus.softClipCurve;
  const gain1 = ctx.createGain();
  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(startFreq, now);
  osc1.frequency.exponentialRampToValueAtTime(endFreq, now + decay * 0.75);
  gain1.gain.setValueAtTime(0.001, now);
  gain1.gain.linearRampToValueAtTime(vol * 0.85, now + 0.004);
  gain1.gain.exponentialRampToValueAtTime(0.001, now + decay);
  osc1.connect(shaper);
  shaper.connect(gain1);
  gain1.connect(bus.eqChannels.toms.input);
  osc1.start(now);
  osc1.stop(now + decay + 0.02);

  // Circular membrane 1st overtone (1.58x) for acoustic shell character
  const osc2 = ctx.createOscillator();
  const gain2 = ctx.createGain();
  osc2.type = 'triangle';
  osc2.frequency.setValueAtTime(startFreq * 1.58, now);
  osc2.frequency.exponentialRampToValueAtTime(endFreq * 1.58, now + decay * 0.5);
  gain2.gain.setValueAtTime(vol * 0.24, now);
  gain2.gain.exponentialRampToValueAtTime(0.001, now + decay * 0.45);
  osc2.connect(gain2);
  gain2.connect(bus.eqChannels.toms.input);
  osc2.start(now);
  osc2.stop(now + decay * 0.5);

  // Stick-on-head attack transient
  const noise = ctx.createBufferSource();
  noise.buffer = bus.noiseBuffer;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(attackFreq, now);
  bp.Q.setValueAtTime(1.5, now);
  const nGain = ctx.createGain();
  nGain.gain.setValueAtTime(vol * 0.34, now);
  nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.02);
  noise.connect(bp);
  bp.connect(nGain);
  nGain.connect(bus.eqChannels.toms.input);
  noise.start(now);
  noise.stop(now + 0.025);
}

function getRudimentHits(
  val: CellValue,
  accented?: boolean,
  stepDurationSec?: number
): Array<{ offset: number; hitVal: CellValue }> {
  const mainVal: CellValue = accented ? 2 : 1;
  if (val === 4) {
    // Flam: one soft grace note followed closely by a strong main hit
    return [
      { offset: 0, hitVal: 3 },
      { offset: 0.025, hitVal: 2 },
    ];
  }
  if (val === 5) {
    // Drag (ruff): two distinct soft grace notes preceding a strong main hit
    const gap = stepDurationSec
      ? Math.max(0.026, Math.min(0.04, stepDurationSec * 0.28))
      : 0.038;
    return [
      { offset: 0, hitVal: 3 },
      { offset: gap, hitVal: 3 },
      { offset: gap * 2, hitVal: 2 },
    ];
  }
  return [{ offset: 0, hitVal: accented ? 2 : val === 2 ? 1 : val }];
}

export interface TriggerDrumParams {
  ctx: AudioContext;
  grid: GridState;
  stepIdx: number;
  clickEnabled: boolean;
  isBeatStart: boolean;
  snareForteBuffer: AudioBuffer | null;
  snareLeveBuffer: AudioBuffer | null;
  timbre?: DrumTimbreId;
}

export function playMetronomeClick(ctx: AudioContext, now: number, isDownbeat: boolean) {
  // Studio woodblock / drumstick click: warm woody resonance + crisp transient snap
  const bus = getDrumBus(ctx);

  // 1. Resonant woodblock body (no harsh high-frequency whistle)
  const osc = ctx.createOscillator();
  const bp = ctx.createBiquadFilter();
  const bodyGain = ctx.createGain();

  const centerFreq = isDownbeat ? 1180 : 820;
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(centerFreq * 1.12, now);
  osc.frequency.exponentialRampToValueAtTime(centerFreq, now + 0.012);

  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(centerFreq, now);
  bp.Q.setValueAtTime(5.5, now);

  bodyGain.gain.setValueAtTime(0.001, now);
  bodyGain.gain.linearRampToValueAtTime(isDownbeat ? 0.72 : 0.48, now + 0.002);
  bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);

  osc.connect(bp);
  bp.connect(bodyGain);
  bodyGain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.036);

  // 2. Crisp wooden stick transient (cuts through snare cleanly)
  const snap = ctx.createBufferSource();
  snap.buffer = bus.noiseBuffer;
  const snapFilter = ctx.createBiquadFilter();
  snapFilter.type = 'bandpass';
  snapFilter.frequency.setValueAtTime(isDownbeat ? 3400 : 2500, now);
  snapFilter.Q.setValueAtTime(2.0, now);

  const snapGain = ctx.createGain();
  snapGain.gain.setValueAtTime(isDownbeat ? 0.55 : 0.36, now);
  snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.014);

  snap.connect(snapFilter);
  snapFilter.connect(snapGain);
  snapGain.connect(ctx.destination);
  snap.start(now);
  snap.stop(now + 0.018);
}

export function triggerAcousticDrumStep({
  ctx,
  grid,
  stepIdx,
  clickEnabled,
  isBeatStart,
  snareForteBuffer,
  snareLeveBuffer,
  timbre,
}: TriggerDrumParams) {
  const now = ctx.currentTime;
  const bus = getDrumBus(ctx);
  const profile = timbre
    ? TIMBRE_PROFILES[timbre] || TIMBRE_PROFILES.rock
    : getActiveAcousticKitProfile();
  const kitBufsForScore = getLoadedKitBuffers(ctx, activeAcousticKitId);
  const resolvedSnareForte = kitBufsForScore?.snareForte || snareForteBuffer;
  const resolvedSnareLeve = kitBufsForScore?.snareLeve || snareLeveBuffer;
  bus.roomSend.gain.setTargetAtTime(profile.roomGain, now, 0.01);

  // 1. Metronome Click (woodblock-style)
  if (clickEnabled && isBeatStart) {
    playMetronomeClick(ctx, now, stepIdx === 0);
  }

  const kickVal = grid.kick?.[stepIdx] || 0;
  if (kickVal === 4 || kickVal === 5) {
    for (const { offset, hitVal } of getRudimentHits(kickVal)) {
      if (kitBufsForScore?.kick) {
        playRecordedSample(
          ctx,
          bus,
          now + offset,
          kitBufsForScore.kick,
          hitVal === 2 ? 1.22 : hitVal === 3 ? 0.42 : 0.92,
          'kick'
        );
      } else {
        playAcousticKick(ctx, bus, now + offset, hitVal, profile);
      }
    }
  } else if (kickVal > 0) {
    if (kitBufsForScore?.kick) {
      playRecordedSample(
        ctx,
        bus,
        now,
        kitBufsForScore.kick,
        kickVal === 2 ? 1.22 : kickVal === 3 ? 0.42 : 0.92,
        'kick'
      );
    } else {
      playAcousticKick(ctx, bus, now, kickVal, profile);
    }
  }

  const snareVal = grid.snare?.[stepIdx] || 0;
  if (snareVal > 0) {
    for (const { offset, hitVal } of getRudimentHits(snareVal)) {
      playAcousticSnare(ctx, bus, now + offset, hitVal, resolvedSnareForte, resolvedSnareLeve, profile);
    }
  }

  const rimVal = grid.rim?.[stepIdx] || 0;
  if (rimVal > 0) {
    for (const { offset, hitVal } of getRudimentHits(rimVal)) {
      playAcousticRim(ctx, bus, now + offset, hitVal);
    }
  }

  const hhVal = grid.hihat?.[stepIdx] || 0;
  const hhFootVal = grid.hhfoot?.[stepIdx] || 0;
  if (hhVal === 4 || hhVal === 5) {
    for (const { offset, hitVal } of getRudimentHits(hhVal)) {
      const rec =
        hitVal === 2
          ? kitBufsForScore?.hihatOpen
          : hitVal === 6
            ? kitBufsForScore?.hihatAccent
            : kitBufsForScore?.hihat;
      if (rec) {
        playRecordedSample(ctx, bus, now + offset, rec, hitVal === 3 ? 0.42 : hitVal === 6 ? 1.15 : 0.8, 'hihat');
      } else {
        playAcousticHiHat(ctx, bus, now + offset, hitVal, offset === 0 ? hhFootVal : 0, profile.cymbalFreqMult);
      }
    }
  } else if (hhVal > 0 || hhFootVal > 0) {
    const rec =
      hhVal === 2
        ? kitBufsForScore?.hihatOpen
        : hhVal === 6
          ? kitBufsForScore?.hihatAccent
          : hhVal > 0
            ? kitBufsForScore?.hihat
            : null;
    if (rec && hhFootVal === 0) {
      playRecordedSample(ctx, bus, now, rec, hhVal === 6 ? 1.15 : hhVal === 3 ? 0.42 : 0.82, 'hihat');
    } else {
      playAcousticHiHat(ctx, bus, now, hhVal, hhFootVal, profile.cymbalFreqMult);
    }
  }

  const crashVal = grid.crash?.[stepIdx] || 0;
  if (crashVal > 0) playAcousticCrash(ctx, bus, now, crashVal);

  const rideVal = grid.ride?.[stepIdx] || 0;
  if (rideVal > 0) playAcousticRide(ctx, bus, now, rideVal);

  const tomConfigs: Array<{
    id: 'tom1' | 'tom2' | 'floortom';
    startFreq: number;
    endFreq: number;
    decay: number;
    attackFreq: number;
  }> = [
    { id: 'tom1', startFreq: 195, endFreq: 138, decay: 0.23, attackFreq: 1400 },
    { id: 'tom2', startFreq: 145, endFreq: 98, decay: 0.26, attackFreq: 1050 },
    { id: 'floortom', startFreq: 98, endFreq: 64, decay: 0.32, attackFreq: 760 },
  ];

  for (const tom of tomConfigs) {
    const tomVal = grid[tom.id]?.[stepIdx] || 0;
    if (tomVal > 0) {
      for (const { offset, hitVal } of getRudimentHits(tomVal)) {
        playAcousticTom(
          ctx,
          bus,
          now + offset,
          tom.startFreq * profile.tomPitchMult,
          tom.endFreq * profile.tomPitchMult,
          tom.decay * profile.tomDecayMult,
          tom.attackFreq * profile.tomPitchMult,
          hitVal
        );
      }
    }
  }
}

export interface TriggerRudimentParams {
  ctx: AudioContext;
  val: CellValue;
  diddle?: 1 | 2;
  accented?: boolean;
  stepDurationSec: number;
  clickEnabled: boolean;
  isBeatStart: boolean;
  isDownbeat: boolean;
  snareForteBuffer: AudioBuffer | null;
  snareLeveBuffer: AudioBuffer | null;
  scheduleTime?: number;
  instrument?: 'snare' | 'hihat';
}

export function triggerRudimentAudioStep({
  ctx,
  val,
  diddle,
  accented,
  stepDurationSec,
  clickEnabled,
  isBeatStart,
  isDownbeat,
  snareForteBuffer,
  snareLeveBuffer,
  scheduleTime,
  instrument = 'snare',
}: TriggerRudimentParams) {
  const now = scheduleTime ?? ctx.currentTime;
  const bus = getDrumBus(ctx);
  const kitProfile = getActiveAcousticKitProfile();
  const kitBuffers = getLoadedKitBuffers(ctx, activeAcousticKitId);
  const resolvedForte = kitBuffers?.snareForte || snareForteBuffer;
  const resolvedLeve = kitBuffers?.snareLeve || snareLeveBuffer;
  bus.roomSend.gain.setTargetAtTime(kitProfile.roomGain, now, 0.01);

  if (clickEnabled && isBeatStart) {
    playMetronomeClick(ctx, now, isDownbeat);
  }

  if (val === 0) return;

  const isAcc = accented ?? val === 2;
  const effectiveVal: CellValue = isAcc ? 2 : val === 2 ? 1 : val;

  if (instrument === 'hihat') {
    const hhSample = isAcc ? kitBuffers?.hihatAccent || kitBuffers?.hihat : kitBuffers?.hihat;
    if (hhSample) {
      playRecordedSample(ctx, bus, now, hhSample, isAcc ? 1.18 : 0.72, 'hihat');
    } else {
      playAcousticHiHat(ctx, bus, now, isAcc ? 6 : 1, 0, kitProfile.cymbalFreqMult);
    }
    return;
  }

  if (diddle === 1) {
    // Double stroke (diddle): 2 crisp hits evenly split across the step
    const secondOffset = Math.max(0.018, stepDurationSec * 0.5);
    playAcousticSnare(ctx, bus, now, effectiveVal, resolvedForte, resolvedLeve, kitProfile);
    playAcousticSnare(ctx, bus, now + secondOffset, effectiveVal, resolvedForte, resolvedLeve, kitProfile);
    return;
  }

  if (diddle === 2) {
    // Multiple bounce / buzz roll: 4 rapid decaying bounces
    const bounceGap = Math.max(0.02, Math.min(0.045, stepDurationSec / 4.2));
    [0, 1, 2, 3].forEach((b) => {
      playAcousticSnare(
        ctx,
        bus,
        now + b * bounceGap,
        b === 0 ? (isAcc ? 2 : 1) : 3,
        resolvedForte,
        resolvedLeve,
        kitProfile
      );
    });
    return;
  }

  for (const { offset, hitVal } of getRudimentHits(val, isAcc, stepDurationSec)) {
    playAcousticSnare(ctx, bus, now + offset, hitVal, resolvedForte, resolvedLeve, kitProfile);
  }
}

export const DRUM_INSTRUMENTS_LIST: DrumInstrumentId[] = [
  'kick',
  'hihat',
  'snare',
  'rim',
  'crash',
  'ride',
  'tom1',
  'tom2',
  'floortom',
  'hhfoot',
];

/**
 * Play a short subtle feedback beep when stepping BPM up or down.
 */
export function playBpmStepBeep(ctx: AudioContext, isIncrease: boolean): void {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(isIncrease ? 880 : 620, now);

  gain.gain.setValueAtTime(0.08, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + 0.045);
}

