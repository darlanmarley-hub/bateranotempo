import React, { useState } from 'react';
import {
  Award,
  BarChart3,
  Brain,
  CheckCircle2,
  ChevronDown,
  Crown,
  Eye,
  Flame,
  Layers,
  Lock,
  Play,
  Puzzle,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Target,
  Trophy,
  Unlock,
  Volume2,
  Zap,
} from 'lucide-react';
import {
  RHYTHM_MEMORY_OFFER,
  buildRhythmMemoryCheckoutUrl,
} from '../../config/rhythmMemoryOffer';
import { useAuth } from '../../contexts/AuthContext';
import {
  RHYTHM_ACHIEVEMENTS_CATALOG,
  RHYTHM_PATTERNS,
  RHYTHM_STAGES,
  getPatternsByStage,
} from '../../data/rhythmPatterns';
import { useRhythmMemory } from '../../hooks/useRhythmMemory';
import { useRhythmMemoryAccess } from '../../hooks/useRhythmMemoryAccess';
import {
  ExerciseFormatId,
  RhythmMemoryStageId,
  RhythmPattern,
} from '../../types/rhythmMemory';
import { RhythmMemoryDashboard } from './RhythmMemoryDashboard';
import { FORMAT_LABELS, RhythmMemorySession } from './RhythmMemorySession';

type ModuleTab = 'train' | 'review' | 'performance' | 'achievements';

interface ActiveSessionConfig {
  stage: RhythmMemoryStageId;
  format: ExerciseFormatId;
  patterns: RhythmPattern[];
  isReviewMode: boolean;
}

const FORMAT_OPTIONS: {
  id: ExerciseFormatId;
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
    {
      id: 'identify',
      title: 'Identifique o Padrão',
      desc: 'Veja a partitura e escolha a alternativa exata.',
      icon: Eye,
    },
    {
      id: 'memorize',
      title: 'Memorize e Encontre',
      desc: 'Observe por alguns segundos e lembre após ocultar.',
      icon: Brain,
    },
    {
      id: 'find_different',
      title: 'Encontre a Diferente',
      desc: 'Três combinações são iguais; descubra a diferente.',
      icon: Layers,
    },
    {
      id: 'complete',
      title: 'Complete o Padrão',
      desc: 'Escolha a célula que preenche a lacuna.',
      icon: Puzzle,
    },
    {
      id: 'listen',
      title: 'Ouça e Identifique',
      desc: 'Escute o áudio e encontre a notação correta.',
      icon: Volume2,
    },
    {
      id: 'time_challenge',
      title: 'Desafio Contra o Tempo',
      desc: 'Sequência rápida com foco em precisão.',
      icon: Zap,
    },
  ];

export function RhythmMemoryModule() {
  const { user } = useAuth();
  const {
    hasAccess,
    isLoading: isAccessLoading,
    isChecking,
    isLocalTestMode,
    simulateBlockedInLocal,
    setSimulateBlockedInLocal,
    refreshAccess,
  } = useRhythmMemoryAccess();

  const [accessFeedback, setAccessFeedback] = useState<string | null>(null);

  const {
    state,
    stats,
    recordAttempt,
    completeSession,
    unlockAllStagesForLocalTest,
    resetProgressForLocalTest,
  } = useRhythmMemory();

  const [activeTab, setActiveTab] = useState<ModuleTab>('train');
  const [selectedFormat, setSelectedFormat] = useState<ExerciseFormatId>('identify');
  const [activeSession, setActiveSession] = useState<ActiveSessionConfig | null>(null);
  const [isFormatMenuOpen, setIsFormatMenuOpen] = useState(false);
  const [isNavMenuOpen, setIsNavMenuOpen] = useState(false);
  const [expandedStage, setExpandedStage] = useState<RhythmMemoryStageId | null>(null);

  if (isAccessLoading) {
    return (
      <div className="p-8 text-center text-slate-400 text-sm">
        Verificando acesso à Memória Rítmica...
      </div>
    );
  }

  // TELA BLOQUEADA / PROPAGANDA DE UPGRADE (IDENTIDADE VIOLETA/ROXO)
  if (!hasAccess) {
    const checkoutUrl = buildRhythmMemoryCheckoutUrl(user?.email);

    return (
      <div className="p-4 max-w-screen-md mx-auto w-full mt-3 pb-28">
        <div className="bg-gradient-to-br from-slate-900 via-slate-900/95 to-violet-950/45 backdrop-blur-xl border border-violet-500/40 rounded-3xl p-5 sm:p-8 shadow-2xl shadow-violet-950/30 space-y-6 relative overflow-hidden">
          <div className="absolute -top-20 -right-20 w-56 h-56 bg-violet-500/15 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-20 -left-20 w-56 h-56 bg-fuchsia-500/10 rounded-full blur-3xl pointer-events-none" />

          {/* Hero da Oferta */}
          <div className="text-center relative z-10">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-white shadow-xl shadow-violet-500/35 mb-3">
              <Brain className="w-8 h-8" />
            </div>
            <span className="inline-block text-[11px] font-extrabold uppercase tracking-widest px-3.5 py-1 rounded-full bg-violet-500/20 text-violet-300 border border-violet-400/40">
              {RHYTHM_MEMORY_OFFER.badge}
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-transparent bg-clip-text bg-gradient-to-r from-violet-300 via-purple-200 to-fuchsia-200 mt-3">
              {RHYTHM_MEMORY_OFFER.title}
            </h1>
            <p className="text-base sm:text-lg font-bold text-white mt-2 max-w-lg mx-auto leading-snug">
              {RHYTHM_MEMORY_OFFER.headline}
            </p>
            <p className="text-xs sm:text-sm font-semibold text-violet-300 mt-1.5">
              {RHYTHM_MEMORY_OFFER.subtitle}
            </p>
          </div>

          {/* O que faz pelo estudante */}
          <div className="space-y-2.5 relative z-10">
            <p className="text-xs font-bold uppercase tracking-wider text-violet-300 px-1">
              O que a Memória Rítmica faz por você
            </p>
            <div className="grid grid-cols-1 gap-2.5">
              {RHYTHM_MEMORY_OFFER.benefitsForStudent.map((item) => (
                <div
                  key={item.title}
                  className="bg-white/5 border border-violet-500/20 rounded-2xl p-3.5 flex items-start gap-3"
                >
                  <Sparkles className="w-5 h-5 text-fuchsia-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm sm:text-base font-bold text-white">{item.title}</p>
                    <p className="text-xs sm:text-sm text-slate-300 mt-0.5 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* O que está incluído no módulo */}
          <div className="space-y-2.5 relative z-10">
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-300 px-1">
              O que você recebe ao desbloquear
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {RHYTHM_MEMORY_OFFER.whatItIncludes.map((inc) => (
                <div
                  key={inc.label}
                  className="bg-violet-500/10 border border-violet-400/25 rounded-2xl p-3.5"
                >
                  <div className="flex items-center gap-2 mb-1">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <p className="text-sm font-bold text-white">{inc.label}</p>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{inc.detail}</p>
                </div>
              ))}
            </div>
          </div>

          {/* CTA de Compra + Verificação */}
          <div className="flex flex-col gap-3 pt-1 relative z-10">
            {checkoutUrl ? (
              <a
                href={checkoutUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-4 px-5 rounded-2xl bg-gradient-to-r from-violet-500 via-purple-500 to-fuchsia-500 hover:from-violet-400 hover:to-fuchsia-400 text-white font-extrabold text-base text-center shadow-xl shadow-violet-500/30 transition-all"
              >
                QUERO DESBLOQUEAR A MEMÓRIA RÍTMICA →
              </a>
            ) : (
              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-center text-xs sm:text-sm text-amber-200">
                Checkout SyncPay pronto — adicione{' '}
                <code className="text-violet-300 font-bold">VITE_SYNCPAY_MEMORIA_CHECKOUT_URL</code>{' '}
                com o link da sua oferta para ativar o botão de compra.
              </div>
            )}

            <button
              type="button"
              disabled={isChecking}
              onClick={async () => {
                setAccessFeedback(null);
                const ok = await refreshAccess();
                if (!ok) {
                  setAccessFeedback(
                    'Ainda não identificamos a liberação para esta conta. Se acabou de pagar via Pix/Cartão, aguarde alguns segundos e tente novamente.',
                  );
                }
              }}
              className="w-full py-3 px-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-semibold text-sm transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 text-violet-400 ${isChecking ? 'animate-spin' : ''}`} />
              {isChecking ? 'Verificando liberação...' : 'Já comprei — Verificar acesso'}
            </button>

            {accessFeedback && (
              <p className="text-xs text-amber-300 text-center">{accessFeedback}</p>
            )}

            {isLocalTestMode && simulateBlockedInLocal && (
              <button
                type="button"
                onClick={() => setSimulateBlockedInLocal(false)}
                className="mt-1 py-2.5 px-4 rounded-xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/30 text-violet-200 text-xs font-bold cursor-pointer"
              >
                Voltar ao Modo Teste Local
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (activeSession) {
    return (
      <RhythmMemorySession
        stage={activeSession.stage}
        format={activeSession.format}
        patterns={activeSession.patterns}
        isReviewMode={activeSession.isReviewMode}
        onRecordAttempt={recordAttempt}
        onCompleteSession={completeSession}
        onBack={() => setActiveSession(null)}
      />
    );
  }

  const handleStartRecommended = () => {
    const highestUnlocked =
      ([...RHYTHM_STAGES]
        .reverse()
        .find((s) => state.stageProgress[s.id].unlocked && !state.stageProgress[s.id].completed)
        ?.id || 1) as RhythmMemoryStageId;

    const stagePatterns = getPatternsByStage(highestUnlocked);
    const defaultFormat: ExerciseFormatId = highestUnlocked === 5 ? 'memorize' : selectedFormat;
    setActiveSession({
      stage: highestUnlocked,
      format: defaultFormat,
      patterns: stagePatterns,
      isReviewMode: false,
    });
  };

  const handleStartReview = () => {
    const queue =
      stats.dueReviewPatterns.length > 0
        ? stats.dueReviewPatterns
        : RHYTHM_PATTERNS.slice(0, 6);
    setActiveSession({
      stage: queue[0]?.stage || 1,
      format: selectedFormat === 'time_challenge' ? 'identify' : selectedFormat,
      patterns: queue,
      isReviewMode: true,
    });
  };

  const handleStartStage = (stageId: RhythmMemoryStageId) => {
    if (!state.stageProgress[stageId].unlocked) return;
    const stagePatterns = getPatternsByStage(stageId);
    const fmt: ExerciseFormatId =
      stageId === 5 && selectedFormat === 'identify' ? 'memorize' : selectedFormat;
    setActiveSession({
      stage: stageId,
      format: fmt,
      patterns: stagePatterns,
      isReviewMode: false,
    });
  };

  const activeFormatMeta =
    FORMAT_OPTIONS.find((f) => f.id === selectedFormat) || FORMAT_OPTIONS[0];
  const canChallengeTime = stats.totalAttempts >= 6 && stats.overallAccuracy >= 75;

  const navItems: {
    id: ModuleTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
      { id: 'train', label: 'Treinamento', icon: Layers },
      { id: 'review', label: `Revisar Padrões (${stats.dueReviewCount})`, icon: RefreshCw },
      { id: 'performance', label: 'Meu Desempenho', icon: BarChart3 },
      { id: 'achievements', label: 'Conquistas', icon: Trophy },
    ];

  const activeNavMeta = navItems.find((i) => i.id === activeTab) || navItems[0];

  return (
    <div className="p-4 max-w-screen-md mx-auto w-full relative z-10 pb-28">
      {/* Cabeçalho Clean */}
      <header className="mt-4 mb-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold font-display tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-violet-300 via-purple-200 to-fuchsia-200 truncate">
            MEMÓRIA RÍTMICA
          </h1>
          <p className="text-xs sm:text-sm text-violet-200/75 mt-0.5">
            Reconheça. Memorize. Domine.
          </p>
        </div>

        <div className="flex items-center gap-2 relative shrink-0">
          {/* Menu de Seções (Treinar / Revisão / Desempenho / Conquistas) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setIsNavMenuOpen((v) => !v);
              }}
              className="flex items-center gap-2 bg-violet-950/60 hover:bg-violet-900/60 border border-violet-400/25 rounded-full px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-100 cursor-pointer shadow-sm"
            >
              <activeNavMeta.icon className="w-4 h-4 text-violet-300" />
              <span>{activeTab === 'train' ? 'Menu' : activeNavMeta.label}</span>
              <ChevronDown className="w-4 h-4 text-violet-300" />
            </button>

            {isNavMenuOpen && (
              <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-slate-900 border border-violet-500/30 shadow-2xl p-1.5 z-50">
                {navItems.map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setIsNavMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm sm:text-xs font-semibold transition-colors cursor-pointer ${isActive
                          ? 'bg-violet-500 text-white'
                          : 'text-slate-300 hover:bg-white/10 hover:text-white'
                        }`}
                    >
                      <item.icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ABA PRINCIPAL: TREINAMENTO */}
      {activeTab === 'train' && (
        <div className="space-y-4">
          {/* Resumo Compacto de Evolução */}
          <section className="bg-gradient-to-r from-violet-950/50 via-slate-900/80 to-purple-950/40 backdrop-blur-xl border border-violet-500/25 rounded-2xl px-4 py-3.5 shadow-lg">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-slate-300 mb-2.5">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1 font-bold text-white">
                  <Crown className="w-4 h-4 text-fuchsia-400" />
                  Nv. {state.level}
                </span>
                <span className="text-slate-600">•</span>
                <span>
                  Progresso: <strong className="text-violet-300">{stats.progressPercent}%</strong>
                </span>
              </div>

              <div className="flex items-center gap-3">
                <span>
                  <strong className="text-emerald-400">{stats.masteredCount}</strong>/{stats.totalPatterns} dominados
                </span>
                <span className="flex items-center gap-1 text-fuchsia-300 font-semibold">
                  <Flame className="w-4 h-4 text-violet-400" />
                  {state.streakDays}d
                </span>
              </div>
            </div>

            <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-violet-500 via-purple-400 to-fuchsia-400 transition-all duration-500"
                style={{ width: `${stats.progressPercent}%` }}
              />
            </div>
          </section>

          {/* Menu Dropdown Limpo para Escolha do Treinamento */}
          <div className="space-y-2.5 pt-2">
            <p className="text-sm sm:text-base font-bold uppercase tracking-wider text-blue-300 px-1">
              ESCOLHA O TREINAMENTO
            </p>
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsFormatMenuOpen((v) => !v)}
                className="w-full bg-gradient-to-r from-blue-500/15 via-indigo-500/10 to-slate-900/80 hover:from-blue-500/20 hover:via-indigo-500/15 border border-blue-500/35 hover:border-blue-400/60 rounded-2xl px-4 py-3.5 flex items-center justify-between gap-3 transition-all cursor-pointer shadow-lg shadow-blue-950/20"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-blue-500/20 border border-blue-400/40 flex items-center justify-center text-blue-300 shrink-0">
                    <activeFormatMeta.icon className="w-5 h-5" />
                  </div>
                  <div className="text-left min-w-0">
                    <p className="text-base sm:text-lg font-bold text-white truncate">
                      {activeFormatMeta.title}
                    </p>
                    <p className="text-xs sm:text-sm text-slate-300 truncate">
                      {activeFormatMeta.desc}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-xs sm:text-sm text-blue-300 font-semibold shrink-0">
                  <SlidersHorizontal className="w-4 h-4" />
                  <span>Alterar</span>
                  <ChevronDown
                    className={`w-4 h-4 transition-transform ${isFormatMenuOpen ? 'rotate-180' : ''
                      }`}
                  />
                </div>
              </button>

              {isFormatMenuOpen && (
                <div className="mt-2 bg-slate-900/95 backdrop-blur-xl border border-blue-500/30 rounded-2xl p-2 shadow-2xl space-y-1">
                  {FORMAT_OPTIONS.map((opt) => {
                    const isSelected = selectedFormat === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setSelectedFormat(opt.id);
                          setIsFormatMenuOpen(false);
                        }}
                        className={`w-full text-left px-3 py-3 rounded-xl flex items-center justify-between gap-3 transition-colors cursor-pointer ${isSelected
                            ? 'bg-blue-500/20 border border-blue-400/40 text-white'
                            : 'hover:bg-white/5 text-slate-300'
                          }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <opt.icon
                            className={`w-4 h-4 shrink-0 ${isSelected ? 'text-blue-300' : 'text-slate-400'
                              }`}
                          />
                          <div className="min-w-0">
                            <p className="text-base sm:text-sm font-bold">{opt.title}</p>
                            <p className="text-sm sm:text-xs text-slate-300 sm:text-slate-400 leading-snug">{opt.desc}</p>
                          </div>
                        </div>
                        {opt.id === 'time_challenge' && !canChallengeTime && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 shrink-0">
                            ≥75%
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Lista Limpa de Módulos (Estilo Acordeão) */}
          <div className="space-y-2.5 pt-4">
            <p className="text-sm sm:text-base font-bold uppercase tracking-wider text-slate-300 px-1">
              Módulos de Treinamento
            </p>

            {RHYTHM_STAGES.map((stageDef) => {
              const prog = state.stageProgress[stageDef.id];
              const stagePatterns = getPatternsByStage(stageDef.id);
              const masteredInStage = stagePatterns.filter((p) => {
                const m = state.masteryByPattern[p.id];
                return m && (m.state === 'mastered' || m.state === 'consistent');
              }).length;
              const isExpanded = expandedStage === stageDef.id;

              return (
                <div
                  key={stageDef.id}
                  className={`rounded-2xl border overflow-hidden transition-colors ${prog.unlocked
                      ? 'bg-slate-900/65 border-white/10'
                      : 'bg-slate-900/30 border-white/5 opacity-60'
                    }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedStage(isExpanded ? null : stageDef.id)
                    }
                    className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-white/5 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 text-sm font-bold border ${prog.completed
                            ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                            : prog.unlocked
                              ? 'bg-violet-500/15 border-violet-500/35 text-violet-300'
                              : 'bg-slate-800 border-white/10 text-slate-500'
                          }`}
                      >
                        {prog.unlocked ? (
                          prog.completed ? (
                            <CheckCircle2 className="w-5 h-5" />
                          ) : (
                            stageDef.id
                          )
                        ) : (
                          <Lock className="w-4 h-4" />
                        )}
                      </div>

                      <div className="text-left min-w-0">
                        <p className="text-base sm:text-lg font-bold text-white truncate">
                          {stageDef.title}
                        </p>
                        <p className="text-xs sm:text-sm text-slate-400">
                          {masteredInStage}/{stagePatterns.length} dominados
                          {prog.bestAccuracy > 0 ? ` • Melhor: ${prog.bestAccuracy}%` : ''}
                        </p>
                      </div>
                    </div>

                    <ChevronDown
                      className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${isExpanded ? 'rotate-180 text-violet-400' : ''
                        }`}
                    />
                  </button>

                  {isExpanded && (
                    <div className="px-4 pb-4 pt-2 border-t border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <p className="text-sm sm:text-xs text-slate-200 sm:text-slate-300 leading-relaxed">{stageDef.description}</p>
                      {prog.unlocked ? (
                        <button
                          type="button"
                          onClick={() => handleStartStage(stageDef.id)}
                          className="w-full sm:w-auto px-4 py-3 sm:py-2 rounded-xl bg-violet-500 hover:bg-violet-400 text-white text-sm sm:text-xs font-bold shrink-0 cursor-pointer flex items-center justify-center gap-2 shadow-lg shadow-violet-500/20"
                        >
                          <Play className="w-4 h-4 sm:w-3.5 sm:h-3.5 fill-current" />
                          Treinar ({FORMAT_LABELS[selectedFormat]})
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400 shrink-0">
                          Requer 80% na Etapa {stageDef.id - 1}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ABA REVISÃO */}
      {activeTab === 'review' && (
        <div className="bg-slate-900/75 border border-white/10 rounded-3xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-white">Revisão Espaçada</h2>
              <p className="text-xs text-slate-400">
                Ciclos de revisão: mesmo dia, 1d, 3d, 7d, 14d e 30d.
              </p>
            </div>
            <button
              type="button"
              onClick={handleStartReview}
              className="px-4 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-xs font-bold cursor-pointer shrink-0"
            >
              Iniciar Revisão
            </button>
          </div>

          {stats.dueReviewPatterns.length === 0 ? (
            <div className="text-center py-8 bg-white/5 rounded-2xl border border-white/5">
              <Sparkles className="w-7 h-7 text-emerald-400 mx-auto mb-2" />
              <p className="text-sm font-bold text-white">Tudo em dia!</p>
              <p className="text-xs text-slate-400 mt-1">
                Nenhum padrão pendente de revisão neste momento.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {stats.dueReviewPatterns.map((p) => {
                const m = state.masteryByPattern[p.id];
                const rev = state.reviewsByPattern[p.id];
                return (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-3 bg-white/5 border border-white/10 rounded-2xl p-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-white">
                        {p.code} — {p.name}
                      </p>
                      <p className="text-xs text-slate-400">
                        Acertos: {m?.correctCount || 0} • Erros: {m?.errorCount || 0}
                      </p>
                    </div>
                    <span
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${rev?.lastResult === 'wrong'
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-blue-500/20 text-blue-300'
                        }`}
                    >
                      {rev?.lastResult === 'wrong' ? 'Reforço' : `${rev?.intervalDays}d`}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ABA MEU DESEMPENHO */}
      {activeTab === 'performance' && (
        <RhythmMemoryDashboard
          state={state}
          stats={stats}
          onStartReview={handleStartReview}
        />
      )}

      {/* ABA CONQUISTAS */}
      {activeTab === 'achievements' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {RHYTHM_ACHIEVEMENTS_CATALOG.map((ach) => {
            const unlockedAt = state.achievements[ach.id];
            return (
              <div
                key={ach.id}
                className={`p-4 rounded-2xl border flex items-start gap-3 ${unlockedAt
                    ? 'bg-amber-500/15 border-amber-500/35'
                    : 'bg-slate-900/60 border-white/10 opacity-65'
                  }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${unlockedAt
                      ? 'bg-amber-500/25 text-amber-300'
                      : 'bg-slate-800 text-slate-500'
                    }`}
                >
                  {unlockedAt ? <Award className="w-5 h-5" /> : <Target className="w-5 h-5" />}
                </div>
                <div>
                  <p className="text-sm font-bold text-white">{ach.title}</p>
                  <p className="text-xs text-slate-300 mt-0.5">{ach.description}</p>
                  <p className="text-[10px] text-amber-300 mt-1 font-semibold">
                    {unlockedAt
                      ? `Em ${new Date(unlockedAt).toLocaleDateString('pt-BR')}`
                      : 'Bloqueada'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
