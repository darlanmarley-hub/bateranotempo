import React, { useEffect, useRef, useState } from 'react';
import {
  Crown,
  Download,
  Loader2,
  Music,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Sparkles,
  Upload,
  Volume2,
} from 'lucide-react';
import { processLocalDrumPreview } from '../utils/drumRemovalEngine';

type MixPreset = 'no_drums' | 'original' | 'only_drums';

export default function PlayAlongNoDrumsView() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [processingMode, setProcessingMode] = useState<'ai_demucs' | 'local_demucs' | 'local_preview' | null>(null);

  const [noDrumsUrl, setNoDrumsUrl] = useState<string | null>(null);
  const [drumsUrl, setDrumsUrl] = useState<string | null>(null);

  // Synchronized dual-stem player state
  const bandAudioRef = useRef<HTMLAudioElement | null>(null);
  const drumsAudioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bandVolume, setBandVolume] = useState(100);
  const [drumsVolume, setDrumsVolume] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);

  // Cleanup object URLs on unmount or replacement
  useEffect(() => {
    return () => {
      if (noDrumsUrl?.startsWith('blob:')) URL.revokeObjectURL(noDrumsUrl);
      if (drumsUrl?.startsWith('blob:')) URL.revokeObjectURL(drumsUrl);
    };
  }, [noDrumsUrl, drumsUrl]);

  // Keep stem volumes and playback rate synced
  useEffect(() => {
    if (bandAudioRef.current) {
      bandAudioRef.current.volume = Math.max(0, Math.min(1, bandVolume / 100));
      bandAudioRef.current.playbackRate = playbackRate;
    }
    if (drumsAudioRef.current) {
      drumsAudioRef.current.volume = Math.max(0, Math.min(1, drumsVolume / 100));
      drumsAudioRef.current.playbackRate = playbackRate;
    }
  }, [bandVolume, drumsVolume, playbackRate]);

  // Sync timeline & A-B loop
  useEffect(() => {
    const band = bandAudioRef.current;
    if (!band) return;

    const onTimeUpdate = () => {
      const t = band.currentTime;
      setCurrentTime(t);
      if (loopA !== null && loopB !== null && loopB > loopA && t >= loopB) {
        band.currentTime = loopA;
        if (drumsAudioRef.current) {
          drumsAudioRef.current.currentTime = loopA;
        }
      }
    };

    const onLoadedMetadata = () => {
      if (band.duration && !Number.isNaN(band.duration)) {
        setDuration(band.duration);
      }
    };

    const onEnded = () => {
      setIsPlaying(false);
    };

    band.addEventListener('timeupdate', onTimeUpdate);
    band.addEventListener('loadedmetadata', onLoadedMetadata);
    band.addEventListener('ended', onEnded);

    return () => {
      band.removeEventListener('timeupdate', onTimeUpdate);
      band.removeEventListener('loadedmetadata', onLoadedMetadata);
      band.removeEventListener('ended', onEnded);
    };
  }, [noDrumsUrl, loopA, loopB]);

  const handleSelectFile = (file: File | undefined) => {
    if (!file) return;
    setIsPlaying(false);
    setSelectedFile(file);
    setErrorMessage('');
    setStatusMessage('');
    setNoDrumsUrl(null);
    setDrumsUrl(null);
    setProcessingMode(null);
    setCurrentTime(0);
    setDuration(0);
    setLoopA(null);
    setLoopB(null);
  };

  const handleProcessTrack = async () => {
    if (!selectedFile || isProcessing) return;
    setIsProcessing(true);
    setIsPlaying(false);
    setErrorMessage('');
    setStatusMessage('Separando bateria com IA (HTDemucs)... Pode levar de 1 a 4 minutos dependendo da duração da música.');

    try {
      const formData = new FormData();
      formData.append('audio', selectedFile);

      const res = await fetch('/api/remove-drums', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();

      if (res.ok && data.ok && data.noDrumsUrl) {
        setNoDrumsUrl(data.noDrumsUrl);
        setDrumsUrl(data.drumsUrl || null);
        setProcessingMode(data.mode || 'ai_demucs');
        setBandVolume(100);
        setDrumsVolume(0);
        setStatusMessage(
          data.mode === 'local_demucs'
            ? 'Bateria removida localmente com IA (HTDemucs)!'
            : 'Bateria removida com qualidade de estúdio!'
        );
        return;
      }

      if (data.missingToken) {
        setStatusMessage(
          'Chave REPLICATE_API_TOKEN não configurada — gerando prévia local para você testar o player e mixer...'
        );
        const preview = await processLocalDrumPreview(selectedFile);
        setNoDrumsUrl(preview.noDrumsUrl);
        setDrumsUrl(preview.drumsUrl);
        setDuration(preview.duration);
        setProcessingMode('local_preview');
        setBandVolume(100);
        setDrumsVolume(0);
        setStatusMessage('');
        return;
      }

      throw new Error(data.error || data.message || 'Erro ao processar a música.');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Não foi possível processar o áudio.');
      setStatusMessage('');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleTogglePlay = async () => {
    const band = bandAudioRef.current;
    const drums = drumsAudioRef.current;
    if (!band) return;

    if (isPlaying) {
      band.pause();
      drums?.pause();
      setIsPlaying(false);
    } else {
      if (drums && Math.abs(drums.currentTime - band.currentTime) > 0.04) {
        drums.currentTime = band.currentTime;
      }
      await Promise.all([band.play(), drums ? drums.play() : Promise.resolve()]);
      setIsPlaying(true);
    }
  };

  const handleSeek = (nextTime: number) => {
    setCurrentTime(nextTime);
    if (bandAudioRef.current) bandAudioRef.current.currentTime = nextTime;
    if (drumsAudioRef.current) drumsAudioRef.current.currentTime = nextTime;
  };

  const applyMixPreset = (preset: MixPreset) => {
    if (preset === 'no_drums') {
      setBandVolume(100);
      setDrumsVolume(0);
    } else if (preset === 'original') {
      setBandVolume(100);
      setDrumsVolume(100);
    } else {
      setBandVolume(0);
      setDrumsVolume(100);
    }
  };

  const formatTime = (sec: number) => {
    if (!Number.isFinite(sec) || sec < 0) return '00:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const activePreset: MixPreset | null =
    bandVolume === 100 && drumsVolume === 0
      ? 'no_drums'
      : bandVolume === 100 && drumsVolume === 100
        ? 'original'
        : bandVolume === 0 && drumsVolume === 100
          ? 'only_drums'
          : null;

  return (
    <div className="space-y-4">
      {/* Header Card */}
      <div className="bg-gradient-to-br from-zinc-900 via-zinc-900 to-amber-950/20 border border-yellow-500/30 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-lg space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-yellow-500/15 border border-yellow-500/40 flex items-center justify-center text-yellow-400">
              <Sparkles size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-black text-white">
                  Play-Along IA (Sem Bateria)
                </h2>
                <span className="inline-flex items-center gap-1 bg-yellow-500/15 border border-yellow-500/40 text-yellow-400 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider">
                  <Crown size={11} />
                  Premium
                </span>
              </div>
              <p className="text-xs text-zinc-400">
                Suba qualquer música e remova a bateria mantendo a qualidade original de toda a banda.
              </p>
            </div>
          </div>
        </div>

        {/* Upload Area */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            onChange={(e) => handleSelectFile(e.target.files?.[0])}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex-1 bg-zinc-950 hover:bg-zinc-900 border border-dashed border-zinc-700 hover:border-yellow-500/60 rounded-2xl px-4 py-3.5 flex items-center gap-3 text-left transition-colors"
          >
            <div className="w-9 h-9 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-yellow-400 shrink-0">
              {selectedFile ? <Music size={18} /> : <Upload size={18} />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs sm:text-sm font-extrabold text-white truncate">
                {selectedFile
                  ? selectedFile.name
                  : 'Escolher música do dispositivo (MP3, WAV, M4A, FLAC)'}
              </p>
              <p className="text-[11px] text-zinc-500">
                {selectedFile
                  ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • Pronto para remover bateria`
                  : 'Toque aqui para enviar qualquer música'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={handleProcessTrack}
            disabled={!selectedFile || isProcessing}
            className="h-12 sm:h-auto sm:py-3.5 px-5 rounded-2xl bg-yellow-500 hover:bg-yellow-400 disabled:opacity-45 disabled:cursor-not-allowed text-black font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(234,179,8,0.3)] transition-all active:scale-95 shrink-0"
          >
            {isProcessing ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>Processando...</span>
              </>
            ) : (
              <>
                <Sparkles size={16} />
                <span>Tirar Bateria</span>
              </>
            )}
          </button>
        </div>

        {statusMessage && (
          <div className="bg-zinc-950 border border-yellow-500/30 rounded-xl px-3.5 py-2.5 text-xs text-yellow-300 font-semibold">
            {statusMessage}
          </div>
        )}

        {errorMessage && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-3.5 py-2.5 text-xs text-red-300 font-semibold">
            {errorMessage}
          </div>
        )}
      </div>

      {/* Mixer & Player Card (when processed) */}
      {noDrumsUrl && (
        <div className="bg-zinc-900 border border-zinc-800 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-lg space-y-4">
          <audio ref={bandAudioRef} src={noDrumsUrl} preload="auto" />
          {drumsUrl && <audio ref={drumsAudioRef} src={drumsUrl} preload="auto" />}

          {processingMode === 'local_preview' && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl px-3.5 py-2.5 text-[11px] sm:text-xs text-amber-200 leading-relaxed">
              <strong className="text-amber-400">Modo Prévia Local:</strong> para separação com qualidade real de estúdio (HTDemucs, preservando 100% do timbre da banda), adicione <code className="bg-black/40 px-1.5 py-0.5 rounded text-yellow-300">REPLICATE_API_TOKEN</code> no seu arquivo <code className="bg-black/40 px-1.5 py-0.5 rounded text-yellow-300">.env</code>.
            </div>
          )}

          {/* 3-Way Instant Mix Mode */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => applyMixPreset('no_drums')}
              className={`py-2.5 px-2 rounded-xl text-xs font-black border transition-all ${
                activePreset === 'no_drums'
                  ? 'bg-emerald-500 text-black border-emerald-400 shadow'
                  : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-700'
              }`}
            >
              🎸 Sem Bateria
            </button>
            <button
              type="button"
              onClick={() => applyMixPreset('original')}
              className={`py-2.5 px-2 rounded-xl text-xs font-black border transition-all ${
                activePreset === 'original'
                  ? 'bg-yellow-500 text-black border-yellow-400 shadow'
                  : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-700'
              }`}
            >
              🎵 Com Bateria
            </button>
            <button
              type="button"
              onClick={() => applyMixPreset('only_drums')}
              disabled={!drumsUrl}
              className={`py-2.5 px-2 rounded-xl text-xs font-black border transition-all disabled:opacity-40 ${
                activePreset === 'only_drums'
                  ? 'bg-sky-400 text-black border-sky-300 shadow'
                  : 'bg-zinc-950 text-zinc-300 border-zinc-800 hover:border-zinc-700'
              }`}
            >
              🥁 Só Bateria
            </button>
          </div>

          {/* Transport + Seekbar */}
          <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-3.5 space-y-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => void handleTogglePlay()}
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-all active:scale-95 ${
                  isPlaying
                    ? 'bg-red-500 hover:bg-red-400 text-white'
                    : 'bg-yellow-500 hover:bg-yellow-400 text-black'
                }`}
                aria-label={isPlaying ? 'Pausar' : 'Tocar'}
              >
                {isPlaying ? <Pause size={20} /> : <Play size={20} fill="currentColor" />}
              </button>

              <div className="flex-1 min-w-0 space-y-1">
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, duration)}
                  step={0.1}
                  value={currentTime}
                  onChange={(e) => handleSeek(Number(e.target.value))}
                  className="w-full accent-yellow-500 cursor-pointer"
                />
                <div className="flex justify-between text-[11px] font-mono text-zinc-400 tabular-nums">
                  <span>{formatTime(currentTime)}</span>
                  <span>{formatTime(duration)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleSeek(0)}
                className="w-9 h-9 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 flex items-center justify-center shrink-0"
                title="Voltar ao início"
              >
                <RotateCcw size={15} />
              </button>
            </div>

            {/* Loop A-B & Speed */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-800/80">
              <div className="flex items-center gap-1.5">
                <Repeat size={14} className="text-zinc-400" />
                <button
                  type="button"
                  onClick={() => setLoopA(currentTime)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                    loopA !== null
                      ? 'bg-yellow-500/20 border-yellow-500/50 text-yellow-300'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                  }`}
                >
                  {loopA !== null ? `A: ${formatTime(loopA)}` : 'Marcar A'}
                </button>
                <button
                  type="button"
                  onClick={() => setLoopB(currentTime)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                    loopB !== null
                      ? 'bg-yellow-500/20 border-yellow-500/50 text-yellow-300'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                  }`}
                >
                  {loopB !== null ? `B: ${formatTime(loopB)}` : 'Marcar B'}
                </button>
                {(loopA !== null || loopB !== null) && (
                  <button
                    type="button"
                    onClick={() => {
                      setLoopA(null);
                      setLoopB(null);
                    }}
                    className="px-2 py-1 rounded-lg text-[11px] font-bold bg-zinc-900 text-zinc-400 hover:text-white"
                  >
                    Limpar
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1">
                {[0.75, 0.9, 1, 1.1].map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setPlaybackRate(spd)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-extrabold border ${
                      playbackRate === spd
                        ? 'bg-yellow-500 text-black border-yellow-400'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Independent Stem Volume Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-emerald-400 flex items-center gap-1.5">
                  <Volume2 size={14} />
                  Banda (Voz, Baixo, Guitarras...)
                </span>
                <span className="text-white tabular-nums">{bandVolume}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={bandVolume}
                onChange={(e) => setBandVolume(Number(e.target.value))}
                className="w-full accent-emerald-400 cursor-pointer"
              />
            </div>

            <div className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-amber-400 flex items-center gap-1.5">
                  <Volume2 size={14} />
                  Bateria Original
                </span>
                <span className="text-white tabular-nums">{drumsVolume}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={drumsVolume}
                disabled={!drumsUrl}
                onChange={(e) => setDrumsVolume(Number(e.target.value))}
                className="w-full accent-amber-400 cursor-pointer disabled:opacity-40"
              />
            </div>
          </div>

          {/* Download Button */}
          <div className="flex justify-end">
            <a
              href={noDrumsUrl}
              download={
                selectedFile
                  ? `${selectedFile.name.replace(/\.[^/.]+$/, '')}-sem-bateria.${processingMode === 'ai_demucs' ? 'mp3' : 'wav'}`
                  : 'musica-sem-bateria.wav'
              }
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs sm:text-sm px-4 py-2.5 rounded-xl transition-all active:scale-95"
            >
              <Download size={16} />
              <span>Baixar Música Sem Bateria</span>
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
