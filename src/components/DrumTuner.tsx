import React, { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Settings, Info, Filter, Target, Plus } from 'lucide-react';
import { safeStorage } from '../utils/safeStorage';
import {
  fetchUserStudyState,
  saveUserStudyStatePatch,
} from '../utils/cloudSync';

interface DrumPreset {
  id: string;
  name: string;
  batter: { note: string; freq: number };
  reso: { note: string; freq: number };
}

const PRESETS: DrumPreset[] = [
  { id: 'snare-standard', name: 'Caixa padrão', batter: { note: 'E4', freq: 329.63 }, reso: { note: 'A4', freq: 440.00 } },
  { id: 'snare-fat', name: 'Caixa grave', batter: { note: 'C4', freq: 261.63 }, reso: { note: 'F4', freq: 349.23 } },
  { id: 'snare-tight', name: 'Caixa aguda', batter: { note: 'G4', freq: 392.00 }, reso: { note: 'C5', freq: 523.25 } },
  { id: 'kick-standard', name: 'Bumbo padrão', batter: { note: 'E2', freq: 82.41 }, reso: { note: 'A2', freq: 110.00 } },
  { id: 'kick-low', name: 'Bumbo afinação baixa', batter: { note: 'C2', freq: 65.41 }, reso: { note: 'F2', freq: 87.31 } },
  { id: 'tom-rack', name: 'Tons', batter: { note: 'A3', freq: 220.00 }, reso: { note: 'D4', freq: 293.66 } },
  { id: 'tom-floor', name: 'Surdo padrão', batter: { note: 'E3', freq: 164.81 }, reso: { note: 'A3', freq: 220.00 } },
];

function freqToNoteName(freq: number): string {
  if (!freq || freq <= 0) return '--';
  const A4 = 440;
  const notes = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const semitonesFromA4 = Math.round(12 * Math.log2(freq / A4));
  const noteIndex = (semitonesFromA4 + 57) % 12;
  const octave = Math.floor((semitonesFromA4 + 57) / 12);
  return `${octave}${notes[(noteIndex + 12) % 12]}`;
}

function autoCorrelate(buf: Float32Array, sampleRate: number): number {
  let SIZE = buf.length;
  let rms = 0;

  for (let i = 0; i < SIZE; i++) {
    let val = buf[i];
    rms += val * val;
  }
  rms = Math.sqrt(rms / SIZE);

  if (rms < 0.01) return -1; // Sinal muito fraco

  let r1 = 0, r2 = SIZE - 1, thres = 0.2;
  for (let i = 0; i < SIZE / 2; i++) {
    if (Math.abs(buf[i]) < thres) { r1 = i; break; }
  }
  for (let i = 1; i < SIZE / 2; i++) {
    if (Math.abs(buf[SIZE - i]) < thres) { r2 = SIZE - i; break; }
  }

  buf = buf.slice(r1, r2);
  SIZE = buf.length;

  let c = new Float32Array(SIZE);
  for (let i = 0; i < SIZE; i++) {
    for (let j = 0; j < SIZE - i; j++) {
      c[i] = c[i] + buf[j] * buf[j + i];
    }
  }

  let d = 0; while (c[d] > c[d + 1]) d++;
  let maxval = -1, maxpos = -1;
  for (let i = d; i < SIZE; i++) {
    if (c[i] > maxval) {
      maxval = c[i];
      maxpos = i;
    }
  }
  let T0 = maxpos;

  let x1 = c[T0 - 1], x2 = c[T0], x3 = c[T0 + 1];
  let a = (x1 + x3 - 2 * x2) / 2;
  let b = (x3 - x1) / 2;
  if (a) T0 = T0 - b / (2 * a);

  return sampleRate / T0;
}

export default function DrumTuner() {
  const [savedTunings, setSavedTunings] = useState<any[]>(() => {
    try {
      const saved = safeStorage.getItem('drum_tunings');
      return saved ? JSON.parse(saved) : [];
    } catch (e) { return []; }
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetchUserStudyState();
        const cloudCustom = (res?.state?.drum_tunings as { custom?: any[] } | undefined)?.custom;
        if (!cancelled && Array.isArray(cloudCustom) && cloudCustom.length > 0) {
          setSavedTunings(cloudCustom);
          safeStorage.setItem('drum_tunings', JSON.stringify(cloudCustom));
        }
      } catch {
        // Offline / ignore
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const allPresets = [...PRESETS, ...savedTunings];
  const [selectedPresetId, setSelectedPresetId] = useState(PRESETS[0].id);
  const [targetHead, setTargetHead] = useState<'batter' | 'reso'>('batter');
  const [isListening, setIsListening] = useState(false);
  const [pitch, setPitch] = useState<number | null>(null);
  
  const [isFilterMode, setIsFilterMode] = useState(false);
  const [referencePitch, setReferencePitch] = useState<number | null>(null);

  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const requestRef = useRef<number | null>(null);

  const selectedPreset = allPresets.find(p => p.id === selectedPresetId) || allPresets[0];
  const targetFreq = selectedPreset[targetHead].freq;

  const targetFreqRef = useRef(targetFreq);
  const isFilterModeRef = useRef(isFilterMode);
  const referencePitchRef = useRef(referencePitch);

  useEffect(() => { targetFreqRef.current = targetFreq; }, [targetFreq]);
  useEffect(() => { isFilterModeRef.current = isFilterMode; }, [isFilterMode]);
  useEffect(() => { referencePitchRef.current = referencePitch; }, [referencePitch]);

  const startListening = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      audioContextRef.current = audioContext;
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 2048;
      analyserRef.current = analyser;
      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);
      setIsListening(true);
      detectPitch();
    } catch (err) {
      console.error("Error accessing mic", err);
      alert("Não foi possível acessar o microfone. Verifique as permissões.");
    }
  };

  const stopListening = () => {
    if (requestRef.current) cancelAnimationFrame(requestRef.current);
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach(track => track.stop());
    }
    if (audioContextRef.current) {
      audioContextRef.current.close();
    }
    setIsListening(false);
    setPitch(null);
  };

  const detectPitch = () => {
    if (!analyserRef.current || !audioContextRef.current) return;
    const buffer = new Float32Array(analyserRef.current.fftSize);
    analyserRef.current.getFloatTimeDomainData(buffer);
    const ac = autoCorrelate(buffer, audioContextRef.current.sampleRate);
    if (ac !== -1) {
      if (isFilterModeRef.current) {
        const currentTarget = referencePitchRef.current || targetFreqRef.current;
        if (Math.abs(ac - currentTarget) < currentTarget * 0.2) {
          setPitch(ac);
        }
      } else {
        setPitch(ac);
      }
    }
    requestRef.current = requestAnimationFrame(detectPitch);
  };

  useEffect(() => {
    return () => {
      stopListening();
    };
  }, []);

  const createCustomTuning = () => {
    const name = prompt("Nome da afinação personalizada:");
    if (!name) return;
    const batterFreq = parseFloat(prompt("Frequência da Pele de ataque (Hz):", "220") || "0");
    const resoFreq = parseFloat(prompt("Frequência da Ressonância (Hz):", "293") || "0");
    if (batterFreq > 0 && resoFreq > 0) {
      const newTuning = {
        id: 'custom-' + Date.now(),
        name,
        batter: { note: freqToNoteName(batterFreq), freq: batterFreq },
        reso: { note: freqToNoteName(resoFreq), freq: resoFreq }
      };
      const updated = [...savedTunings, newTuning];
      setSavedTunings(updated);
      safeStorage.setItem('drum_tunings', JSON.stringify(updated));
      void saveUserStudyStatePatch({ drum_tunings: { custom: updated } });
      setSelectedPresetId(newTuning.id);
    } else {
      alert("Frequências inválidas.");
    }
  };

  const getTuningStatus = () => {
    if (!pitch) return { text: 'Aguardando...', color: 'text-zinc-500', offset: 0 };
    
    const currentTarget = referencePitch || targetFreq;
    const cents = 1200 * Math.log2(pitch / currentTarget);
    
    if (Math.abs(cents) < 10) return { text: 'Afinado', color: 'text-green-500', offset: cents };
    if (cents > 0) return { text: 'Muito Alto', color: 'text-red-500', offset: Math.min(cents, 50) };
    return { text: 'Muito Baixo', color: 'text-blue-500', offset: Math.max(cents, -50) };
  };

  const status = getTuningStatus();

  return (
    <div className="bg-zinc-900 rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-zinc-800 shrink-0">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-blue-500/10 rounded-xl text-blue-400">
            <Settings size={24} />
          </div>
          <div>
            <h3 className="text-white font-semibold">Afinador de Bateria</h3>
            <p className="text-white text-xs">Afine as peles de ataque e ressonância</p>
          </div>
        </div>
      </div>

      <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-xl p-3 mb-4 text-center text-yellow-500 text-xs font-bold uppercase tracking-wider">
        Afinador em fase de teste
      </div>

      <div className="space-y-4">
        <div className="flex flex-wrap gap-2 mb-2">
          <button
            onClick={() => setIsFilterMode(!isFilterMode)}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              isFilterMode ? 'bg-blue-500 text-white' : 'bg-zinc-800 text-zinc-400 hover:text-white'
            }`}
          >
            <Filter size={14} /> Filtro
          </button>

          <button
            onClick={() => setReferencePitch(referencePitch ? null : (pitch || targetFreq))}
            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
              referencePitch ? 'bg-purple-500 text-white' : 'bg-zinc-800 text-zinc-400 hover:text-white'
            }`}
          >
            <Target size={14} /> {referencePitch ? 'Limpar Ref.' : 'Modo Diferença (Lug)'}
          </button>

          <button
            onClick={createCustomTuning}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold bg-zinc-800 text-zinc-400 hover:text-white transition-colors"
          >
            <Plus size={14} /> Nova Afinação
          </button>
        </div>

        <select
          value={selectedPresetId}
          onChange={(e) => {
            setSelectedPresetId(e.target.value);
            setReferencePitch(null);
          }}
          className="w-full bg-zinc-950 border border-zinc-800 text-white text-sm font-bold rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {allPresets.map(p => (
            <option key={p.id} value={p.id}>{p.name} ({p.batter.note} - {p.reso.note})</option>
          ))}
        </select>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => {
              setTargetHead('batter');
              setReferencePitch(null);
            }}
            className={`p-3 rounded-xl font-bold text-sm transition-colors ${
              targetHead === 'batter' 
                ? 'bg-blue-500 text-white' 
                : 'bg-zinc-950 text-zinc-400 border border-zinc-800 hover:text-white'
            }`}
          >
            Pele de ataque
            <div className="text-xs opacity-80 font-mono mt-1">{selectedPreset.batter.note} - {selectedPreset.batter.freq}Hz</div>
          </button>
          <button
            onClick={() => {
              setTargetHead('reso');
              setReferencePitch(null);
            }}
            className={`p-3 rounded-xl font-bold text-sm transition-colors ${
              targetHead === 'reso' 
                ? 'bg-blue-500 text-white' 
                : 'bg-zinc-950 text-zinc-400 border border-zinc-800 hover:text-white'
            }`}
          >
            Reso (Ressonância)
            <div className="text-xs opacity-80 font-mono mt-1">{selectedPreset.reso.note} - {selectedPreset.reso.freq}Hz</div>
          </button>
        </div>

        <div className="bg-zinc-950 rounded-2xl p-6 border border-zinc-800 flex flex-col items-center justify-center relative overflow-hidden">
          <div className="text-center mb-6 z-10">
            <div className={`text-4xl font-black font-mono mb-1 ${pitch ? 'text-white' : 'text-zinc-600'}`}>
              {pitch ? `${pitch.toFixed(1)} Hz` : '-- Hz'}
            </div>
            
            {pitch && (
              <div className="text-lg font-bold text-zinc-400 mb-2">
                Nota: <span className="text-white">{freqToNoteName(pitch)}</span>
              </div>
            )}

            {referencePitch && pitch && (
              <div className={`text-xl font-bold mb-2 ${pitch - referencePitch > 0 ? 'text-red-400' : 'text-blue-400'}`}>
                Δ {(pitch - referencePitch) > 0 ? '+' : ''}{(pitch - referencePitch).toFixed(1)} Hz
              </div>
            )}

            <div className={`text-sm font-bold uppercase tracking-wider ${status.color}`}>
              {status.text}
            </div>
          </div>

          {/* Tuning Meter */}
          <div className="w-full max-w-xs h-2 bg-zinc-800 rounded-full relative mb-6 z-10">
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1 h-4 bg-zinc-500 rounded-full" />
            {pitch && (
              <div 
                className={`absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full transition-all duration-100 ${
                  Math.abs(status.offset) < 10 ? 'bg-green-500 scale-150' : 'bg-white'
                }`}
                style={{ 
                  left: `calc(50% + ${status.offset}%)`,
                  transform: 'translate(-50%, -50%)'
                }}
              />
            )}
          </div>

          <button
            onClick={isListening ? stopListening : startListening}
            className={`w-16 h-16 rounded-full flex items-center justify-center transition-all transform hover:scale-105 active:scale-95 z-10 shadow-lg ${
              isListening 
                ? 'bg-red-500 text-white shadow-red-500/20' 
                : 'bg-blue-500 text-white shadow-blue-500/20'
            }`}
          >
            {isListening ? <MicOff size={28} /> : <Mic size={28} />}
          </button>
          
          <div className="text-zinc-500 text-xs mt-4 text-center z-10">
            {isListening ? 'Bata perto de um parafuso de afinação' : 'Pressione o botão do microfone para começar'}
          </div>
        </div>

        <div className="bg-zinc-950 rounded-xl p-4 border border-zinc-800 text-sm text-zinc-400 space-y-3">
          <h4 className="text-white font-bold flex items-center gap-2">
            <Info size={16} /> Como usar este afinador
          </h4>
          <ol className="list-decimal list-inside space-y-2">
            <li>Selecione a afinação da sua bateria no menu suspenso.</li>
            <li>Escolha qual pele está afinando (Pele de ataque ou Reso).</li>
            <li>Clique no botão do microfone e permita o acesso.</li>
            <li>Bata levemente a cerca de 2,5 cm de cada parafuso de afinação.</li>
            <li>Ajuste a haste de tensão até que o indicador fique verde (Afinado).</li>
            <li>Repita o processo para cada parafuso usando um padrão em estrela.</li>
          </ol>
          
          <div className="mt-4 pt-4 border-t border-zinc-800">
            <h5 className="text-white font-bold mb-2">Recursos Avançados</h5>
            <ul className="space-y-2 text-xs">
              <li><strong className="text-zinc-300">Filtro:</strong> Evita leituras falsas (harmônicos) ignorando frequências muito distantes do alvo.</li>
              <li><strong className="text-zinc-300">Modo Diferença (Lug):</strong> Captura a afinação atual como referência. Use para alinhar todos os pinos de fixação (lugs) com a mesma tensão.</li>
              <li><strong className="text-zinc-300">Nova Afinação:</strong> Crie e salve suas próprias afinações personalizadas com qualquer frequência.</li>
              <li><strong className="text-zinc-300">Frequência e Nota:</strong> O afinador exibe a altura exata em Hz e a nota musical correspondente.</li>
            </ul>
          </div>

          <div className="mt-4 pt-4 border-t border-zinc-800">
            <h5 className="text-white font-bold mb-2">Entendendo a Afinação</h5>
            <ul className="space-y-2 text-xs">
              <li><strong className="text-zinc-300">Caixa:</strong> Pele de ataque na faixa de 220-330 Hz para ataque nítido. Reso ligeiramente mais alta.</li>
              <li><strong className="text-zinc-300">Bumbo:</strong> Frequência baixa (60-100 Hz). Reso mais alta ou mais baixa dependendo do sustain desejado.</li>
              <li><strong className="text-zinc-300">Tons:</strong> Afinados em ordem decrescente, geralmente com diferença de terça ou quarta musical.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
