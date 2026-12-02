import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Eye,
  Flame,
  Hand,
  Minus,
  Music,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Square,
  Trophy,
  Volume2,
  XCircle,
  Zap,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  RHYTHM_STREAK_OFFER,
  buildRhythmStreakCheckoutUrl,
} from '../../config/rhythmStreakOffer';
import { pickRandomStreakPattern } from '../../data/rhythmStreakPatterns';
import { useRhythmStreakAccess } from '../../hooks/useRhythmStreakAccess';
import {
  LocalStreakStats,
  fetchStreakLeaderboard,
  loadLocalStreakStats,
  saveStreakResult,
} from '../../services/rhythmStreakService';
import {
  StreakDifficulty,
  StreakLeaderboardEntry,
  StreakPattern,
  StreakRoundHistoryItem,
  StreakVisualMode,
} from '../../types/rhythmStreak';
import { rhythmStreakAudio } from '../../utils/rhythmStreakAudio';
import { RhythmPatternNotation } from '../rhythm-memory/RhythmPatternNotation';

type GamePhase = 'idle' | 'listen' | 'play' | 'evaluate' | 'gameover';

const DIFFICULTY_OPTIONS: {
  id: StreakDifficulty;
  label: string;
  desc: string;
  toleranceMs: number;
}[] = [
    { id: 'easy', label: 'Fácil', desc: 'Semínimas e colcheias', toleranceMs: 180 },
    { id: 'medium', label: 'Médio', desc: 'Colcheias e contratempos', toleranceMs: 150 },
    { id: 'hard', label: 'Avançado', desc: 'Semicolcheias e síncopes', toleranceMs: 125 },
  ];

function evaluateTapAccuracy(
  expectedBeats: number[],
  tapBeats: number[],
  bpm: number,
  toleranceMs: number,
): { isCorrect: boolean; avgErrorMs: number; points: number; reason?: string } {
  const secPerBeat = 60 / bpm;

  if (tapBeats.length < expectedBeats.length) {
    return {
      isCorrect: false,
      avgErrorMs: 0,
      points: 0,
      reason: `Faltaram batidas (${tapBeats.length}/${expectedBeats.length})`,
    };
  }

  if (tapBeats.length > expectedBeats.length) {
    return {
      isCorrect: false,
      avgErrorMs: 0,
      points: 0,
      reason: `Batidas extras (${tapBeats.length}/${expectedBeats.length})`,
    };
  }

  let totalErrMs = 0;
  for (let i = 0; i < expectedBeats.length; i++) {
    const errMs = Math.abs(tapBeats[i] - expectedBeats[i]) * secPerBeat * 1000;
    if (errMs > toleranceMs) {
      return {
        isCorrect: false,
        avgErrorMs: Math.round(errMs),
        points: 0,
        reason: `Fora do tempo no ${i + 1}º ataque (${Math.round(errMs)}ms)`,
      };
    }
    totalErrMs += errMs;
  }

  const avgErrorMs = Math.round(totalErrMs / expectedBeats.length);
  const precisionBonus = Math.max(0, Math.round(((toleranceMs - avgErrorMs) / toleranceMs) * 25));
  return {
    isCorrect: true,
    avgErrorMs,
    points: 30 + precisionBonus,
  };
}

export function RhythmStreakModule() {
  const { user, userData } = useAuth();
  const userId = user?.id || 'guest-local';
  const userName = userData?.nome || user?.email?.split('@')[0] || 'Estudante';

  const {
    hasAccess,
    isLoading: isAccessLoading,
    isChecking,
    refreshAccess,
  } = useRhythmStreakAccess();

  const [accessFeedback, setAccessFeedback] = useState<string | null>(null);
  const [difficulty, setDifficulty] = useState<StreakDifficulty>('easy');
  const [bpm, setBpm] = useState<number>(95);
  const [visualMode, setVisualMode] = useState<StreakVisualMode>('grid');

  const [phase, setPhase] = useState<GamePhase>('idle');
  const [currentPattern, setCurrentPattern] = useState<StreakPattern>(() =>
    pickRandomStreakPattern('easy'),
  );
  const [activeStepIndex, setActiveStepIndex] = useState<number>(-1);
  const [userTapSteps, setUserTapSteps] = useState<boolean[]>([]);
  const [lastRoundResult, setLastRoundResult] = useState<{
    isCorrect: boolean;
    points: number;
    avgErrorMs: number;
    reason?: string;
  } | null>(null);

  const [score, setScore] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [history, setHistory] = useState<StreakRoundHistoryItem[]>([]);
  const [localStats, setLocalStats] = useState<LocalStreakStats>(() =>
    loadLocalStreakStats(userId),
  );
  const [leaderboard, setLeaderboard] = useState<StreakLeaderboardEntry[]>([]);
  const [showLeaderboard, setShowLeaderboard] = useState<boolean>(false);

  // Refs para timing preciso sem atraso de re-render
  const isRunningRef = useRef<boolean>(false);
  const rafRef = useRef<number | null>(null);
  const timersRef = useRef<number[]>([]);
  const playBarStartCtxRef = useRef<number>(0);
  const userTapBeatsRef = useRef<number[]>([]);
  const scoreRef = useRef<number>(0);
  const streakRef = useRef<number>(0);
  const historyRef = useRef<StreakRoundHistoryItem[]>([]);
  const currentPatternRef = useRef<StreakPattern>(currentPattern);

  useEffect(() => {
    setLocalStats(loadLocalStreakStats(userId));
  }, [userId]);

  const clearScheduled = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      isRunningRef.current = false;
      clearScheduled();
    };
  }, [clearScheduled]);

  const finishGame = useCallback(
    async (finalScore: number, finalStreak: number) => {
      isRunningRef.current = false;
      clearScheduled();
      setPhase('gameover');
      const updated = await saveStreakResult({
        userId,
        userName,
        score: finalScore,
        streak: finalStreak,
      });
      setLocalStats(updated);
      const board = await fetchStreakLeaderboard();
      setLeaderboard(board);
    },
    [clearScheduled, userId, userName],
  );

  const startRound = useCallback(
    (pat: StreakPattern, activeBpm: number, activeDifficulty: StreakDifficulty) => {
      if (!isRunningRef.current) return;
      clearScheduled();

      currentPatternRef.current = pat;
      setCurrentPattern(pat);
      setLastRoundResult(null);
      setUserTapSteps(Array(pat.gridSteps.length).fill(false));
      userTapBeatsRef.current = [];

      const secPerBeat = 60 / activeBpm;
      const barDurationSec = 4 * secPerBeat;
      const now = rhythmStreakAudio.getCurrentTime();
      const listenStart = now + 0.08;
      const playStart = listenStart + barDurationSec;
      const evalStart = playStart + barDurationSec + 0.14; // 140ms margem para última batida

      playBarStartCtxRef.current = playStart;
      setPhase('listen');

      // Agendar cliques do metrônomo para Compasso 1 (Ouvir) e Compasso 2 (Tocar)
      for (let b = 0; b < 4; b++) {
        rhythmStreakAudio.scheduleMetronomeClick(listenStart + b * secPerBeat, b === 0);
        rhythmStreakAudio.scheduleMetronomeClick(playStart + b * secPerBeat, b === 0);
      }

      // Agendar golpes do padrão na fase Ouvir
      pat.hitBeats.forEach((beatPos) => {
        rhythmStreakAudio.scheduleReferenceHit(listenStart + beatPos * secPerBeat);
      });

      // Transição exata para fase Tocar
      const toPlayMs = Math.max(0, (playStart - now) * 1000);
      timersRef.current.push(
        window.setTimeout(() => {
          if (!isRunningRef.current) return;
          setPhase('play');
        }, toPlayMs),
      );

      // Loop visual suave percorrendo os passos da grade
      const stepsCount = pat.gridSteps.length;
      const updateVisualCursor = () => {
        if (!isRunningRef.current) return;
        const t = rhythmStreakAudio.getCurrentTime();
        if (t < playStart) {
          const beatInBar = (t - listenStart) / secPerBeat;
          if (beatInBar >= 0 && beatInBar < 4) {
            setActiveStepIndex(Math.floor((beatInBar / 4) * stepsCount));
          } else {
            setActiveStepIndex(-1);
          }
          rafRef.current = requestAnimationFrame(updateVisualCursor);
        } else if (t < evalStart) {
          const beatInBar = (t - playStart) / secPerBeat;
          if (beatInBar >= 0 && beatInBar < 4) {
            setActiveStepIndex(Math.floor((beatInBar / 4) * stepsCount));
          }
          rafRef.current = requestAnimationFrame(updateVisualCursor);
        } else {
          setActiveStepIndex(-1);
        }
      };
      rafRef.current = requestAnimationFrame(updateVisualCursor);

      // Avaliação ao final do compasso de toque
      const toEvalMs = Math.max(0, (evalStart - now) * 1000);
      timersRef.current.push(
        window.setTimeout(() => {
          if (!isRunningRef.current) return;
          setPhase('evaluate');
          setActiveStepIndex(-1);

          const diffMeta =
            DIFFICULTY_OPTIONS.find((d) => d.id === activeDifficulty) || DIFFICULTY_OPTIONS[0];
          const res = evaluateTapAccuracy(
            pat.hitBeats,
            userTapBeatsRef.current,
            activeBpm,
            diffMeta.toleranceMs,
          );

          setLastRoundResult(res);
          rhythmStreakAudio.playRoundResult(res.isCorrect);

          const item: StreakRoundHistoryItem = {
            roundNumber: historyRef.current.length + 1,
            pattern: pat,
            isCorrect: res.isCorrect,
            pointsEarned: res.points,
            avgErrorMs: res.avgErrorMs,
            reason: res.reason,
          };

          const nextHistory = [...historyRef.current, item];
          historyRef.current = nextHistory;
          setHistory(nextHistory);

          if (res.isCorrect) {
            const nextScore = scoreRef.current + res.points;
            const nextStreak = streakRef.current + 1;
            scoreRef.current = nextScore;
            streakRef.current = nextStreak;
            setScore(nextScore);
            setStreak(nextStreak);

            // Mostra a partitura verde por 1.5s e engata próximo compasso
            timersRef.current.push(
              window.setTimeout(() => {
                if (!isRunningRef.current) return;
                const nextPat = pickRandomStreakPattern(activeDifficulty, pat.id);
                startRound(nextPat, activeBpm, activeDifficulty);
              }, 1500),
            );
          } else {
            // Errou: mostra partitura vermelha por 1.4s e encerra o streak
            timersRef.current.push(
              window.setTimeout(() => {
                finishGame(scoreRef.current, streakRef.current);
              }, 1400),
            );
          }
        }, toEvalMs),
      );
    },
    [clearScheduled, finishGame],
  );

  const handleStartGame = () => {
    rhythmStreakAudio.unlock();
    isRunningRef.current = true;
    scoreRef.current = 0;
    streakRef.current = 0;
    historyRef.current = [];
    setScore(0);
    setStreak(0);
    setHistory([]);
    setShowLeaderboard(false);

    const firstPat = pickRandomStreakPattern(difficulty);
    startRound(firstPat, bpm, difficulty);
  };

  const handleStopGame = () => {
    isRunningRef.current = false;
    clearScheduled();
    setActiveStepIndex(-1);
    setPhase('idle');
  };

  const handleUserTap = useCallback(() => {
    if (!isRunningRef.current || phase !== 'play') return;
    const now = rhythmStreakAudio.getCurrentTime();
    const secPerBeat = 60 / bpm;
    const beatPos = (now - playBarStartCtxRef.current) / secPerBeat;

    // Aceita pequenas antecipações no início do compasso (-0.25) e final (+4.2)
    if (beatPos < -0.25 || beatPos > 4.25) return;

    rhythmStreakAudio.playUserTap();
    userTapBeatsRef.current.push(beatPos);

    const stepsCount = currentPatternRef.current.gridSteps.length;
    const stepIdx = Math.max(
      0,
      Math.min(stepsCount - 1, Math.round((beatPos / 4) * stepsCount)),
    );
    setUserTapSteps((prev) => {
      const next = [...prev];
      next[stepIdx] = true;
      return next;
    });
  }, [phase, bpm]);

  // Suporte à barra de espaço no computador
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && phase === 'play') {
        e.preventDefault();
        if (!e.repeat) handleUserTap();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, handleUserTap]);

  if (isAccessLoading) {
    return (
      <div className="p-8 text-center text-slate-400 text-sm">
        Carregando Desafio Rítmico...
      </div>
    );
  }

  // TELA BLOQUEADA / PROPAGANDA DE UPGRADE (ALTA CONVERSÃO)
  if (!hasAccess) {
    const checkoutUrl = buildRhythmStreakCheckoutUrl(user?.email);

    return (
      <div className="p-4 max-w-screen-md mx-auto w-full mt-2 pb-28">
        <div className="bg-gradient-to-br from-slate-900 via-slate-900/95 to-emerald-950/40 backdrop-blur-xl border border-emerald-500/40 rounded-3xl p-5 sm:p-8 shadow-2xl shadow-emerald-950/30 space-y-6 relative overflow-hidden">
          <div className="absolute -top-20 -right-20 w-56 h-56 bg-emerald-500/15 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-20 -left-20 w-56 h-56 bg-orange-500/10 rounded-full blur-3xl pointer-events-none" />

          {/* Hero */}
          <div className="text-center relative z-10">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 flex items-center justify-center text-white shadow-xl shadow-emerald-500/35 mb-3 animate-pulse">
              <Hand className="w-8 h-8" />
            </div>

            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest px-3.5 py-1 rounded-full bg-gradient-to-r from-orange-500/20 to-amber-500/20 text-amber-300 border border-amber-400/40">
              <Flame className="w-3.5 h-3.5 text-orange-400" />
              {RHYTHM_STREAK_OFFER.badge}
            </span>

            <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-white mt-3 leading-tight">
              {RHYTHM_STREAK_OFFER.headline}
            </h1>

            <p className="text-sm sm:text-base text-slate-300 max-w-lg mx-auto mt-2.5 leading-relaxed">
              {RHYTHM_STREAK_OFFER.subheadline}
            </p>

            <div className="mt-4 inline-block bg-gradient-to-r from-amber-500/20 via-orange-500/15 to-emerald-500/20 border border-amber-400/45 rounded-2xl px-4 py-2.5 shadow-lg shadow-amber-950/20">
              <p className="text-xs sm:text-sm font-extrabold text-amber-200 leading-snug">
                {RHYTHM_STREAK_OFFER.gameHighlight}
              </p>
            </div>
          </div>

          {/* Mini Prévia Visual de Como Funciona (Gatilho de Curiosidade) */}
          <div className="bg-slate-950/80 border border-white/10 rounded-2xl p-4 relative z-10 space-y-3">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider">
              <span className="text-emerald-300 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5" />
                Veja como funciona em 3 segundos
              </span>
              <span className="text-amber-300">Streak: 7x 🔥</span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="bg-white/5 border border-white/10 rounded-xl p-2.5">
                <p className="text-[10px] font-bold uppercase text-blue-300">1. Ouça</p>
                <p className="text-xs font-extrabold text-white mt-1 tracking-widest">✕ · ✕ ✕</p>
                <p className="text-[10px] text-slate-400 mt-0.5">Metrônomo guia</p>
              </div>
              <div className="bg-emerald-500/15 border border-emerald-400/40 rounded-xl p-2.5">
                <p className="text-[10px] font-bold uppercase text-emerald-300">2. Toque</p>
                <Hand className="w-4 h-4 text-emerald-300 mx-auto mt-1" />
                <p className="text-[10px] text-slate-200 mt-0.5">No pulso exato</p>
              </div>
              <div className="bg-emerald-500/10 border border-emerald-500/50 rounded-xl p-2.5">
                <p className="text-[10px] font-bold uppercase text-emerald-400">3. Acerte!</p>
                <p className="text-xs font-extrabold text-emerald-300 mt-1">+52 pts</p>
                <p className="text-[10px] text-slate-300 mt-0.5">Erro: 14ms</p>
              </div>
            </div>

            <p className="text-xs font-semibold text-center text-amber-200">
              “{RHYTHM_STREAK_OFFER.challengeHook}”
            </p>
          </div>

          {/* Antes vs Depois (Gatilho de Transformação) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 relative z-10">
            <div className="bg-rose-500/10 border border-rose-500/25 rounded-2xl p-4 space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-rose-300 flex items-center gap-1.5">
                <XCircle className="w-4 h-4" />
                Sem treino de pulso
              </p>
              {RHYTHM_STREAK_OFFER.beforeAfter.before.map((txt) => (
                <p key={txt} className="text-xs text-slate-300 leading-relaxed flex items-start gap-2">
                  <span className="text-rose-400 font-bold">•</span>
                  <span>{txt}</span>
                </p>
              ))}
            </div>

            <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4 space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" />
                Com o Desafio Streak
              </p>
              {RHYTHM_STREAK_OFFER.beforeAfter.after.map((txt) => (
                <p key={txt} className="text-xs text-slate-100 leading-relaxed flex items-start gap-2">
                  <span className="text-emerald-400 font-bold">✓</span>
                  <span>{txt}</span>
                </p>
              ))}
            </div>
          </div>

          {/* O que está incluído */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 relative z-10">
            {RHYTHM_STREAK_OFFER.whatItIncludes.map((inc) => (
              <div
                key={inc.label}
                className="bg-white/5 border border-white/10 rounded-2xl p-3.5"
              >
                <div className="flex items-center gap-2 mb-1">
                  <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                  <p className="text-sm font-bold text-white">{inc.label}</p>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{inc.detail}</p>
              </div>
            ))}
          </div>

          {/* CTA de Compra + Garantia de Liberação Imediata */}
          <div className="flex flex-col gap-3 pt-1 relative z-10">
            {checkoutUrl ? (
              <a
                href={checkoutUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-500 to-emerald-400 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-extrabold text-base text-center shadow-xl shadow-emerald-500/30 transition-all active:scale-[0.99]"
              >
                QUERO DESBLOQUEAR O DESAFIO STREAK →
              </a>
            ) : (
              <div className="p-3.5 rounded-2xl bg-amber-500/15 border border-amber-500/35 text-center text-xs sm:text-sm text-amber-200">
                Oferta pronta para vender — configure{' '}
                <code className="text-orange-300 font-bold">VITE_SYNCPAY_STREAK_CHECKOUT_URL</code>{' '}
                com o link da SyncPay para ativar o botão.
              </div>
            )}

            <p className="text-[11px] text-center text-slate-400">
              ⚡ Pagamento único • Sem mensalidade • Liberação automática no seu app
            </p>

            <button
              type="button"
              disabled={isChecking}
              onClick={async () => {
                setAccessFeedback(null);
                const ok = await refreshAccess();
                if (!ok) {
                  setAccessFeedback(
                    'Liberação ainda não identificada para esta conta. Aguarde alguns segundos após o pagamento e tente novamente.',
                  );
                }
              }}
              className="w-full py-3 px-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-semibold text-sm transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 text-emerald-400 ${isChecking ? 'animate-spin' : ''}`} />
              {isChecking ? 'Verificando liberação...' : 'Já comprei — Liberar meu acesso agora'}
            </button>

            {accessFeedback && (
              <p className="text-xs text-amber-300 text-center">{accessFeedback}</p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // TELA DE FIM DE SEQUÊNCIA (RESUMO + COMPASSOS VERDES/VERMELHOS + RANKING)
  if (phase === 'gameover') {
    return (
      <div className="p-4 max-w-screen-md mx-auto w-full pb-28">
        <div className="bg-slate-900/85 backdrop-blur-xl border border-white/10 rounded-3xl p-5 sm:p-6 shadow-2xl space-y-5">
          <div className="text-center">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-orange-500/15 text-orange-300 border border-orange-500/30">
              <Flame className="w-3.5 h-3.5" />
              Streak Encerrado
            </span>

            <div className="grid grid-cols-2 gap-3 mt-4 max-w-sm mx-auto">
              <div className="bg-white/5 border border-white/10 rounded-2xl p-3">
                <p className="text-xs text-slate-400">Pontuação</p>
                <p className="text-3xl font-bold text-orange-400">{score}</p>
              </div>
              <div className="bg-white/5 border border-white/10 rounded-2xl p-3">
                <p className="text-xs text-slate-400">Compassos seguidos</p>
                <p className="text-3xl font-bold text-emerald-400">{streak}</p>
              </div>
            </div>

            <p className="text-xs text-slate-400 mt-3">
              Seu recorde: <strong className="text-amber-300">{localStats.bestScore} pts</strong> •{' '}
              <strong className="text-emerald-300">{localStats.bestStreak} seguidos</strong>
            </p>

            <button
              type="button"
              onClick={() => setShowLeaderboard((v) => !v)}
              className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-200 text-xs font-bold cursor-pointer"
            >
              <Trophy className="w-4 h-4 text-amber-400" />
              {showLeaderboard ? 'Ver Compassos' : 'Ranking (Melhores Pontuações)'}
            </button>
          </div>

          {showLeaderboard ? (
            <div className="space-y-2">
              {leaderboard.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6 bg-white/5 rounded-2xl">
                  Ranking global disponível quando conectado ao Supabase em produção.
                </p>
              ) : (
                leaderboard.map((entry, idx) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between bg-white/5 border border-white/10 rounded-2xl px-4 py-2.5 text-sm"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-amber-400 w-6">#{idx + 1}</span>
                      <span className="font-semibold text-white">{entry.userName}</span>
                    </div>
                    <div className="text-xs font-bold text-slate-200">
                      <span className="text-orange-400">{entry.bestScore} pts</span> •{' '}
                      <span className="text-emerald-400">{entry.bestStreak}x</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
              {history.map((item) => (
                <div
                  key={item.roundNumber}
                  className={`rounded-2xl p-3 border ${item.isCorrect
                    ? 'bg-emerald-500/10 border-emerald-500/40'
                    : 'bg-rose-500/10 border-rose-500/40'
                    }`}
                >
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-bold text-white flex items-center gap-1.5">
                      {item.isCorrect ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <XCircle className="w-4 h-4 text-rose-400" />
                      )}
                      Compasso {item.roundNumber}
                    </span>
                    <span
                      className={`font-semibold ${item.isCorrect ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                    >
                      {item.isCorrect
                        ? `+${item.pointsEarned} pts (${item.avgErrorMs}ms)`
                        : item.reason || 'Errou'}
                    </span>
                  </div>
                  <RhythmPatternNotation
                    measures={[item.pattern.measure]}
                    timeSignature={[4, 4]}
                    compact
                  />
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={handleStartGame}
              className="flex-1 py-3.5 px-5 rounded-2xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-white font-bold text-sm cursor-pointer flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              Jogar Novamente
            </button>
            <button
              type="button"
              onClick={() => setPhase('idle')}
              className="py-3.5 px-5 rounded-2xl bg-white/10 hover:bg-white/15 text-slate-200 font-semibold text-sm cursor-pointer"
            >
              Configurar
            </button>
          </div>
        </div>
      </div>
    );
  }

  // TELA PRINCIPAL (CONFIGURAÇÃO + JOGO AO VIVO)
  const stepsCount = currentPattern.gridSteps.length;
  const subPerBeat = stepsCount / 4; // 2 (colcheias) ou 4 (semicolcheias)

  return (
    <div className="p-4 max-w-screen-md mx-auto w-full relative z-10 pb-28">
      {/* Cabeçalho */}
      <header className="mt-4 mb-4 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold font-display tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-emerald-300 to-teal-200">
            DESAFIO STREAK
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Ouça. Sinta o Pulso. Toque.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-slate-900/80 border border-white/10 rounded-full px-3.5 py-1.5 text-xs font-bold text-white">
          <Award className="w-4 h-4 text-amber-400" />
          <span>Recorde: {localStats.bestStreak}x</span>
        </div>
      </header>

      {/* Controles de Configuração (quando idle) */}
      {phase === 'idle' && (
        <div className="space-y-4 mb-5">
          {/* Nível */}
          <div className="bg-slate-900/75 border border-white/10 rounded-2xl p-4 space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Nível de Subdivisão
            </p>
            <div className="grid grid-cols-3 gap-2">
              {DIFFICULTY_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setDifficulty(opt.id);
                    setCurrentPattern(pickRandomStreakPattern(opt.id));
                  }}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${difficulty === opt.id
                    ? 'bg-emerald-500/20 border-emerald-400 text-white'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                    }`}
                >
                  <p className="text-sm font-bold">{opt.label}</p>
                  <p className="text-[11px] text-slate-400 leading-tight mt-0.5">{opt.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* BPM e Visualização */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-slate-900/75 border border-white/10 rounded-2xl p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Andamento
                </p>
                <p className="text-lg font-bold text-white">{bpm} BPM</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBpm((b) => Math.max(60, b - 5))}
                  className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center text-white cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setBpm((b) => Math.min(140, b + 5))}
                  className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/15 flex items-center justify-center text-white cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="bg-slate-900/75 border border-white/10 rounded-2xl p-4 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Visualização
                </p>
                <p className="text-sm font-bold text-white">
                  {visualMode === 'grid' ? 'Grade (1 + 2 + 3 + 4 +)' : 'Partitura Real'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVisualMode((v) => (v === 'grid' ? 'notation' : 'grid'))}
                className="px-3 py-2 rounded-xl bg-blue-500/20 border border-blue-400/40 text-blue-200 text-xs font-bold cursor-pointer flex items-center gap-1.5"
              >
                {visualMode === 'grid' ? <Music className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                Trocar
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handleStartGame}
            className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-white font-bold text-base shadow-lg shadow-emerald-500/25 transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <Play className="w-5 h-5 fill-current" />
            INICIAR DESAFIO STREAK
          </button>
        </div>
      )}

      {/* ÁREA DE JOGO AO VIVO */}
      {phase !== 'idle' && (
        <div className="space-y-4">
          {/* Placar Streak + Pontos */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-3 flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-slate-400">Streak</span>
              <span className="text-2xl font-bold text-emerald-400 flex items-center gap-1">
                <Flame className="w-5 h-5 text-orange-400" />
                {streak}
              </span>
            </div>
            <div className="bg-slate-900/80 border border-white/10 rounded-2xl p-3 flex items-center justify-between">
              <span className="text-xs font-bold uppercase text-slate-400">Pontos</span>
              <span className="text-2xl font-bold text-orange-400">{score}</span>
            </div>
          </div>

          {/* Visor da Grade ou Partitura (com borda verde/vermelha na avaliação) */}
          <div
            className={`rounded-3xl p-4 border-2 transition-colors bg-slate-900/85 ${phase === 'evaluate' && lastRoundResult
              ? lastRoundResult.isCorrect
                ? 'border-emerald-500 shadow-lg shadow-emerald-500/20'
                : 'border-rose-500 shadow-lg shadow-rose-500/20'
              : 'border-white/10'
              }`}
          >
            <div className="flex items-center justify-between text-xs text-slate-400 mb-3">
              <span>4/4 • {bpm} BPM</span>
              <span className="font-bold uppercase tracking-wider text-orange-300">
                {phase === 'listen' && '1. Escute o ritmo...'}
                {phase === 'play' && '2. Sua vez! Toque agora!'}
                {phase === 'evaluate' &&
                  (lastRoundResult?.isCorrect
                    ? `Correto! +${lastRoundResult.points} pts`
                    : lastRoundResult?.reason || 'Errou!')}
              </span>
            </div>

            {/* Na avaliação, sempre revela a partitura real VexFlow! */}
            {phase === 'evaluate' || visualMode === 'notation' ? (
              <RhythmPatternNotation
                measures={[currentPattern.measure]}
                timeSignature={[4, 4]}
              />
            ) : (
              <div className="space-y-2">
                {/* Rótulos dos 4 tempos */}
                <div className="grid grid-cols-4 gap-1.5 text-center text-xs font-bold text-slate-300">
                  {[1, 2, 3, 4].map((beat) => (
                    <div key={beat} className="flex justify-between px-2">
                      <span>{beat}</span>
                      <span className="text-slate-500">+</span>
                    </div>
                  ))}
                </div>

                {/* Grade de quadradinhos estilo rhythmapp.de */}
                <div
                  className="grid gap-1 sm:gap-1.5"
                  style={{ gridTemplateColumns: `repeat(${stepsCount}, minmax(0, 1fr))` }}
                >
                  {currentPattern.gridSteps.map((hasHit, idx) => {
                    const isActive = idx === activeStepIndex;
                    const isBeatStart = idx % subPerBeat === 0;
                    const tapped = userTapSteps[idx];

                    return (
                      <div
                        key={idx}
                        className={`h-14 sm:h-16 rounded-xl border flex items-center justify-center font-extrabold text-lg transition-all ${isActive
                          ? 'bg-blue-500/30 border-blue-400 scale-[1.04]'
                          : isBeatStart
                            ? 'bg-white/10 border-white/20'
                            : 'bg-white/5 border-white/10'
                          }`}
                      >
                        {phase === 'listen' && hasHit && (
                          <span className="text-white">✕</span>
                        )}
                        {phase === 'play' && tapped && (
                          <span className="text-emerald-400">●</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Botão Grande de Toque (latência zero via onPointerDown) */}
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              handleUserTap();
            }}
            disabled={phase !== 'play'}
            className={`w-full h-36 sm:h-40 rounded-3xl border-2 flex flex-col items-center justify-center gap-2 transition-all select-none touch-manipulation ${phase === 'play'
              ? 'bg-gradient-to-br from-emerald-500/25 to-teal-500/15 border-emerald-400 text-white active:scale-[0.98] cursor-pointer shadow-xl shadow-emerald-500/20'
              : 'bg-slate-900/60 border-white/10 text-slate-400 cursor-default'
              }`}
          >
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <Volume2 className="w-4 h-4 text-orange-400" />
              {phase === 'listen' && 'Ouvindo padrão...'}
              {phase === 'play' && 'Toque aqui no ritmo! (ou Espaço)'}
              {phase === 'evaluate' && 'Avaliando...'}
            </div>
            <Hand
              className={`w-11 h-11 ${phase === 'play' ? 'text-emerald-300 animate-pulse' : 'text-slate-500'
                }`}
            />
          </button>

          <button
            type="button"
            onClick={handleStopGame}
            className="w-full py-3 rounded-2xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/35 text-rose-200 font-bold text-sm cursor-pointer flex items-center justify-center gap-2"
          >
            <Square className="w-4 h-4 fill-current" />
            Parar Desafio
          </button>
        </div>
      )}
    </div>
  );
}
