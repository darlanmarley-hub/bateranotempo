export type Subdivision = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface MetronomeConfig {
  bpm: number;
  beatsPerMeasure: number;
  subdivision: Subdivision;
  accents: number[]; // Array of 0-indexed beat numbers that are accented
  volume: number;
}

export interface SmartFeatures {
  progressiveBpm: {
    enabled: boolean;
    increaseBy: number;
    intervalSeconds: number;
  };
  randomBpm: {
    enabled: boolean;
    minBpm: number;
    maxBpm: number;
    changeEveryMeasures: number;
  };
  dropMode: {
    enabled: boolean;
    playMeasures: number;
    muteMeasures: number;
  };
  ghostMode: {
    enabled: boolean;
    activeBeats: number[]; // e.g., [2, 4] means only play on beat 2 and 4
  };
  readingMode: {
    enabled: boolean;
    totalMeasures: number;
  };
}

export class MetronomeEngine {
  private audioContext: AudioContext | null = null;
  private isPlaying = false;
  private currentBeatInMeasure = 0;
  private currentSubdivision = 0;
  private nextNoteTime = 0;
  private timerID: number | null = null;
  private lookahead = 25.0; // ms
  private scheduleAheadTime = 0.1; // s

  // State
  public config: MetronomeConfig = {
    bpm: 120,
    beatsPerMeasure: 4,
    subdivision: 1,
    accents: [0],
    volume: 0.8,
  };

  public smartFeatures: SmartFeatures = {
    progressiveBpm: { enabled: false, increaseBy: 5, intervalSeconds: 120 },
    randomBpm: { enabled: false, minBpm: 80, maxBpm: 120, changeEveryMeasures: 4 },
    dropMode: { enabled: false, playMeasures: 4, muteMeasures: 4 },
    ghostMode: { enabled: false, activeBeats: [] },
    readingMode: { enabled: false, totalMeasures: 16 },
  };

  // Tracking for smart features
  private measureCount = 0;
  private lastProgressiveUpdate = 0;
  private isCurrentlyMuted = false;

  public onBeat?: (beat: number, subdivision: number, isMuted: boolean, measureCount: number) => void;
  public onBpmChange?: (bpm: number) => void;
  public onStop?: () => void;

  constructor() {}

  private initAudioContext() {
    if (!this.audioContext) {
      this.audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
  }

  public start() {
    if (this.isPlaying) return;
    this.initAudioContext();
    if (this.audioContext?.state === 'suspended') {
      this.audioContext.resume();
    }
    
    this.isPlaying = true;
    this.currentBeatInMeasure = 0;
    this.currentSubdivision = 0;
    this.measureCount = 0;
    this.isCurrentlyMuted = false;
    this.lastProgressiveUpdate = this.audioContext!.currentTime;
    this.nextNoteTime = this.audioContext!.currentTime + 0.05;
    this.scheduler();
  }

  public stop() {
    this.isPlaying = false;
    if (this.timerID !== null) {
      window.clearTimeout(this.timerID);
      this.timerID = null;
    }
  }

  public setConfig(newConfig: Partial<MetronomeConfig>) {
    this.config = { ...this.config, ...newConfig };
  }

  public setSmartFeatures(newFeatures: Partial<SmartFeatures>) {
    this.smartFeatures = { ...this.smartFeatures, ...newFeatures };
  }

  private nextNote() {
    const secondsPerBeat = 60.0 / this.config.bpm;
    const secondsPerSubdivision = secondsPerBeat / this.config.subdivision;
    
    this.nextNoteTime += secondsPerSubdivision;

    this.currentSubdivision++;
    if (this.currentSubdivision >= this.config.subdivision) {
      this.currentSubdivision = 0;
      this.currentBeatInMeasure++;
      
      if (this.currentBeatInMeasure >= this.config.beatsPerMeasure) {
        this.currentBeatInMeasure = 0;
        this.measureCount++;
        this.handleMeasureChange();
      }
    }
  }

  private handleMeasureChange() {
    // Drop Mode logic
    if (this.smartFeatures.dropMode.enabled) {
      const cycleLength = this.smartFeatures.dropMode.playMeasures + this.smartFeatures.dropMode.muteMeasures;
      const positionInCycle = this.measureCount % cycleLength;
      this.isCurrentlyMuted = positionInCycle >= this.smartFeatures.dropMode.playMeasures;
    } else {
      this.isCurrentlyMuted = false;
    }

    // Random BPM logic
    if (this.smartFeatures.randomBpm.enabled) {
      if (this.measureCount % this.smartFeatures.randomBpm.changeEveryMeasures === 0) {
        const min = this.smartFeatures.randomBpm.minBpm;
        const max = this.smartFeatures.randomBpm.maxBpm;
        const newBpm = Math.floor(Math.random() * (max - min + 1)) + min;
        this.config.bpm = newBpm;
        if (this.onBpmChange) this.onBpmChange(newBpm);
      }
    }
  }

  private checkProgressiveBpm() {
    if (!this.smartFeatures.progressiveBpm.enabled || !this.audioContext) return;
    
    const now = this.audioContext.currentTime;
    if (now - this.lastProgressiveUpdate >= this.smartFeatures.progressiveBpm.intervalSeconds) {
      this.config.bpm = Math.min(300, this.config.bpm + this.smartFeatures.progressiveBpm.increaseBy);
      this.lastProgressiveUpdate = now;
      if (this.onBpmChange) this.onBpmChange(this.config.bpm);
    }
  }

  private scheduleNote(beatNumber: number, subdivisionNumber: number, time: number) {
    this.checkProgressiveBpm();

    let isMuted = this.isCurrentlyMuted;

    // Ghost Mode logic
    if (!isMuted && this.smartFeatures.ghostMode.enabled) {
      // If ghost mode is active, mute unless the current beat is in the activeBeats array
      // Note: activeBeats is 1-indexed (e.g., 1, 2, 3, 4)
      const currentBeat1Indexed = beatNumber + 1;
      if (!this.smartFeatures.ghostMode.activeBeats.includes(currentBeat1Indexed)) {
        isMuted = true;
      }
    }

    // UI Callback
    if (this.onBeat) {
      // Schedule UI update slightly before the audio plays
      const timeUntilNote = time - this.audioContext!.currentTime;
      setTimeout(() => {
        if (this.onBeat) this.onBeat(beatNumber, subdivisionNumber, isMuted, this.measureCount);
      }, Math.max(0, timeUntilNote * 1000));
    }

    if (isMuted) return;

    // Create oscillator
    const osc = this.audioContext!.createOscillator();
    const gainNode = this.audioContext!.createGain();

    osc.connect(gainNode);
    gainNode.connect(this.audioContext!.destination);

    // Determine frequency
    let freq = 800; // default click
    if (subdivisionNumber === 0) {
      if (this.config.accents.includes(beatNumber)) {
        freq = 1200; // high click for accented beat
      } else {
        freq = 1000; // normal beat
      }
    }

    osc.frequency.value = freq;
    
    // Envelope
    gainNode.gain.setValueAtTime(0, time);
    gainNode.gain.linearRampToValueAtTime(this.config.volume, time + 0.005);
    gainNode.gain.exponentialRampToValueAtTime(0.001, time + 0.1);

    osc.start(time);
    osc.stop(time + 0.1);
  }

  private scheduler() {
    while (this.nextNoteTime < this.audioContext!.currentTime + this.scheduleAheadTime) {
      if (this.smartFeatures.readingMode.enabled && this.measureCount >= this.smartFeatures.readingMode.totalMeasures) {
        this.stop();
        if (this.onStop) {
          // Trigger onStop slightly after the last note plays
          setTimeout(() => this.onStop!(), 100);
        }
        return;
      }
      this.scheduleNote(this.currentBeatInMeasure, this.currentSubdivision, this.nextNoteTime);
      this.nextNote();
    }
    this.timerID = window.setTimeout(() => this.scheduler(), this.lookahead);
  }

  public getIsPlaying() {
    return this.isPlaying;
  }
}
