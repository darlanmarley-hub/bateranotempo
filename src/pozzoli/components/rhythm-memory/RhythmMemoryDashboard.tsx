import React from 'react';
import {
  Activity,
  Award,
  CheckCircle2,
  Clock,
  Flame,
  RefreshCw,
  Target,
  TrendingUp,
} from 'lucide-react';
import { RHYTHM_PATTERNS, RHYTHM_STAGES } from '../../data/rhythmPatterns';
import {
  MasteryState,
  RhythmMemoryStageId,
  RhythmMemoryUserState,
  RhythmPattern,
} from '../../types/rhythmMemory';
import { FORMAT_LABELS } from './RhythmMemorySession';

interface RhythmMemoryDashboardProps {
  state: RhythmMemoryUserState;
  stats: {
    totalPatterns: number;
    studiedCount: number;
    masteredCount: number;
    consistentCount: number;
    dueReviewCount: number;
    dueReviewPatterns: RhythmPattern[];
    overallAccuracy: number;
    avgResponseMs: number;
    totalAttempts: number;
    dailyCompleted: number;
    progressPercent: number;
  };
  onStartReview: () => void;
}

const MASTERY_LABELS: Record<MasteryState, { label: string; color: string }> = {
  not_started: { label: 'Não iniciado', color: 'text-slate-400 bg-slate-800' },
  learning: { label: 'Em aprendizado', color: 'text-amber-300 bg-amber-500/15' },
  developing: { label: 'Em desenvolvimento', color: 'text-blue-300 bg-blue-500/15' },
  mastered: { label: 'Dominado', color: 'text-emerald-300 bg-emerald-500/15' },
  consistent: { label: 'Memorizado consistentemente', color: 'text-purple-300 bg-purple-500/15' },
};

export function RhythmMemoryDashboard({
  state,
  stats,
  onStartReview,
}: RhythmMemoryDashboardProps) {
  const masteryBreakdown = (['consistent', 'mastered', 'developing', 'learning'] as MasteryState[]).map(
    (key) => ({
      state: key,
      count: Object.values(state.masteryByPattern).filter((m) => m.state === key).length,
    }),
  );

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold font-display text-white">MEU DESEMPENHO</h2>
          <p className="text-xs text-slate-400">
            Dados reais calculados a partir do seu histórico de treinamento
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-slate-900/70 border border-white/10 rounded-2xl p-3.5">
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
            <Activity className="w-4 h-4 text-orange-400" />
            Estudados
          </div>
          <p className="text-2xl font-bold text-white">
            {stats.studiedCount}
            <span className="text-xs font-normal text-slate-400">/{stats.totalPatterns}</span>
          </p>
        </div>

        <div className="bg-slate-900/70 border border-white/10 rounded-2xl p-3.5">
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Dominados
          </div>
          <p className="text-2xl font-bold text-emerald-400">{stats.masteredCount}</p>
        </div>

        <div className="bg-slate-900/70 border border-white/10 rounded-2xl p-3.5">
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
            <Target className="w-4 h-4 text-amber-400" />
            Precisão
          </div>
          <p className="text-2xl font-bold text-amber-300">{stats.overallAccuracy}%</p>
        </div>

        <div className="bg-slate-900/70 border border-white/10 rounded-2xl p-3.5">
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
            <Clock className="w-4 h-4 text-blue-400" />
            Tempo Médio
          </div>
          <p className="text-2xl font-bold text-blue-300">
            {stats.avgResponseMs > 0 ? `${(stats.avgResponseMs / 1000).toFixed(1)}s` : '—'}
          </p>
        </div>
      </div>

      {/* Dias consecutivos e Revisões pendentes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="bg-slate-900/70 border border-white/10 rounded-2xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-orange-500/20 border border-orange-500/30 flex items-center justify-center text-orange-400">
              <Flame className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs text-slate-400">Dias Consecutivos</p>
              <p className="text-xl font-bold text-white">
                {state.streakDays} {state.streakDays === 1 ? 'dia' : 'dias'}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs text-slate-400">Meta de hoje</p>
            <p className="text-sm font-bold text-amber-300">
              {stats.dailyCompleted}/{state.dailyGoalTarget} questões
            </p>
          </div>
        </div>

        <div className="bg-slate-900/70 border border-white/10 rounded-2xl p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-blue-500/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <RefreshCw className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-slate-400">Precisam de Revisão</p>
              <p className="text-xl font-bold text-white">{stats.dueReviewCount} padrões</p>
            </div>
          </div>
          {stats.dueReviewCount > 0 && (
            <button
              type="button"
              onClick={onStartReview}
              className="px-3.5 py-2 rounded-xl bg-blue-500 hover:bg-blue-400 text-white text-xs font-bold cursor-pointer"
            >
              Revisar Agora
            </button>
          )}
        </div>
      </div>

      {/* Distribuição de Domínio */}
      <div className="bg-slate-900/70 border border-white/10 rounded-2xl p-4">
        <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
          <Award className="w-4 h-4 text-orange-400" />
          Nível de Domínio dos Padrões
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {masteryBreakdown.map((item) => {
            const meta = MASTERY_LABELS[item.state];
            return (
              <div key={item.state} className="bg-white/5 rounded-xl p-2.5 border border-white/5">
                <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${meta.color}`}>
                  {meta.label}
                </span>
                <p className="text-lg font-bold text-white mt-1">{item.count}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Evolução por Etapa */}
      <div className="bg-slate-900/70 border border-white/10 rounded-2xl p-4">
        <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-emerald-400" />
          Evolução por Nível / Etapa
        </h3>
        <div className="space-y-3">
          {RHYTHM_STAGES.map((stageDef) => {
            const prog = state.stageProgress[stageDef.id as RhythmMemoryStageId];
            const stagePatterns = RHYTHM_PATTERNS.filter((p) => p.stage === stageDef.id);
            const masteredInStage = stagePatterns.filter((p) => {
              const m = state.masteryByPattern[p.id];
              return m && (m.state === 'mastered' || m.state === 'consistent');
            }).length;
            const pct =
              stagePatterns.length > 0
                ? Math.round((masteredInStage / stagePatterns.length) * 100)
                : 0;

            return (
              <div key={stageDef.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-200">
                    {stageDef.subtitle}: {stageDef.title}
                  </span>
                  <span className="text-slate-400">
                    {masteredInStage}/{stagePatterns.length} dominados • Melhor:{' '}
                    <strong className="text-orange-300">{prog.bestAccuracy}%</strong>
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-orange-500 to-emerald-400 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Histórico Recente Real */}
      <div className="bg-slate-900/70 border border-white/10 rounded-2xl p-4">
        <h3 className="text-sm font-bold text-white mb-3">Histórico Recente de Treinamento</h3>
        {state.attempts.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 text-center">
            Nenhuma tentativa registrada ainda. Comece uma sessão de treinamento para ver sua evolução real!
          </p>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {state.attempts.slice(0, 15).map((att) => {
              const pat = RHYTHM_PATTERNS.find((p) => p.id === att.patternId);
              return (
                <div
                  key={att.id}
                  className="flex items-center justify-between gap-2 text-xs bg-white/5 border border-white/5 rounded-xl px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-200 truncate">
                      {pat ? `${pat.code} — ${pat.name}` : att.patternId}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {FORMAT_LABELS[att.format]} • {(att.responseMs / 1000).toFixed(1)}s
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full font-bold shrink-0 ${
                      att.isCorrect
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {att.isCorrect ? 'Acerto' : 'Erro'}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
