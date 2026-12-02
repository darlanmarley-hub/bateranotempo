export class Metronome {
  audioContext: AudioContext | null = null;
  isPlaying = false;
  bpm = 120;
  timerID: number | null = null;
  nextNoteTime = 0;
  current16thNote = 0;
  onBeat?: (beat: number) => void;

  async start() {
    if (this.isPlaying) return;
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!this.audioContext || this.audioContext.state === 'closed') {
      this.audioContext = new AudioCtx();
    }
    if (this.audioContext.state === 'suspended') {
      try {
        await this.audioContext.resume();
      } catch (e) {
        console.warn('AudioContext resume failed:', e);
      }
    }
    this.isPlaying = true;
    this.current16thNote = 0;
    this.nextNoteTime = this.audioContext.currentTime + 0.05;
    this.scheduler();
  }

  stop() {
    this.isPlaying = false;
    if (this.timerID !== null) {
      window.clearTimeout(this.timerID);
    }
    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close();
      this.audioContext = null;
    }
  }

  setBpm(newBpm: number) {
    this.bpm = newBpm;
  }

  playNote(time: number) {
    if (!this.audioContext) return;
    const osc = this.audioContext.createOscillator();
    const envelope = this.audioContext.createGain();

    // Higher pitch on the downbeat
    osc.type = 'triangle';
    osc.frequency.value = (this.current16thNote === 0) ? 1100 : 780;

    // Smooth 3ms attack + exponential decay prevents digital clicks/clipping
    envelope.gain.cancelScheduledValues(time);
    envelope.gain.setValueAtTime(0.0001, time);
    envelope.gain.linearRampToValueAtTime(0.55, time + 0.003);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + 0.035);

    osc.connect(envelope);
    envelope.connect(this.audioContext.destination);

    osc.start(time);
    osc.stop(time + 0.04);
  }

  nextNote() {
    const secondsPerBeat = 60.0 / this.bpm;
    this.nextNoteTime += 0.25 * secondsPerBeat;
    this.current16thNote++;
    if (this.current16thNote === 16) {
      this.current16thNote = 0;
    }
  }

  scheduler() {
    if (!this.isPlaying || !this.audioContext) return;
    while (this.nextNoteTime < this.audioContext.currentTime + 0.1) {
      if (this.current16thNote % 4 === 0) { // Quarter notes
        this.playNote(this.nextNoteTime);
        if (this.onBeat) {
          // Calculate which beat it is (0, 1, 2, 3)
          const beat = this.current16thNote / 4;
          // Schedule visual update slightly before the audio plays to account for visual latency
          const timeUntilNote = this.nextNoteTime - this.audioContext.currentTime;
          setTimeout(() => {
            if (this.isPlaying && this.onBeat) this.onBeat(beat);
          }, Math.max(0, timeUntilNote * 1000));
        }
      }
      this.nextNote();
    }
    this.timerID = window.setTimeout(() => this.scheduler(), 25.0);
  }
}
