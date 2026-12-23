import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Flame,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Trash2,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import {
  DEFAULT_ENDURANCE_GOALS,
  ENDURANCE_GOALS_STORAGE_KEY,
  type EnduranceGoal,
} from '../data/enduranceStudies';
import { playBpmStepBeep } from '../utils/acousticDrumSynth';
import { safeStorage } from '../utils/safeStorage';
import {
  fetchUserStudyState,
  saveUserStudyStatePatch,
} from '../utils/cloudSync';

function playGoalAchievedChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = ctx.currentTime + idx * 0.09;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  } catch {
    // Ignore audio errors
  }
}

export interface EnduranceGoalsPanelProps {
  selectedStudyNumber?: number;
  defaultGoals?: EnduranceGoal[];
  storageKey?: string;
  panelTitle?: string;
  onTriggerStudy?: (opts: {
    studyNumber?: number;
    targetBpm?: number;
    play: boolean;
  }) => void;
}

export default function EnduranceGoalsPanel({
  selectedStudyNumber,
  defaultGoals = DEFAULT_ENDURANCE_GOALS,
  storageKey = ENDURANCE_GOALS_STORAGE_KEY,
  panelTitle = 'Metas de Resistência Progressiva',
  onTriggerStudy,
}: EnduranceGoalsPanelProps = {}) {
  const [goals, setGoals] = useState<EnduranceGoal[]>(() => {
    try {
      const saved = safeStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Always ensure all fixed default goals exist in order with their standard titles
          const fixedDefaults = defaultGoals.map((def) => {
            const existing = parsed.find((g: EnduranceGoal) => g.id === def.id);
            if (!existing) return def;
            const resolvedDur = existing.durationSec ?? def.durationSec ?? 120;
            return {
              ...def,
              completed: Boolean(existing.completed),
              level: existing.level ?? def.level ?? 1,
              durationSec: resolvedDur,
              targetBpm: existing.targetBpm ?? def.targetBpm,
              target: existing.targetBpm
                ? `${existing.targetBpm} BPM • ${Math.round(resolvedDur / 60)} min`
                : def.target,
              savedElapsedSec: existing.savedElapsedSec ?? 0,
            };
          });
          const customOnes = parsed.filter(
            (g: EnduranceGoal) => !defaultGoals.some((d) => d.id === g.id)
          );
          return [...fixedDefaults, ...customOnes];
        }
      }
    } catch {
      // Fallback to default goals
    }
    return defaultGoals;
  });

  const [newTitle, setNewTitle] = useState('');
  const [newMinutes, setNewMinutes] = useState('2');
  const [newBpm, setNewBpm] = useState('90');

  // Active challenge timer state (synced with selectedStudyNumber)
  const [activeGoalId, setActiveGoalId] = useState<string | null>(() => {
    if (selectedStudyNumber !== undefined) {
      const matched = goals.find((g) => g.studyNumber === selectedStudyNumber);
      if (matched) return matched.id;
    }
    return goals[0]?.id ?? null;
  });
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [isChallengeRunning, setIsChallengeRunning] = useState<boolean>(false);
  const [levelUpBanner, setLevelUpBanner] = useState<string | null>(null);
  const prevStudyNumberRef = useRef<number | undefined>(selectedStudyNumber);

  // When user switches exercise (e.g. Resistência 01 -> 02), reset timer to 0 and wait for user to press Play
  useEffect(() => {
    if (
      selectedStudyNumber === undefined ||
      selectedStudyNumber === prevStudyNumberRef.current
    ) {
      return;
    }
    prevStudyNumberRef.current = selectedStudyNumber;
    const matched = goals.find((g) => g.studyNumber === selectedStudyNumber);
    if (!matched) return;

    setLevelUpBanner(null);
    setActiveGoalId(matched.id);
    setElapsedSec(0);
    setGoals((list) =>
      list.map((g) =>
        g.id === matched.id ? { ...g, savedElapsedSec: 0 } : g
      )
    );
    setIsChallengeRunning(false);
    onTriggerStudy?.({
      studyNumber: matched.studyNumber,
      targetBpm: matched.targetBpm,
      play: false,
    });
  }, [selectedStudyNumber, goals, onTriggerStudy]);

  const hasHydratedGoalsRef = useRef(false);
  const cloudField =
    storageKey === 'batera_samba_endurance_goals'
      ? 'samba_endurance_goals'
      : 'endurance_goals';

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetchUserStudyState();
        if (cancelled || !res?.state) {
          hasHydratedGoalsRef.current = true;
          return;
        }
        const cloudGoals = res.state[cloudField];
        if (Array.isArray(cloudGoals) && cloudGoals.length > 0) {
          const fixedDefaults = defaultGoals.map((def) => {
            const existing = (cloudGoals as EnduranceGoal[]).find((g) => g.id === def.id);
            if (!existing) return def;
            const resolvedDur = existing.durationSec ?? def.durationSec ?? 120;
            return {
              ...def,
              completed: Boolean(existing.completed),
              level: existing.level ?? def.level ?? 1,
              durationSec: resolvedDur,
              targetBpm: existing.targetBpm ?? def.targetBpm,
              target: existing.targetBpm
                ? `${existing.targetBpm} BPM • ${Math.round(resolvedDur / 60)} min`
                : def.target,
              savedElapsedSec: existing.savedElapsedSec ?? 0,
            };
          });
          const customOnes = (cloudGoals as EnduranceGoal[]).filter(
            (g) => !defaultGoals.some((d) => d.id === g.id)
          );
          const merged = [...fixedDefaults, ...customOnes];
          if (!cancelled) {
            setGoals(merged);
            safeStorage.setItem(storageKey, JSON.stringify(merged));
          }
        }
      } catch {
        // Offline / ignore
      } finally {
        hasHydratedGoalsRef.current = true;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cloudField, storageKey]);

  useEffect(() => {
    try {
      safeStorage.setItem(storageKey, JSON.stringify(goals));
      if (hasHydratedGoalsRef.current) {
        void saveUserStudyStatePatch({ [cloudField]: goals });
      }
    } catch {
      // Ignore storage errors
    }
  }, [goals, storageKey, cloudField]);

  const activeGoal = goals.find((g) => g.id === activeGoalId) || null;
  const targetSec = activeGoal?.durationSec || 120;

  useEffect(() => {
    if (!isChallengeRunning || !activeGoalId) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (next >= targetSec) {
          setIsChallengeRunning(false);
          const curGoal = goals.find((g) => g.id === activeGoalId);
          const curLevel = curGoal?.level ?? 1;
          const nextLevel = curLevel + 1;
          const stepBpm = curGoal?.bpmStep ?? 5;
          const curBpm = curGoal?.targetBpm ?? 90;
          const nextBpm = Math.min(220, curBpm + stepBpm);
          const mins = Math.round((curGoal?.durationSec ?? 120) / 60);

          setGoals((list) =>
            list.map((g) =>
              g.id === activeGoalId
                ? {
                    ...g,
                    completed: true,
                    level: nextLevel,
                    targetBpm: nextBpm,
                    target: `${nextBpm} BPM • ${mins} min`,
                    savedElapsedSec: 0,
                  }
                : g
            )
          );
          setLevelUpBanner(
            `${curGoal?.title || 'Meta'}: Nível ${curLevel} concluído! Subiu para Nível ${nextLevel} (${nextBpm} BPM)`
          );
          playGoalAchievedChime();
          onTriggerStudy?.({ play: false });
          return 0;
        }

        // Save progress on every tick so stopping/closing keeps exact spot
        setGoals((list) =>
          list.map((g) =>
            g.id === activeGoalId ? { ...g, savedElapsedSec: next } : g
          )
        );
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isChallengeRunning, activeGoalId, targetSec, goals, onTriggerStudy]);

  const completedCount = goals.filter((g) => g.completed).length;
  const pct = goals.length > 0 ? Math.round((completedCount / goals.length) * 100) : 0;

  const formatSec = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const toggleGoal = (id: string) => {
    setGoals((prev) =>
      prev.map((g) => (g.id === id ? { ...g, completed: !g.completed } : g))
    );
  };

  const handleStartChallenge = (goal: EnduranceGoal, e: React.MouseEvent) => {
    e.stopPropagation();
    setLevelUpBanner(null);

    if (activeGoalId === goal.id) {
      const nextRunning = !isChallengeRunning;
      setIsChallengeRunning(nextRunning);
      onTriggerStudy?.({
        studyNumber: goal.studyNumber,
        targetBpm: goal.targetBpm,
        play: nextRunning,
      });
      return;
    }

    // Resume from where the student stopped in this goal
    const resumedSec = goal.savedElapsedSec ?? 0;
    setActiveGoalId(goal.id);
    setElapsedSec(resumedSec);
    setIsChallengeRunning(true);
    onTriggerStudy?.({
      studyNumber: goal.studyNumber,
      targetBpm: goal.targetBpm,
      play: true,
    });
  };

  const handleResetActiveGoal = () => {
    if (!activeGoalId) return;
    setIsChallengeRunning(false);
    setElapsedSec(0);
    setGoals((list) =>
      list.map((g) => (g.id === activeGoalId ? { ...g, savedElapsedSec: 0 } : g))
    );
    onTriggerStudy?.({ play: false });
  };

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const mins = Math.max(1, Math.min(60, Number(newMinutes) || 2));
    const startBpm = Math.max(20, Math.min(220, Number(newBpm) || 90));
    setGoals((prev) => [
      ...prev,
      {
        id: `end-custom-${Date.now()}`,
        title: newTitle.trim(),
        target: `${startBpm} BPM • ${mins} min`,
        durationSec: mins * 60,
        targetBpm: startBpm,
        level: 1,
        bpmStep: 5,
        savedElapsedSec: 0,
        completed: false,
      },
    ]);
    setNewTitle('');
    setNewMinutes('2');
    setNewBpm('90');
  };

  const handleDeleteGoal = (id: string) => {
    if (activeGoalId === id) {
      setIsChallengeRunning(false);
      setActiveGoalId(null);
      setElapsedSec(0);
      onTriggerStudy?.({ play: false });
    }
    setGoals((prev) => prev.filter((g) => g.id !== id));
  };

  const challengePct = Math.min(100, Math.round((elapsedSec / targetSec) * 100));

  const adjustGoalBpm = (goal: EnduranceGoal, delta: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const cur = goal.targetBpm ?? 90;
    const nextBpm = Math.max(20, Math.min(220, cur + delta));
    const mins = Math.round((goal.durationSec ?? 120) / 60);
    setGoals((prev) =>
      prev.map((g) =>
        g.id === goal.id
          ? { ...g, targetBpm: nextBpm, target: `${nextBpm} BPM • ${mins} min` }
          : g
      )
    );
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        playBpmStepBeep(ctx, delta > 0);
      }
    } catch {
      // Ignore audio errors
    }
    if (activeGoalId === goal.id) {
      onTriggerStudy?.({
        studyNumber: goal.studyNumber,
        targetBpm: nextBpm,
        play: isChallengeRunning,
      });
    }
  };

  const adjustActiveGoalMinutes = (deltaMins: number) => {
    if (!activeGoal) return;
    const curMins = Math.max(1, Math.round((activeGoal.durationSec ?? 120) / 60));
    const nextMins = Math.max(1, Math.min(60, curMins + deltaMins));
    const nextDurationSec = nextMins * 60;
    setGoals((prev) =>
      prev.map((g) =>
        g.id === activeGoal.id
          ? {
              ...g,
              durationSec: nextDurationSec,
              target: `${g.targetBpm ?? 90} BPM • ${nextMins} min`,
              savedElapsedSec: Math.min(g.savedElapsedSec ?? 0, nextDurationSec),
            }
          : g
      )
    );
    setElapsedSec((prev) => Math.min(prev, nextDurationSec));
  };

  return (
    <div className="bg-zinc-900/90 border border-orange-500/30 rounded-2xl sm:rounded-3xl p-4 sm:p-6 shadow-lg space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-orange-500/15 border border-orange-500/40 flex items-center justify-center text-orange-400">
            <Flame size={18} />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-black text-white leading-tight">
              {panelTitle}
            </h3>
            <p className="text-xs text-zinc-400">
              Cada nível concluído sobe +5 BPM • Seu tempo fica salvo onde você parar
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-orange-500/15 border border-orange-500/30 text-orange-300 text-xs font-black tabular-nums">
          {completedCount}/{goals.length} ({pct}%)
        </span>
      </div>

      {/* Overall progress bar */}
      <div className="w-full h-2 bg-zinc-800 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-orange-500 to-amber-400 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      {/* Active Challenge Timer Banner (Mobile-first prominent controls) */}
      {activeGoal && (
        <div className="bg-zinc-950 border border-orange-500/40 rounded-2xl p-3.5 sm:p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2 min-w-0">
              <Timer size={18} className="text-orange-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-black text-white leading-snug">
                  {activeGoal.title}
                </p>
                <p className="text-[11px] font-bold text-amber-300 mt-0.5">
                  Nível {activeGoal.level ?? 1} • {activeGoal.targetBpm ?? 90} BPM
                </p>
              </div>
            </div>
            <span className="font-mono text-base sm:text-lg font-black text-orange-300 tabular-nums shrink-0">
              {formatSec(elapsedSec)} / {formatSec(targetSec)}
            </span>
          </div>

          <div className="w-full h-2.5 bg-zinc-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-orange-500 via-amber-400 to-emerald-400 transition-all duration-500"
              style={{ width: `${challengePct}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !isChallengeRunning;
                setIsChallengeRunning(next);
                onTriggerStudy?.({
                  studyNumber: activeGoal.studyNumber,
                  targetBpm: activeGoal.targetBpm,
                  play: next,
                });
              }}
              className={`flex-1 min-w-[160px] h-11 rounded-xl font-black text-sm flex items-center justify-center gap-2 transition-all active:scale-95 ${
                isChallengeRunning
                  ? 'bg-red-500 hover:bg-red-400 text-white shadow-[0_0_16px_rgba(239,68,68,0.35)]'
                  : 'bg-gradient-to-r from-orange-500 to-amber-400 hover:from-orange-400 hover:to-amber-300 text-black shadow-[0_0_16px_rgba(249,115,22,0.35)]'
              }`}
            >
              {isChallengeRunning ? <Pause size={16} /> : <Play size={16} fill="currentColor" />}
              {isChallengeRunning ? 'PAUSAR META' : elapsedSec > 0 ? 'RETOMAR META' : 'INICIAR META'}
            </button>
            <div
              className="h-11 px-2 rounded-xl bg-zinc-800/90 border border-zinc-700 flex items-center gap-1.5 shrink-0"
              title="Alterar tempo da meta (minutos)"
            >
              <button
                type="button"
                onClick={() => adjustActiveGoalMinutes(-1)}
                disabled={Math.round(targetSec / 60) <= 1}
                className="w-7 h-7 rounded-lg bg-zinc-900 hover:bg-zinc-700 disabled:opacity-40 text-zinc-200 flex items-center justify-center active:scale-95"
                aria-label="Diminuir 1 minuto da meta"
              >
                <Minus size={14} />
              </button>
              <span className="text-xs font-black text-amber-300 tabular-nums min-w-[42px] text-center">
                {Math.round(targetSec / 60)} min
              </span>
              <button
                type="button"
                onClick={() => adjustActiveGoalMinutes(1)}
                disabled={Math.round(targetSec / 60) >= 60}
                className="w-7 h-7 rounded-lg bg-zinc-900 hover:bg-zinc-700 disabled:opacity-40 text-zinc-200 flex items-center justify-center active:scale-95"
                aria-label="Aumentar 1 minuto da meta"
              >
                <Plus size={14} />
              </button>
            </div>
            <button
              type="button"
              onClick={handleResetActiveGoal}
              className="h-11 px-3.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-bold flex items-center gap-1.5 shrink-0 active:scale-95"
              title="Zerar tempo deste nível"
            >
              <RotateCcw size={14} />
              <span>Zerar</span>
            </button>
          </div>
        </div>
      )}

      {/* Level-up Achieved Banner */}
      {levelUpBanner && (
        <div className="bg-emerald-500/15 border border-emerald-500/40 rounded-2xl p-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-emerald-300 text-xs sm:text-sm font-black">
            <Trophy size={18} className="text-yellow-400 shrink-0" />
            <span>{levelUpBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setLevelUpBanner(null)}
            className="text-xs font-bold text-emerald-300 hover:text-white px-2 py-1"
          >
            OK
          </button>
        </div>
      )}

      {/* Goals list */}
      <div className="space-y-2">
        {goals.map((goal) => {
          const isThisActive = activeGoalId === goal.id;
          const savedSec = isThisActive ? elapsedSec : goal.savedElapsedSec ?? 0;
          const goalDur = goal.durationSec || 120;
          const hasPausedProgress = savedSec > 0 && savedSec < goalDur;

          return (
            <div
              key={goal.id}
              onClick={() => toggleGoal(goal.id)}
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 sm:p-3.5 rounded-2xl border cursor-pointer transition-all ${
                isThisActive
                  ? 'bg-orange-500/10 border-orange-500/50'
                  : goal.completed
                    ? 'bg-emerald-500/10 border-emerald-500/30'
                    : 'bg-zinc-950/70 border-zinc-800 hover:border-orange-500/40'
              }`}
            >
              {/* Top row: Checkbox + Full Title + Level badge */}
              <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
                <CheckCircle2
                  size={19}
                  className={`shrink-0 mt-0.5 sm:mt-0 ${
                    goal.completed ? 'text-emerald-400' : 'text-zinc-600'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start sm:items-center justify-between sm:justify-start gap-2">
                    <span className="text-xs sm:text-sm font-bold text-zinc-100 leading-snug">
                      {goal.title}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-black shrink-0">
                      <TrendingUp size={10} />
                      Nível {goal.level ?? 1}
                    </span>
                  </div>
                  {hasPausedProgress && (
                    <p className="text-[11px] text-orange-300 font-semibold mt-1 tabular-nums">
                      Parou em {formatSec(savedSec)} / {formatSec(goalDur)}
                    </p>
                  )}
                </div>
              </div>

              {/* Bottom row on mobile / Right side on desktop: BPM controls + duration + Train button */}
              <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-zinc-800/70 shrink-0">
                <div className="flex items-center gap-1.5">
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-xl px-1.5 py-1"
                  >
                    <button
                      type="button"
                      onClick={(e) => adjustGoalBpm(goal, -1, e)}
                      className="w-7 h-7 sm:w-6 sm:h-6 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 flex items-center justify-center active:scale-95"
                      aria-label="Diminuir BPM da meta"
                      title="Diminuir 1 BPM"
                    >
                      <Minus size={12} />
                    </button>
                    <span className="text-xs font-black text-orange-300 tabular-nums px-1.5 whitespace-nowrap">
                      {goal.targetBpm ?? 90} BPM
                    </span>
                    <button
                      type="button"
                      onClick={(e) => adjustGoalBpm(goal, 1, e)}
                      className="w-7 h-7 sm:w-6 sm:h-6 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 flex items-center justify-center active:scale-95"
                      aria-label="Aumentar BPM da meta"
                      title="Aumentar 1 BPM"
                    >
                      <Plus size={12} />
                    </button>
                  </div>
                  <span className="px-2 py-1 rounded-lg bg-zinc-800/80 text-zinc-300 text-[11px] font-bold whitespace-nowrap">
                    {Math.round(goalDur / 60)} min
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => handleStartChallenge(goal, e)}
                    className={`h-8 sm:h-8 px-3.5 rounded-xl text-xs font-black flex items-center gap-1.5 transition-colors active:scale-95 ${
                      isThisActive && isChallengeRunning
                        ? 'bg-red-500/20 border border-red-500/40 text-red-300'
                        : 'bg-orange-500 hover:bg-orange-400 text-black shadow-sm'
                    }`}
                  >
                    {isThisActive && isChallengeRunning ? (
                      <>
                        <Pause size={12} />
                        Pausar
                      </>
                    ) : (
                      <>
                        <Play size={12} fill="currentColor" />
                        {hasPausedProgress ? 'Retomar' : 'Treinar'}
                      </>
                    )}
                  </button>
                  {!goal.isDefault && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteGoal(goal.id);
                      }}
                      className="p-1.5 text-zinc-500 hover:text-red-400 transition-colors"
                      title="Excluir meta"
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add custom endurance goal */}
      <form onSubmit={handleAddGoal} className="flex flex-col sm:flex-row gap-2 pt-1">
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder="Nova meta (ex: Toque simples contínuo)..."
          className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs sm:text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-orange-500"
        />
        <div className="grid grid-cols-2 sm:flex gap-2">
          <input
            type="number"
            min={20}
            max={220}
            value={newBpm}
            onChange={(e) => setNewBpm(e.target.value)}
            placeholder="BPM"
            className="w-full sm:w-20 bg-zinc-950 border border-zinc-800 rounded-xl px-2.5 py-2 text-xs sm:text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-orange-500"
            title="BPM inicial"
          />
          <input
            type="number"
            min={1}
            max={60}
            value={newMinutes}
            onChange={(e) => setNewMinutes(e.target.value)}
            placeholder="Min"
            className="w-full sm:w-20 bg-zinc-950 border border-zinc-800 rounded-xl px-2.5 py-2 text-xs sm:text-sm text-white placeholder-zinc-500 focus:outline-none focus:ring-2 focus:ring-orange-500"
            title="Duração em minutos"
          />
        </div>
        <button
          type="submit"
          className="h-9 sm:h-auto px-4 rounded-xl bg-orange-500 hover:bg-orange-400 text-black font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors shrink-0"
        >
          <Plus size={15} />
          Adicionar
        </button>
      </form>
    </div>
  );
}
