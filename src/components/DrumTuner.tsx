import React, { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Settings, Info } from 'lucide-react';

const PRESETS = [
  { id: 'snare-standard', name: 'Caixa padrão', batter: { note: 'E4', freq: 329.63 }, reso: { note: 'A4', freq: 440.00 } },
  { id: 'snare-fat', name: 'Caixa grave', batter: { note: 'C4', freq: 261.63 }, reso: { note: 'F4', freq: 349.23 } },
  { id: 'snare-tight', name: 'Caixa aguda', batter: { note: 'G4', freq: 392.00 }, reso: { note: 'C5', freq: 523.25 } },
  { id: 'kick-standard', name: 'Bumbo padrão', batter: { note: 'E2', freq: 82.41 }, reso: { note: 'A2', freq: 110.00 } },
  { id: 'kick-low', name: 'Bumbo afinação baixa', batter: { note: 'C2', freq: 65.41 }, reso: { note: 'F2', freq: 87.31 } },
  { id: 'tom-rack', name: 'Tons', batter: { note: 'A3', freq: 220.00 }, reso: { note: 'D4', freq: 293.66 } },
  { id: 'tom-floor', name: 'Surdo padrão', batter: { note: 'E3', freq: 164.81 }, reso: { note: 'A3', freq: 220.00 } },
];

function autoCorrelate(buf: Float32Array, sampleRate: number) {
  let SIZE = buf.length;
  let rms = 0;
  for (let i = 0; i < SIZE; i++) {
    const val = buf[i];
    rms += val * val;
  }
  rms = Math.sqrt(rms / SIZE);
  if (rms < 0.01) return -1; // Not enough signal

  let r1 = 0, r2 = SIZE - 1, thres = 0.2;
  for (let i = 0; i < SIZE / 2; i++)
    if (Math.abs(buf[i]) < thres) { r1 = i; break; }
  for (let i = 1; i < SIZE / 2; i++)
    if (Math.abs(buf[SIZE - i]) < thres) { r2 = SIZE - i; break; }

  buf = buf.slice(r1, r2);
  SIZE = buf.length;

  const c = new Array(SIZE).fill(0);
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
  const [selectedPresetId, setSelectedPresetId] = useState(PRESETS[0].id);
  const [targetHead, setTargetHead] = useState<'batter' | 'reso'>('batter');
  const [isListening, setIsListening] = useState(false);
  const [pitch, setPitch] = useState<number | null>(null);
  
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const requestRef = useRef<number>();

  const selectedPreset = PRESETS.find(p => p.id === selectedPresetId) || PRESETS[0];
  const targetFreq = selectedPreset[targetHead].freq;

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
      setPitch(ac);
    }
    requestRef.current = requestAnimationFrame(detectPitch);
  };

  useEffect(() => {
    return () => {
      stopListening();
    };
  }, []);

  const getTuningStatus = () => {
    if (!pitch) return { text: 'Aguardando...', color: 'text-zinc-500', offset: 0 };
    
    // Calculate cents difference
    const cents = 1200 * Math.log2(pitch / targetFreq);
    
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

      <div className="space-y-4">
        <select
          value={selectedPresetId}
          onChange={(e) => setSelectedPresetId(e.target.value)}
          className="w-full bg-zinc-950 border border-zinc-800 text-white text-sm font-bold rounded-xl p-3 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {PRESETS.map(p => (
            <option key={p.id} value={p.id}>{p.name} ({p.batter.note} - {p.reso.note})</option>
          ))}
        </select>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setTargetHead('batter')}
            className={`p-3 rounded-xl font-bold text-sm transition-colors ${
              targetHead === 'batter' 
                ? 'bg-blue-500 text-white' 
                : 'bg-zinc-950 text-zinc-400 border border-zinc-800 hover:text-white'
            }`}
          >
            Batedor (Ataque)
            <div className="text-xs opacity-80 font-mono mt-1">{selectedPreset.batter.note} - {selectedPreset.batter.freq}Hz</div>
          </button>
          <button
            onClick={() => setTargetHead('reso')}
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
            <div className={`text-4xl font-black font-mono mb-2 ${pitch ? 'text-white' : 'text-zinc-600'}`}>
              {pitch ? `${pitch.toFixed(1)} Hz` : '-- Hz'}
            </div>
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
            <li>Escolha qual pele está afinando (Batedor ou Reso).</li>
            <li>Clique no botão do microfone e permita o acesso.</li>
            <li>Bata levemente a cerca de 2,5 cm de cada parafuso de afinação.</li>
            <li>Ajuste a haste de tensão até que o indicador fique verde (Afinado).</li>
            <li>Repita o processo para cada parafuso usando um padrão em estrela.</li>
          </ol>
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
