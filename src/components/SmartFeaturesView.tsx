import React, { useState, useEffect } from 'react';
import { Settings, TrendingUp, Shuffle, VolumeX, Ghost, Activity, Play, Square, Layers, Minus, Plus, Timer, Trophy } from 'lucide-react';
import { MetronomeEngine, SmartFeatures } from '../lib/MetronomeEngine';
import DrumTuner from './DrumTuner';
import { safeStorage } from '../utils/safeStorage';

const QuarterNoteIcon = ({ size = 24, className = "" }: { size?: number, className?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <ellipse cx="10" cy="16" rx="3.5" ry="2.5" transform="rotate(-20 10 16)" fill="currentColor" stroke="none" />
    <line x1="13" y1="16" x2="13" y2="4" strokeWidth="2" />
  </svg>
);

const Stepper = ({ value, onChange, min = 1, max = 999, suffix = "" }: { value: number, onChange: (val: number) => void, min?: number, max?: number, suffix?: string }) => (
  <div className="flex items-center justify-between bg-zinc-950 rounded-xl border border-zinc-800 overflow-hidden">
    <button
      onClick={() => onChange(Math.max(min, value - 1))}
      className="p-3 text-zinc-400 hover:text-white hover:bg-zinc-800 active:bg-zinc-700 transition-colors"
    >
      <Minus size={16} />
    </button>
    <span className="text-white font-mono font-bold text-center flex-1">
      {value}{suffix}
    </span>
    <button
      onClick={() => onChange(Math.min(max, value + 1))}
      className="p-3 text-zinc-400 hover:text-white hover:bg-zinc-800 active:bg-zinc-700 transition-colors"
    >
      <Plus size={16} />
    </button>
  </div>
);

interface SmartFeaturesViewProps {
  engine: MetronomeEngine;
  smartFeatures: SmartFeatures;
  setSmartFeatures: (features: SmartFeatures) => void;
  isPlaying: boolean;
  setIsPlaying: (playing: boolean) => void;
}

export default function SmartFeaturesView({ engine, smartFeatures, setSmartFeatures, isPlaying, setIsPlaying }: SmartFeaturesViewProps) {
  const [analysisData, setAnalysisData] = useState<{ status: 'adiantando' | 'atrasando' | 'preciso' | 'ouvindo', precision: number }>({ status: 'ouvindo', precision: 0 });
  const [micVolume, setMicVolume] = useState(0);

  // Challenge states
  const [challengeState, setChallengeState] = useState<'idle' | 'starting' | 'running' | 'finished'>('idle');
  const [timeLeft, setTimeLeft] = useState(60);
  const [hitCount, setHitCount] = useState(0);
  const [bestScore, setBestScore] = useState(() => {
    const saved = safeStorage.getItem('batera_best_score');
    return saved ? parseInt(saved, 10) : 0;
  });

  useEffect(() => {
    engine.onAnalysisUpdate = (data) => {
      setAnalysisData(data);
    };
    engine.onMicVolume = (vol) => {
      setMicVolume(vol);
    };
    engine.onDrumHit = (time) => {
      if (challengeState === 'running') {
        setHitCount(prev => prev + 1);
      }
    };
    return () => {
      engine.onAnalysisUpdate = undefined;
      engine.onMicVolume = undefined;
      engine.onDrumHit = undefined;
    };
  }, [engine, challengeState]);

  useEffect(() => {
    let interval: number;
    if (challengeState === 'starting' && timeLeft > 0) {
      interval = window.setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            setChallengeState('running');
            return 60; // Start the actual 60s timer
          }
          return prev - 1;
        });
      }, 1000);
    } else if (challengeState === 'running' && timeLeft > 0) {
      interval = window.setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            setChallengeState('finished');
            updateFeature('speedChallenge', { enabled: false });
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else if (challengeState === 'finished') {
      if (hitCount > bestScore) {
        setBestScore(hitCount);
        safeStorage.setItem('batera_best_score', hitCount.toString());
      }
    }
    return () => clearInterval(interval);
  }, [challengeState, timeLeft, hitCount, bestScore]);

  const startChallenge = () => {
    setChallengeState('starting');
    setTimeLeft(3); // 3 seconds countdown
    setHitCount(0);
    updateFeature('speedChallenge', { enabled: true });
  };

  const stopChallenge = () => {
    setChallengeState('idle');
    updateFeature('speedChallenge', { enabled: false });
  };

  useEffect(() => {
    if (isPlaying) {
      setAnalysisData({ status: 'ouvindo', precision: 0 });
    }
  }, [isPlaying]);

  const updateFeature = (featureName: keyof SmartFeatures, updates: any) => {
    const defaultFeatureState = engine.smartFeatures[featureName] || {};
    const newFeatures = {
      ...smartFeatures,
      [featureName]: { ...defaultFeatureState, ...(smartFeatures[featureName] || {}), ...updates },
    };
    setSmartFeatures(newFeatures);
    engine.setSmartFeatures(newFeatures);
  };

  const togglePlay = () => {
    engine.unlockAudioContext();
    if (isPlaying) {
      engine.stop();
      setIsPlaying(false);
    } else {
      engine.start();
      setIsPlaying(true);
    }
  };

  return (
    <div className="absolute inset-0 flex flex-col w-full p-4 sm:p-6 space-y-4 sm:space-y-6 overflow-y-auto pb-24 sm:pb-28">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-2xl font-black text-white tracking-tight">Recursos Inteligentes</h2>
      </div>

      {/* Desafio 1 Minuto */}
      <div className="bg-zinc-900 rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-zinc-800 shrink-0">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-orange-500/10 rounded-xl text-orange-400">
              <Timer size={24} />
            </div>
            <div>
              <h3 className="text-white font-semibold">Desafio 1 Minuto</h3>
              <p className="text-white text-xs">Maior número de batidas em 60s</p>
            </div>
          </div>
        </div>

        <div className="mt-4 pt-4 border-t border-zinc-800 flex flex-col items-center">
          {challengeState === 'starting' ? (
            <div className="flex flex-col items-center justify-center py-8 animate-in zoom-in duration-300">
              <div className="text-zinc-500 text-sm uppercase font-bold tracking-wider mb-2">Prepare-se</div>
              <div className="font-mono text-7xl font-black text-orange-500 animate-pulse">
                {timeLeft}
              </div>
            </div>
          ) : (
            <>
              <div className="flex w-full justify-between items-center mb-6">
                <div className="text-center">
                  <div className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-1">Tempo</div>
                  <div className={`font-mono text-3xl font-black ${timeLeft <= 10 && challengeState === 'running' ? 'text-red-500 animate-pulse' : 'text-white'}`}>
                    00:{timeLeft.toString().padStart(2, '0')}
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-1">Batidas</div>
                  <div className="font-mono text-4xl font-black text-orange-400">
                    {hitCount}
                  </div>
                </div>
              </div>

              {/* Mic Volume Indicator */}
              {challengeState === 'running' && (
                <div className="w-full mb-6">
                  <div className="flex justify-between text-[10px] text-zinc-500 font-bold uppercase tracking-wider mb-1">
                    <span>Mic</span>
                    <span>{micVolume > 5 ? 'Detectando...' : 'Aguardando batida'}</span>
                  </div>
                  <div className="h-2 w-full bg-zinc-950 rounded-full overflow-hidden border border-zinc-800">
                    <div 
                      className="h-full bg-orange-500 transition-all duration-75"
                      style={{ width: `${micVolume}%` }}
                    />
                  </div>
                </div>
              )}

              {challengeState === 'finished' && (
                <div className="mb-6 text-center animate-in fade-in zoom-in duration-300">
                  <div className="inline-flex items-center justify-center space-x-2 bg-yellow-500/20 text-yellow-500 px-4 py-2 rounded-full font-bold">
                    <Trophy size={20} />
                    <span>{hitCount >= bestScore && hitCount > 0 ? 'Novo Recorde!' : 'Fim de Jogo!'}</span>
                  </div>
                </div>
              )}
            </>
          )}

          <div className="flex w-full space-x-3">
            {challengeState === 'idle' || challengeState === 'finished' ? (
              <button
                onClick={startChallenge}
                className="flex-1 flex items-center justify-center space-x-2 bg-orange-500 hover:bg-orange-400 text-black font-bold py-4 rounded-xl transition-colors"
              >
                <Play size={20} fill="currentColor" />
                <span>{challengeState === 'finished' ? 'Tentar Novamente' : 'Iniciar Desafio'}</span>
              </button>
            ) : (
              <button
                onClick={stopChallenge}
                className="flex-1 flex items-center justify-center space-x-2 bg-red-500 hover:bg-red-400 text-white font-bold py-4 rounded-xl transition-colors"
              >
                <Square size={20} fill="currentColor" />
                <span>Parar</span>
              </button>
            )}
          </div>

          <div className="mt-4 text-center w-full">
            <div className="text-zinc-500 text-xs uppercase font-bold tracking-wider">Recorde Pessoal</div>
            <div className="text-white font-mono font-bold text-lg">{bestScore} batidas</div>
            
            <div className="mt-4 bg-yellow-500/10 border border-yellow-500/20 rounded-xl p-3 text-left flex items-start space-x-2">
              <VolumeX size={16} className="text-yellow-500 shrink-0 mt-0.5" />
              <p className="text-xs text-yellow-500/90 leading-tight">
                <strong className="text-yellow-500">Dica:</strong> Use fones de ouvido para que o som do metrônomo não seja contado como batida pelo microfone.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-blue-500/10 border border-blue-500/20 rounded-2xl p-4 flex items-start space-x-3 shrink-0">
        <Activity size={20} className="text-blue-400 shrink-0 mt-0.5" />
        <p className="text-sm text-blue-400/90 leading-tight">
          <strong className="text-blue-400">Aviso:</strong> Para ativar qualquer desses dispositivos, ligue o metrônomo na página inicial e escolha a função aqui.
        </p>
      </div>

      {/* Progressive BPM */}
      <div className="bg-zinc-900 rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-zinc-800 shrink-0">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-blue-500/10 rounded-xl text-blue-400">
              <TrendingUp size={24} />
            </div>
            <div>
              <h3 className="text-white font-semibold">BPM Progressivo</h3>
              <p className="text-zinc-500 text-xs">Aumenta o BPM automaticamente</p>
            </div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              className="sr-only peer"
              checked={smartFeatures.progressiveBpm.enabled}
              onChange={(e) => updateFeature('progressiveBpm', { enabled: e.target.checked })}
            />
            <div className="w-11 h-6 bg-zinc-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-500"></div>
          </label>
        </div>
        {smartFeatures.progressiveBpm.enabled && (
          <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-zinc-800">
            <div>
              <label className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-2 block">Aumentar em</label>
              <Stepper
                value={smartFeatures.progressiveBpm.increaseBy}
                onChange={(val) => updateFeature('progressiveBpm', { increaseBy: val })}
                min={1}
                max={50}
                suffix=" BPM"
              />
            </div>
            <div>
              <label className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-2 block">A cada</label>
              <Stepper
                value={smartFeatures.progressiveBpm.intervalSeconds}
                onChange={(val) => updateFeature('progressiveBpm', { intervalSeconds: val })}
                min={1}
                max={600}
                suffix=" seg"
              />
            </div>
          </div>
        )}
      </div>

      {/* Programmed Sequence */}
      <div className="bg-zinc-900 rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-zinc-800 shrink-0">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-indigo-500/10 rounded-xl text-indigo-400">
              <Layers size={24} />
            </div>
            <div>
              <h3 className="text-white font-semibold">Sequência Programada</h3>
              <p className="text-zinc-500 text-xs">Alterne compassos e timbres</p>
            </div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              className="sr-only peer"
              checked={smartFeatures.programmedSequence?.enabled || false}
              onChange={(e) => updateFeature('programmedSequence', { enabled: e.target.checked })}
            />
            <div className="w-11 h-6 bg-zinc-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-500"></div>
          </label>
        </div>
        {smartFeatures.programmedSequence?.enabled && (
          <div className="mt-4 pt-4 border-t border-zinc-800 space-y-6">
            {/* Step 1 */}
            <div className="space-y-3">
              <h4 className="text-indigo-400 font-bold text-sm uppercase tracking-wider">Passo 1</h4>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-2 block">Compassos</label>
                  <Stepper
                    value={smartFeatures.programmedSequence?.step1?.measures || 4}
                    onChange={(val) => updateFeature('programmedSequence', { 
                      step1: { ...(smartFeatures.programmedSequence?.step1 || { beatsPerMeasure: 4, sound: 'default' }), measures: val } 
                    })}
                    min={1}
                    max={64}
                  />
                </div>
                <div>
                  <label className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-2 block">Tempos (ex: 4/4)</label>
                  <Stepper
                    value={smartFeatures.programmedSequence?.step1?.beatsPerMeasure || 4}
                    onChange={(val) => updateFeature('programmedSequence', { 
                      step1: { ...(smartFeatures.programmedSequence?.step1 || { measures: 4, sound: 'default' }), beatsPerMeasure: val } 
                    })}
                    min={1}
                    max={16}
                  />
                </div>
                <div className="col-span-2">
                  <label className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-2 block">Timbre</label>
                  <select
                    value={smartFeatures.programmedSequence?.step1?.sound || 'default'}
                    onChange={(e) => updateFeature('programmedSequence', { 
                      step1: { ...(smartFeatures.programmedSequence?.step1 || { measures: 4, beatsPerMeasure: 4 }), sound: e.target.value } 
                    })}
                    className="bg-zinc-950 text-white w-full rounded-xl px-3 py-2 border border-zinc-800 focus:outline-none"
                  >
                    <option value="default">Timbre 1</option>
                    <option value="woodblock">Timbre 2</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Step 2 */}
            <div className="space-y-3 pt-4 border-t border-zinc-800/50">
              <h4 className="text-indigo-400 font-bold text-sm uppercase tracking-wider">Passo 2</h4>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-2 block">Compassos</label>
                  <Stepper
                    value={smartFeatures.programmedSequence?.step2?.measures || 4}
                    onChange={(val) => updateFeature('programmedSequence', { 
                      step2: { ...(smartFeatures.programmedSequence?.step2 || { beatsPerMeasure: 4, sound: 'woodblock' }), measures: val } 
                    })}
                    min={1}
                    max={64}
                  />
                </div>
                <div>
                  <label className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-2 block">Tempos (ex: 3/4)</label>
                  <Stepper
                    value={smartFeatures.programmedSequence?.step2?.beatsPerMeasure || 4}
                    onChange={(val) => updateFeature('programmedSequence', { 
                      step2: { ...(smartFeatures.programmedSequence?.step2 || { measures: 4, sound: 'woodblock' }), beatsPerMeasure: val } 
                    })}
                    min={1}
                    max={16}
                  />
                </div>
                <div className="col-span-2">
                  <label className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-2 block">Timbre</label>
                  <select
                    value={smartFeatures.programmedSequence?.step2?.sound || 'woodblock'}
                    onChange={(e) => updateFeature('programmedSequence', { 
                      step2: { ...(smartFeatures.programmedSequence?.step2 || { measures: 4, beatsPerMeasure: 4 }), sound: e.target.value } 
                    })}
                    className="bg-zinc-950 text-white w-full rounded-xl px-3 py-2 border border-zinc-800 focus:outline-none"
                  >
                    <option value="default">Timbre 1</option>
                    <option value="woodblock">Timbre 2</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Random BPM */}
      <div className="bg-zinc-900 rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-zinc-800 shrink-0">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-purple-500/10 rounded-xl text-purple-400">
              <Shuffle size={24} />
            </div>
            <div>
              <h3 className="text-white font-semibold">BPM Aleatório</h3>
              <p className="text-zinc-500 text-xs">Muda o BPM sozinho</p>
            </div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              className="sr-only peer"
              checked={smartFeatures.randomBpm.enabled}
              onChange={(e) => updateFeature('randomBpm', { enabled: e.target.checked })}
            />
            <div className="w-11 h-6 bg-zinc-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-purple-500"></div>
          </label>
        </div>
        {smartFeatures.randomBpm.enabled && (
          <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-zinc-800">
            <div>
              <label className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-2 block">Mínimo</label>
              <Stepper
                value={smartFeatures.randomBpm.minBpm}
                onChange={(val) => updateFeature('randomBpm', { minBpm: val })}
                min={20}
                max={300}
              />
            </div>
            <div>
              <label className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-2 block">Máximo</label>
              <Stepper
                value={smartFeatures.randomBpm.maxBpm}
                onChange={(val) => updateFeature('randomBpm', { maxBpm: val })}
                min={20}
                max={300}
              />
            </div>
            <div className="col-span-2">
              <label className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-2 block">Mudar a cada (compassos)</label>
              <Stepper
                value={smartFeatures.randomBpm.changeEveryMeasures}
                onChange={(val) => updateFeature('randomBpm', { changeEveryMeasures: val })}
                min={1}
                max={64}
              />
            </div>
          </div>
        )}
      </div>

      {/* Drop Mode */}
      <div className="bg-zinc-900 rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-zinc-800 shrink-0">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-red-500/10 rounded-xl text-red-400">
              <VolumeX size={24} />
            </div>
            <div>
              <h3 className="text-white font-semibold">Modo Drop</h3>
              <p className="text-zinc-500 text-xs">Muta o click temporariamente</p>
            </div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              className="sr-only peer"
              checked={smartFeatures.dropMode.enabled}
              onChange={(e) => updateFeature('dropMode', { enabled: e.target.checked })}
            />
            <div className="w-11 h-6 bg-zinc-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-red-500"></div>
          </label>
        </div>
        {smartFeatures.dropMode.enabled && (
          <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-zinc-800">
            <div>
              <label className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-2 block">Tocar (compassos)</label>
              <Stepper
                value={smartFeatures.dropMode.playMeasures}
                onChange={(val) => updateFeature('dropMode', { playMeasures: val })}
                min={1}
                max={64}
              />
            </div>
            <div>
              <label className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-2 block">Mutar (compassos)</label>
              <Stepper
                value={smartFeatures.dropMode.muteMeasures}
                onChange={(val) => updateFeature('dropMode', { muteMeasures: val })}
                min={1}
                max={64}
              />
            </div>
          </div>
        )}
      </div>

      {/* Ghost Mode */}
      <div className="bg-zinc-900 rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-zinc-800 shrink-0">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-yellow-500/10 rounded-xl text-yellow-400">
              <Ghost size={24} />
            </div>
            <div>
              <h3 className="text-white font-semibold">Metrônomo Fantasma</h3>
              <p className="text-zinc-500 text-xs">Click apenas em tempos específicos</p>
            </div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              className="sr-only peer"
              checked={smartFeatures.ghostMode.enabled}
              onChange={(e) => updateFeature('ghostMode', { enabled: e.target.checked })}
            />
            <div className="w-11 h-6 bg-zinc-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-yellow-500"></div>
          </label>
        </div>
        {smartFeatures.ghostMode.enabled && (
          <div className="mt-4 pt-4 border-t border-zinc-800">
            <label className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-3 block">Tempos Ativos</label>
            <div className="flex space-x-2">
              {[1, 2, 3, 4].map((beat) => {
                const isActive = smartFeatures.ghostMode.activeBeats.includes(beat);
                return (
                  <button
                    key={beat}
                    onClick={() => {
                      const newBeats = isActive
                        ? smartFeatures.ghostMode.activeBeats.filter((b) => b !== beat)
                        : [...smartFeatures.ghostMode.activeBeats, beat].sort();
                      updateFeature('ghostMode', { activeBeats: newBeats });
                    }}
                    className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-lg transition-colors ${
                      isActive
                        ? 'bg-yellow-500 text-black'
                        : 'bg-zinc-950 text-zinc-500 border border-zinc-800 hover:bg-zinc-800'
                    }`}
                  >
                    {beat}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <DrumTuner />
    </div>
  );
}
