import { getSharedAudioContext, unlockAudioContext } from './audioUnlock';

class RhythmStreakAudioEngine {
  private compressor: DynamicsCompressorNode | null = null;

  private getOutput(): { ctx: AudioContext; dest: AudioNode } {
    const ctx = unlockAudioContext() || getSharedAudioContext();
    try {
      if (!this.compressor || this.compressor.context !== ctx) {
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.setValueAtTime(-6, ctx.currentTime);
        comp.knee.setValueAtTime(12, ctx.currentTime);
        comp.ratio.setValueAtTime(4, ctx.currentTime);
        comp.attack.setValueAtTime(0.004, ctx.currentTime);
        comp.release.setValueAtTime(0.12, ctx.currentTime);
        comp.connect(ctx.destination);
        this.compressor = comp;
      }
      return { ctx, dest: this.compressor };
    } catch {
      return { ctx, dest: ctx.destination };
    }
  }

  public unlock(): AudioContext | null {
    return unlockAudioContext();
  }

  public getCurrentTime(): number {
    return getSharedAudioContext().currentTime;
  }

  /** Clique do metrônomo nos 4 tempos */
  public scheduleMetronomeClick(when: number, isDownbeat: boolean): void {
    const { ctx, dest } = this.getOutput();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isDownbeat ? 1150 : 820, when);

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(isDownbeat ? 0.30 : 0.20, when + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.042);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(when);
    osc.stop(when + 0.048);
  }

  /** Som do padrão rítmico durante a fase OUVIR (tom percussivo estilo woodblock/clave) */
  public scheduleReferenceHit(when: number): void {
    const { ctx, dest } = this.getOutput();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, when);
    osc.frequency.exponentialRampToValueAtTime(360, when + 0.045);

    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.linearRampToValueAtTime(0.36, when + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.075);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(when);
    osc.stop(when + 0.085);
  }

  /** Som imediato quando o usuário toca no botão/barra de espaço */
  public playUserTap(): void {
    try {
      const { ctx, dest } = this.getOutput();
      const when = ctx.currentTime + 0.003;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(660, when);
      osc.frequency.exponentialRampToValueAtTime(440, when + 0.04);

      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.linearRampToValueAtTime(0.32, when + 0.002);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.065);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(when);
      osc.stop(when + 0.075);
    } catch {
      // Ignore
    }
  }

  public playRoundResult(isCorrect: boolean): void {
    try {
      const { ctx, dest } = this.getOutput();
      const now = ctx.currentTime + 0.01;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';

      if (isCorrect) {
        osc.frequency.setValueAtTime(587.33, now);
        osc.frequency.setValueAtTime(880, now + 0.07);
      } else {
        osc.frequency.setValueAtTime(260, now);
        osc.frequency.linearRampToValueAtTime(175, now + 0.22);
      }

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);

      osc.connect(gain);
      gain.connect(dest);
      osc.start(now);
      osc.stop(now + 0.27);
    } catch {
      // Ignore
    }
  }
}

export const rhythmStreakAudio = new RhythmStreakAudioEngine();
