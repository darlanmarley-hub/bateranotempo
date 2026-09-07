import React, { useEffect, useRef, useState } from 'react';
import { OpenSheetMusicDisplay } from 'opensheetmusicdisplay';
import { Loader2, Music, Play, Square, Clock, RotateCcw, CheckCircle2, Download, Check, Heart, Minus, Plus, Maximize2, Minimize2, X, ZoomIn } from 'lucide-react';
import * as Tone from 'tone';
import { normalizeAudioUrl } from '../utils/offlineCache';

interface SheetMusicViewerProps {
  scoreUrl: string;
  midiUrl?: string;
  audioUrl?: string;
  currentBpm?: number;
  baseBpm?: number;
  loopStart?: number;
  loopEnd?: number;
  title?: string;
  sticking?: string[] | string;
  accents?: number[];
  isStudied?: boolean;
  onToggleStudied?: () => void;
  isDownloaded?: boolean;
  downloadProgress?: number;
  onToggleDownload?: () => void;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  onDecreaseBpm?: () => void;
  onIncreaseBpm?: () => void;
  onResetBpm?: () => void;
  onBpmChange?: (newBpm: number) => void;
  className?: string;
}

interface ParsedMidiNote {
  note: number;
  ticks: number;
  timeSec: number;
  velocity: number;
}

interface NotePos {
  x: number;
  topY: number;
  bottomY: number;
}

// Lightweight MIDI parser function
function parseMidiBuffer(buffer: ArrayBuffer): { notes: ParsedMidiNote[]; ticksPerQuarter: number; durationSec: number } {
  const view = new DataView(buffer);
  let offset = 0;

  const header = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
  if (header !== 'MThd') throw new Error('Not a valid MIDI file');

  const numTracks = view.getUint16(10);
  const timeDivision = view.getUint16(12);

  offset = 14;
  const notes: ParsedMidiNote[] = [];
  let tempoUs = 1000000; // default 60 BPM

  for (let t = 0; t < numTracks; t++) {
    const trackLen = view.getUint32(offset + 4);
    offset += 8;
    const trackEnd = offset + trackLen;

    let currentTicks = 0;
    let runningStatus = 0;

    function readVarInt() {
      let val = 0;
      let b = 0;
      do {
        b = view.getUint8(offset++);
        val = (val << 7) | (b & 0x7f);
      } while (b & 0x80);
      return val;
    }

    while (offset < trackEnd) {
      const delta = readVarInt();
      currentTicks += delta;

      let status = view.getUint8(offset);
      if (status < 0x80) {
        status = runningStatus;
      } else {
        offset++;
        runningStatus = status;
      }

      if (status === 0xff) {
        const type = view.getUint8(offset++);
        const len = readVarInt();
        if (type === 0x51 && len === 3) {
          tempoUs = (view.getUint8(offset) << 16) | (view.getUint8(offset+1) << 8) | view.getUint8(offset+2);
        }
        offset += len;
      } else if ((status & 0xf0) === 0x90) {
        const note = view.getUint8(offset++);
        const vel = view.getUint8(offset++);
        if (vel > 0) {
          const timeSec = (currentTicks / timeDivision) * (tempoUs / 1000000);
          notes.push({ note, ticks: currentTicks, timeSec, velocity: vel });
        }
      } else if ((status & 0xf0) === 0x80) {
        offset += 2;
      } else if ((status & 0xf0) === 0xc0 || (status & 0xf0) === 0xd0) {
        offset += 1;
      } else if ((status & 0xf0) === 0x80 || (status & 0xf0) === 0xa0 || (status & 0xf0) === 0xb0 || (status & 0xf0) === 0xe0) {
        offset += 2;
      }
    }
  }

  const durationSec = notes.length > 0 ? (notes[notes.length - 1].timeSec + (tempoUs / 1000000 / 4)) : 4.0;
  return { notes, ticksPerQuarter: timeDivision, durationSec };
}

// Synthesize drum hit on Web Audio Context
function playSynthesizedDrumHit(ctx: AudioContext, time: number, velocity: number = 80) {
  const normVel = Math.min(1.0, Math.max(0.1, velocity / 100));

  const bufferSize = ctx.sampleRate * 0.15;
  const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const output = noiseBuffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    output[i] = Math.random() * 2 - 1;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;

  const noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = 'highpass';
  noiseFilter.frequency.value = 1200;

  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.6 * normVel, time);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);

  noise.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(ctx.destination);

  const osc = ctx.createOscillator();
  const oscGain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(180, time);
  osc.frequency.exponentialRampToValueAtTime(70, time + 0.05);

  oscGain.gain.setValueAtTime(0.7 * normVel, time);
  oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.07);

  osc.connect(oscGain);
  oscGain.connect(ctx.destination);

  noise.start(time);
  osc.start(time);
  noise.stop(time + 0.15);
  osc.stop(time + 0.07);
}

// Synthesize clean metronome click for Count-in
function playMetronomeClick(ctx: AudioContext, time: number, isAccent: boolean = false) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(isAccent ? 1200 : 800, time);

  gain.gain.setValueAtTime(0.7, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.05);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(time);
  osc.stop(time + 0.05);
}

// Detect initial MP3 encoder silence/padding to align drum transient attack with sample 0
function detectAudioOnsetOffsetSec(buffer: AudioBuffer): number {
  const pcm = buffer.getChannelData(0);
  const sampleRate = buffer.sampleRate;
  const threshold = 0.012; // Detect first drum stroke onset above MP3 encoder silence
  const maxScanSamples = Math.min(pcm.length, Math.floor(sampleRate * 0.5));
  for (let i = 0; i < maxScanSamples; i++) {
    if (Math.abs(pcm[i]) >= threshold) {
      return i / sampleRate;
    }
  }
  return 0.0;
}

// High-performance Pitch-Preserved WSOLA (Waveform Similarity Overlap-Add) Time-Stretch for Web Audio PCM
function percussiveWsola(
  ctx: AudioContext,
  origBuffer: AudioBuffer,
  speedRatio: number,
  loopStartSec: number = 0.0,
  loopEndSec: number = 4.0
): AudioBuffer {
  if (Math.abs(speedRatio - 1.0) < 0.005) {
    return origBuffer;
  }

  const sampleRate = origBuffer.sampleRate;
  const numChannels = origBuffer.numberOfChannels;
  
  const startSample = Math.max(0, Math.floor(loopStartSec * sampleRate));
  const endSample = Math.min(origBuffer.length, Math.floor(loopEndSec * sampleRate));
  const origSliceLen = endSample - startSample;

  if (origSliceLen <= 0) return origBuffer;

  const windowSize = Math.floor(sampleRate * 0.025); // 25ms window (~1102 samples at 44.1kHz)
  const hopOut = Math.floor(windowSize / 2);         // 50% overlap (12.5ms)
  const hopIn = Math.max(1, Math.floor(hopOut * speedRatio));
  const searchRange = Math.floor(windowSize / 4);

  const numHops = Math.floor((origSliceLen - windowSize) / hopIn);
  if (numHops <= 0) return origBuffer;
  const newSliceLen = numHops * hopOut + windowSize;

  const newBuffer = ctx.createBuffer(numChannels, newSliceLen, sampleRate);
  const ch0 = origBuffer.getChannelData(0);

  const window = new Float32Array(windowSize);
  for (let i = 0; i < windowSize; i++) {
    window[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / windowSize));
  }

  let prevMatchIn = startSample;

  for (let h = 0; h < numHops; h++) {
    const targetIn = startSample + Math.floor(h * hopIn);
    const outPos = h * hopOut;
    let matchIn = targetIn;

    if (h > 0) {
      const idealNext = prevMatchIn + hopOut;
      let maxCorr = -Infinity;

      for (let s = -searchRange; s <= searchRange; s += 2) {
        const cand = targetIn + s;
        if (cand < startSample || cand + windowSize >= endSample) continue;

        let corr = 0;
        for (let k = 0; k < windowSize; k += 4) {
          if (idealNext + k < endSample) {
            corr += ch0[cand + k] * ch0[idealNext + k];
          }
        }
        if (corr > maxCorr) {
          maxCorr = corr;
          matchIn = cand;
        }
      }
    }

    prevMatchIn = matchIn;

    for (let ch = 0; ch < numChannels; ch++) {
      const input = origBuffer.getChannelData(ch);
      const output = newBuffer.getChannelData(ch);
      for (let k = 0; k < windowSize; k++) {
        const outIdx = outPos + k;
        if (outIdx < newSliceLen) {
          let w = window[k];
          if (h === 0 && k < hopOut) {
            w = 1.0; // Preserve 100% initial drum transient attack at buffer start
          }
          output[outIdx] += input[matchIn + k] * w;
        }
      }
    }
  }

  // Normalize overlap-add energy envelope
  const windowSum = new Float32Array(newSliceLen);
  for (let h = 0; h < numHops; h++) {
    const outPos = h * hopOut;
    for (let k = 0; k < windowSize; k++) {
      const outIdx = outPos + k;
      if (outIdx < newSliceLen) {
        let w = window[k];
        if (h === 0 && k < hopOut) {
          w = 1.0;
        }
        windowSum[outIdx] += w;
      }
    }
  }

  for (let ch = 0; ch < numChannels; ch++) {
    const output = newBuffer.getChannelData(ch);
    for (let i = 0; i < newSliceLen; i++) {
      if (windowSum[i] > 0.0001) {
        output[i] /= windowSum[i];
      }
    }
  }

  return newBuffer;
}

export default function SheetMusicViewer({
  scoreUrl,
  midiUrl,
  audioUrl,
  currentBpm = 60,
  baseBpm = 60,
  loopStart,
  loopEnd,
  title,
  sticking,
  accents,
  isStudied = false,
  onToggleStudied,
  isDownloaded = false,
  downloadProgress,
  onToggleDownload,
  isFavorite = false,
  onToggleFavorite,
  onDecreaseBpm,
  onIncreaseBpm,
  onResetBpm,
  onBpmChange,
  className
}: SheetMusicViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const osmdRef = useRef<OpenSheetMusicDisplay | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [internalBpm, setInternalBpm] = useState<number>(currentBpm || baseBpm || 60);

  useEffect(() => {
    if (currentBpm) {
      setInternalBpm(currentBpm);
    }
  }, [currentBpm]);

  const effectiveBpm = currentBpm || internalBpm;

  const handleDecreaseBpm = () => {
    if (onDecreaseBpm) {
      onDecreaseBpm();
    } else {
      const nextBpm = Math.max(40, effectiveBpm - 1);
      setInternalBpm(nextBpm);
      if (onBpmChange) onBpmChange(nextBpm);
    }
  };

  const handleIncreaseBpm = () => {
    if (onIncreaseBpm) {
      onIncreaseBpm();
    } else {
      const nextBpm = Math.min(240, effectiveBpm + 1);
      setInternalBpm(nextBpm);
      if (onBpmChange) onBpmChange(nextBpm);
    }
  };

  const handleResetBpm = () => {
    const targetBpm = 60;
    setInternalBpm(targetBpm);
    prevBpmRef.current = targetBpm;
    try {
      Tone.Transport.bpm.value = targetBpm;
    } catch (e) {}

    if (onResetBpm) {
      onResetBpm();
    }
    if (onBpmChange) {
      onBpmChange(targetBpm);
    }
  };

  const adjustTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const adjustIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const stopRepeat = () => {
    if (adjustTimeoutRef.current) {
      clearTimeout(adjustTimeoutRef.current);
      adjustTimeoutRef.current = null;
    }
    if (adjustIntervalRef.current) {
      clearInterval(adjustIntervalRef.current);
      adjustIntervalRef.current = null;
    }
  };

  useEffect(() => {
    const handleGlobalUp = () => stopRepeat();
    window.addEventListener('pointerup', handleGlobalUp);
    window.addEventListener('mouseup', handleGlobalUp);
    window.addEventListener('touchend', handleGlobalUp);
    window.addEventListener('touchcancel', handleGlobalUp);

    return () => {
      stopRepeat();
      window.removeEventListener('pointerup', handleGlobalUp);
      window.removeEventListener('mouseup', handleGlobalUp);
      window.removeEventListener('touchend', handleGlobalUp);
      window.removeEventListener('touchcancel', handleGlobalUp);
    };
  }, []);

  const startRepeat = (action: () => void) => {
    stopRepeat();
    action();

    adjustTimeoutRef.current = setTimeout(() => {
      adjustIntervalRef.current = setInterval(() => {
        action();
      }, 90);
    }, 350);
  };

  const audioContextRef = useRef<AudioContext | null>(null);
  const audioBufferRef = useRef<AudioBuffer | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const parsedMidiRef = useRef<{ notes: ParsedMidiNote[]; ticksPerQuarter: number; durationSec: number } | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const midiScheduledIndexRef = useRef<number>(-1);

  // Cached DOM elements & note coordinates for 60fps continuous cursor
  const notePositionsRef = useRef<NotePos[]>([]);
  const cursorLineRef = useRef<SVGLineElement | null>(null);
  const stickingElementsRef = useRef<SVGTextElement[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [practiceSeconds, setPracticeSeconds] = useState(0);
  const [calculatedXmlDuration, setCalculatedXmlDuration] = useState<number | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const countdownTimerRef = useRef<NodeJS.Timeout | null>(null);
  const [isExpanded, setIsExpanded] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isExpanded) {
        setIsExpanded(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isExpanded]);

  const normalizedSticking: string[] = React.useMemo(() => {
    if (!sticking) return [];
    if (Array.isArray(sticking)) return sticking;
    return sticking.trim().split(/\s+/).filter(Boolean);
  }, [sticking]);

  // Calculate musical cycle loopStart and loopEnd in seconds at baseBpm
  const effectiveLoopStart = React.useMemo(() => {
    return loopStart !== undefined ? loopStart : 0.0;
  }, [loopStart]);

  const effectiveLoopEnd = React.useMemo(() => {
    if (loopEnd !== undefined && loopEnd > 0) {
      return loopEnd;
    }
    if (calculatedXmlDuration !== null && calculatedXmlDuration > 0) {
      return effectiveLoopStart + calculatedXmlDuration;
    }
    const beatsPerMeasure = 4;
    const secondsPerBeat = 60 / (baseBpm || 60);
    return effectiveLoopStart + (beatsPerMeasure * secondsPerBeat);
  }, [loopEnd, baseBpm, effectiveLoopStart, calculatedXmlDuration]);

  const musicalCycleDuration = React.useMemo(() => {
    return Math.max(0.1, effectiveLoopEnd - effectiveLoopStart);
  }, [effectiveLoopEnd, effectiveLoopStart]);

  // Speed ratio based on user BPM adjustment vs base BPM
  const speedRatio = React.useMemo(() => {
    const effective = currentBpm || 60;
    const base = baseBpm || 60;
    return Math.max(0.4, Math.min(2.5, effective / base));
  }, [currentBpm, baseBpm]);

  const speedRatioRef = useRef<number>(speedRatio);
  const lastTimeRef = useRef<number>(0);
  const accumulatedSecsRef = useRef<number>(0);
  const audioOnsetRef = useRef<number>(0);

  // Helper to enable native browser Time-Stretch with Pitch Preservation
  const applyPitchPreservation = (el: HTMLMediaElement | null) => {
    if (!el) return;
    // @ts-ignore
    el.preservesPitch = true;
    // @ts-ignore
    if (el.mozPreservesPitch !== undefined) el.mozPreservesPitch = true;
    // @ts-ignore
    if (el.webkitPreservesPitch !== undefined) el.webkitPreservesPitch = true;
  };

  const tonePlayerRef = useRef<Tone.GrainPlayer | Tone.Player | null>(null);
  const tonePlayerLeveRef = useRef<Tone.GrainPlayer | Tone.Player | null>(null);
  const audioBufferLeveRef = useRef<AudioBuffer | null>(null);
  const clickSynthRef = useRef<Tone.MembraneSynth | null>(null);
  const masterGainRef = useRef<Tone.Gain | null>(null);
  const playbackInstanceIdRef = useRef<number>(0);
  const prevBpmRef = useRef<number>(currentBpm);
  const stretchedBufferCacheRef = useRef<Map<number, AudioBuffer>>(new Map());
  const stretchedBufferLeveCacheRef = useRef<Map<number, AudioBuffer>>(new Map());

  // Update Tone.Transport BPM smoothly on BPM change
  useEffect(() => {
    if (prevBpmRef.current !== effectiveBpm) {
      prevBpmRef.current = effectiveBpm;
      try {
        Tone.Transport.bpm.value = effectiveBpm;
      } catch (e) {}
    }
  }, [effectiveBpm]);

  // Robust audio loader helper with proxy, CORS proxy, and local fallbacks
  const fetchAudioArrayBuffer = async (url: string): Promise<ArrayBuffer | null> => {
    if (!url) return null;
    const targetUrl = normalizeAudioUrl(url);

    // Strategy 1: Local path (/partituras/caixa-forte.wav)
    if (targetUrl.startsWith('/')) {
      try {
        const localRes = await fetch(targetUrl);
        if (localRes.ok) return await localRes.arrayBuffer();
      } catch (e) {}
    }

    // Strategy 2: Local proxy (/api/proxy?url=...)
    try {
      const proxyUrl = `/api/proxy?url=${encodeURIComponent(targetUrl)}`;
      const proxyRes = await fetch(proxyUrl);
      if (proxyRes.ok) return await proxyRes.arrayBuffer();
    } catch (e) {}

    // Strategy 3: Direct fetch
    try {
      const directRes = await fetch(targetUrl);
      if (directRes.ok) return await directRes.arrayBuffer();
    } catch (e) {}

    // Strategy 4: CORS proxy
    try {
      const corsRes = await fetch(`https://corsproxy.io/?${encodeURIComponent(targetUrl)}`);
      if (corsRes.ok) return await corsRes.arrayBuffer();
    } catch (e) {}

    // Strategy 5: Local fallback
    if (targetUrl.includes('caixa-forte') || targetUrl.includes('caixa')) {
      try {
        const fallbackRes = await fetch('/partituras/caixa-forte.wav');
        if (fallbackRes.ok) return await fallbackRes.arrayBuffer();
      } catch (e) {}
    } else if (targetUrl.includes('caixa-leve')) {
      try {
        const fallbackRes = await fetch('/partituras/caixa-leve.wav');
        if (fallbackRes.ok) return await fallbackRes.arrayBuffer();
      } catch (e) {}
    }

    return null;
  };

  // Load Audio into Tone.ToneAudioBuffer for Tone.Transport Master Clock
  useEffect(() => {
    let isMounted = true;
    stretchedBufferCacheRef.current.clear();
    stretchedBufferLeveCacheRef.current.clear();

    const loadAudio = async () => {
      try {
        const rawCtx = (Tone.getContext().rawContext as AudioContext) || new (window.AudioContext || (window as any).webkitAudioContext)();

        if (audioUrl) {
          const arrayBuffer = await fetchAudioArrayBuffer(audioUrl);
          if (arrayBuffer && isMounted) {
            const decoded = await rawCtx.decodeAudioData(arrayBuffer);
            if (isMounted) {
              audioBufferRef.current = decoded;
              audioOnsetRef.current = detectAudioOnsetOffsetSec(decoded);
              console.log(`AUDIO FORTE BUFFER LOADED | decoded duration: ${decoded.duration.toFixed(2)}s`);
            }
          }
        }

        const leveUrl = audioUrl && audioUrl.includes('dropbox')
          ? 'https://www.dropbox.com/scl/fi/ymcl731naw3xcuik8brf5/caixa-leve.wav?rlkey=cv2nbi9muje9d8nhap2dlrw2a&st=ibfhgcza&raw=1'
          : '/partituras/caixa-leve.wav';

        const arrayBufferLeve = await fetchAudioArrayBuffer(leveUrl);
        if (arrayBufferLeve && isMounted) {
          const decodedLeve = await rawCtx.decodeAudioData(arrayBufferLeve);
          if (isMounted) {
            audioBufferLeveRef.current = decodedLeve;
            console.log(`AUDIO LEVE BUFFER LOADED | decoded duration: ${decodedLeve.duration.toFixed(2)}s`);
          }
        }
      } catch (err) {
        console.error('Error decoding audio for Tone.js Master Clock:', err);
      }
    };

    loadAudio();

    return () => {
      isMounted = false;
      if (tonePlayerRef.current) {
        try {
          tonePlayerRef.current.stop();
          tonePlayerRef.current.unsync();
          tonePlayerRef.current.disconnect();
          tonePlayerRef.current.dispose();
        } catch (e) {}
        tonePlayerRef.current = null;
      }
      if (tonePlayerLeveRef.current) {
        try {
          tonePlayerLeveRef.current.stop();
          tonePlayerLeveRef.current.unsync();
          tonePlayerLeveRef.current.disconnect();
          tonePlayerLeveRef.current.dispose();
        } catch (e) {}
        tonePlayerLeveRef.current = null;
      }
    };
  }, [audioUrl]);

  // Clean up audio on unmount
  useEffect(() => {
    return () => {
      try {
        Tone.Transport.stop();
        Tone.Transport.cancel();
      } catch (e) {}
      if (tonePlayerRef.current) {
        tonePlayerRef.current.dispose();
        tonePlayerRef.current = null;
      }
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
      if (audioRef.current) {
        audioRef.current.pause();
      }
    };
  }, []);

  // Setup SVG layout, colors, sticking elements, and red cursor line ONCE after render
  const setupSvgAndSticking = () => {
    if (!containerRef.current) return;
    const svg = containerRef.current.querySelector('svg');
    if (!svg) return;

    // 1. Remove previous custom injected elements if any exist (to start clean)
    const oldCursor = svg.querySelector('.injected-cursor-line');
    if (oldCursor) oldCursor.remove();
    const oldSticking = svg.querySelector('.injected-sticking-group');
    if (oldSticking) oldSticking.remove();

    // 2. Recolor all dark elements to bright white #f4f4f5 for dark theme
    svg.style.backgroundColor = 'transparent';
    svg.style.margin = '0 auto';
    svg.style.display = 'block';
    svg.style.maxWidth = '100%';
    svg.style.height = 'auto';
    svg.style.overflow = 'visible';

    const elements = svg.querySelectorAll('path, rect, text');
    elements.forEach((el) => {
      const fill = el.getAttribute('fill');
      const stroke = el.getAttribute('stroke');

      if (!fill || fill === '#000000' || fill === 'black' || fill === 'rgb(0,0,0)') {
        el.setAttribute('fill', '#f4f4f5');
      }
      if (stroke === '#000000' || stroke === 'black' || stroke === 'rgb(0,0,0)') {
        el.setAttribute('stroke', '#f4f4f5');
      }
    });

    // 3. Set viewBox ONCE based on raw music BBox before adding cursor/sticking
    try {
      const musicBBox = svg.getBBox();
      if (musicBBox && musicBBox.width > 0 && musicBBox.height > 0) {
        const padX = 16;
        const padTop = 28;
        const padBottom = 16;

        const viewBoxX = Math.max(0, musicBBox.x - padX);
        const viewBoxY = Math.max(0, musicBBox.y - padTop);
        const viewBoxWidth = musicBBox.width + padX * 2;
        const viewBoxHeight = musicBBox.height + padTop + padBottom;

        svg.setAttribute('viewBox', `${viewBoxX} ${viewBoxY} ${viewBoxWidth} ${viewBoxHeight}`);
      }
    } catch (e) {}

    // 4. Measure Notehead positions using W3C SVG matrix transform (getScreenCTM)
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const invCtm = ctm.inverse();

    const getSvgPos = (el: Element) => {
      try {
        const rect = el.getBoundingClientRect();
        if (rect.width < 3 || rect.height < 3) return null;

        const ptMid = svg.createSVGPoint();
        ptMid.x = rect.left + rect.width / 2;
        ptMid.y = rect.top + rect.height / 2;
        const svgMid = ptMid.matrixTransform(invCtm);

        const ptTop = svg.createSVGPoint();
        ptTop.x = rect.left + rect.width / 2;
        ptTop.y = rect.top;
        const svgTop = ptTop.matrixTransform(invCtm);

        const ptBot = svg.createSVGPoint();
        ptBot.x = rect.left + rect.width / 2;
        ptBot.y = rect.bottom;
        const svgBot = ptBot.matrixTransform(invCtm);

        return { x: svgMid.x, topY: svgTop.y, bottomY: svgBot.y };
      } catch (e) {
        return null;
      }
    };

    const noteheadCandidates = svg.querySelectorAll(
      'path.vf-notehead, g.vf-notehead path, g.vf-stavenote path, path[class*="notehead"]'
    );

    const rawNotes: NotePos[] = [];
    noteheadCandidates.forEach((el) => {
      const pos = getSvgPos(el);
      if (pos) rawNotes.push(pos);
    });

    if (rawNotes.length === 0) {
      const allPaths = svg.querySelectorAll('path');
      allPaths.forEach((path) => {
        const rect = path.getBoundingClientRect();
        if (rect.width >= 5 && rect.width <= 35 && rect.height >= 5 && rect.height <= 35) {
          const pos = getSvgPos(path);
          if (pos) rawNotes.push(pos);
        }
      });
    }

    // Deduplicate notes by X coordinate with 8px tolerance
    rawNotes.sort((a, b) => a.x - b.x);
    const notePosList: NotePos[] = [];
    rawNotes.forEach((item) => {
      const existing = notePosList.find(p => Math.abs(p.x - item.x) < 8.0);
      if (existing) {
        existing.topY = Math.min(existing.topY, item.topY);
        existing.bottomY = Math.max(existing.bottomY, item.bottomY);
      } else {
        notePosList.push({ x: item.x, topY: item.topY, bottomY: item.bottomY });
      }
    });

    notePositionsRef.current = notePosList;

    const minTopY = notePosList.length > 0 ? Math.min(...notePosList.map(p => p.topY)) : 30;
    const maxBottomY = notePosList.length > 0 ? Math.max(...notePosList.map(p => p.bottomY)) : 120;

    // 5. Inject Red Cursor Line
    const cursorLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    cursorLine.setAttribute('class', 'injected-cursor-line');
    cursorLine.setAttribute('stroke', '#ef4444');
    cursorLine.setAttribute('stroke-width', '5');
    cursorLine.setAttribute('stroke-linecap', 'round');
    cursorLine.setAttribute('opacity', '1');
    cursorLine.setAttribute('filter', 'drop-shadow(0px 0px 8px rgba(239, 68, 68, 1.0))');
    cursorLine.setAttribute('y1', Math.max(5, minTopY - 24).toString());
    cursorLine.setAttribute('y2', (maxBottomY + 16).toString());
    svg.appendChild(cursorLine);
    cursorLineRef.current = cursorLine;

    // 6. Inject Sticking Group ABOVE Noteheads
    stickingElementsRef.current = [];
    if (normalizedSticking.length > 0 && notePosList.length > 0) {
      const unifiedY = Math.max(16, minTopY - 16);
      const group = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      group.setAttribute('class', 'injected-sticking-group');

      notePosList.forEach((pos, idx) => {
        const letter = normalizedSticking[idx % normalizedSticking.length];
        if (!letter) return;

        const text = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        text.setAttribute('x', pos.x.toString());
        text.setAttribute('y', unifiedY.toString());
        text.setAttribute('text-anchor', 'middle');
        text.setAttribute('font-family', 'Inter, system-ui, sans-serif');
        text.setAttribute('font-weight', '900');
        text.setAttribute('font-size', '15px');
        text.setAttribute('fill', letter.toUpperCase() === 'R' ? '#eab308' : '#38bdf8');
        text.textContent = letter.toUpperCase();

        group.appendChild(text);
        stickingElementsRef.current.push(text);
      });

      svg.appendChild(group);
    }

    // Position cursor at 1st note immediately
    updateCursorAndSticking(0);
  };

  // Load OSMD Sheet Music & Parse MusicXML Metadata
  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setError(null);

    const initOSMD = async () => {
      if (!containerRef.current) return;

      try {
        containerRef.current.innerHTML = '';

        const osmd = new OpenSheetMusicDisplay(containerRef.current, {
          autoResize: false,
          drawTitle: false,
          drawSubtitle: false,
          drawComposer: false,
          drawLyricist: false,
          drawCredits: false,
          drawPartNames: false,
          renderSingleHorizontalStaffline: false,
          backend: 'svg',
        });

        let scoreData: string | Blob = scoreUrl;

        if (scoreUrl.startsWith('http') || scoreUrl.includes('dropbox')) {
          const targetUrl = normalizeAudioUrl(scoreUrl);
          try {
            const proxyUrl = `/api/proxy?url=${encodeURIComponent(targetUrl)}`;
            let res = await fetch(proxyUrl);
            if (!res.ok) {
              res = await fetch(targetUrl);
            }
            if (!res.ok) {
              res = await fetch(`https://corsproxy.io/?${encodeURIComponent(targetUrl)}`);
            }
            if (res.ok) {
              const arrayBuffer = await res.arrayBuffer();
              scoreData = new Blob([arrayBuffer]);
            }
          } catch (fetchErr) {
            console.warn('Remote fetch for scoreUrl failed:', fetchErr);
          }
        }

        await osmd.load(scoreData);
        if (!isMounted) return;

        // Parse MusicXML Tempo, Time Signature, and Measure Count automatically
        try {
          const sheet = osmd.Sheet;
          if (sheet && sheet.SourceMeasures && sheet.SourceMeasures.length > 0) {
            let bpm = baseBpm || 60;
            const firstMeasure = sheet.SourceMeasures[0] as any;
            if (firstMeasure.TempoInBPM && firstMeasure.TempoInBPM > 0) {
              bpm = firstMeasure.TempoInBPM;
            }
            const timeSig = firstMeasure.activeTimeSignature || firstMeasure.TimeSignature || firstMeasure.timeSignature;
            const numBeats = timeSig?.Beats || timeSig?.beats || 4;
            const beatType = timeSig?.BeatType || timeSig?.beatType || 4;
            const totalMeasures = sheet.SourceMeasures.length;

            const totalQuarterBeats = totalMeasures * numBeats * (4 / beatType);
            const durationSec = totalQuarterBeats * (60 / bpm);

            if (isMounted) {
              setCalculatedXmlDuration(durationSec);
            }
          }
        } catch (e) {
          console.error('Error parsing MusicXML metadata:', e);
        }

        osmd.EngravingRules.DefaultColorMusic = '#f4f4f5';
        osmd.EngravingRules.DefaultColorLyrics = '#f4f4f5';
        osmd.EngravingRules.DefaultColorStem = '#f4f4f5';
        osmd.EngravingRules.DefaultColorLabel = '#f4f4f5';
        osmd.EngravingRules.PageLeftMargin = 0;
        osmd.EngravingRules.PageRightMargin = 0;
        osmd.EngravingRules.PageTopMargin = 5;
        osmd.EngravingRules.PageBottomMargin = 0;

        osmd.render();

        if (containerRef.current && isMounted) {
          setupSvgAndSticking();
        }

        setLoading(false);
      } catch (err: any) {
        console.error('Error rendering sheet music with OSMD:', err);
        if (isMounted) {
          setError('Não foi possível carregar a partitura XML/MXL.');
          setLoading(false);
        }
      }
    };

    initOSMD();

    return () => {
      isMounted = false;
    };
  }, [scoreUrl, normalizedSticking, baseBpm]);

  // Update cursor position line and sticking letter styles (60FPS high efficiency)
  const updateCursorAndSticking = (normalizedProgress: number) => {
    const notes = notePositionsRef.current;
    if (!notes || notes.length === 0) return;

    const totalNotes = notes.length;
    const floatIdx = normalizedProgress * totalNotes;
    const i = Math.floor(floatIdx);
    const fraction = floatIdx - i;

    let cursorX = 0;
    if (i < totalNotes - 1) {
      cursorX = notes[i].x + fraction * (notes[i + 1].x - notes[i].x);
    } else {
      const lastStep = totalNotes > 1 ? (notes[totalNotes - 1].x - notes[totalNotes - 2].x) : 20;
      cursorX = notes[totalNotes - 1].x + fraction * lastStep;
    }

    // Smoothly update red cursor line X position
    if (cursorLineRef.current) {
      cursorLineRef.current.setAttribute('x1', cursorX.toString());
      cursorLineRef.current.setAttribute('x2', cursorX.toString());
      cursorLineRef.current.style.display = 'block';
    }

    // Highlight active note's sticking letter
    const activeIdx = Math.min(totalNotes - 1, i);
    stickingElementsRef.current.forEach((textEl, idx) => {
      const isActive = idx === activeIdx;
      const letter = normalizedSticking[idx % normalizedSticking.length] || '';
      textEl.setAttribute('font-size', isActive ? '18px' : '15px');
      textEl.setAttribute('fill', isActive ? '#ffffff' : (letter.toUpperCase() === 'R' ? '#eab308' : '#38bdf8'));
      textEl.setAttribute('font-weight', '900');
    });
  };

  const playbackPhaseRef = useRef<'IDLE' | 'COUNT_IN' | 'PLAYING' | 'STOPPING'>('IDLE');
  const [playbackPhase, setPlaybackPhase] = useState<'IDLE' | 'COUNT_IN' | 'PLAYING' | 'STOPPING'>('IDLE');
  const lastLoggedNoteIdxRef = useRef<number>(-1);
  const practiceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Practice Study Timer: Starts automatically when exercise enters 'PLAYING' phase
  useEffect(() => {
    if (playbackPhase === 'PLAYING') {
      if (!practiceTimerRef.current) {
        practiceTimerRef.current = setInterval(() => {
          setPracticeSeconds(prev => prev + 1);
        }, 1000);
      }
    } else {
      if (practiceTimerRef.current) {
        clearInterval(practiceTimerRef.current);
        practiceTimerRef.current = null;
      }
    }

    return () => {
      if (practiceTimerRef.current) {
        clearInterval(practiceTimerRef.current);
        practiceTimerRef.current = null;
      }
    };
  }, [playbackPhase]);

  const stopPlayback = () => {
    // Synchronously increment token so any pending async session aborts immediately
    playbackInstanceIdRef.current += 1;
    const instanceId = playbackInstanceIdRef.current;
    playbackPhaseRef.current = 'STOPPING';
    setPlaybackPhase('STOPPING');

    console.log(`[STOP] sessionId: ${instanceId} | BPM: ${currentBpm} | Transport.position: ${Tone.Transport.position} | Transport.seconds: ${Tone.Transport.seconds.toFixed(3)}s | Action: Transport.stop(), cancel(0), player.dispose(), cancelrAF()`);

    try {
      Tone.Transport.stop();
      Tone.Transport.cancel(0);
      Tone.Transport.position = 0;
      if (tonePlayerRef.current) {
        tonePlayerRef.current.stop();
        tonePlayerRef.current.unsync();
        tonePlayerRef.current.disconnect();
        tonePlayerRef.current.dispose();
        tonePlayerRef.current = null;
      }
      if (tonePlayerLeveRef.current) {
        tonePlayerLeveRef.current.stop();
        tonePlayerLeveRef.current.unsync();
        tonePlayerLeveRef.current.disconnect();
        tonePlayerLeveRef.current.dispose();
        tonePlayerLeveRef.current = null;
      }
    } catch (e) {}

    if (animFrameRef.current) {
      console.log(`[RAF STOP] sessionId: ${instanceId}`);
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setCountdown(null);
    setIsPlayingAudio(false);
    playbackPhaseRef.current = 'IDLE';
    setPlaybackPhase('IDLE');
    lastLoggedNoteIdxRef.current = -1;
    updateCursorAndSticking(0);
  };

  const startPlaybackSession = async (bpmToUse: number) => {
    // 1. Perform full synchronous stop & invalidate previous session tokens
    stopPlayback();

    // 2. Synchronously create new session token for this execution
    playbackInstanceIdRef.current += 1;
    const currentSessionToken = playbackInstanceIdRef.current;
    playbackPhaseRef.current = 'COUNT_IN';
    setPlaybackPhase('COUNT_IN');

    console.log(`[SESSION_START] sessionId: ${currentSessionToken} | BPM: ${bpmToUse} | RealTime: ${new Date().toISOString()} | Transport.seconds: ${Tone.Transport.seconds.toFixed(3)}s | Transport.position: ${Tone.Transport.position} | phase: COUNT_IN`);

    await Tone.start();

    // 3. SESSION TOKEN GUARD: Abort if BPM changed or stop was clicked while awaiting Tone.start()
    if (currentSessionToken !== playbackInstanceIdRef.current) {
      console.log(`[SESSION ABORTED] sessionId: ${currentSessionToken} (stale session discarded after Tone.start await)`);
      return;
    }

    // 4. Ensure single Master GainNode exists (Constant Gain 1.0)
    if (!masterGainRef.current) {
      masterGainRef.current = new Tone.Gain(1.0).toDestination();
    }
    const masterGain = masterGainRef.current;

    // 5. STEP 1: RESET & PURGE TRANSPORT TIMELINE FROM 0
    const secondsPerBeat = 60 / bpmToUse;
    const measureDuration = 4 * secondsPerBeat;

    Tone.Transport.stop();
    Tone.Transport.cancel(0);
    Tone.Transport.position = 0;
    Tone.Transport.loop = false; // Disable loop during COUNT_IN measure 0
    Tone.Transport.bpm.value = bpmToUse;

    console.log(`[SCHEDULER CREATED] sessionId: ${currentSessionToken} | BPM: ${bpmToUse}`);

    // 6. INSTANTIATE HARDWARE-ACCELERATED PITCH-PRESERVED AUDIO PLAYERS (Tone.Player + percussiveWsola)
    const onset = audioOnsetRef.current || 0;
    const speedRatio = bpmToUse / (baseBpm || 60);
    const isSingleSample = audioBufferRef.current ? audioBufferRef.current.duration < 1.2 : false;

    if (audioBufferRef.current) {
      if (tonePlayerRef.current) {
        try {
          tonePlayerRef.current.stop();
          tonePlayerRef.current.unsync();
          tonePlayerRef.current.disconnect();
          tonePlayerRef.current.dispose();
        } catch (e) {}
        tonePlayerRef.current = null;
      }

      // For single drum hit samples (< 1.2s), DO NOT perform WSOLA (to preserve 100% pure audio quality)!
      // WSOLA is only for long backing tracks/loops.
      let targetBuffer = audioBufferRef.current;
      if (!isSingleSample && Math.abs(speedRatio - 1.0) >= 0.005) {
        targetBuffer = stretchedBufferCacheRef.current.get(bpmToUse) || null!;
        if (!targetBuffer) {
          const rawCtx = (Tone.getContext().rawContext as AudioContext) || new (window.AudioContext || (window as any).webkitAudioContext)();
          targetBuffer = percussiveWsola(rawCtx, audioBufferRef.current, speedRatio, 0.0, audioBufferRef.current.duration);
          stretchedBufferCacheRef.current.set(bpmToUse, targetBuffer);
        }
      }

      const toneBuffer = new Tone.ToneAudioBuffer(targetBuffer);
      const player = new Tone.Player(toneBuffer).connect(masterGain);
      player.loop = false;
      player.playbackRate = 1.0;
      tonePlayerRef.current = player;
      console.log(`[AUDIO FORTE CREATED] sessionId: ${currentSessionToken} | BPM: ${bpmToUse} | SingleSample: ${isSingleSample} (Pure Quality)`);
    }

    if (audioBufferLeveRef.current) {
      if (tonePlayerLeveRef.current) {
        try {
          tonePlayerLeveRef.current.stop();
          tonePlayerLeveRef.current.unsync();
          tonePlayerLeveRef.current.disconnect();
          tonePlayerLeveRef.current.dispose();
        } catch (e) {}
        tonePlayerLeveRef.current = null;
      }

      let targetBufferLeve = audioBufferLeveRef.current;
      if (!isSingleSample && Math.abs(speedRatio - 1.0) >= 0.005) {
        targetBufferLeve = stretchedBufferLeveCacheRef.current.get(bpmToUse) || null!;
        if (!targetBufferLeve) {
          const rawCtx = (Tone.getContext().rawContext as AudioContext) || new (window.AudioContext || (window as any).webkitAudioContext)();
          targetBufferLeve = percussiveWsola(rawCtx, audioBufferLeveRef.current, speedRatio, 0.0, audioBufferLeveRef.current.duration);
          stretchedBufferLeveCacheRef.current.set(bpmToUse, targetBufferLeve);
        }
      }

      const toneBufferLeve = new Tone.ToneAudioBuffer(targetBufferLeve);
      const playerLeve = new Tone.Player(toneBufferLeve).connect(masterGain);
      playerLeve.loop = false;
      playerLeve.playbackRate = 1.0;
      tonePlayerLeveRef.current = playerLeve;
      console.log(`[AUDIO LEVE CREATED] sessionId: ${currentSessionToken} | BPM: ${bpmToUse} | SingleSample: ${isSingleSample} (Pure Quality)`);
    } else if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }

    if (currentSessionToken !== playbackInstanceIdRef.current) {
      console.log(`[SESSION ABORTED] sessionId: ${currentSessionToken} (stale session discarded after Audio creation)`);
      return;
    }

    // 7. Ensure single Metronome Click Synth connected to masterGain
    if (!clickSynthRef.current) {
      clickSynthRef.current = new Tone.MembraneSynth({
        pitchDecay: 0.005,
        octaves: 2,
        oscillator: { type: 'sine' },
        envelope: { attack: 0.001, decay: 0.04, sustain: 0, release: 0.04 }
      }).connect(masterGain);
    }
    const synth = clickSynthRef.current;

    // 8. Schedule Count-in Metronome Clicks on Measure 0 ("0:0:0", "0:1:0", "0:2:0", "0:3:0")
    console.log(`[SCHEDULE] sessionId: ${currentSessionToken} | type: click | time: 0:0:0`);
    Tone.Transport.schedule((time) => {
      if (currentSessionToken !== playbackInstanceIdRef.current) return;
      synth.triggerAttackRelease("C6", "16n", time, 0.9);
      console.log(`[CLICK] sessionId: ${currentSessionToken} | beat: 1 | BPM: ${bpmToUse} | Transport.position: ${Tone.Transport.position} | Transport.seconds: ${Tone.Transport.seconds.toFixed(3)}s`);
      if (Tone.Transport.position.toString().startsWith("0:0") || Tone.Transport.seconds < 0.2) {
        console.log(`[COUNT-IN START] sessionId: ${currentSessionToken} | BPM: ${bpmToUse} | Transport.position: ${Tone.Transport.position} | Transport.seconds: ${Tone.Transport.seconds.toFixed(3)}s`);
      }
    }, "0:0:0");

    console.log(`[SCHEDULE] sessionId: ${currentSessionToken} | type: click | time: 0:1:0`);
    Tone.Transport.schedule((time) => {
      if (currentSessionToken !== playbackInstanceIdRef.current) return;
      synth.triggerAttackRelease("G5", "16n", time, 0.6);
      console.log(`[CLICK] sessionId: ${currentSessionToken} | beat: 2 | BPM: ${bpmToUse} | Transport.position: ${Tone.Transport.position} | Transport.seconds: ${Tone.Transport.seconds.toFixed(3)}s`);
    }, "0:1:0");

    console.log(`[SCHEDULE] sessionId: ${currentSessionToken} | type: click | time: 0:2:0`);
    Tone.Transport.schedule((time) => {
      if (currentSessionToken !== playbackInstanceIdRef.current) return;
      synth.triggerAttackRelease("G5", "16n", time, 0.6);
      console.log(`[CLICK] sessionId: ${currentSessionToken} | beat: 3 | BPM: ${bpmToUse} | Transport.position: ${Tone.Transport.position} | Transport.seconds: ${Tone.Transport.seconds.toFixed(3)}s`);
    }, "0:2:0");

    console.log(`[SCHEDULE] sessionId: ${currentSessionToken} | type: click | time: 0:3:0`);
    Tone.Transport.schedule((time) => {
      if (currentSessionToken !== playbackInstanceIdRef.current) return;
      synth.triggerAttackRelease("G5", "16n", time, 0.6);
      console.log(`[CLICK] sessionId: ${currentSessionToken} | beat: 4 | BPM: ${bpmToUse} | Transport.position: ${Tone.Transport.position} | Transport.seconds: ${Tone.Transport.seconds.toFixed(3)}s`);
    }, "0:3:0");

    // 9. Anchor Point at Measure 1 ("1:0:0") to change phase to PLAYING and set loop points FIRST
    Tone.Transport.schedule((time) => {
      if (currentSessionToken !== playbackInstanceIdRef.current) return;
      playbackPhaseRef.current = 'PLAYING';
      setPlaybackPhase('PLAYING');

      // Enable Transport Loop ONLY ONCE Measure 1 is reached!
      Tone.Transport.setLoopPoints("1:0:0", "2:0:0");
      Tone.Transport.loop = true;

      console.log(`[PHASE CHANGE] sessionId: ${currentSessionToken} | COUNT_IN -> PLAYING | Transport.position: ${Tone.Transport.position} | Transport.seconds: ${Tone.Transport.seconds.toFixed(3)}s`);
    }, "1:0:0");

    // 10. Schedule Audio Notes starting at Measure 1 ("1:0:0") SECOND
    if (isSingleSample) {
      const numNotes = Math.max(16, notePositionsRef.current.length || 16);
      for (let i = 0; i < numNotes; i++) {
        const beatFraction = (i / numNotes) * 4;
        const b = Math.floor(beatFraction);
        const q = Math.floor((beatFraction - b) * 4);
        const timeStr = `1:${b}:${q}`;

        const isAccented = accents ? accents.includes(i) : (i % 4 === 0);

        Tone.Transport.schedule((time) => {
          if (currentSessionToken !== playbackInstanceIdRef.current) return;
          if (playbackPhaseRef.current !== 'PLAYING') return; // Strictly block any audio during COUNT_IN measure 0!

          // IMPENETRABLE EXTRA GUARD: If Transport position is anywhere in Measure 0 ("0:x:x"), NEVER play drum audio!
          const posStr = Tone.Transport.position.toString();
          if (posStr.startsWith("0:")) return;

          const targetPlayer = isAccented
            ? tonePlayerRef.current
            : (tonePlayerLeveRef.current || tonePlayerRef.current);

          if (targetPlayer) {
            targetPlayer.start(time, onset);
          }
        }, timeStr);
      }
      console.log(`[AUDIO SCHEDULED] sessionId: ${currentSessionToken} | Scheduled ${numNotes} note strokes (accents: ${accents ? accents.join(',') : 'default 0,4,8,12'}) across measure 1`);
    } else {
      Tone.Transport.schedule((time) => {
        if (currentSessionToken !== playbackInstanceIdRef.current) return;
        if (playbackPhaseRef.current !== 'PLAYING') return; // Strictly block any audio during COUNT_IN measure 0!

        // IMPENETRABLE EXTRA GUARD: If Transport position is anywhere in Measure 0 ("0:x:x"), NEVER play drum audio!
        const posStr = Tone.Transport.position.toString();
        if (posStr.startsWith("0:")) return;

        if (tonePlayerRef.current) {
          try {
            tonePlayerRef.current.stop(time);
          } catch (e) {}
          tonePlayerRef.current.start(time, onset);
          console.log(`[AUDIO START] sessionId: ${currentSessionToken} | BPM: ${bpmToUse} | Transport.position: ${Tone.Transport.position} | Transport.seconds: ${Tone.Transport.seconds.toFixed(3)}s | phase: ${playbackPhaseRef.current}`);
        }
      }, "1:0:0");
    }

    // 11. Start Tone.Transport with 50ms lookahead safety buffer
    Tone.Transport.start("+0.05");

    setIsPlayingAudio(true);
    setCountdown(4);
    console.log(`[RAF START] sessionId: ${currentSessionToken}`);

    // 12. High-precision rAF visual loop guarded strictly by playbackPhase & Session ID
    const tick = () => {
      if (currentSessionToken !== playbackInstanceIdRef.current) {
        console.log(`[RAF STOP] sessionId: ${currentSessionToken} (stale RAF loop terminated)`);
        return;
      }

      if (Tone.Transport.state === 'started') {
        const transportSeconds = Math.max(0, Tone.Transport.seconds);
        const currentPhase = playbackPhaseRef.current;

        if (currentPhase === 'COUNT_IN' || transportSeconds < measureDuration) {
          // COUNT_IN PHASE: Cursor is STRICTLY LOCKED at Note 0
          const beatIdx = Math.min(3, Math.floor(transportSeconds / secondsPerBeat));
          setCountdown(4 - beatIdx);
          updateCursorAndSticking(0);
        } else if (currentPhase === 'PLAYING') {
          // PLAYING PHASE: Cursor advances smoothly from EXERCISE_START ("1:0:0")
          if (countdown !== null) {
            setCountdown(null);
          }

          const exerciseSeconds = transportSeconds - measureDuration;
          const cyclePos = ((exerciseSeconds % measureDuration) + measureDuration) % measureDuration;
          const normalizedProgress = cyclePos / measureDuration;

          const totalNotes = notePositionsRef.current.length || 1;
          const currentNoteIdx = Math.floor(normalizedProgress * totalNotes);
          if (currentNoteIdx !== lastLoggedNoteIdxRef.current) {
            lastLoggedNoteIdxRef.current = currentNoteIdx;
            console.log(`[CURSOR] sessionId: ${currentSessionToken} | noteIdx: ${currentNoteIdx}/${totalNotes} | progress: ${(normalizedProgress * 100).toFixed(1)}% | Transport.position: ${Tone.Transport.position} | Transport.seconds: ${transportSeconds.toFixed(3)}s | phase: ${currentPhase}`);
          }

          updateCursorAndSticking(normalizedProgress);
        }
      }

      animFrameRef.current = requestAnimationFrame(tick);
    };

    tick();
  };

  const togglePlayAudio = () => {
    if (isPlayingAudio || countdown !== null) {
      stopPlayback();
    } else {
      startPlaybackSession(currentBpm || 60);
    }
  };

  const formatPracticeTime = (totalSecs: number) => {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div
      className={`w-full bg-zinc-950 border border-zinc-800 rounded-xl p-3 pb-8 shadow-inner relative transition-all duration-300 ${
        isExpanded
          ? 'fixed inset-0 z-[9999] bg-zinc-950/98 backdrop-blur-2xl p-4 sm:p-6 flex flex-col justify-between items-center overflow-y-auto rounded-none border-none shadow-2xl'
          : ''
      } ${className || ''}`}
    >
      {/* HTML5 Audio fallback element */}
      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          preload="auto"
          loop={false}
          onEnded={() => {
            if (audioRef.current) {
              audioRef.current.currentTime = effectiveLoopStart;
              audioRef.current.play().catch(() => {});
            }
          }}
          playsInline
        />
      )}

      {/* Expanded Mode Top Banner */}
      {isExpanded && (
        <div className="w-full max-w-6xl flex items-center justify-between pb-3 mb-2 border-b border-zinc-800/80">
          <div className="flex items-center space-x-2">
            <Music className="w-5 h-5 text-yellow-500" />
            <span className="text-base sm:text-xl font-black text-yellow-400 uppercase tracking-wider">
              {title || 'Partitura'} — Modo Ampliado
            </span>
          </div>
          <button
            onClick={() => setIsExpanded(false)}
            className="px-4 py-2 rounded-full bg-zinc-900 hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-700/80 flex items-center space-x-2 text-xs sm:text-sm font-bold transition-all cursor-pointer shadow-lg hover:scale-105 active:scale-95"
            title="Sair da Tela Cheia (ESC)"
          >
            <X size={18} />
            <span>Sair da Tela Cheia</span>
          </button>
        </div>
      )}

      {/* Header Bar */}
      <div className="w-full flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 mb-3 pb-2.5 border-b border-zinc-800/80 px-1">
        {/* Left Side: Title (rendered only if provided) */}
        {title ? (
          <div className="flex items-center space-x-2">
            <Music className="w-4 h-4 text-yellow-500 shrink-0" />
            <span className="text-sm sm:text-base font-black text-yellow-400 uppercase tracking-wider">
              {title}
            </span>
          </div>
        ) : (
          <div />
        )}

        {/* Right Side: Action Buttons (Marcar como estudado, Baixar offline, Favorito, Ampliar) */}
        <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto justify-start sm:justify-end">
          {/* Ampliar Partitura Button */}
          <button
            onClick={() => setIsExpanded(prev => !prev)}
            className={`px-3 py-1.5 rounded-lg flex items-center space-x-1.5 font-bold text-xs transition-all transform hover:scale-105 active:scale-95 border cursor-pointer ${
              isExpanded
                ? 'bg-yellow-500 text-black border-yellow-400 font-extrabold shadow-yellow-500/20'
                : 'bg-yellow-500/10 text-yellow-400 border-yellow-500/40 hover:bg-yellow-500/20 shadow-yellow-500/10'
            }`}
            title={isExpanded ? 'Sair da Tela Cheia (ESC)' : 'Ampliar Partitura em Tela Cheia'}
          >
            {isExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            <span>{isExpanded ? 'Reduzir' : 'Ampliar'}</span>
          </button>

          {onToggleStudied && (
            <button
              onClick={onToggleStudied}
              className={`px-3 py-1.5 rounded-lg flex items-center space-x-1.5 font-bold text-xs transition-all transform hover:scale-105 active:scale-95 border cursor-pointer ${
                isStudied
                  ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/50 shadow-emerald-500/10'
                  : 'bg-zinc-900 text-zinc-400 border-zinc-700 hover:text-white hover:border-zinc-500'
              }`}
              title={isStudied ? 'Exercício Estudado' : 'Marcar Exercício como Estudado'}
            >
              <CheckCircle2 size={14} className={isStudied ? 'text-emerald-400' : 'text-zinc-500'} />
              <span>{isStudied ? 'Estudado ✓' : 'Estudado'}</span>
            </button>
          )}

          {onToggleDownload && (
            <button
              onClick={onToggleDownload}
              disabled={downloadProgress !== undefined}
              className={`px-3 py-1.5 rounded-lg flex items-center space-x-1.5 font-bold text-xs transition-all transform hover:scale-105 active:scale-95 border cursor-pointer ${
                isDownloaded
                  ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/50 hover:bg-red-500/20 hover:text-red-400 hover:border-red-500/50 shadow-emerald-500/10'
                  : 'bg-zinc-900 text-zinc-400 border-zinc-700 hover:text-yellow-400 hover:border-yellow-500/50'
              }`}
              title={isDownloaded ? 'Salvo offline (Clique para remover)' : 'Baixar para uso offline'}
            >
              {downloadProgress !== undefined ? (
                <>
                  <Loader2 size={14} className="animate-spin text-yellow-500" />
                  <span className="text-xs font-mono text-yellow-400">{downloadProgress}%</span>
                </>
              ) : isDownloaded ? (
                <>
                  <Check size={14} className="text-emerald-400" />
                  <span>Offline</span>
                </>
              ) : (
                <>
                  <Download size={14} />
                  <span>Baixar offline</span>
                </>
              )}
            </button>
          )}

          {onToggleFavorite && (
            <button
              onClick={onToggleFavorite}
              className={`p-1.5 rounded-lg flex items-center justify-center transition-all transform hover:scale-105 active:scale-95 border cursor-pointer ${
                isFavorite
                  ? 'bg-red-500/20 text-red-400 border-red-500/50 shadow-red-500/10'
                  : 'bg-zinc-900 text-zinc-400 border-zinc-700 hover:text-red-400 hover:border-red-500/50'
              }`}
              title={isFavorite ? 'Remover dos Favoritos' : 'Adicionar aos Favoritos'}
            >
              <Heart size={16} className={isFavorite ? 'fill-red-500 text-red-500' : 'text-zinc-500'} />
            </button>
          )}
        </div>
      </div>

      {/* OSMD Sheet Music Canvas Container */}
      <div className="w-full flex justify-center items-center text-center my-1 relative min-h-[140px]">
        {/* Floating Quick Expand / Minimize Button */}
        <button
          onClick={() => setIsExpanded(prev => !prev)}
          className="absolute top-2 right-2 p-2 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 text-yellow-400 hover:text-white border border-zinc-700/80 backdrop-blur-md transition-all shadow-lg hover:scale-110 active:scale-95 cursor-pointer z-30 flex items-center space-x-1.5 font-bold text-xs"
          title={isExpanded ? 'Sair da Tela Cheia' : 'Ampliar Partitura na Tela'}
        >
          {isExpanded ? (
            <>
              <Minimize2 size={16} />
              <span className="hidden sm:inline">Sair da Tela Cheia</span>
            </>
          ) : (
            <>
              <Maximize2 size={16} />
              <span className="hidden sm:inline">Ampliar</span>
            </>
          )}
        </button>

        {/* Blurred Loading Overlay ON TOP of Sheet Music */}
        {loading && (
          <div className="absolute inset-0 bg-zinc-950/70 backdrop-blur-md flex flex-col items-center justify-center z-20 rounded-2xl transition-all">
            <Loader2 className="w-8 h-8 text-yellow-400 animate-spin drop-shadow-[0_0_12px_rgba(234,179,8,0.6)]" />
          </div>
        )}

        {/* Error state overlay */}
        {error && (
          <div className="absolute inset-0 bg-zinc-950/90 backdrop-blur-md flex items-center justify-center p-4 z-20 rounded-2xl text-center text-red-400 text-xs font-medium">
            {error}
          </div>
        )}

        <div
          ref={containerRef}
          className={`w-full mx-auto transition-all duration-300 ${
            isExpanded
              ? 'max-w-6xl my-auto py-6 overflow-x-auto bg-zinc-900/80 p-4 sm:p-8 rounded-3xl border border-zinc-800 shadow-2xl flex justify-center items-center text-center [&>svg]:mx-auto [&>svg]:block [&>svg]:w-full [&>svg]:h-auto [&>svg]:min-w-[650px] sm:[&>svg]:min-w-[900px] [&>svg]:overflow-visible'
              : 'max-w-2xl overflow-visible bg-zinc-900/60 p-4 rounded-2xl flex justify-center items-center text-center min-h-[140px] [&>svg]:mx-auto [&>svg]:block [&>svg]:max-w-full [&>svg]:h-auto [&>svg]:overflow-visible'
          }`}
        />
      </div>

      {/* Audio Playback Controls, BPM & Practice Timer Clock */}
      <div className="mt-3 pt-3 border-t border-zinc-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 px-2">
        {/* 1. Play / Pause Partitura Exercise Button */}
        {audioUrl && (
          <button
            onClick={togglePlayAudio}
            className={`w-full sm:w-auto px-6 py-2.5 rounded-full flex items-center justify-center space-x-2 font-bold transition-all transform hover:scale-105 active:scale-95 shadow-lg cursor-pointer ${
              isPlayingAudio
                ? 'bg-red-500 text-white shadow-red-500/20'
                : 'bg-yellow-500 text-black shadow-yellow-500/20'
            }`}
          >
            {isPlayingAudio ? (
              <>
                <Square size={18} fill="currentColor" />
                <span>Pausar Partitura</span>
              </>
            ) : (
              <>
                <Play size={18} fill="currentColor" />
                <span>Tocar Partitura</span>
              </>
            )}
          </button>
        )}

        {/* 2. BPM Control (- 60 BPM +) */}
        <div className="flex items-center space-x-3 bg-zinc-900 rounded-full px-4 py-2 border border-zinc-800 w-full sm:w-auto justify-center">
          <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider mr-1">Andamento</span>
          <button 
            onPointerDown={(e) => {
              e.preventDefault();
              try { (e.target as HTMLElement).setPointerCapture(e.pointerId); } catch(err) {}
              startRepeat(handleDecreaseBpm);
            }}
            onPointerUp={(e) => {
              try { (e.target as HTMLElement).releasePointerCapture(e.pointerId); } catch(err) {}
              stopRepeat();
            }}
            onPointerLeave={stopRepeat}
            onPointerCancel={stopRepeat}
            onContextMenu={(e) => e.preventDefault()}
            disabled={effectiveBpm <= 40}
            className="p-1.5 text-zinc-400 hover:text-white disabled:opacity-30 transition-all select-none touch-none cursor-pointer active:scale-90" 
            title="Diminuir BPM"
          >
            <Minus size={18} />
          </button>
          <span className="text-sm font-bold text-yellow-400 w-16 text-center select-none font-mono">
            {effectiveBpm} BPM
          </span>
          <button 
            onPointerDown={(e) => {
              e.preventDefault();
              try { (e.target as HTMLElement).setPointerCapture(e.pointerId); } catch(err) {}
              startRepeat(handleIncreaseBpm);
            }}
            onPointerUp={(e) => {
              try { (e.target as HTMLElement).releasePointerCapture(e.pointerId); } catch(err) {}
              stopRepeat();
            }}
            onPointerLeave={stopRepeat}
            onPointerCancel={stopRepeat}
            onContextMenu={(e) => e.preventDefault()}
            disabled={effectiveBpm >= 240}
            className="p-1.5 text-zinc-400 hover:text-white disabled:opacity-30 transition-all select-none touch-none cursor-pointer active:scale-90" 
            title="Aumentar BPM"
          >
            <Plus size={18} />
          </button>

          <button
            onClick={handleResetBpm}
            className="p-1 ml-1 text-zinc-400 hover:text-yellow-400 transition-colors cursor-pointer active:scale-90 border-l border-zinc-800 pl-2"
            title="Resetar andamento para 60 BPM"
          >
            <RotateCcw size={15} />
          </button>
        </div>

        {/* 3. Practice Study Timer Clock */}
        <div className="flex items-center space-x-2 bg-zinc-900 px-3.5 py-1.5 rounded-full border border-zinc-800">
          <Clock className="w-4 h-4 text-yellow-500 animate-pulse" />
          <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Tempo de Estudo:</span>
          <span className="text-sm font-mono font-black text-yellow-400">
            {formatPracticeTime(practiceSeconds)}
          </span>
          <button
            onClick={() => setPracticeSeconds(0)}
            title="Resetar tempo de estudo"
            className="p-1 ml-1 text-zinc-500 hover:text-yellow-400 transition-colors cursor-pointer active:scale-90"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
