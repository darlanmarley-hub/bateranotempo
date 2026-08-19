export type Subdivision = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
export type MetronomeSound = 'default' | 'woodblock' | 'cowbell' | 'clave' | 'drum';

export interface MetronomeConfig {
  bpm: number;
  beatsPerMeasure: number;
  beatUnit?: number;
  subdivision: Subdivision;
  accents: number[]; // Array of 0-indexed beat numbers that are accented
  volume: number;
  sound: MetronomeSound;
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
  aiAnalysis: {
    enabled: boolean;
  };
  speedChallenge: {
    enabled: boolean;
  };
  programmedSequence: {
    enabled: boolean;
    step1: {
      measures: number;
      beatsPerMeasure: number;
      sound: 'default' | 'woodblock' | 'cowbell';
    };
    step2: {
      measures: number;
      beatsPerMeasure: number;
      sound: 'default' | 'woodblock' | 'cowbell';
    };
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
    beatUnit: 4,
    subdivision: 1,
    accents: [0],
    volume: 0.8,
    sound: 'default',
  };

  public smartFeatures: SmartFeatures = {
    progressiveBpm: { enabled: false, increaseBy: 5, intervalSeconds: 120 },
    randomBpm: { enabled: false, minBpm: 80, maxBpm: 120, changeEveryMeasures: 4 },
    dropMode: { enabled: false, playMeasures: 4, muteMeasures: 4 },
    ghostMode: { enabled: false, activeBeats: [] },
    readingMode: { enabled: false, totalMeasures: 16 },
    aiAnalysis: { enabled: false },
    speedChallenge: { enabled: false },
    programmedSequence: {
      enabled: false,
      step1: { measures: 4, beatsPerMeasure: 4, sound: 'default' },
      step2: { measures: 4, beatsPerMeasure: 4, sound: 'woodblock' },
    },
  };

  // Tracking for smart features
  private measureCount = 0;
  private lastProgressiveUpdate = 0;
  private isCurrentlyMuted = false;
  private currentSequenceStep: 1 | 2 = 1;
  private sequenceMeasureCount = 0;

  // AI Analysis state
  private micStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private analysisInterval: number | null = null;
  private expectedBeats: { time: number, beat: number }[] = [];
  private precisionHistory: number[] = [];
  private lastHitTime = 0;

  public onBeat?: (beat: number, subdivision: number, isMuted: boolean, measureCount: number) => void;
  public onBpmChange?: (bpm: number) => void;
  public onStop?: () => void;
  public onAnalysisUpdate?: (data: { status: 'adiantando' | 'atrasando' | 'preciso' | 'ouvindo', precision: number }) => void;
  public onMicVolume?: (volume: number) => void;
  public onDrumHit?: (time: number) => void;

  // iOS Silent Audio Element to bypass iPhone Silent/Mute switch
  private silentAudioEl: HTMLAudioElement | null = null;
  private isUnlocked = false;

  constructor() {
    this.setupGlobalUnlock();
  }

  private initSilentAudio() {
    if (this.silentAudioEl) return;
    try {
      // 0.1s silent WAV file base64 data URI
      const silentWav = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAA==';
      const audio = new Audio(silentWav);
      audio.loop = true;
      audio.volume = 0.01;
      audio.setAttribute('playsinline', 'true');
      audio.setAttribute('webkit-playsinline', 'true');
      this.silentAudioEl = audio;
    } catch (e) {
      console.warn('Could not initialize silent audio element for iOS:', e);
    }
  }

  private enableIosPlaybackCategory() {
    this.initSilentAudio();
    if (this.silentAudioEl) {
      this.silentAudioEl.play().catch(() => {
        // May be blocked until user gesture, will retry on next touch
      });
    }
  }

  private setupGlobalUnlock() {
    if (typeof window === 'undefined') return;

    const unlock = () => {
      this.unlockAudioContext();
      if (this.isUnlocked) {
        window.removeEventListener('touchstart', unlock, true);
        window.removeEventListener('touchend', unlock, true);
        window.removeEventListener('click', unlock, true);
        window.removeEventListener('pointerdown', unlock, true);
      }
    };

    window.addEventListener('touchstart', unlock, { capture: true });
    window.addEventListener('touchend', unlock, { capture: true });
    window.addEventListener('click', unlock, { capture: true });
    window.addEventListener('pointerdown', unlock, { capture: true });

    // Handle iOS screen lock / tab switch resume
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && this.isPlaying && this.audioContext) {
        if (this.audioContext.state === 'suspended') {
          this.audioContext.resume().catch(console.error);
        }
        this.enableIosPlaybackCategory();
        this.nextNoteTime = this.audioContext.currentTime + 0.05;
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pageshow', handleVisibilityChange);
  }

  public unlockAudioContext() {
    this.initAudioContext();
    this.enableIosPlaybackCategory();

    if (!this.audioContext) return;

    if (this.audioContext.state === 'suspended') {
      this.audioContext.resume().catch(console.error);
    }

    // Play a 1-sample silent sound buffer to unlock AudioContext on iOS WebKit
    try {
      const buffer = this.audioContext.createBuffer(1, 1, 22050);
      const source = this.audioContext.createBufferSource();
      source.buffer = buffer;
      source.connect(this.audioContext.destination);
      source.start(0);
      this.isUnlocked = true;
    } catch (e) {
      console.error('Error unlocking audio context:', e);
    }
  }

  private initAudioContext() {
    if (!this.audioContext) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.audioContext = new AudioCtx();
      }
    }
  }

  public async start() {
    if (this.isPlaying) return;
    
    // Always trigger iOS unlock sequence on start
    this.unlockAudioContext();

    if (this.audioContext?.state === 'suspended') {
      try {
        await this.audioContext.resume();
      } catch (e) {
        console.error('Failed to resume AudioContext:', e);
      }
    }
    
    this.isPlaying = true;
    this.currentBeatInMeasure = 0;
    this.currentSubdivision = 0;
    this.measureCount = 0;
    this.isCurrentlyMuted = false;
    this.currentSequenceStep = 1;
    this.sequenceMeasureCount = 0;
    
    if (this.smartFeatures.programmedSequence?.enabled) {
      this.config.beatsPerMeasure = this.smartFeatures.programmedSequence.step1.beatsPerMeasure;
    }

    this.precisionHistory = [];
    if (this.onAnalysisUpdate) {
      this.onAnalysisUpdate({ status: 'ouvindo', precision: 0 });
    }

    const now = this.audioContext ? this.audioContext.currentTime : 0;
    this.lastProgressiveUpdate = now;
    this.nextNoteTime = now + 0.05;
    this.scheduler();
  }

  public stop() {
    this.isPlaying = false;
    if (this.timerID !== null) {
      window.clearTimeout(this.timerID);
      this.timerID = null;
    }
    if (this.silentAudioEl) {
      try {
        this.silentAudioEl.pause();
      } catch (e) {}
    }
  }

  public setConfig(newConfig: Partial<MetronomeConfig>) {
    this.config = { ...this.config, ...newConfig };
  }

  public setSmartFeatures(newFeatures: Partial<SmartFeatures>) {
    const wasMicNeeded = this.smartFeatures.aiAnalysis?.enabled || this.smartFeatures.speedChallenge?.enabled;
    this.smartFeatures = { ...this.smartFeatures, ...newFeatures };
    const isMicNeeded = this.smartFeatures.aiAnalysis?.enabled || this.smartFeatures.speedChallenge?.enabled;
    
    if (isMicNeeded && !wasMicNeeded) {
      this.startMic();
    } else if (!isMicNeeded && wasMicNeeded) {
      this.stopMic();
    }
  }

  private startMic() {
    if (!navigator.mediaDevices) return;
    navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
      this.micStream = stream;
      this.initAudioContext();
      if (this.audioContext) {
        if (this.audioContext.state === 'suspended') {
          this.audioContext.resume();
        }
        this.micSource = this.audioContext.createMediaStreamSource(stream);
        this.analyser = this.audioContext.createAnalyser();
        this.analyser.fftSize = 256;
        this.micSource.connect(this.analyser);
        this.startAnalysis();
      }
    }).catch(err => console.error("Mic access denied", err));
  }

  private stopMic() {
    if (this.micStream) {
      this.micStream.getTracks().forEach(t => t.stop());
      this.micStream = null;
    }
    if (this.micSource) {
      this.micSource.disconnect();
      this.micSource = null;
    }
    if (this.analyser) {
      this.analyser.disconnect();
      this.analyser = null;
    }
    if (this.analysisInterval) {
      window.clearInterval(this.analysisInterval);
      this.analysisInterval = null;
    }
    this.precisionHistory = [];
    if (this.onAnalysisUpdate) {
      this.onAnalysisUpdate({ status: 'ouvindo', precision: 0 });
    }
  }

  private startAnalysis() {
    if (!this.analyser) return;
    const dataArray = new Uint8Array(this.analyser.frequencyBinCount);
    
    this.analysisInterval = window.setInterval(() => {
      if (!this.isPlaying && !this.smartFeatures.speedChallenge?.enabled) return;
      
      this.analyser!.getByteTimeDomainData(dataArray);
      let max = 0;
      for (let i = 0; i < dataArray.length; i++) {
        const val = Math.abs(dataArray[i] - 128);
        if (val > max) max = val;
      }
      
      const now = this.audioContext!.currentTime;
      // Threshold for drum hit (lowered to 5 for better sensitivity)
      // Debounce lowered to 0.04s to allow up to 25 hits per second (1500 hits/min)
      if (max > 5 && now - this.lastHitTime > 0.04) {
        this.lastHitTime = now;
        if (this.onDrumHit) this.onDrumHit(now);
        this.handleDrumHit(now);
      }
      
      // Send volume update for UI
      if (this.onMicVolume) {
        // volume from 0 to 100
        const volume = Math.min(100, Math.round((max / 128) * 100));
        this.onMicVolume(volume);
      }
    }, 10);
  }

  private handleDrumHit(hitTime: number) {
    if (this.expectedBeats.length === 0) return;
    
    // Compensate for typical Bluetooth/WebAudio input latency (approx 60ms)
    const LATENCY_COMPENSATION = 0.06;
    const adjustedHitTime = hitTime - LATENCY_COMPENSATION;
    
    let closestBeat = this.expectedBeats[0];
    let minDiff = Math.abs(adjustedHitTime - closestBeat.time);
    
    for (let i = 1; i < this.expectedBeats.length; i++) {
      const diff = Math.abs(adjustedHitTime - this.expectedBeats[i].time);
      if (diff < minDiff) {
        minDiff = diff;
        closestBeat = this.expectedBeats[i];
      }
    }
    
    // Calculate precision (0 to 100%)
    // Let's say 0 diff = 100%, 0.15 diff = 0%
    let precision = Math.max(0, 100 - (minDiff / 0.15) * 100);
    
    let status: 'adiantando' | 'atrasando' | 'preciso' = 'preciso';
    if (minDiff > 0.05) { // 50ms tolerance for "preciso"
      if (adjustedHitTime < closestBeat.time) {
        status = 'adiantando';
      } else {
        status = 'atrasando';
      }
    }
    
    this.precisionHistory.push(precision);
    if (this.precisionHistory.length > 8) this.precisionHistory.shift();
    const avgPrecision = this.precisionHistory.reduce((a, b) => a + b, 0) / this.precisionHistory.length;
    
    if (this.onAnalysisUpdate) {
      this.onAnalysisUpdate({
        status,
        precision: Math.round(avgPrecision)
      });
    }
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
    // Programmed Sequence logic
    if (this.smartFeatures.programmedSequence?.enabled) {
      this.sequenceMeasureCount++;
      const currentStepConfig = this.currentSequenceStep === 1 
        ? this.smartFeatures.programmedSequence.step1 
        : this.smartFeatures.programmedSequence.step2;
        
      if (this.sequenceMeasureCount >= currentStepConfig.measures) {
        // Switch step
        this.currentSequenceStep = this.currentSequenceStep === 1 ? 2 : 1;
        this.sequenceMeasureCount = 0;
        
        // Update beatsPerMeasure for the new step
        const nextStepConfig = this.currentSequenceStep === 1 
          ? this.smartFeatures.programmedSequence.step1 
          : this.smartFeatures.programmedSequence.step2;
        this.config.beatsPerMeasure = nextStepConfig.beatsPerMeasure;
      }
    }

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

    // Track expected beats for AI Analysis (only main beats, not subdivisions)
    if (subdivisionNumber === 0) {
      this.expectedBeats.push({ time, beat: beatNumber });
      const now = this.audioContext!.currentTime;
      this.expectedBeats = this.expectedBeats.filter(b => b.time > now - 1 && b.time < now + 2);
    }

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

    let soundType = this.config.sound;
    if (this.smartFeatures.programmedSequence?.enabled) {
      soundType = this.currentSequenceStep === 1 
        ? this.smartFeatures.programmedSequence.step1.sound 
        : this.smartFeatures.programmedSequence.step2.sound;
    }

    if (soundType === 'woodblock') {
      osc.type = 'square';
      freq = freq * 0.8;
    } else if (soundType === 'cowbell') {
      osc.type = 'triangle';
      freq = freq * 1.5;
    } else if (soundType === 'clave') {
      osc.type = 'sawtooth';
      freq = freq * 2.0;
    } else if (soundType === 'drum') {
      osc.type = 'square';
      freq = freq * 0.3;
    } else {
      osc.type = 'sine';
    }

    osc.frequency.value = freq;
    
    // Envelope (iOS safe non-zero initial value)
    const vol = Math.max(0.001, this.config.volume);
    gainNode.gain.setValueAtTime(0.0001, time);
    gainNode.gain.linearRampToValueAtTime(vol, time + 0.005);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, time + 0.1);

    osc.start(time);
    osc.stop(time + 0.1);
  }

  private scheduler() {
    if (!this.isPlaying || !this.audioContext) return;

    const currentTime = this.audioContext.currentTime;

    // Safety check for iOS: if nextNoteTime has fallen behind currentTime (e.g. backgrounding / suspension), reset it!
    if (this.nextNoteTime < currentTime) {
      this.nextNoteTime = currentTime + 0.05;
    }

    while (this.nextNoteTime < currentTime + this.scheduleAheadTime) {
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
