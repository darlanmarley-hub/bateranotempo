import React, { useState, useEffect } from 'react';
import { Target, CheckCircle2, Lock, Sparkles, Plus, Trash2, BookOpen, Flame, Trophy, Award } from 'lucide-react';

interface BonusViewProps {
  onNavigateToStudies?: () => void;
}

interface Achievement {
  id: string;
  title: string;
  description: string;
  requiredCount: number;
  icon: string;
}

interface CustomGoal {
  id: string;
  title: string;
  targetDate: string;
  completed: boolean;
}

const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'first_step',
    title: 'Primeira Baquetada',
    description: 'Concluiu o 1º estudo na plataforma',
    requiredCount: 1,
    icon: '🎯'
  },
  {
    id: 'steady_rhythm',
    title: 'Ritmo Firme',
    description: 'Concluiu 5 estudos com sucesso',
    requiredCount: 5,
    icon: '🔥'
  },
  {
    id: 'groove_master',
    title: 'Mestre do Groove',
    description: 'Concluiu 15 estudos práticos',
    requiredCount: 15,
    icon: '⚡'
  },
  {
    id: 'speed_demon',
    title: 'Lenda do Tempo',
    description: 'Concluiu 30 estudos avançados',
    requiredCount: 30,
    icon: '🏆'
  },
  {
    id: 'rudiment_king',
    title: 'Mestre dos 40 Rudimentos',
    description: 'Concluiu todos os 40 rudimentos!',
    requiredCount: 40,
    icon: '👑'
  }
];

export default function BonusView({ onNavigateToStudies }: BonusViewProps) {
  const [studiedExercises, setStudiedExercises] = useState<string[]>([]);
  const [customGoals, setCustomGoals] = useState<CustomGoal[]>(() => {
    try {
      const saved = localStorage.getItem('batera_custom_goals');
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

  useEffect(() => {
    try {
      const savedStudied = localStorage.getItem('studiedExercises');
      if (savedStudied) {
        setStudiedExercises(JSON.parse(savedStudied));
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('batera_custom_goals', JSON.stringify(customGoals));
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
    <div className="absolute inset-0 flex flex-col bg-black p-4 sm:p-6 md:p-8 pt-8 sm:pt-10 md:pt-12 overflow-y-auto pb-36 sm:pb-44">
      <div className="max-w-6xl mx-auto w-full space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <Target className="text-yellow-500" size={32} />
            <div>
              <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">Metas Alcançadas</h2>
              <p className="text-xs sm:text-sm text-zinc-400">Defina suas metas e acompanhe suas conquistas nos estudos de bateria!</p>
            </div>
          </div>
        </div>

      {/* Progress & Level Banner */}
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

      {/* METAS DE ESTUDO SECTION */}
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

      {/* Badges & Achievements Grid */}
      <div className="mb-10">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-black text-white flex items-center space-x-2">
            <Sparkles className="text-yellow-500" size={20} />
            <span>Metas Alcançadas nos Estudos</span>
          </h3>
          {onNavigateToStudies && (
            <button
              onClick={onNavigateToStudies}
              className="text-xs text-yellow-400 hover:text-yellow-300 font-bold flex items-center space-x-1"
            >
              <BookOpen size={14} />
              <span>Ir para os Estudos</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
          {ACHIEVEMENTS.map(ach => {
            const isUnlocked = totalStudied >= ach.requiredCount;
            return (
              <div 
                key={ach.id}
                className={`rounded-2xl p-4 border flex flex-col items-center text-center transition-all ${
                  isUnlocked 
                    ? 'bg-zinc-900/90 border-yellow-500/50 shadow-lg shadow-yellow-500/10' 
                    : 'bg-zinc-950/60 border-zinc-800/80 opacity-60'
                }`}
              >
                <div className="text-3xl mb-2 relative">
                  {ach.icon}
                  {isUnlocked ? (
                    <CheckCircle2 size={16} className="text-emerald-400 absolute -top-1 -right-2 bg-black rounded-full" />
                  ) : (
                    <Lock size={14} className="text-zinc-500 absolute -top-1 -right-2 bg-black rounded-full" />
                  )}
                </div>
                <h4 className="text-xs font-black text-white leading-tight mb-1">{ach.title}</h4>
                <p className="text-[10px] text-zinc-400 leading-tight">{ach.description}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  </div>
);
}
