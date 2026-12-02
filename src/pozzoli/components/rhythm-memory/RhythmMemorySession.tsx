import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Minus,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
  Volume2,
  XCircle,
  Zap,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { RhythmMeasure } from '../../data/interactiveExercises';
import {
  RHYTHM_ACHIEVEMENTS_CATALOG,
  RHYTHM_PATTERNS,
  RHYTHM_STAGES,
} from '../../data/rhythmPatterns';
import {
  ExerciseFormatId,
  RhythmMemoryStageId,
  RhythmPattern,
} from '../../types/rhythmMemory';
import { RhythmPatternNotation } from './RhythmPatternNotation';
import { rhythmMemoryAudio } from '../../utils/rhythmMemoryAudio';

interface RhythmMemorySessionProps {
  stage: RhythmMemoryStageId;
  format: ExerciseFormatId;
  patterns: RhythmPattern[];
  isReviewMode?: boolean;
  onRecordAttempt: (params: {
    patternId: string;
    format: ExerciseFormatId;
    stage: RhythmMemoryStageId;
    isCorrect: boolean;
    responseMs: number;
  }) => string[];
  onCompleteSession: (params: {
    stage: RhythmMemoryStageId;
    format: ExerciseFormatId;
    accuracyPercent: number;
    questionsCount: number;
  }) => boolean;
  onBack: () => void;
}

interface QuestionOption {
  id: string;
  measures: RhythmMeasure[];
  timeSignature: [number, number];
  isCorrect: boolean;
  showTimeSignature?: boolean;
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildQuestionOptions(
  pattern: RhythmPattern,
  format: ExerciseFormatId,
): {
  options: QuestionOption[];
  hiddenRange?: { start: number; end: number };
} {
  if (format === 'find_different') {
    // 3 iguais (padrão original) e 1 diferente (1º distrator válido)
    const different = pattern.distractorMeasures[0] || pattern.measures;
    const raw: QuestionOption[] = [
      { id: 'same-1', measures: pattern.measures, timeSignature: pattern.timeSignature, isCorrect: false },
      { id: 'same-2', measures: pattern.measures, timeSignature: pattern.timeSignature, isCorrect: false },
      { id: 'same-3', measures: pattern.measures, timeSignature: pattern.timeSignature, isCorrect: false },
      { id: 'diff-1', measures: different, timeSignature: pattern.timeSignature, isCorrect: true },
    ];
    return { options: shuffleArray(raw) };
  }

  if (format === 'complete' && pattern.completionGap) {
    const gap = pattern.completionGap;
    const targetMeasure = pattern.measures[gap.measureIndex];
    const correctSlice = targetMeasure.slice(gap.startEventIndex, gap.endEventIndex);
    const prevEventsCount = pattern.measures
      .slice(0, gap.measureIndex)
      .reduce((acc, m) => acc + m.length, 0);

    const hiddenRange = {
      start: prevEventsCount + gap.startEventIndex,
      end: prevEventsCount + gap.endEventIndex,
    };

    // Usa 1/4 ou 3/8 conforme a soma do trecho, para renderização limpa sem fórmula cheia
    const raw: QuestionOption[] = [
      {
        id: 'gap-correct',
        measures: [correctSlice],
        timeSignature: pattern.timeSignature,
        isCorrect: true,
        showTimeSignature: false,
      },
      ...gap.distractorOptions.slice(0, 3).map((d, idx) => ({
        id: `gap-dist-${idx}`,
        measures: [d],
        timeSignature: pattern.timeSignature,
        isCorrect: false,
        showTimeSignature: false,
      })),
    ];

    return { options: shuffleArray(raw), hiddenRange };
  }

  // Formatos: identify, memorize, listen, time_challenge
  const raw: QuestionOption[] = [
    {
      id: 'opt-correct',
      measures: pattern.measures,
      timeSignature: pattern.timeSignature,
      isCorrect: true,
    },
    ...pattern.distractorMeasures.slice(0, 3).map((d, idx) => ({
      id: `opt-dist-${idx}`,
      measures: d,
      timeSignature: pattern.timeSignature,
      isCorrect: false,
    })),
  ];

  return { options: shuffleArray(raw) };
}

export const FORMAT_LABELS: Record<ExerciseFormatId, string> = {
  identify: 'Identifique o Padrão',
  memorize: 'Memorize e Encontre',
  find_different: 'Encontre a Diferente',
  complete: 'Complete o Padrão',
  listen: 'Ouça e Identifique',
  time_challenge: 'Desafio Contra o Tempo',
};

export function RhythmMemorySession({
  stage,
  format,
  patterns,
  isReviewMode = false,
  onRecordAttempt,
  onCompleteSession,
  onBack,
}: RhythmMemorySessionProps) {
  const sessionQueue = useMemo(() => {
    const base = patterns.length > 0 ? patterns : RHYTHM_PATTERNS.slice(0, 6);
    const shuffled = shuffleArray(base);
    // Garante pelo menos 6 questões se houver padrões disponíveis
    if (shuffled.length >= 12) return shuffled.slice(0, 12);
    return shuffled;
  }, [patterns]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [isAnswered, setIsAnswered] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [responseTimes, setResponseTimes] = useState<number[]>([]);
  const [unlockedAchievements, setUnlockedAchievements] = useState<string[]>([]);
  const [sessionFinished, setSessionFinished] = useState(false);
  const [unlockedNextStage, setUnlockedNextStage] = useState(false);

  // Estado específico de Memorização Rápida (Exercício 2)
  const [exposureSeconds, setExposureSeconds] = useState<number>(
    stage >= 6 ? 4 : stage === 5 ? 6 : 6,
  );
  const [isScoreVisible, setIsScoreVisible] = useState(true);
  const [countdownLeft, setCountdownLeft] = useState<number>(exposureSeconds);

  // Estado específico de Áudio (Exercício 5)
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [withMetronome, setWithMetronome] = useState(true);
  const [audioBpm, setAudioBpm] = useState(72);
  const [activeBeatIdx, setActiveBeatIdx] = useState(-1);

  const questionStartRef = useRef<number>(Date.now());
  const currentPattern = sessionQueue[currentIndex];

  const effectiveFormat: ExerciseFormatId = useMemo(() => {
    if (format === 'complete' && !currentPattern?.completionGap) {
      return 'identify';
    }
    return format;
  }, [format, currentPattern]);

  const { options, hiddenRange } = useMemo(() => {
    if (!currentPattern) return { options: [] };
    return buildQuestionOptions(currentPattern, effectiveFormat);
  }, [currentPattern, effectiveFormat]);

  // Gerencia temporizador de exposição no formato 'memorize'
  useEffect(() => {
    if (!currentPattern || sessionFinished) return;
    rhythmMemoryAudio.stop();
    setIsPlayingAudio(false);
    setActiveBeatIdx(-1);

    if (effectiveFormat === 'memorize') {
      setIsScoreVisible(true);
      setCountdownLeft(exposureSeconds);

      const interval = window.setInterval(() => {
        setCountdownLeft((prev) => {
          if (prev <= 1) {
            window.clearInterval(interval);
            setIsScoreVisible(false);
            questionStartRef.current = Date.now();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);

      return () => window.clearInterval(interval);
    } else {
      setIsScoreVisible(true);
      questionStartRef.current = Date.now();
    }
  }, [currentIndex, currentPattern, effectiveFormat, exposureSeconds, sessionFinished]);

  useEffect(() => {
    return () => {
      rhythmMemoryAudio.stop();
    };
  }, []);

  const handlePlayPatternAudio = () => {
    if (!currentPattern) return;
    if (isPlayingAudio) {
      rhythmMemoryAudio.stop();
      setIsPlayingAudio(false);
      setActiveBeatIdx(-1);
      return;
    }
    setIsPlayingAudio(true);
    rhythmMemoryAudio.playMeasures(
      currentPattern.measures,
      currentPattern.timeSignature,
      audioBpm,
      {
        withMetronome,
        timbre: 'piano',
        onBeat: (idx) => setActiveBeatIdx(idx),
        onEnded: () => {
          setIsPlayingAudio(false);
          setActiveBeatIdx(-1);
        },
      },
    );
  };

  const handleSelectOption = (option: QuestionOption) => {
    if (isAnswered || !currentPattern) return;
    if (effectiveFormat === 'memorize' && isScoreVisible) return;

    const elapsedMs = Math.max(200, Date.now() - questionStartRef.current);
    setSelectedOptionId(option.id);
    setIsAnswered(true);
    setResponseTimes((prev) => [...prev, elapsedMs]);

    if (option.isCorrect) {
      setCorrectCount((c) => c + 1);
    } else {
      setWrongCount((w) => w + 1);
    }

    rhythmMemoryAudio.playFeedback(option.isCorrect);

    const newAch = onRecordAttempt({
      patternId: currentPattern.id,
      format: effectiveFormat,
      stage: currentPattern.stage,
      isCorrect: option.isCorrect,
      responseMs: elapsedMs,
    });

    if (newAch.length > 0) {
      setUnlockedAchievements((prev) => Array.from(new Set([...prev, ...newAch])));
    }
  };

  const handleNextQuestion = () => {
    rhythmMemoryAudio.stop();
    setIsPlayingAudio(false);
    setActiveBeatIdx(-1);

    if (currentIndex + 1 >= sessionQueue.length) {
      const total = correctCount + wrongCount;
      const accuracy = total > 0 ? Math.round((correctCount / total) * 100) : 0;
      const unlocked = onCompleteSession({
        stage,
        format,
        accuracyPercent: accuracy,
        questionsCount: total,
      });
      setUnlockedNextStage(unlocked);
      setSessionFinished(true);
      return;
    }

    setSelectedOptionId(null);
    setIsAnswered(false);
    setCurrentIndex((i) => i + 1);
  };

  if (sessionFinished || !currentPattern) {
    const total = correctCount + wrongCount;
    const accuracy = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    const avgMs =
      responseTimes.length > 0
        ? Math.round(responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length)
        : 0;
    const stageDef = RHYTHM_STAGES.find((s) => s.id === stage);
    const passed = accuracy >= (stageDef?.minAccuracyToUnlockNext || 80);

    return (
      <div className="p-4 max-w-screen-md mx-auto w-full pb-28">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-slate-900/80 backdrop-blur-xl border border-white/10 rounded-3xl p-6 shadow-2xl"
        >
          <div className="text-center mb-6">
            <div
              className={`w-16 h-16 mx-auto rounded-2xl flex items-center justify-center mb-3 border ${
                passed
                  ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-400'
                  : 'bg-orange-500/20 border-orange-500/40 text-orange-400'
              }`}
            >
              {passed ? <Sparkles className="w-8 h-8" /> : <RotateCcw className="w-8 h-8" />}
            </div>
            <h2 className="text-2xl font-bold font-display text-white">
              {isReviewMode ? 'Revisão Concluída!' : 'Sessão Concluída!'}
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              {FORMAT_LABELS[format]} • {stageDef?.subtitle}: {stageDef?.title}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            <div className="bg-white/5 border border-white/10 rounded-2xl p-3 text-center">
              <p className="text-xs text-slate-400">Precisão</p>
              <p className={`text-2xl font-bold ${passed ? 'text-emerald-400' : 'text-orange-400'}`}>
                {accuracy}%
              </p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-3 text-center">
              <p className="text-xs text-slate-400">Acertos</p>
              <p className="text-2xl font-bold text-white">{correctCount}</p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-3 text-center">
              <p className="text-xs text-slate-400">Erros</p>
              <p className="text-2xl font-bold text-rose-400">{wrongCount}</p>
            </div>
            <div className="bg-white/5 border border-white/10 rounded-2xl p-3 text-center">
              <p className="text-xs text-slate-400">Tempo Médio</p>
              <p className="text-2xl font-bold text-amber-300">
                {(avgMs / 1000).toFixed(1)}s
              </p>
            </div>
          </div>

          {unlockedNextStage && (
            <div className="mb-5 p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 text-sm flex items-center gap-3">
              <Sparkles className="w-5 h-5 text-emerald-400 shrink-0" />
              <span>
                Parabéns! Você atingiu {accuracy}% de precisão e desbloqueou a{' '}
                <strong>Etapa {stage + 1}</strong>!
              </span>
            </div>
          )}

          {!passed && !isReviewMode && (
            <div className="mb-5 p-4 rounded-2xl bg-orange-500/10 border border-orange-500/25 text-orange-200 text-sm">
              Meta para avançar: <strong>80% de acertos</strong>. Os padrões errados foram
              adicionados automaticamente à sua fila de revisão espaçada.
            </div>
          )}

          {unlockedAchievements.length > 0 && (
            <div className="mb-6 space-y-2">
              <p className="text-xs uppercase tracking-wider font-semibold text-amber-300">
                Conquistas Desbloqueadas
              </p>
              {unlockedAchievements.map((achId) => {
                const ach = RHYTHM_ACHIEVEMENTS_CATALOG.find((a) => a.id === achId);
                if (!ach) return null;
                return (
                  <div
                    key={achId}
                    className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center gap-3"
                  >
                    <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />
                    <div>
                      <p className="text-sm font-bold text-white">{ach.title}</p>
                      <p className="text-xs text-amber-200/80">{ach.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => {
                setCurrentIndex(0);
                setSelectedOptionId(null);
                setIsAnswered(false);
                setCorrectCount(0);
                setWrongCount(0);
                setResponseTimes([]);
                setSessionFinished(false);
                setUnlockedNextStage(false);
              }}
              className="flex-1 py-3 px-4 rounded-2xl bg-orange-500 hover:bg-orange-400 text-white font-bold text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              Treinar Novamente
            </button>
            <button
              type="button"
              onClick={onBack}
              className="flex-1 py-3 px-4 rounded-2xl bg-white/10 hover:bg-white/15 text-slate-100 font-semibold text-sm transition-colors cursor-pointer"
            >
              Voltar à Memória Rítmica
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  const selectedOption = options.find((o) => o.id === selectedOptionId);
  const progressPct = Math.round(((currentIndex + (isAnswered ? 1 : 0)) / sessionQueue.length) * 100);

  return (
    <div className="p-4 max-w-screen-md mx-auto w-full pb-28">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 mb-4 mt-2">
        <button
          type="button"
          onClick={() => {
            rhythmMemoryAudio.stop();
            onBack();
          }}
          className="flex items-center gap-2 text-sm font-semibold text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 px-3 py-2 rounded-xl border border-white/10 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Sair
        </button>

        <div className="text-center">
          <p className="text-sm sm:text-xs font-bold uppercase tracking-wider text-violet-300">
            {isReviewMode ? 'Revisão Inteligente' : FORMAT_LABELS[effectiveFormat]}
          </p>
          <p className="text-xs text-slate-400">
            Questão {currentIndex + 1} de {sessionQueue.length} • {currentPattern.code}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-bold bg-white/5 px-3 py-2 rounded-xl border border-white/10">
          <span className="text-emerald-400">{correctCount}✓</span>
          <span className="text-slate-600">/</span>
          <span className="text-rose-400">{wrongCount}✗</span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-2 bg-slate-800/80 rounded-full overflow-hidden mb-5">
        <div
          className="h-full bg-gradient-to-r from-violet-500 via-purple-400 to-fuchsia-400 transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Controles específicos de Memorização (8s, 6s, 4s, 2s) */}
      {effectiveFormat === 'memorize' && (
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4 bg-slate-900/60 border border-white/10 rounded-2xl p-3">
          <div className="flex items-center gap-2 text-xs text-slate-300">
            <Clock className="w-4 h-4 text-orange-400" />
            <span>Tempo de exposição:</span>
            {[8, 6, 4, 2].map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => setExposureSeconds(sec)}
                className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                  exposureSeconds === sec
                    ? 'bg-orange-500 text-white'
                    : 'bg-white/5 text-slate-400 hover:text-white'
                }`}
              >
                {sec}s
              </button>
            ))}
          </div>

          {isScoreVisible && (
            <button
              type="button"
              onClick={() => {
                setIsScoreVisible(false);
                setCountdownLeft(0);
                questionStartRef.current = Date.now();
              }}
              className="text-xs font-bold text-amber-300 hover:text-amber-200 underline cursor-pointer"
            >
              Já memorizei →
            </button>
          )}
        </div>
      )}

      {/* Área da Pergunta */}
      <div className="bg-gradient-to-br from-slate-900/90 to-violet-950/30 backdrop-blur-xl border border-violet-500/25 rounded-3xl p-4 sm:p-5 mb-5 shadow-xl">
        <div className="flex items-center justify-between mb-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/30">
              {currentPattern.category} • {currentPattern.timeSignature[0]}/
              {currentPattern.timeSignature[1]}
            </span>
          </div>

          {effectiveFormat === 'time_challenge' && (
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-300">
              <Zap className="w-4 h-4" />
              Foco em precisão
            </div>
          )}
        </div>

        <h3 className="text-lg font-bold text-white mb-3 leading-snug">
          {effectiveFormat === 'identify' && 'Qual alternativa corresponde exatamente ao padrão abaixo?'}
          {effectiveFormat === 'memorize' &&
            (isScoreVisible
              ? `Memorize o padrão abaixo (${countdownLeft}s)...`
              : 'Qual combinação você acabou de visualizar?')}
          {effectiveFormat === 'find_different' &&
            'Três combinações são iguais e uma é diferente. Toque na diferente:'}
          {effectiveFormat === 'complete' &&
            'Qual figura ou combinação completa corretamente a lacuna [ ? ]?'}
          {effectiveFormat === 'listen' &&
            'Ouça o padrão rítmico e selecione a partitura correspondente:'}
          {effectiveFormat === 'time_challenge' &&
            'Reconheça rapidamente o padrão abaixo com máxima precisão:'}
        </h3>

        {/* Renderização da Partitura Alvo (para identify, memorize, complete, time_challenge) */}
        {(effectiveFormat === 'identify' ||
          effectiveFormat === 'complete' ||
          effectiveFormat === 'time_challenge') && (
          <RhythmPatternNotation
            measures={currentPattern.measures}
            timeSignature={currentPattern.timeSignature}
            hiddenRange={hiddenRange}
            activeEventIndex={activeBeatIdx}
          />
        )}

        {effectiveFormat === 'memorize' && (
          <AnimatePresence mode="wait">
            {isScoreVisible ? (
              <motion.div
                key="visible-score"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
              >
                <RhythmPatternNotation
                  measures={currentPattern.measures}
                  timeSignature={currentPattern.timeSignature}
                />
                <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-orange-400" />
                    Observe a unidade visual completa
                  </span>
                  <span className="font-bold text-orange-400">{countdownLeft}s</span>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="hidden-score"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="h-24 rounded-xl bg-slate-950/70 border border-dashed border-orange-500/40 flex flex-col items-center justify-center text-slate-400 gap-1"
              >
                <EyeOff className="w-6 h-6 text-orange-400" />
                <span className="text-xs font-medium">
                  Partitura oculta — escolha abaixo o padrão memorizado
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        )}

        {effectiveFormat === 'listen' && (
          <div className="flex flex-col gap-3 bg-slate-950/70 border border-white/10 rounded-2xl p-4">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <button
                type="button"
                onClick={handlePlayPatternAudio}
                className="w-full sm:w-auto flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl bg-violet-500 hover:bg-violet-400 text-white font-bold text-sm shadow-lg shadow-violet-500/25 transition-all cursor-pointer"
              >
                {isPlayingAudio ? (
                  <>
                    <Square className="w-4 h-4 fill-current" />
                    Parar Áudio
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    Ouvir Padrão
                  </>
                )}
              </button>

              {/* Controle de Andamento (BPM) */}
              <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-xl px-3 py-1.5">
                <button
                  type="button"
                  aria-label="Diminuir andamento"
                  onClick={() => {
                    if (isPlayingAudio) {
                      rhythmMemoryAudio.stop();
                      setIsPlayingAudio(false);
                      setActiveBeatIdx(-1);
                    }
                    setAudioBpm((b) => Math.max(40, b - 1));
                  }}
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="text-sm font-bold text-amber-300 min-w-[68px] text-center">
                  {audioBpm} BPM
                </span>
                <button
                  type="button"
                  aria-label="Aumentar andamento"
                  onClick={() => {
                    if (isPlayingAudio) {
                      rhythmMemoryAudio.stop();
                      setIsPlayingAudio(false);
                      setActiveBeatIdx(-1);
                    }
                    setAudioBpm((b) => Math.min(140, b + 1));
                  }}
                  className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <label className="flex items-center justify-center sm:justify-start gap-2 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={withMetronome}
                onChange={(e) => setWithMetronome(e.target.checked)}
                className="accent-orange-500 rounded"
              />
              <Volume2 className="w-4 h-4 text-orange-400" />
              Incluir pulso do metrônomo
            </label>
          </div>
        )}
      </div>

      {/* Grade de Alternativas (4 opções em notação musical real) */}
      {!(effectiveFormat === 'memorize' && isScoreVisible) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
          {options.map((opt, idx) => {
            const isSelected = selectedOptionId === opt.id;
            const showResult = isAnswered;

            let borderClass = 'border-white/10 hover:border-orange-400/60 bg-slate-900/60';
            if (showResult) {
              if (opt.isCorrect) {
                borderClass = 'border-emerald-500 bg-emerald-500/15 ring-2 ring-emerald-500/30';
              } else if (isSelected && !opt.isCorrect) {
                borderClass = 'border-rose-500 bg-rose-500/15 ring-2 ring-rose-500/30';
              } else {
                borderClass = 'border-white/5 bg-slate-900/40 opacity-60';
              }
            }

            return (
              <button
                key={opt.id}
                type="button"
                disabled={isAnswered}
                onClick={() => handleSelectOption(opt)}
                className={`text-left rounded-2xl p-3 border transition-all cursor-pointer disabled:cursor-default ${borderClass}`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm sm:text-xs font-bold text-slate-200">
                    Alternativa {String.fromCharCode(65 + idx)}
                  </span>
                  {showResult && opt.isCorrect && (
                    <span className="flex items-center gap-1 text-xs font-bold text-emerald-400">
                      <CheckCircle2 className="w-4 h-4" /> Correta
                    </span>
                  )}
                  {showResult && isSelected && !opt.isCorrect && (
                    <span className="flex items-center gap-1 text-xs font-bold text-rose-400">
                      <XCircle className="w-4 h-4" /> Incorreta
                    </span>
                  )}
                </div>

                <RhythmPatternNotation
                  measures={opt.measures}
                  timeSignature={opt.timeSignature}
                  showTimeSignature={opt.showTimeSignature ?? true}
                  compact
                />
              </button>
            );
          })}
        </div>
      )}

      {/* Feedback Pedagógico + Botão Próxima */}
      <AnimatePresence>
        {isAnswered && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className={`rounded-2xl p-4 border mb-4 ${
              selectedOption?.isCorrect
                ? 'bg-emerald-500/10 border-emerald-500/30'
                : 'bg-rose-500/10 border-rose-500/30'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p
                  className={`text-base sm:text-sm font-bold ${
                    selectedOption?.isCorrect ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {selectedOption?.isCorrect
                    ? 'Excelente leitura!'
                    : 'Atenção à subdivisão — este padrão entrou na sua revisão:'}
                </p>
                <p className="text-sm sm:text-xs text-slate-200 sm:text-slate-300 mt-1 leading-relaxed">{currentPattern.explanation}</p>
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {currentPattern.elements.map((el) => (
                    <span
                      key={el}
                      className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-slate-200"
                    >
                      {el}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handlePlayPatternAudio}
                  className="px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-slate-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4 text-orange-400" />
                  Ouvir
                </button>
                <button
                  type="button"
                  onClick={handleNextQuestion}
                  className="px-5 py-2.5 rounded-xl bg-violet-500 hover:bg-violet-400 text-white text-sm font-bold cursor-pointer"
                >
                  {currentIndex + 1 >= sessionQueue.length ? 'Finalizar' : 'Próxima →'}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
