import React, { useState, useEffect } from 'react';
import { Settings, TrendingUp, Shuffle, VolumeX, Ghost, Activity, Play, Square, Layers } from 'lucide-react';
import { MetronomeEngine, SmartFeatures } from '../lib/MetronomeEngine';

const QuarterNoteIcon = ({ size = 24, className = "" }: { size?: number, className?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
    <ellipse cx="10" cy="16" rx="3.5" ry="2.5" transform="rotate(-20 10 16)" fill="currentColor" stroke="none" />
    <line x1="13" y1="16" x2="13" y2="4" strokeWidth="2" />
  </svg>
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

  useEffect(() => {
    engine.onAnalysisUpdate = (data) => {
      setAnalysisData(data);
    };
    engine.onMicVolume = (vol) => {
      setMicVolume(vol);
    };
    return () => {
      engine.onAnalysisUpdate = undefined;
      engine.onMicVolume = undefined;
    };
  }, [engine]);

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
    if (isPlaying) {
      engine.stop();
      setIsPlaying(false);
    } else {
      engine.start();
      setIsPlaying(true);
    }
  };

  return (
    <div className="absolute inset-0 flex flex-col w-full p-4 sm:p-6 space-y-4 sm:space-y-6 overflow-y-auto pb-40">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-2xl font-black text-white tracking-tight">Recursos Inteligentes</h2>
      </div>

      {/* AI Analysis */}
      <div className="bg-zinc-900 rounded-2xl sm:rounded-3xl p-4 sm:p-6 border border-zinc-800 relative overflow-hidden shrink-0">
        {smartFeatures.aiAnalysis?.enabled && (
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-500 via-yellow-500 to-emerald-500 animate-pulse"></div>
        )}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-emerald-500/10 rounded-xl text-emerald-400">
              <QuarterNoteIcon size={24} />
            </div>
            <div>
              <h3 className="text-white font-semibold">Análise de Tempo</h3>
              <p className="text-zinc-500 text-xs">Escuta e analisa sua precisão</p>
            </div>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              className="sr-only peer"
              checked={smartFeatures.aiAnalysis?.enabled || false}
              onChange={(e) => updateFeature('aiAnalysis', { enabled: e.target.checked })}
            />
            <div className="w-11 h-6 bg-zinc-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-emerald-500"></div>
          </label>
        </div>
        {smartFeatures.aiAnalysis?.enabled && (
          <div className="mt-4 pt-4 border-t border-zinc-800 flex flex-col items-center justify-center space-y-4">
            {/* Always show result if we have one, or if playing */}
            {(isPlaying || analysisData.status !== 'ouvindo') && (
              <>
                <div className="flex items-center space-x-2">
                  <Activity size={16} className={isPlaying && analysisData.status === 'ouvindo' ? 'text-zinc-500 animate-pulse' : 'text-emerald-500'} />
                  <span className="text-zinc-400 text-sm uppercase tracking-wider font-bold">
                    {!isPlaying ? 'Último Resultado' : analysisData.status === 'ouvindo' ? 'Ouvindo...' : 'Status'}
                  </span>
                </div>

                {/* Mic Volume Indicator */}
                <div className="w-full max-w-xs h-2 bg-zinc-800 rounded-full overflow-hidden mt-2">
                  <div 
                    className="h-full bg-emerald-500 transition-all duration-75" 
                    style={{ width: `${micVolume}%` }}
                  ></div>
                </div>
                
                {analysisData.status !== 'ouvindo' && (
                  <div className="flex flex-col items-center space-y-2">
                    <div className={`text-3xl font-black uppercase tracking-widest ${
                      analysisData.status === 'preciso' ? 'text-emerald-500' :
                      analysisData.status === 'adiantando' ? 'text-yellow-500' : 'text-red-500'
                    }`}>
                      {analysisData.status}
                    </div>
                    <div className="text-white font-mono text-xl">
                      Precisão: <span className="font-bold">{analysisData.precision}%</span>
                    </div>
                  </div>
                )}
              </>
            )}

            <div className="flex flex-col items-center space-y-3 mt-4">
              {!isPlaying && analysisData.status === 'ouvindo' && (
                <div className="text-zinc-500 text-sm text-center">
                  Dê o play no metrônomo para iniciar a análise.
                </div>
              )}
              <button
                onClick={togglePlay}
                className={`flex items-center justify-center w-14 h-14 rounded-full transition-all shadow-lg ${
                  isPlaying 
                    ? 'bg-red-500 hover:bg-red-400 text-white shadow-red-500/20' 
                    : 'bg-yellow-500 hover:bg-yellow-400 text-black shadow-yellow-500/20'
                }`}
              >
                {isPlaying ? <Square size={24} className="fill-current" /> : <Play size={24} className="fill-current ml-1" />}
              </button>
            </div>
          </div>
        )}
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
              <div className="flex items-center bg-zinc-950 rounded-xl px-3 py-2 border border-zinc-800">
                <input
                  type="number"
                  value={smartFeatures.progressiveBpm.increaseBy}
                  onChange={(e) => updateFeature('progressiveBpm', { increaseBy: parseInt(e.target.value) || 0 })}
                  className="bg-transparent text-white w-full focus:outline-none font-mono text-center"
                />
                <span className="text-zinc-500 text-xs ml-2">BPM</span>
              </div>
            </div>
            <div>
              <label className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-2 block">A cada</label>
              <div className="flex items-center bg-zinc-950 rounded-xl px-3 py-2 border border-zinc-800">
                <input
                  type="number"
                  value={smartFeatures.progressiveBpm.intervalSeconds}
                  onChange={(e) => updateFeature('progressiveBpm', { intervalSeconds: parseInt(e.target.value) || 0 })}
                  className="bg-transparent text-white w-full focus:outline-none font-mono text-center"
                />
                <span className="text-zinc-500 text-xs ml-2">seg</span>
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
              <input
                type="number"
                value={smartFeatures.randomBpm.minBpm}
                onChange={(e) => updateFeature('randomBpm', { minBpm: parseInt(e.target.value) || 0 })}
                className="bg-zinc-950 text-white w-full rounded-xl px-3 py-2 border border-zinc-800 focus:outline-none font-mono text-center"
              />
            </div>
            <div>
              <label className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-2 block">Máximo</label>
              <input
                type="number"
                value={smartFeatures.randomBpm.maxBpm}
                onChange={(e) => updateFeature('randomBpm', { maxBpm: parseInt(e.target.value) || 0 })}
                className="bg-zinc-950 text-white w-full rounded-xl px-3 py-2 border border-zinc-800 focus:outline-none font-mono text-center"
              />
            </div>
            <div className="col-span-2">
              <label className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-2 block">Mudar a cada (compassos)</label>
              <input
                type="number"
                value={smartFeatures.randomBpm.changeEveryMeasures}
                onChange={(e) => updateFeature('randomBpm', { changeEveryMeasures: parseInt(e.target.value) || 0 })}
                className="bg-zinc-950 text-white w-full rounded-xl px-3 py-2 border border-zinc-800 focus:outline-none font-mono text-center"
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
              <input
                type="number"
                value={smartFeatures.dropMode.playMeasures}
                onChange={(e) => updateFeature('dropMode', { playMeasures: parseInt(e.target.value) || 0 })}
                className="bg-zinc-950 text-white w-full rounded-xl px-3 py-2 border border-zinc-800 focus:outline-none font-mono text-center"
              />
            </div>
            <div>
              <label className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-2 block">Mutar (compassos)</label>
              <input
                type="number"
                value={smartFeatures.dropMode.muteMeasures}
                onChange={(e) => updateFeature('dropMode', { muteMeasures: parseInt(e.target.value) || 0 })}
                className="bg-zinc-950 text-white w-full rounded-xl px-3 py-2 border border-zinc-800 focus:outline-none font-mono text-center"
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
                  <input
                    type="number"
                    value={smartFeatures.programmedSequence?.step1?.measures || 4}
                    onChange={(e) => updateFeature('programmedSequence', { 
                      step1: { ...(smartFeatures.programmedSequence?.step1 || { beatsPerMeasure: 4, sound: 'default' }), measures: parseInt(e.target.value) || 1 } 
                    })}
                    className="bg-zinc-950 text-white w-full rounded-xl px-3 py-2 border border-zinc-800 focus:outline-none font-mono text-center"
                  />
                </div>
                <div>
                  <label className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-2 block">Tempos (ex: 4/4)</label>
                  <input
                    type="number"
                    value={smartFeatures.programmedSequence?.step1?.beatsPerMeasure || 4}
                    onChange={(e) => updateFeature('programmedSequence', { 
                      step1: { ...(smartFeatures.programmedSequence?.step1 || { measures: 4, sound: 'default' }), beatsPerMeasure: parseInt(e.target.value) || 1 } 
                    })}
                    className="bg-zinc-950 text-white w-full rounded-xl px-3 py-2 border border-zinc-800 focus:outline-none font-mono text-center"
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
                    <option value="default">Padrão</option>
                    <option value="woodblock">Bloco de Madeira</option>
                    <option value="cowbell">Cowbell</option>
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
                  <input
                    type="number"
                    value={smartFeatures.programmedSequence?.step2?.measures || 4}
                    onChange={(e) => updateFeature('programmedSequence', { 
                      step2: { ...(smartFeatures.programmedSequence?.step2 || { beatsPerMeasure: 4, sound: 'woodblock' }), measures: parseInt(e.target.value) || 1 } 
                    })}
                    className="bg-zinc-950 text-white w-full rounded-xl px-3 py-2 border border-zinc-800 focus:outline-none font-mono text-center"
                  />
                </div>
                <div>
                  <label className="text-zinc-500 text-xs uppercase font-bold tracking-wider mb-2 block">Tempos (ex: 3/4)</label>
                  <input
                    type="number"
                    value={smartFeatures.programmedSequence?.step2?.beatsPerMeasure || 4}
                    onChange={(e) => updateFeature('programmedSequence', { 
                      step2: { ...(smartFeatures.programmedSequence?.step2 || { measures: 4, sound: 'woodblock' }), beatsPerMeasure: parseInt(e.target.value) || 1 } 
                    })}
                    className="bg-zinc-950 text-white w-full rounded-xl px-3 py-2 border border-zinc-800 focus:outline-none font-mono text-center"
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
                    <option value="default">Padrão</option>
                    <option value="woodblock">Bloco de Madeira</option>
                    <option value="cowbell">Cowbell</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
