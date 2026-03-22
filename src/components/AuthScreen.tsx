import React, { useState } from 'react';
import { supabase, hasSupabaseConfig } from '../lib/supabase';
import { LogIn, UserPlus, AlertCircle, Activity, KeyRound } from 'lucide-react';

export default function AuthScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'signup' | 'reset'>('login');

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasSupabaseConfig) return;
    
    setLoading(true);
    setAuthError('');

    try {
      if (authMode === 'signup') {
        const { error } = await supabase.auth.signUp({
          email,
          password,
        });
        if (error) throw error;
        alert('Cadastro realizado! Verifique seu e-mail para confirmar (se necessário) ou faça login.');
        setAuthMode('login');
      } else if (authMode === 'reset') {
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/#type=recovery`,
        });
        if (error) throw error;
        alert('E-mail de recuperação enviado! Verifique sua caixa de entrada.');
        setAuthMode('login');
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
      }
    } catch (error: any) {
      setAuthError(error.message || 'Ocorreu um erro durante a autenticação.');
    } finally {
      setLoading(false);
    }
  };

  if (!hasSupabaseConfig) {
    return (
      <div className="min-h-[100dvh] bg-black flex flex-col items-center justify-center p-6">
        <div className="flex items-center justify-center w-16 h-16 bg-yellow-500 rounded-3xl mb-8 shadow-lg shadow-yellow-500/20">
          <Activity size={32} className="text-black" />
        </div>
        <div className="bg-red-500/10 border border-red-500/20 rounded-3xl p-6 flex flex-col items-center text-center space-y-4 max-w-md w-full">
          <AlertCircle className="text-red-500" size={48} />
          <h3 className="text-xl font-bold text-white">Supabase Não Configurado</h3>
          <p className="text-zinc-400 text-sm">
            Para acessar o aplicativo, você precisa configurar as variáveis de ambiente do Supabase.
          </p>
          <div className="bg-black/50 p-4 rounded-xl w-full text-left border border-red-500/10">
            <p className="text-xs font-mono text-zinc-500 mb-2">Adicione as seguintes chaves no painel de Secrets do AI Studio:</p>
            <ul className="text-xs font-mono text-yellow-500 space-y-1">
              <li>VITE_SUPABASE_URL</li>
              <li>VITE_SUPABASE_ANON_KEY</li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-black flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-yellow-500/20 rounded-full blur-[120px] pointer-events-none"></div>

      <div className="w-full max-w-md z-10">
        <div className="flex flex-col items-center text-center mb-10">
          <div className="flex items-center justify-center w-20 h-20 bg-yellow-500 rounded-3xl mb-6 shadow-2xl shadow-yellow-500/20 transform rotate-3">
            <Activity size={40} className="text-black -rotate-3" />
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight mb-2">Batera no Tempo</h1>
          <p className="text-zinc-400">
            {authMode === 'login' ? 'Faça login para acessar seus estudos' : authMode === 'signup' ? 'Crie sua conta para começar a praticar' : 'Recupere o acesso à sua conta'}
          </p>
        </div>

        <div className="bg-zinc-900/80 backdrop-blur-xl border border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-2xl">
          {authError && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-500 px-4 py-3 rounded-xl mb-6 text-sm font-bold text-center">
              {authError}
            </div>
          )}

          <form onSubmit={handleAuth} className="space-y-5">
            <div>
              <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">E-mail</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-black/50 border border-zinc-800 rounded-xl p-4 text-white focus:outline-none focus:border-yellow-500 transition-colors"
                placeholder="seu@email.com"
              />
            </div>
            
            {authMode !== 'reset' && (
              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">Senha</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-black/50 border border-zinc-800 rounded-xl p-4 text-white focus:outline-none focus:border-yellow-500 transition-colors"
                  placeholder="••••••••"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center space-x-2 bg-yellow-500 hover:bg-yellow-400 text-black font-black py-4 rounded-xl transition-transform active:scale-95 shadow-lg shadow-yellow-500/20 mt-8 disabled:opacity-50"
            >
              {loading ? (
                <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-black"></div>
              ) : (
                <>
                  {authMode === 'login' ? <LogIn size={20} /> : authMode === 'signup' ? <UserPlus size={20} /> : <KeyRound size={20} />}
                  <span>{authMode === 'login' ? 'Entrar no App' : authMode === 'signup' ? 'Criar Conta' : 'Enviar E-mail de Recuperação'}</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-6 flex flex-col space-y-3 text-center text-sm">
            {authMode === 'login' ? (
              <>
                <button type="button" onClick={() => setAuthMode('reset')} className="text-zinc-400 hover:text-yellow-500 transition-colors">
                  Esqueceu sua senha?
                </button>
                <button type="button" onClick={() => setAuthMode('signup')} className="text-zinc-400 hover:text-yellow-500 transition-colors">
                  Não tem uma conta? <span className="text-white font-bold">Criar agora</span>
                </button>
              </>
            ) : (
              <button type="button" onClick={() => setAuthMode('login')} className="text-zinc-400 hover:text-yellow-500 transition-colors">
                Voltar para o Login
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
