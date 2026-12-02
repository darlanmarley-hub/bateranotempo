import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  ChevronLeft,
  Play,
  Pause,
  Square,
  CheckCircle,
  Smartphone,
  SkipBack,
  SkipForward,
  Maximize,
  Home,
  Library as LibraryIcon,
  BarChart2,
  User,
  FileText,
  Music,
  Info,
  X,
  Download,
  AlertCircle,
  Loader2,
  CheckCircle2,
  Trash2,
} from "lucide-react";
import { SheetMusic } from "../data/mockData";
import { getInteractiveExercise } from "../data/interactiveExercises";
import { InteractiveSheetPlayer } from "./InteractiveSheetPlayer";
import { motion, AnimatePresence } from "motion/react";
import { getDropboxDirectStreamUrl } from "../utils/dropbox";
import { useOfflineVideo } from "../hooks/useOfflineVideo";
import { unlockAudioContext } from "../utils/audioUnlock";

interface PlayerProps {
  sheet: SheetMusic;
  onBack: () => void;
  onUpdate: (sheet: SheetMusic) => void;
  onSessionComplete: () => void;
  onNext?: () => void;
  onPrevious?: () => void;
  hasNext?: boolean;
  hasPrevious?: boolean;
  onViewChange?: (view: "library" | "player" | "dashboard" | "profile") => void;
}

export function Player({
  sheet,
  onBack,
  onUpdate,
  onSessionComplete,
  onNext,
  onPrevious,
  hasNext,
  hasPrevious,
  onViewChange,
}: PlayerProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [bpm, setBpm] = useState(sheet.bpm || sheet.baseBpm || 60);
  const [progress, setProgress] = useState(0);
  const [isLooping, setIsLooping] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [isLandscapeMobile, setIsLandscapeMobile] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isWaiting, setIsWaiting] = useState(false);
  const [hasStartedPlaying, setHasStartedPlaying] = useState(false);
  const interactiveExercise = getInteractiveExercise(sheet.category, sheet.title);
  const [useInteractiveMode, setUseInteractiveMode] = useState<boolean>(
    Boolean(interactiveExercise),
  );
  const [interactiveResetSignal, setInteractiveResetSignal] = useState(0);
  const [interactiveSeek, setInteractiveSeek] = useState<{
    value: number;
    id: number;
  } | null>(null);
  const isInteractiveActive = Boolean(interactiveExercise && useInteractiveMode);
  const [videoMode, setVideoMode] = useState<"mobile" | "desktop">(
    typeof window !== "undefined" && window.innerWidth >= 768
      ? "desktop"
      : "mobile",
  );

  const rawActiveVideoUrl =
    videoMode === "desktop" && sheet.desktopVideoUrl
      ? sheet.desktopVideoUrl
      : sheet.videoUrl;

  const partKey =
    videoMode === "desktop" && sheet.desktopVideoUrl
      ? "desktop"
      : "main";

  const {
    isDownloaded,
    isDownloading,
    downloadProgress,
    localBlobUrl,
    error: offlineError,
    downloadOffline,
    removeOffline,
  } = useOfflineVideo({
    sheetId: sheet.id,
    category: sheet.category,
    title: sheet.title,
    videoUrl: sheet.videoUrl,
    desktopVideoUrl: sheet.desktopVideoUrl,
    partKey,
  });

  const activeVideoUrl = localBlobUrl || getDropboxDirectStreamUrl(rawActiveVideoUrl);

  const renderOfflineDownloadButton = (compact = false) => {
    if (!sheet.videoUrl && !sheet.desktopVideoUrl) return null;

    if (isDownloading) {
      return (
        <div className={`px-2.5 py-1 bg-orange-500/20 text-orange-400 border border-orange-500/40 text-[10px] font-medium rounded-full flex items-center justify-center gap-1.5 animate-pulse ${compact ? 'scale-90' : ''}`}>
          <Loader2 className="w-3 h-3 animate-spin text-orange-400" />
          <span>Baixando {downloadProgress}%</span>
        </div>
      );
    }

    if (isDownloaded) {
      return (
        <div className="flex items-center gap-1">
          <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-[9px] font-semibold rounded-full flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3 text-emerald-400" />
            Salvo Offline
          </span>
          <button
            onClick={(e) => {
              e.stopPropagation();
              removeOffline();
            }}
            className="p-1 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 rounded-full transition-colors"
            title="Excluir vídeo offline"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      );
    }

    return (
      <button
        onClick={(e) => {
          e.stopPropagation();
          downloadOffline();
        }}
        className="px-2.5 py-1 bg-emerald-600/90 hover:bg-emerald-600 text-white text-[9px] font-medium rounded-full flex items-center justify-center gap-1.5 transition-colors border border-emerald-500/50 shadow-sm"
        title="Baixar vídeo para estudar offline"
      >
        <Download className="w-3 h-3" />
        <span>Baixar para offline</span>
      </button>
    );
  };

  const displayTitle = sheet.title;

  const progressIntervalRef = useRef<number | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const bpmTimeoutRef = useRef<number | null>(null);
  const bpmIntervalRef = useRef<number | null>(null);
  const waitingTimerRef = useRef<number | null>(null);
  const bpmAudioCtxRef = useRef<AudioContext | null>(null);

  const playBpmBeep = useCallback((increment: number) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!bpmAudioCtxRef.current || bpmAudioCtxRef.current.state === "closed") {
        bpmAudioCtxRef.current = new AudioCtx();
      }
      const ctx = bpmAudioCtxRef.current;
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => { });
      }
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "triangle";
      osc.frequency.setValueAtTime(increment > 0 ? 960 : 760, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.045);
    } catch {
      // Ignore audio errors on restricted devices
    }
  }, []);

  const handleWaitingEvent = useCallback(() => {
    if (waitingTimerRef.current) clearTimeout(waitingTimerRef.current);
    waitingTimerRef.current = window.setTimeout(() => {
      setIsWaiting(true);
    }, 700);
  }, []);

  const handleClearWaiting = useCallback(() => {
    if (waitingTimerRef.current) {
      clearTimeout(waitingTimerRef.current);
      waitingTimerRef.current = null;
    }
    setIsWaiting(false);
  }, []);

  const startBpmChange = (increment: number, e?: React.SyntheticEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    playBpmBeep(increment);
    setBpm((b) => Math.max(20, Math.min(240, b + increment)));
    stopBpmChange();
    bpmTimeoutRef.current = window.setTimeout(() => {
      bpmIntervalRef.current = window.setInterval(() => {
        playBpmBeep(increment);
        setBpm((b) => Math.max(20, Math.min(240, b + increment)));
      }, 100);
    }, 400);
  };

  const stopBpmChange = (e?: React.SyntheticEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (bpmTimeoutRef.current) clearTimeout(bpmTimeoutRef.current);
    if (bpmIntervalRef.current) clearInterval(bpmIntervalRef.current);
    bpmTimeoutRef.current = null;
    bpmIntervalRef.current = null;
  };

  useEffect(() => {
    setUseInteractiveMode(Boolean(getInteractiveExercise(sheet.category, sheet.title)));
    setInteractiveResetSignal((s) => s + 1);
    setInteractiveSeek(null);
  }, [sheet.id, sheet.category, sheet.title]);

  useEffect(() => {
    if (isInteractiveActive) {
      handleClearWaiting();
      return;
    }
    if (sheet.videoUrl) {
      if (videoRef.current && videoRef.current.readyState >= 3) {
        handleClearWaiting();
      } else {
        const timer = setTimeout(() => {
          if (videoRef.current && videoRef.current.readyState < 3) {
            setIsWaiting(true);
          }
        }, 800);
        return () => clearTimeout(timer);
      }
    } else {
      handleClearWaiting();
    }
  }, [sheet.id, sheet.videoUrl, activeVideoUrl, isInteractiveActive, handleClearWaiting]);

  // Safe video playback rate update with Time-Stretch & Pitch Preservation
  const applyPlaybackRate = useCallback(() => {
    if (videoRef.current) {
      const base = sheet.baseBpm || 60;
      const targetRate = Math.max(0.25, Math.min(3.0, bpm / base));
      try {
        if (Math.abs(videoRef.current.playbackRate - targetRate) > 0.005) {
          videoRef.current.playbackRate = targetRate;
        }
        // Enable Pitch Preservation (Time-Stretch with pitch lock)
        const v = videoRef.current as any;
        if (v.preservesPitch !== true) {
          v.preservesPitch = true;
          v.mozPreservesPitch = true;
          v.webkitPreservesPitch = true;
        }
      } catch (err) {
        console.warn("Error setting playbackRate or pitch preservation:", err);
      }
    }
  }, [bpm, sheet.baseBpm]);

  useEffect(() => {
    applyPlaybackRate();
  }, [applyPlaybackRate]);

  useEffect(() => {
    if (videoRef.current) {
      if (isPlaying) {
        applyPlaybackRate();
        const playPromise = videoRef.current.play();
        if (playPromise !== undefined) {
          playPromise.catch((error) => {
            if (error.name !== "AbortError")
              console.error("Video play error:", error);
          });
        }
      } else {
        videoRef.current.pause();
      }
    }
  }, [isPlaying, applyPlaybackRate]);

  useEffect(() => {
    const handleFullscreenChange = () => {
      const isFull = !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).mozFullScreenElement ||
        (document as any).msFullscreenElement
      );
      setIsFullscreen(isFull);
    };
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    document.addEventListener("mozfullscreenchange", handleFullscreenChange);
    document.addEventListener("MSFullscreenChange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
      document.removeEventListener("mozfullscreenchange", handleFullscreenChange);
      document.removeEventListener("MSFullscreenChange", handleFullscreenChange);
    };
  }, []);

  // Exit fullscreen automatically when rotating back to portrait
  useEffect(() => {
    if (!isLandscapeMobile && isFullscreen) {
      setIsFullscreen(false);
      const isFull = !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).mozFullScreenElement ||
        (document as any).msFullscreenElement
      );
      if (isFull) {
        if (document.exitFullscreen) {
          document.exitFullscreen().catch(() => { });
        } else if ((document as any).webkitExitFullscreen) {
          (document as any).webkitExitFullscreen();
        } else if ((document as any).mozCancelFullScreen) {
          (document as any).mozCancelFullScreen();
        } else if ((document as any).msExitFullscreen) {
          (document as any).msExitFullscreen();
        }
      }
    }
  }, [isLandscapeMobile, isFullscreen]);

  useEffect(() => {
    const handleResize = () => {
      const isPhone =
        window.innerWidth < 640 ||
        (/Mobi|Android/i.test(navigator.userAgent) && Math.max(window.innerWidth, window.innerHeight) < 900);
      const isPortrait =
        window.matchMedia("(orientation: portrait)").matches ||
        window.innerHeight > window.innerWidth;

      setIsPortraitMobile(isPhone && isPortrait);
      setIsLandscapeMobile(isPhone && !isPortrait);
      setIsDesktop(!isPhone);
    };

    handleResize();
    window.addEventListener("resize", handleResize);
    window.addEventListener("orientationchange", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("orientationchange", handleResize);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (progressIntervalRef.current) {
        clearInterval(progressIntervalRef.current);
      }
      if (waitingTimerRef.current) {
        clearTimeout(waitingTimerRef.current);
      }
      stopBpmChange();
    };
  }, []);

  const isInitialBpmRef = useRef(true);

  // Reset state when sheet changes
  useEffect(() => {
    setIsPlaying(false);
    setHasStartedPlaying(false);
    setProgress(0);
    setBpm(sheet.bpm || sheet.baseBpm || 60);
    isInitialBpmRef.current = true;
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
      videoRef.current.playbackRate = 1;
    }
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
    }
  }, [sheet.id]);

  // Persist BPM when user changes it
  useEffect(() => {
    if (isInitialBpmRef.current) {
      isInitialBpmRef.current = false;
      return;
    }
    if (bpm !== sheet.bpm) {
      const handler = setTimeout(() => {
        onUpdate({
          ...sheet,
          bpm,
        });
      }, 500);
      return () => clearTimeout(handler);
    }
  }, [bpm, sheet, onUpdate]);

  const togglePlay = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    // Desbloqueia Web Audio sincronamente no gesto do usuário (iOS Safari / Android)
    unlockAudioContext();
    if (isPlaying) {
      setIsPlaying(false);
      setShowControls(true);
      if (progressIntervalRef.current)
        clearInterval(progressIntervalRef.current);
    } else {
      setIsPlaying(true);
      if (!isInteractiveActive) {
        setShowControls(false);
      }
      if (!videoRef.current && !isInteractiveActive) {
        // Simulate playback progress for images
        progressIntervalRef.current = window.setInterval(() => {
          setProgress((p) => {
            if (p >= 100) {
              if (isLooping) return 0;
              setIsPlaying(false);
              clearInterval(progressIntervalRef.current!);
              onSessionComplete();
              return 100;
            }
            return p + 60 / 600;
          });
        }, 100);
      }
    }
  };

  const stopPlayback = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setIsPlaying(false);
    setProgress(0);
    if (isInteractiveActive) {
      setInteractiveResetSignal((s) => s + 1);
    }
    if (videoRef.current) {
      videoRef.current.currentTime = 0;
    }
    if (progressIntervalRef.current) clearInterval(progressIntervalRef.current);
  };

  const handleMarkStudied = () => {
    const isStudied = sheet.progress === 100;
    onUpdate({
      ...sheet,
      bpm: bpm,
      progress: isStudied ? 0 : 100,
      lastStudied: isStudied ? undefined : new Date().toISOString(),
    });
    if (!isStudied) {
      onSessionComplete();
    }
  };

  const handleVideoTimeUpdate = () => {
    if (videoRef.current && videoRef.current.duration) {
      setProgress(
        (videoRef.current.currentTime / videoRef.current.duration) * 100,
      );
    }
  };

  const handleVideoEnded = () => {
    if (isLooping && videoRef.current) {
      videoRef.current.currentTime = 0;
      const playPromise = videoRef.current.play();
      if (playPromise !== undefined) {
        playPromise.catch((error) => {
          if (error.name !== "AbortError")
            console.error("Video play error:", error);
        });
      }
    } else {
      setIsPlaying(false);
      onSessionComplete();
    }
  };

  useEffect(() => {
    if (isPlaying) {
      setHasStartedPlaying(true);
    }
  }, [isPlaying]);

  const handleScrub = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
    const newProgress = (x / rect.width) * 100;
    setProgress(newProgress);

    if (isInteractiveActive) {
      setInteractiveSeek({ value: newProgress, id: Date.now() });
    } else if (videoRef.current && videoRef.current.duration) {
      videoRef.current.currentTime =
        (newProgress / 100) * videoRef.current.duration;
      applyPlaybackRate();
    }
  };

  return (
    <div
      className={`relative flex flex-col overflow-hidden ${isFullscreen ? "fixed inset-0 z-50" : "h-full"} bg-white`}
    >


      {/* Sheet Viewer Area */}
      <div
        className="flex-1 relative min-h-0 flex justify-center cursor-pointer bg-white items-start overflow-auto w-full"
        onClick={(e) => {
          if (isWaiting) return; // Allow clicking if not waiting
          // Click on screen toggles Play / Pause
          togglePlay(e);
        }}
      >
        {/* Loading Overlay */}
        {isWaiting && (
          <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-white">
            <div className="w-16 h-16 border-[5px] border-orange-500/20 border-t-orange-500 rounded-full animate-spin shadow-[0_0_15px_rgba(249,115,22,0.8)]" />
            <p className="mt-6 text-orange-500 font-semibold uppercase tracking-[0.2em] text-sm animate-pulse drop-shadow-sm">
              Carregando
            </p>
          </div>
        )}

        {/* Start Overlay */}
        {sheet.videoUrl && !isInteractiveActive && !hasStartedPlaying && !isWaiting && (
          <div
            onClick={(e) => {
              e.stopPropagation();
              togglePlay(e);
            }}
            className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-6 bg-white cursor-pointer pointer-events-auto"
          >
            <button
              onClick={(e) => {
                e.stopPropagation();
                togglePlay(e);
              }}
              className="bg-slate-900/90 hover:bg-slate-900 px-6 py-4 rounded-full text-white font-medium shadow-xl border border-white/10 flex items-center gap-3 animate-pulse active:scale-95 transition-all cursor-pointer"
            >
              <Play className="w-6 h-6 text-orange-500 fill-current" />
              <span className="text-lg font-semibold">Toque na tela para começar</span>
            </button>
            <h2 className="text-2xl font-bold text-slate-800 tracking-tight drop-shadow-sm px-6 text-center">
              {displayTitle}{" "}
              <span className="block text-lg font-medium text-slate-600 mt-1">
                {sheet.category}
              </span>
            </h2>
          </div>
        )}

        {sheet.pdfUrl ? (
          <div className="absolute inset-0 z-10 bg-white">
            <iframe
              src={sheet.pdfUrl}
              title={sheet.title}
              className="w-full h-full border-0 bg-white"
            />
          </div>
        ) : isInteractiveActive && interactiveExercise ? (
          <InteractiveSheetPlayer
            exercise={interactiveExercise}
            isPlaying={isPlaying}
            bpm={bpm}
            isLooping={isLooping}
            resetSignal={interactiveResetSignal}
            seekPercent={interactiveSeek}
            onProgress={setProgress}
            onEnded={() => {
              setIsPlaying(false);
              onSessionComplete();
            }}
          />
        ) : sheet.videoUrl ? (
          <div
            className="absolute inset-0 overflow-auto flex flex-col items-center justify-center bg-white"
          >
            <div
              className={`w-full h-full flex flex-col justify-start sm:justify-center items-center p-2 sm:p-4 overflow-auto bg-white ${isExpanded
                  ? "pb-0 pt-0 bg-white"
                  : "pt-12 sm:pt-14 pb-28 sm:pb-32 landscape:pt-0 landscape:pb-0 bg-white"
                }`}
            >
              <video
                key={activeVideoUrl}
                ref={videoRef}
                src={activeVideoUrl}
                playsInline
                // @ts-ignore
                webkit-playsinline="true"
                // @ts-ignore
                x5-video-player-type="h5"
                // @ts-ignore
                x5-video-player-fullscreen="true"
                // @ts-ignore
                decoding="async"
                controlsList="nodownload no-overflow"
                disablePictureInPicture
                preload="auto"
                className={`max-w-full max-h-full object-contain transition-all duration-300 mx-auto bg-white ${isExpanded
                    ? "w-full h-full md:max-w-none md:h-[100dvh] md:max-h-[100dvh] md:mt-0 md:rounded-none md:shadow-none bg-white"
                    : "w-auto h-auto max-h-[calc(100vh-180px)] sm:max-h-[calc(100vh-200px)] md:aspect-video md:max-w-[1400px] md:max-h-[80vh] mt-2 sm:mt-4 md:rounded-none md:shadow-none bg-white"
                  } md:scale-100`}
                style={{
                  WebkitFilter: "grayscale(100%) contrast(108%) brightness(102%)",
                  filter: "grayscale(100%) contrast(108%) brightness(102%)",
                  WebkitTransform: (videoMode === "mobile" || isPortraitMobile || isLandscapeMobile) ? "scale(1.35) translateZ(0)" : "translateZ(0)",
                  transform: (videoMode === "mobile" || isPortraitMobile || isLandscapeMobile) ? "scale(1.35) translateZ(0)" : "translateZ(0)",
                  WebkitTransformOrigin: "center top",
                  transformOrigin: "center top",
                  willChange: "transform",
                  backfaceVisibility: "hidden",
                  WebkitBackfaceVisibility: "hidden",
                }}
                onPlay={() => {
                  handleClearWaiting();
                  applyPlaybackRate();
                }}
                onPlaying={() => {
                  handleClearWaiting();
                  applyPlaybackRate();
                }}
                onWaiting={handleWaitingEvent}
                onStalled={handleWaitingEvent}
                onCanPlay={() => {
                  handleClearWaiting();
                  applyPlaybackRate();
                }}
                onCanPlayThrough={() => {
                  handleClearWaiting();
                  applyPlaybackRate();
                }}
                onLoadedData={() => {
                  handleClearWaiting();
                  applyPlaybackRate();
                }}
                onLoadedMetadata={() => {
                  handleClearWaiting();
                  applyPlaybackRate();
                }}
                onSeeking={() => {
                  applyPlaybackRate();
                }}
                onSeeked={() => {
                  applyPlaybackRate();
                }}
                onTimeUpdate={handleVideoTimeUpdate}
                onEnded={handleVideoEnded}
                onError={(e) => {
                  console.error("Erro no vídeo:", e);
                  handleClearWaiting();
                }}
              />
            </div>
          </div>
        ) : (
          <img
            src={sheet.imageUrl}
            alt="Sheet Music"
            className="w-full h-full object-contain landscape:w-full landscape:h-auto md:landscape:w-auto md:landscape:h-[85vh] md:landscape:mt-8 mx-auto transition-transform duration-500 bg-white"
            style={{
              WebkitFilter: "grayscale(100%) contrast(108%) brightness(102%)",
              filter: "grayscale(100%) contrast(108%) brightness(102%)",
              mixBlendMode: "multiply",
              WebkitTransform: (videoMode === "mobile" || isPortraitMobile || isLandscapeMobile) ? "scale(1.35)" : "none",
              transform: (videoMode === "mobile" || isPortraitMobile || isLandscapeMobile) ? "scale(1.35)" : "none",
              WebkitTransformOrigin: "center top",
              transformOrigin: "center top",
            }}


            draggable={false}
          />
        )}

        {/* Visual Beat Indicator (simulating cursor on sheet) */}
        {isPlaying && !sheet.videoUrl && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 flex gap-2 z-20 bg-slate-900/80 px-3 py-1.5 rounded-full border border-slate-700 backdrop-blur-sm">
            <div className="w-2 h-2 rounded-full bg-orange-500 scale-125 shadow-[0_0_8px_rgba(249,115,22,0.8)]" />
          </div>
        )}
      </div>

      {/* PORTRAIT CONTROLS */}
      <AnimatePresence>
        {showControls && (
          <motion.div
            initial={{ opacity: 0, y: 100 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 100 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="landscape:hidden absolute bottom-0 left-0 right-0 z-20 pointer-events-none bg-slate-900/80 backdrop-blur-xl flex flex-col pb-[env(safe-area-inset-bottom,0px)] pt-1.5 sm:pt-3 border-t border-white/10 shadow-2xl shadow-orange-500/5"
          >
            {/* Title */}
            <div className="text-center pb-1 sm:pb-2 px-2 flex flex-col items-center justify-center relative pointer-events-auto">
              <h2 className="text-[10px] font-bold text-white drop-shadow-md truncate max-w-[90%]">
                {displayTitle}{" "}
                <span className="text-white font-normal ml-1">
                  • {sheet.category}
                </span>
              </h2>
              <div className="flex items-center gap-2 mt-1.5 flex-wrap justify-center">
                {!isInteractiveActive && (
                  <>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setVideoMode(videoMode === "desktop" ? "mobile" : "desktop");
                      }}
                      className="px-3 py-1 bg-white/10 text-white hover:bg-white/20 text-[10px] font-medium rounded-full flex items-center justify-center gap-1.5 transition-colors border border-white/10"
                    >
                      {videoMode === "desktop" ? (
                        <Smartphone className="w-3 h-3" />
                      ) : (
                        <Maximize className="w-3 h-3" />
                      )}
                      {videoMode === "desktop"
                        ? "Versão celular"
                        : "Versão computador"}
                    </button>
                    {videoMode === "desktop" && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsExpanded(!isExpanded);
                        }}
                        className={`px-3 py-1 text-white text-[10px] font-medium rounded-full flex items-center justify-center gap-1.5 transition-colors border ${isExpanded ? "bg-orange-600/80 hover:bg-orange-600 border-orange-500/50" : "bg-orange-500/80 hover:bg-orange-500 border-orange-500/50"}`}
                      >
                        <Maximize className="w-3 h-3" />
                        {isExpanded ? "Reduzir tela" : "Ampliar tela"}
                      </button>
                    )}
                  </>
                )}
                {renderOfflineDownloadButton()}
              </div>
              {offlineError && (
                <div className="mt-1 text-[10px] text-red-400 bg-red-500/10 px-2 py-0.5 rounded border border-red-500/20 text-center">
                  {offlineError}
                </div>
              )}
            </div>

            {/* Progress Bar */}
            {!sheet.textContent && !sheet.pdfUrl && (
              <div
                className="h-3 sm:h-2 bg-slate-800/80 backdrop-blur w-full relative group flex items-center cursor-pointer touch-none z-30 pointer-events-auto"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  handleScrub(e);
                }}
                onPointerMove={(e) => {
                  if (e.buttons === 1 || e.pressure > 0) handleScrub(e);
                }}
                onPointerUp={(e) =>
                  e.currentTarget.releasePointerCapture(e.pointerId)
                }
              >
                <div
                  className="absolute left-0 h-full bg-orange-500 pointer-events-none rounded-r-sm"
                  style={{ width: `${progress}%` }}
                />
                <div
                  className="absolute top-1/2 -ml-2 -mt-2 w-4 h-4 bg-white rounded-full opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity pointer-events-none shadow-[0_0_10px_rgba(249,115,22,0.8)]"
                  style={{ left: `${progress}%` }}
                />
              </div>
            )}

            {/* Controls Container */}
            <div className="flex flex-col sm:flex-row items-center justify-between px-2.5 py-1.5 sm:px-4 sm:py-2 max-w-screen-xl mx-auto w-full gap-1.5 sm:gap-2 pointer-events-auto bg-transparent border-0">
              {/* Mobile Row 1 (Home + BPM + Mark) / Desktop Left (Home + BPM) */}
              <div className="flex items-center justify-between sm:justify-start w-full sm:w-auto gap-2 sm:gap-5 shrink-0 z-10">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onBack();
                  }}
                  className="w-11 h-11 sm:w-auto sm:h-auto sm:p-2.5 flex items-center justify-center backdrop-blur-sm rounded-xl bg-slate-900/60 border border-white/10 text-slate-200 hover:text-white transition-colors shrink-0 active:scale-95"
                  title="Início"
                >
                  <Home className="w-6 h-6 sm:w-7 sm:h-7 drop-shadow-md" />
                </button>

                {sheet.bpm > 0 && (
                  <div className="flex items-center justify-between gap-2 sm:gap-3 backdrop-blur-sm rounded-lg sm:rounded-xl bg-slate-900/70 border border-white/15 px-2 sm:px-3.5 py-0.5 sm:py-1.5 shrink-0">
                    <button
                      onPointerDown={(e) => startBpmChange(-1, e)}
                      onPointerUp={(e) => stopBpmChange(e)}
                      onPointerLeave={(e) => stopBpmChange(e)}
                      onClick={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                      }}
                      className="w-7 h-7 sm:w-10 sm:h-10 flex items-center justify-center rounded-md sm:rounded-lg bg-white/10 hover:bg-white/20 text-slate-100 hover:text-white active:scale-95 transition-all font-bold text-lg sm:text-2xl leading-none drop-shadow-md select-none"
                    >
                      -
                    </button>
                    <div className="min-w-[66px] sm:min-w-[84px] text-center pointer-events-none drop-shadow-md">
                      <span className="text-xs sm:text-base font-bold text-white leading-none block whitespace-nowrap">
                        {bpm} BPM
                      </span>
                    </div>
                    <button
                      onPointerDown={(e) => startBpmChange(1, e)}
                      onPointerUp={(e) => stopBpmChange(e)}
                      onPointerLeave={(e) => stopBpmChange(e)}
                      onClick={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                      }}
                      className="w-7 h-7 sm:w-10 sm:h-10 flex items-center justify-center rounded-md sm:rounded-lg bg-white/10 hover:bg-white/20 text-slate-100 hover:text-white active:scale-95 transition-all font-bold text-lg sm:text-2xl leading-none drop-shadow-md select-none"
                    >
                      +
                    </button>
                  </div>
                )}

                {/* Mobile-only Mark Studied button on Row 1 */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleMarkStudied();
                  }}
                  className={`sm:hidden w-8 h-8 flex items-center justify-center rounded-lg transition-all border shrink-0 active:scale-95 ${sheet.progress === 100
                      ? "bg-orange-500/20 border-orange-500/40 text-orange-400 shadow-[0_0_12px_rgba(249,115,22,0.3)]"
                      : "bg-slate-900/60 border-white/10 text-slate-300 hover:bg-white/10 hover:text-white"
                    }`}
                  title={
                    sheet.progress === 100
                      ? "Desmarcar"
                      : "Marcar como estudado"
                  }
                >
                  <CheckCircle className="w-4 h-4 shrink-0" />
                </button>
              </div>

              {/* Mobile Row 2 / Desktop Center: Playback Controls */}
              {!sheet.textContent && !sheet.pdfUrl && (
                <div className="flex items-center justify-center gap-4 sm:gap-3 w-full sm:w-auto shrink-0 sm:mx-auto">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onPrevious?.();
                    }}
                    disabled={!hasPrevious}
                    className={`p-1.5 sm:p-3 rounded-lg sm:rounded-xl transition-colors active:scale-95 ${hasPrevious ? "text-slate-300 hover:text-white bg-white/5 sm:bg-transparent" : "text-slate-700 cursor-not-allowed"}`}
                  >
                    <SkipBack
                      className="w-4 h-4 sm:w-8 sm:h-8"
                      fill="currentColor"
                    />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      stopPlayback(e);
                    }}
                    className="p-1.5 sm:p-3 rounded-lg sm:rounded-xl text-slate-300 hover:text-white bg-white/5 sm:bg-transparent transition-colors active:scale-95"
                  >
                    <Square
                      className="w-4 h-4 sm:w-8 sm:h-8"
                      fill="currentColor"
                    />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      togglePlay(e);
                    }}
                    className="w-10 h-10 sm:w-16 sm:h-16 flex items-center justify-center bg-orange-500 text-white rounded-full shadow-[0_0_14px_rgba(249,115,22,0.45)] hover:scale-105 active:scale-95 transition-all shrink-0 mx-0.5 sm:mx-2"
                  >
                    {isPlaying ? (
                      <Pause
                        className="w-4 h-4 sm:w-8 sm:h-8"
                        fill="currentColor"
                      />
                    ) : (
                      <Play
                        className="w-4 h-4 sm:w-8 sm:h-8 ml-0.5"
                        fill="currentColor"
                      />
                    )}
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onNext?.();
                    }}
                    disabled={!hasNext}
                    className={`p-1.5 sm:p-3 rounded-lg sm:rounded-xl transition-colors active:scale-95 ${hasNext ? "text-slate-300 hover:text-white bg-white/5 sm:bg-transparent" : "text-slate-700 cursor-not-allowed"}`}
                  >
                    <SkipForward
                      className="w-4 h-4 sm:w-8 sm:h-8"
                      fill="currentColor"
                    />
                  </button>
                </div>
              )}

              {/* Desktop Right: Actions */}
              <div className="hidden sm:flex items-center shrink-0">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleMarkStudied();
                  }}
                  className={`flex items-center justify-center px-2 py-1.5 rounded-lg transition-all border ${sheet.progress === 100
                      ? "bg-orange-500/20 border-orange-500/40 text-orange-400 shadow-[0_0_12px_rgba(249,115,22,0.3)]"
                      : "bg-slate-950 border-white/10 text-slate-400 hover:bg-white/10 hover:text-slate-200"
                    }`}
                  title={
                    sheet.progress === 100
                      ? "Desmarcar"
                      : "Marcar como estudado"
                  }
                >
                  <CheckCircle className="w-4 h-4 shrink-0" />
                  <span className="ml-1.5 text-[10px] font-medium uppercase tracking-wider">
                    {sheet.progress === 100 ? "Desmarcar" : "Marcar"}
                  </span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* LANDSCAPE UNIFIED BOTTOM MENU */}
      <AnimatePresence>
        {showControls && (
          <motion.div
            initial={{ opacity: 0, y: 100 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 100 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="hidden landscape:flex absolute bottom-8 left-0 right-0 px-8 z-50 pointer-events-none justify-center"
          >
            <div className="flex flex-col pointer-events-auto bg-slate-900/80 backdrop-blur-xl rounded-2xl border border-white/10 w-full max-w-4xl shadow-2xl shadow-orange-500/5 relative overflow-hidden">
              {/* Desktop Progress Bar (Inside Menu) */}
              {!sheet.textContent && !sheet.pdfUrl && (
                <div
                  className="h-1.5 w-full bg-slate-800/80 relative flex items-center cursor-pointer touch-none group z-10"
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    handleScrub(e);
                  }}
                  onPointerMove={(e) => {
                    if (e.buttons === 1 || e.pressure > 0) handleScrub(e);
                  }}
                  onPointerUp={(e) =>
                    e.currentTarget.releasePointerCapture(e.pointerId)
                  }
                >
                  <div
                    className="absolute left-0 h-full bg-orange-500 pointer-events-none rounded-r-sm transition-all duration-100"
                    style={{ width: `${progress}%` }}
                  />
                  <div
                    className="absolute top-1/2 -ml-2 -mt-2 w-4 h-4 bg-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none shadow-[0_0_10px_rgba(249,115,22,0.8)]"
                    style={{ left: `${progress}%` }}
                  />
                </div>
              )}

              <div className="flex items-center justify-between p-2">
                {/* Left: Back & Title */}
                <div className="flex items-center gap-3 shrink-0">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onBack();
                    }}
                    className="p-3 pl-2.5 text-slate-400 hover:text-white transition-colors bg-slate-950 rounded-lg border border-white/5"
                    title="Início"
                  >
                    <Home className="w-6 h-6" />
                  </button>
                  <div className="flex flex-col">
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-bold text-slate-100 leading-tight">
                        {displayTitle}
                      </h2>
                    </div>
                    <span
                      className={`text-[10px] leading-tight ${sheet.textContent ? "text-indigo-400" : "text-orange-500"}`}
                    >
                      {sheet.category}
                    </span>
                    <div className="flex items-center gap-2 mt-1">
                      {!isInteractiveActive && (
                        <>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setVideoMode(
                                videoMode === "desktop" ? "mobile" : "desktop",
                              );
                            }}
                            className="px-2 py-0.5 bg-white/10 text-white hover:bg-white/20 text-[9px] font-medium rounded-full flex items-center gap-1 w-fit transition-colors border border-white/10"
                          >
                            {videoMode === "desktop" ? (
                              <Smartphone className="w-3 h-3" />
                            ) : (
                              <Maximize className="w-3 h-3" />
                            )}
                            {videoMode === "desktop" ? "Celular" : "Computador"}
                          </button>
                          {videoMode === "desktop" && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setIsExpanded(!isExpanded);
                              }}
                              className={`px-2 py-0.5 text-white text-[9px] font-medium rounded-full flex items-center gap-1 w-fit transition-colors border ${isExpanded ? "bg-orange-600/80 hover:bg-orange-600 border-orange-500/50" : "bg-orange-500/80 hover:bg-orange-500 border-orange-500/50"}`}
                            >
                              <Maximize className="w-3 h-3" />
                              {isExpanded ? "Reduzir" : "Ampliar"}
                            </button>
                          )}
                        </>
                      )}
                      {renderOfflineDownloadButton(true)}
                    </div>
                  </div>
                </div>

                {/* Right: Controls & Tools */}
                <div className="flex items-center gap-4 shrink-0">
                  {/* Playback Controls */}
                  {!sheet.textContent && !sheet.pdfUrl && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onPrevious?.();
                        }}
                        disabled={!hasPrevious}
                        className={`p-3 transition-colors ${hasPrevious ? "text-slate-400 hover:text-white" : "text-slate-700 cursor-not-allowed"}`}
                      >
                        <SkipBack className="w-7 h-7" fill="currentColor" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          stopPlayback(e);
                        }}
                        className="p-3 text-slate-400 hover:text-white transition-colors"
                        title="Parar"
                      >
                        <Square className="w-7 h-7" fill="currentColor" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          togglePlay(e);
                        }}
                        className="w-14 h-14 flex items-center justify-center bg-orange-500 text-white rounded-full shadow-[0_0_15px_rgba(249,115,22,0.5)] hover:scale-105 active:scale-95 transition-all shrink-0 mx-2"
                      >
                        {isPlaying ? (
                          <Pause className="w-7 h-7" fill="currentColor" />
                        ) : (
                          <Play className="w-7 h-7 ml-1" fill="currentColor" />
                        )}
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onNext?.();
                        }}
                        disabled={!hasNext}
                        className={`p-3 transition-colors ${hasNext ? "text-slate-400 hover:text-white" : "text-slate-700 cursor-not-allowed"}`}
                      >
                        <SkipForward className="w-7 h-7" fill="currentColor" />
                      </button>
                    </div>
                  )}

                  {!sheet.textContent && (
                    <div className="w-px h-6 bg-slate-700 mx-1"></div>
                  )}

                  {/* BPM & Tools */}
                  <div className="flex items-center gap-2 shrink-0">
                    {sheet.bpm > 0 && (
                      <div className="flex items-center gap-2.5 bg-slate-950 rounded-xl px-3 py-1 border border-white/10">
                        <button
                          onPointerDown={(e) => startBpmChange(-1, e)}
                          onPointerUp={(e) => stopBpmChange(e)}
                          onPointerLeave={(e) => stopBpmChange(e)}
                          onClick={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                          }}
                          className="w-10 h-9 flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white active:scale-95 transition-all font-bold text-2xl leading-none select-none"
                        >
                          -
                        </button>
                        <div className="min-w-[84px] text-center pointer-events-none">
                          <span className="text-sm sm:text-base font-bold text-white leading-none whitespace-nowrap">
                            {bpm} BPM
                          </span>
                        </div>
                        <button
                          onPointerDown={(e) => startBpmChange(1, e)}
                          onPointerUp={(e) => stopBpmChange(e)}
                          onPointerLeave={(e) => stopBpmChange(e)}
                          onClick={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                          }}
                          className="w-10 h-9 flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-slate-200 hover:text-white active:scale-95 transition-all font-bold text-2xl leading-none select-none"
                        >
                          +
                        </button>
                      </div>
                    )}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMarkStudied();
                      }}
                      className={`p-1.5 rounded-lg transition-all border ${sheet.progress === 100
                          ? "bg-orange-500/20 border-orange-500/40 text-orange-400 shadow-[0_0_12px_rgba(249,115,22,0.3)]"
                          : "bg-slate-950 border-white/5 text-slate-400 hover:bg-white/5 hover:text-slate-200"
                        }`}
                      title={
                        sheet.progress === 100
                          ? "Desmarcar"
                          : "Marcar como estudado"
                      }
                    >
                      <CheckCircle className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* PROGRESS BAR (Always at bottom when controls hidden) */}
      {!sheet.textContent && !sheet.pdfUrl && !showControls && (
        <div
          className="absolute bottom-0 left-0 right-0 z-50 h-2 bg-slate-800/80 backdrop-blur-sm flex items-center cursor-pointer touch-none group"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            handleScrub(e);
          }}
          onPointerMove={(e) => {
            if (e.buttons === 1 || e.pressure > 0) handleScrub(e);
          }}
          onPointerUp={(e) =>
            e.currentTarget.releasePointerCapture(e.pointerId)
          }
        >
          <div
            className="absolute left-0 h-full bg-orange-500 pointer-events-none rounded-r-sm"
            style={{ width: `${progress}%` }}
          />
          <div
            className="absolute top-1/2 -ml-2 -mt-2 w-4 h-4 bg-white rounded-full opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity pointer-events-none shadow-[0_0_10px_rgba(249,115,22,0.8)]"
            style={{ left: `${progress}%` }}
          />
        </div>
      )}
    </div>
  );
}
