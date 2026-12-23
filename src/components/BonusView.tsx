import React, { useState, useEffect } from 'react';
import { Target, CheckCircle2, Plus, Trash2, FolderLock, FolderCheck, ExternalLink, Clock, Sparkles, Loader2, AlertCircle, RefreshCw, ShieldCheck } from 'lucide-react';
import { safeStorage } from '../utils/safeStorage';
import {
  fetchUserStudyState,
  saveUserStudyStatePatch,
} from '../utils/cloudSync';
import { supabase } from '../lib/supabase';
import EnduranceGoalsPanel from './EnduranceGoalsPanel';

interface BonusViewProps {
  onNavigateToStudies?: () => void;
  embedded?: boolean;
  mode?: 'all' | 'goals' | 'bonus';
}

interface CustomGoal {
  id: string;
  title: string;
  targetDate: string;
  completed: boolean;
}

export default function BonusView({ onNavigateToStudies, embedded = true, mode = 'all' }: BonusViewProps) {
  const [studiedExercises, setStudiedExercises] = useState<string[]>([]);
  const [customGoals, setCustomGoals] = useState<CustomGoal[]>(() => {
    try {
      const saved = safeStorage.getItem('batera_custom_goals');
      return saved ? JSON.parse(saved) : [
        { id: '1', title: 'Estudar 15 minutos hoje', targetDate: 'Hoje', completed: false },
        { id: '2', title: 'Dominar Single Stroke Roll a 120 BPM', targetDate: 'Esta Semana', completed: false },
        { id: '3', title: 'Concluir 5 rudimentos na semana', targetDate: 'Esta Semana', completed: false },
      ];
    } catch (e) {
      return [];
    }
  });

  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [newGoalDate, setNewGoalDate] = useState('');

  // Google Drive Bonus State
  const [userEmail, setUserEmail] = useState<string>('');
  const [loadingDrive, setLoadingDrive] = useState<boolean>(false);
  const [driveResult, setDriveResult] = useState<{
    unlocked?: boolean;
    daysRemaining?: number;
    unlockDate?: string;
    driveUrl?: string;
    message?: string;
    error?: string;
  } | null>(null);

  useEffect(() => {
    async function initUser() {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (user?.email) {
          setUserEmail(user.email);
          checkDriveAccess(user.email);
        }
      } catch (e) {
        console.error("Error fetching user for Google Drive bonus:", e);
      }
    }
    initUser();
  }, []);

  const checkDriveAccess = async (emailToCheck?: string) => {
    const targetEmail = (emailToCheck || userEmail).trim();
    if (!targetEmail) return;

    setLoadingDrive(true);
    setDriveResult(null);
    try {
      const res = await fetch('/api/drive/grant-access', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail })
      });
      
      const contentType = res.headers.get('content-type') || '';
      let data: any = {};
      if (contentType.includes('application/json')) {
        data = await res.json();
      } else {
        const text = await res.text();
        data = { error: text || `Erro no servidor (${res.status})` };
      }

      if (!res.ok) {
        setDriveResult({ error: data.error || 'Cadastro não encontrado ou pendente de liberação.' });
      } else {
        setDriveResult(data);
      }
    } catch (err: any) {
      setDriveResult({ error: 'Erro ao consultar bônus. Verifique sua conexão e o e-mail digitado.' });
    } finally {
      setLoadingDrive(false);
    }
  };

  const hasHydratedCustomGoalsRef = React.useRef(false);

  useEffect(() => {
    try {
      const savedStudied = safeStorage.getItem('studiedExercises');
      if (savedStudied) {
        setStudiedExercises(JSON.parse(savedStudied));
      }
    } catch (e) {
      console.error(e);
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await fetchUserStudyState();
        if (cancelled || !res?.state) {
          hasHydratedCustomGoalsRef.current = true;
          return;
        }
        if (Array.isArray(res.state.studied_exercises) && res.state.studied_exercises.length > 0) {
          setStudiedExercises(res.state.studied_exercises);
        }
        if (Array.isArray(res.state.custom_goals) && res.state.custom_goals.length > 0) {
          const cloudGoals = res.state.custom_goals as CustomGoal[];
          setCustomGoals(cloudGoals);
          safeStorage.setItem('batera_custom_goals', JSON.stringify(cloudGoals));
        }
      } catch {
        // Offline / ignore
      } finally {
        hasHydratedCustomGoalsRef.current = true;
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    safeStorage.setItem('batera_custom_goals', JSON.stringify(customGoals));
    if (hasHydratedCustomGoalsRef.current) {
      void saveUserStudyStatePatch({ custom_goals: customGoals });
    }
  }, [customGoals]);

  const totalStudied = studiedExercises.length;
  const completedGoalsCount = customGoals.filter(g => g.completed).length;

  // Determine Level Title
  const getLevelInfo = (count: number) => {
    if (count >= 40) return { title: 'Lenda da Bateria 👑', level: 5, currentGoal: 40, nextGoal: 40, prevGoal: 30, color: 'from-amber-400 to-yellow-500' };
    if (count >= 30) return { title: 'Mestre do Tempo 🏆', level: 4, currentGoal: 30, nextGoal: 40, prevGoal: 30, color: 'from-purple-500 to-indigo-600' };
    if (count >= 15) return { title: 'Groove Master ⚡', level: 3, currentGoal: 15, nextGoal: 30, prevGoal: 15, color: 'from-yellow-400 to-amber-600' };
    if (count >= 5)  return { title: 'Ritmista em Evolução 🔥', level: 2, currentGoal: 5, nextGoal: 15, prevGoal: 5, color: 'from-orange-500 to-red-600' };
    return { title: 'Baterista Focado 🎯', level: 1, currentGoal: 0, nextGoal: 5, prevGoal: 0, color: 'from-yellow-500 to-amber-600' };
  };

  const levelInfo = getLevelInfo(totalStudied);
  const tierStudied = totalStudied - levelInfo.prevGoal;
  const tierTarget = levelInfo.nextGoal - levelInfo.prevGoal;
  const progressPercent = levelInfo.level === 5 
    ? 100 
    : Math.min(100, Math.max(0, Math.round((tierStudied / tierTarget) * 100)));

  const toggleGoalCompletion = (id: string) => {
    setCustomGoals(prev => prev.map(g => g.id === id ? { ...g, completed: !g.completed } : g));
  };

  const handleAddGoal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGoalTitle.trim()) return;

    const newGoal: CustomGoal = {
      id: Date.now().toString(),
      title: newGoalTitle.trim(),
      targetDate: newGoalDate.trim() || 'Em breve',
      completed: false
    };

    setCustomGoals(prev => [...prev, newGoal]);
    setNewGoalTitle('');
    setNewGoalDate('');
  };

  const handleDeleteGoal = (id: string) => {
    setCustomGoals(prev => prev.filter(g => g.id !== id));
  };

  return (
    <div className={embedded ? "w-full space-y-6 pt-2" : "absolute inset-0 flex flex-col bg-black p-4 sm:p-6 md:p-8 pt-8 sm:pt-10 md:pt-12 overflow-y-auto pb-36 sm:pb-44"}>
      <div className="max-w-6xl mx-auto w-full space-y-6">
        {!embedded && (
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-3">
              <Target className="text-yellow-500" size={32} />
              <div>
                <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">Metas Alcançadas</h2>
                <p className="text-xs sm:text-sm text-zinc-400">Defina suas metas e acompanhe suas conquistas nos estudos de bateria!</p>
              </div>
            </div>
          </div>
        )}

      {/* Progress & Level Banner */}
      {(mode === 'all' || mode === 'goals') && (
      <div className="bg-gradient-to-r from-zinc-900 via-zinc-900/90 to-yellow-950/30 border-2 border-yellow-500/40 rounded-3xl p-6 mb-8 relative overflow-hidden shadow-2xl">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 w-44 h-44 bg-yellow-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-6 relative z-10">
          
          {/* Left: Rank Badge & Level Title */}
          <div className="flex items-center space-x-4">
            <div className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br ${levelInfo.color} flex items-center justify-center text-3xl sm:text-4xl shadow-xl shadow-yellow-500/20 shrink-0 border border-white/20`}>
              {levelInfo.level === 5 ? '👑' : levelInfo.level === 4 ? '🏆' : levelInfo.level === 3 ? '⚡' : levelInfo.level === 2 ? '🔥' : '🎯'}
            </div>
            
            <div className="space-y-1">
              <div className="flex items-center space-x-2">
                <span className="bg-yellow-500/20 text-yellow-400 text-xs font-black px-3 py-1 rounded-full border border-yellow-500/40 tracking-wider uppercase">
                  Nível {levelInfo.level} de 5
                </span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight">{levelInfo.title}</h3>
              <p className="text-xs sm:text-sm text-zinc-400 font-medium">
                {totalStudied === 0 
                  ? '🚀 Marque seu primeiro estudo como concluído para avançar ao Nível 2!' 
                  : `Parabéns pela dedicação! Faltam apenas ${levelInfo.nextGoal - totalStudied} estudo(s) para o Nível ${levelInfo.level + 1}.`}
              </p>
            </div>
          </div>

          {/* Right: Stats Grid & Level Bar */}
          <div className="w-full lg:w-80 bg-zinc-950/80 border border-zinc-800 rounded-2xl p-4 space-y-3 shrink-0 shadow-inner">
            <div className="grid grid-cols-3 gap-2 text-center pb-2 border-b border-zinc-800/80">
              <div className="bg-zinc-900/80 rounded-xl p-2 border border-zinc-800">
                <span className="text-[10px] text-zinc-400 uppercase font-bold block">Estudos</span>
                <span className="text-sm font-black text-yellow-400">{totalStudied} / 40</span>
              </div>
              <div className="bg-zinc-900/80 rounded-xl p-2 border border-zinc-800">
                <span className="text-[10px] text-zinc-400 uppercase font-bold block">Metas</span>
                <span className="text-sm font-black text-emerald-400">{completedGoalsCount}</span>
              </div>
              <div className="bg-zinc-900/80 rounded-xl p-2 border border-zinc-800">
                <span className="text-[10px] text-zinc-400 uppercase font-bold block">Pontos XP</span>
                <span className="text-sm font-black text-amber-400">{totalStudied * 100 + completedGoalsCount * 50}</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs font-bold">
                <span className="text-zinc-400">Progresso p/ Nível {levelInfo.level < 5 ? levelInfo.level + 1 : 5}</span>
                <span className="text-yellow-400 font-mono">{totalStudied} / {levelInfo.nextGoal} Estudos</span>
              </div>
              <div className="w-full bg-zinc-800 h-3 rounded-full overflow-hidden p-0.5 border border-zinc-700">
                <div 
                  className="h-full bg-gradient-to-r from-yellow-500 via-amber-400 to-emerald-400 rounded-full transition-all duration-500 shadow-[0_0_10px_rgba(234,179,8,0.5)]"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          </div>

        </div>
      </div>
      )}

      {/* BÔNUS GOOGLE DRIVE SECTION */}
      {(mode === 'all' || mode === 'bonus') && (
      <div className="mb-10 bg-gradient-to-br from-zinc-900 via-zinc-900 to-amber-950/40 border border-yellow-500/30 rounded-3xl p-6 shadow-2xl relative overflow-hidden">
        <div className="flex items-start justify-between flex-wrap gap-4 mb-4">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 rounded-2xl bg-yellow-500/20 border border-yellow-500/40 flex items-center justify-center text-yellow-400 shrink-0">
              <FolderLock size={26} />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="bg-yellow-500/20 text-yellow-400 text-[10px] font-black px-2.5 py-0.5 rounded-full border border-yellow-500/40 uppercase tracking-wider">
                  Bônus Exclusivo
                </span>
              </div>
              <h3 className="text-xl font-black text-white tracking-tight mt-0.5">MÚSICAS SEM BATERIA</h3>
            </div>
          </div>

          <button
            onClick={() => checkDriveAccess()}
            disabled={loadingDrive}
            className="text-xs font-bold text-zinc-400 hover:text-yellow-400 flex items-center space-x-1.5 bg-zinc-800/80 px-3 py-1.5 rounded-xl border border-zinc-700 hover:border-yellow-500/50 transition-all cursor-pointer"
          >
            <RefreshCw size={14} className={loadingDrive ? "animate-spin" : ""} />
            <span>Verificar Status</span>
          </button>
        </div>

        <p className="text-xs sm:text-sm text-zinc-300 mb-6 leading-relaxed">
          Liberado automaticamente <strong className="text-yellow-400">7 dias</strong> após a aprovação da compra.
        </p>

        {/* Email Input if user email is not auto-detected */}
        {!userEmail && (
          <div className="mb-6 flex flex-col sm:flex-row gap-3">
            <input
              type="email"
              placeholder="Digite o e-mail cadastrado na compra..."
              value={userEmail}
              onChange={(e) => setUserEmail(e.target.value)}
              className="flex-1 bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-yellow-500"
            />
            <button
              onClick={() => checkDriveAccess()}
              disabled={loadingDrive || !userEmail}
              className="bg-yellow-500 hover:bg-yellow-400 disabled:opacity-50 text-black font-black px-5 py-2.5 rounded-xl text-sm transition-all shrink-0 cursor-pointer"
            >
              Consultar Bônus
            </button>
          </div>
        )}

        {/* Loading State */}
        {loadingDrive && (
          <div className="bg-zinc-950/60 border border-emerald-500/40 rounded-2xl p-6 flex items-center justify-center space-x-3 text-emerald-300 text-sm shadow-inner">
            <Loader2 className="animate-spin text-emerald-400" size={20} />
            <span>Verificando permissões no Google Drive...</span>
          </div>
        )}

        {/* Error State */}
        {!loadingDrive && driveResult?.error && (
          <div className="bg-red-500/10 border border-red-500/40 rounded-2xl p-4 text-red-300 text-xs sm:text-sm flex items-center space-x-3">
            <AlertCircle size={20} className="shrink-0 text-red-400" />
            <span>{driveResult.error}</span>
          </div>
        )}

        {/* Unlocked State */}
        {!loadingDrive && driveResult && !driveResult.error && driveResult.unlocked && (
          <div className="bg-emerald-500/10 border-2 border-emerald-500/60 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-[0_0_20px_rgba(16,185,129,0.2)]">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-400 shrink-0">
                <FolderCheck size={28} />
              </div>
              <div>
                <h4 className="text-base sm:text-lg font-black text-emerald-300">Bônus Liberado com Sucesso! 🎉</h4>
                <p className="text-xs text-emerald-200/80 mt-0.5">Seu e-mail possui permissão de acesso aos arquivos no Google Drive.</p>
              </div>
            </div>

            {driveResult.driveUrl ? (
              <a
                href={driveResult.driveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full sm:w-auto bg-emerald-500 hover:bg-emerald-400 text-black font-black px-6 py-3.5 rounded-xl flex items-center justify-center space-x-2 text-sm shadow-[0_0_20px_rgba(16,185,129,0.5)] transition-all shrink-0 border border-emerald-300 hover:scale-105 active:scale-95"
              >
                <CheckCircle2 size={18} />
                <span>ABRIR GOOGLE DRIVE</span>
                <ExternalLink size={16} />
              </a>
            ) : (
              <span className="text-xs text-zinc-400">Verifique seu e-mail para o convite do Google Drive.</span>
            )}
          </div>
        )}

        {/* Locked State (Count-down) */}
        {!loadingDrive && driveResult && !driveResult.error && !driveResult.unlocked && (
          <div className="bg-zinc-950/80 border border-amber-500/40 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shrink-0">
                <Clock size={26} />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <span className="bg-amber-500/20 text-amber-300 text-xs font-black px-2.5 py-0.5 rounded-full border border-amber-500/40">
                    Faltam {driveResult.daysRemaining} dia(s)
                  </span>
                </div>
                <h4 className="text-base font-bold text-white mt-1">Em contagem regressiva</h4>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Liberando em: {driveResult.unlockDate ? new Date(driveResult.unlockDate).toLocaleDateString('pt-BR') : 'Breve'}
                </p>
              </div>
            </div>

            <button
              onClick={() => checkDriveAccess()}
              className="w-full sm:w-auto bg-emerald-500 hover:bg-emerald-400 text-black font-black px-6 py-3 rounded-xl text-xs flex items-center justify-center space-x-2 border border-emerald-300 transition-all shrink-0 cursor-pointer shadow-[0_0_15px_rgba(16,185,129,0.4)]"
            >
              <Sparkles size={14} className="text-black" />
              <span>VALIDAR LIBERAÇÃO AGORA</span>
            </button>
          </div>
        )}
      </div>
      )}

      {/* METAS DE ESTUDO SECTION */}
      {(mode === 'all' || mode === 'goals') && (
      <div className="mb-10 bg-zinc-900/90 border border-zinc-800 rounded-3xl p-5 sm:p-6 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-2">
            <Target className="text-yellow-500" size={22} />
            <h3 className="text-lg font-black text-white">Minhas Metas de Treino</h3>
          </div>
          <span className="text-xs font-mono font-bold text-yellow-400 bg-yellow-500/10 px-3 py-1 rounded-full border border-yellow-500/30">
            {completedGoalsCount} de {customGoals.length} Concluídas
          </span>
        </div>

        {/* List of goals */}
        <div className="space-y-2.5 mb-6">
          {customGoals.map(goal => (
            <div 
              key={goal.id}
              className={`flex items-center justify-between p-3.5 rounded-2xl border transition-all ${
                goal.completed
                  ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                  : 'bg-zinc-800/60 border-zinc-700/60 text-zinc-200 hover:border-zinc-600'
              }`}
            >
              <div className="flex items-center space-x-3">
                <button
                  onClick={() => toggleGoalCompletion(goal.id)}
                  className={`w-6 h-6 rounded-lg flex items-center justify-center border transition-all ${
                    goal.completed
                      ? 'bg-emerald-500 border-emerald-400 text-black'
                      : 'border-zinc-500 hover:border-yellow-400 text-transparent'
                  }`}
                >
                  <CheckCircle2 size={16} className={goal.completed ? 'opacity-100' : 'opacity-0'} />
                </button>
                <div>
                  <span className={`text-sm font-bold block ${goal.completed ? 'line-through opacity-70' : 'text-white'}`}>
                    {goal.title}
                  </span>
                  <span className="text-[11px] text-zinc-400 font-medium">Prazo: {goal.targetDate}</span>
                </div>
              </div>

              <button
                onClick={() => handleDeleteGoal(goal.id)}
                className="text-zinc-500 hover:text-red-400 transition-colors p-1"
                title="Excluir meta"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>

        {/* Add custom goal form */}
        <form onSubmit={handleAddGoal} className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-zinc-800">
          <input
            type="text"
            placeholder="Nova meta (ex: Tocar 20 min por dia)..."
            value={newGoalTitle}
            onChange={(e) => setNewGoalTitle(e.target.value)}
            className="flex-1 bg-zinc-800 border border-zinc-700 rounded-xl px-4 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-yellow-500"
          />
          <input
            type="text"
            placeholder="Prazo (ex: Sexta)"
            value={newGoalDate}
            onChange={(e) => setNewGoalDate(e.target.value)}
            className="sm:w-36 bg-zinc-800 border border-zinc-700 rounded-xl px-3 py-2.5 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-yellow-500"
          />
          <button
            type="submit"
            className="bg-yellow-500 hover:bg-yellow-400 text-black font-black px-5 py-2.5 rounded-xl flex items-center justify-center space-x-2 text-sm transition-all shrink-0"
          >
            <Plus size={18} />
            <span>Adicionar Meta</span>
          </button>
        </form>
      </div>
      )}

      {(mode === 'all' || mode === 'goals') && (
        <div className="mt-6">
          <EnduranceGoalsPanel />
        </div>
      )}

    </div>
  </div>
);
}
