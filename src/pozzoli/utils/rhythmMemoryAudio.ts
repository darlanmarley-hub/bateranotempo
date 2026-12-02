import { RhythmMeasure, getEventBeats } from '../data/interactiveExercises';
import { getSharedAudioContext, unlockAudioContext } from './audioUnlock';

class RhythmMemoryAudioEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private sessionGain: GainNode | null = null;
  private activeTimeouts: number[] = [];
  private activeNodes: AudioScheduledSourceNode[] = [];
  private snareNoiseBuffer: AudioBuffer | null = null;

  private ensureAudioGraph(): { ctx: AudioContext; output: AudioNode } {
    const ctx = unlockAudioContext() || getSharedAudioContext();
    if (this.ctx !== ctx) {
      this.ctx = ctx;
      this.compressor = null;
    }
    try {
      if (!this.compressor) {
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-12, this.ctx.currentTime);
        comp.knee.setValueAtTime(18, this.ctx.currentTime);
        comp.ratio.setValueAtTime(6, this.ctx.currentTime);
        comp.attack.setValueAtTime(0.003, this.ctx.currentTime);
        comp.release.setValueAtTime(0.12, this.ctx.currentTime);
        comp.connect(this.ctx.destination);
        this.compressor = comp;
      }
      return { ctx: this.ctx, output: this.compressor };
    } catch {
      return { ctx: this.ctx, output: this.ctx.destination };
    }
  }

  private createSessionBus(): { ctx: AudioContext; bus: GainNode } {
    const { ctx, output } = this.ensureAudioGraph();
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(1.0, ctx.currentTime);
    bus.connect(output);
    this.sessionGain = bus;
    return { ctx, bus };
  }

  public stop(): void {
    this.activeTimeouts.forEach((id) => window.clearTimeout(id));
    this.activeTimeouts = [];

    if (this.ctx && this.sessionGain) {
      const now = this.ctx.currentTime;
      const oldBus = this.sessionGain;
      const oldNodes = this.activeNodes;
      this.sessionGain = null;
      this.activeNodes = [];

      try {
        // Fade-out rápido de 15ms evita estalo ("pop") ao interromper áudio no meio da nota
        oldBus.gain.cancelScheduledValues(now);
        oldBus.gain.setValueAtTime(oldBus.gain.value, now);
        oldBus.gain.linearRampToValueAtTime(0.0001, now + 0.015);
        window.setTimeout(() => {
          oldNodes.forEach((node) => {
            try {
              node.stop();
              node.disconnect();
            } catch {
              // Ignora se o nó já terminou
            }
          });
          try {
            oldBus.disconnect();
          } catch {
            // Ignora
          }
        }, 25);
      } catch {
        // Ignora
      }
    }
  }

  private playClick(ctx: AudioContext, dest: AudioNode, when: number, isDownbeat: boolean): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isDownbeat ? 880 : 660, when);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(isDownbeat ? 0.075 : 0.042, when + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.028);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(when);
    osc.stop(when + 0.032);
    this.activeNodes.push(osc);
  }

  private playPianoNote(
    ctx: AudioContext,
    dest: AudioNode,
    when: number,
    durationSec: number,
  ): void {
    const noteDur = Math.max(0.08, durationSec * 0.88);
    const releaseSec = 0.045;
    const stopAt = when + noteDur + releaseSec + 0.015;

    const masterGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    filter.type = 'lowpass';
    filter.Q.setValueAtTime(0.7, when);
    filter.frequency.setValueAtTime(3400, when);
    filter.frequency.exponentialRampToValueAtTime(1050, when + Math.min(0.35, noteDur));

    // Envelope sem saltos bruscos (previne clicks e clipping)
    masterGain.gain.setValueAtTime(0.0001, when);
    masterGain.gain.linearRampToValueAtTime(0.32, when + 0.005);
    masterGain.gain.exponentialRampToValueAtTime(0.16, when + noteDur);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, when + noteDur + releaseSec);

    // Soma dos parciais normalizada (0.62 + 0.22 + 0.08 = 0.92 < 1.0)
    const partials = [
      { ratio: 1, amp: 0.62, type: 'triangle' as OscillatorType },
      { ratio: 2, amp: 0.22, type: 'sine' as OscillatorType },
      { ratio: 3, amp: 0.08, type: 'sine' as OscillatorType },
    ];

    partials.forEach((p) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(440 * p.ratio, when);
      g.gain.setValueAtTime(p.amp, when);
      osc.connect(g);
      g.connect(filter);
      osc.start(when);
      osc.stop(stopAt);
      this.activeNodes.push(osc);
    });

    filter.connect(masterGain);
    masterGain.connect(dest);
  }

  private playSnare(ctx: AudioContext, dest: AudioNode, when: number): void {
    if (!this.snareNoiseBuffer || this.snareNoiseBuffer.sampleRate !== ctx.sampleRate) {
      const bufferSize = Math.floor(ctx.sampleRate * 0.14);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.snareNoiseBuffer = buffer;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = this.snareNoiseBuffer;
    const hpFilter = ctx.createBiquadFilter();
    hpFilter.type = 'highpass';
    hpFilter.frequency.setValueAtTime(1100, when);

    const lpFilter = ctx.createBiquadFilter();
    lpFilter.type = 'lowpass';
    lpFilter.frequency.setValueAtTime(5200, when);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, when);
    nGain.gain.linearRampToValueAtTime(0.24, when + 0.004);
    nGain.gain.exponentialRampToValueAtTime(0.0001, when + 0.11);

    noise.connect(hpFilter);
    hpFilter.connect(lpFilter);
    lpFilter.connect(nGain);
    nGain.connect(dest);
    noise.start(when);
    noise.stop(when + 0.12);
    this.activeNodes.push(noise);
  }

  public playFeedback(isCorrect: boolean): void {
    try {
      const { ctx, output } = this.ensureAudioGraph();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      if (isCorrect) {
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.08);
      } else {
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.linearRampToValueAtTime(185, now + 0.16);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
      osc.connect(gain);
      gain.connect(output);
      osc.start(now);
      osc.stop(now + 0.22);
    } catch {
      // Ignora erros caso o usuário ainda não tenha interagido
    }
  }

  /**
   * Reproduz um padrão rítmico completo com metrônomo opcional e prevenção contra sobreposição/clipping.
   */
  public playMeasures(
    measures: RhythmMeasure[],
    timeSignature: [number, number],
    bpm = 72,
    options?: {
      withMetronome?: boolean;
      timbre?: 'piano' | 'snare';
      onBeat?: (eventIndex: number) => void;
      onEnded?: () => void;
    },
  ): void {
    this.stop();
    const { ctx, bus } = this.createSessionBus();
    const startAt = ctx.currentTime + 0.06;
    const secPerQuarter = 60 / bpm;
    const [num, den] = timeSignature;
    const beatsPerMeasure = (num * 4) / den;
    const clickStepBeats = den === 8 ? 0.5 : 1;

    let currentBeat = 0;
    let flatIndex = 0;

    if (options?.withMetronome) {
      const totalBeats = measures.length * beatsPerMeasure;
      for (let b = 0; b < totalBeats - 1e-6; b += clickStepBeats) {
        const isDownbeat = Math.abs(b % beatsPerMeasure) < 1e-6;
        this.playClick(ctx, bus, startAt + b * secPerQuarter, isDownbeat);
      }
    }

    const flat: {
      startBeat: number;
      soundingBeats: number;
      isRest: boolean;
      isTiedFromPrev: boolean;
      idx: number;
    }[] = [];

    measures.forEach((m) => {
      m.forEach((ev) => {
        const dur = getEventBeats(ev);
        flat.push({
          startBeat: currentBeat,
          soundingBeats: dur,
          isRest: Boolean(ev.isRest),
          isTiedFromPrev: false,
          idx: flatIndex++,
        });
        currentBeat += dur;
      });
    });

    const allEvents = measures.flat();
    for (let i = 0; i < allEvents.length; i++) {
      if (i > 0 && allEvents[i - 1].tieToNext && !allEvents[i].isRest) {
        flat[i].isTiedFromPrev = true;
      }
    }
    for (let i = 0; i < allEvents.length; i++) {
      if (!flat[i].isRest && !flat[i].isTiedFromPrev && allEvents[i].tieToNext) {
        let total = flat[i].soundingBeats;
        let j = i;
        while (allEvents[j].tieToNext && j + 1 < allEvents.length && !allEvents[j + 1].isRest) {
          j++;
          total += flat[j].soundingBeats;
        }
        flat[i].soundingBeats = total;
      }
    }

    flat.forEach((ev) => {
      const noteTime = startAt + ev.startBeat * secPerQuarter;
      if (!ev.isRest && !ev.isTiedFromPrev) {
        if (options?.timbre === 'snare') {
          this.playSnare(ctx, bus, noteTime);
        } else {
          this.playPianoNote(ctx, bus, noteTime, ev.soundingBeats * secPerQuarter);
        }
      }
      if (options?.onBeat) {
        const delayMs = Math.max(0, (noteTime - ctx.currentTime) * 1000);
        const tid = window.setTimeout(() => options.onBeat?.(ev.idx), delayMs);
        this.activeTimeouts.push(tid);
      }
    });

    const totalMs = Math.max(0, (currentBeat * secPerQuarter + 0.14) * 1000);
    const endTid = window.setTimeout(() => {
      options?.onBeat?.(-1);
      options?.onEnded?.();
    }, totalMs);
    this.activeTimeouts.push(endTid);
  }
}

export const rhythmMemoryAudio = new RhythmMemoryAudioEngine();
