import React, { useState } from 'react';
import { supabase, hasSupabaseConfig } from '../lib/supabase';
import { LogIn, AlertCircle, Activity, Eye, EyeOff, WifiOff } from 'lucide-react';
import ForgotPasswordScreen from './ForgotPasswordScreen';
import { getEdgeFunctionUrl } from '../lib/edgeFunctions';

interface AuthScreenProps {
  onEnterOfflineMode?: () => void;
}

export default function AuthScreen({ onEnterOfflineMode }: AuthScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [isFirstAccess, setIsFirstAccess] = useState(false);
  const [accountAlreadyActive, setAccountAlreadyActive] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasSupabaseConfig) return;

    setLoading(true);
    setAuthError('');
    setAuthSuccess('');

    try {
      const { data: authData, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setAuthError("E-mail ou senha inválidos");
        return;
      }

      if (authData?.user) {
        // Device validation is now handled entirely by App.tsx visually
        // which prevents window.confirm from being blocked in iframes and causing a silent logout.
      }
    } catch (error: any) {
      setAuthError(error.message || 'Erro ao autenticar.');
    } finally {
      setLoading(false);
    }
  };

  const handleFirstAccessEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasSupabaseConfig) return;

    setLoading(true);
    setAuthError('');
    setAuthSuccess('');
    setAccountAlreadyActive(false);

    const cleanEmail = email.trim().toLowerCase();

    try {
      const response = await fetch(getEdgeFunctionUrl('first-access'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const errorMsg = data.error || data.message;

        if (response.status === 400) {
          const lowerMsg = (errorMsg || '').toLowerCase();
          if (lowerMsg.includes('ativada') || lowerMsg.includes('ativa')) {
            setAccountAlreadyActive(true);
            throw new Error(errorMsg || 'Conta já ativada. Faça login ou recupere sua senha.');
          }
          throw new Error(errorMsg || 'Informe um e-mail válido.');
        }

        if (response.status === 404) {
          throw new Error(errorMsg || 'E-mail não encontrado. Verifique se utilizou o mesmo e-mail da compra.');
        }

        if (response.status === 500) {
          throw new Error('Erro no servidor. Tente novamente em alguns minutos.');
        }

        throw new Error(errorMsg || 'Erro ao processar solicitação.');
       }

      setAuthSuccess(
        data.message ||
          'E-mail enviado! Verifique sua caixa de entrada para cadastrar sua senha.'
      );
    } catch (error: any) {
      if (error.name === 'TypeError' && error.message?.includes('fetch')) {
        setAuthError('Não foi possível conectar. Verifique sua internet e tente novamente.');
      } else {
        setAuthError(error.message || 'Erro inesperado. Tente novamente.');
      }
    } finally {
      setLoading(false);
    }
  };

  if (showForgotPassword) {
    return <ForgotPasswordScreen onBack={() => setShowForgotPassword(false)} />;
  }

  if (!hasSupabaseConfig) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <p className="text-red-500">Supabase não configurado</p>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-black flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md -mt-12 sm:-mt-20">

        <div className="text-center mb-8 sm:mb-12">
          <div className="w-16 h-16 sm:w-20 sm:h-20 bg-yellow-500 rounded-2xl sm:rounded-3xl flex items-center justify-center mx-auto mb-4 shadow-lg shadow-yellow-500/20">
            <Activity className="text-black w-8 h-8 sm:w-10 sm:h-10" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Batera no Tempo</h1>
          <div className="text-zinc-400 mt-2 flex flex-col items-center">
            {isFirstAccess ? (
              <>
                <span className="text-yellow-500 font-black text-lg sm:text-xl uppercase tracking-widest mb-1">
                  Primeiro Acesso
                </span>
                <span className="text-xs sm:text-sm text-zinc-400 max-w-xs text-center">
                  Informe o e-mail usado na compra para validar o seu acesso
                </span>
              </>
            ) : (
              <div className="mt-2 flex flex-col sm:flex-row items-center justify-center gap-2">
                <span className="text-xs sm:text-sm font-bold text-white uppercase tracking-wider">
                  VALIDE SEU ACESSO
                </span>
                <button 
                  type="button"
                  onClick={() => {
                    setIsFirstAccess(true);
                    setAuthError('');
                    setAuthSuccess('');
                    setAccountAlreadyActive(false);
                  }}
                  className="bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs sm:text-sm px-4 py-2 rounded-xl transition-all shadow-lg shadow-emerald-500/20 active:scale-95 uppercase tracking-wider"
                >
                  CLIQUE AQUI
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="bg-zinc-900/80 backdrop-blur-md p-6 sm:p-8 rounded-3xl sm:rounded-[2rem] border border-zinc-800/50 shadow-2xl">

          {authError && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-500 p-3.5 rounded-xl mb-4 text-center text-sm font-medium">
              <p>{authError}</p>
              {accountAlreadyActive && (
                <button
                  type="button"
                  onClick={() => {
                    setShowForgotPassword(true);
                    setIsFirstAccess(false);
                    setAuthError('');
                    setAccountAlreadyActive(false);
                  }}
                  className="mt-2 text-xs font-bold text-yellow-500 hover:text-yellow-400 underline block mx-auto transition-colors"
                >
                  Já tem conta? Recupere sua senha
                </button>
              )}
            </div>
          )}

          {authSuccess && (
            <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 p-4 rounded-xl mb-4 text-center text-sm space-y-2">
              <p className="font-bold">{authSuccess}</p>
              <p className="text-xs text-zinc-400">
                Verifique também a caixa de spam. O link expira em 24 horas.
              </p>
            </div>
          )}

          {!isFirstAccess ? (
            // LOGIN FORM
            <form onSubmit={handleLogin} className="space-y-4">
              <div className="text-center pb-1">
                <span className="text-sm sm:text-base font-semibold text-zinc-300">
                  Faça login para acessar
                </span>
              </div>

              <input
                type="email"
                placeholder="Seu e-mail"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full p-3.5 sm:p-4 rounded-xl bg-black/50 border border-zinc-800 text-white placeholder:text-zinc-500 focus:ring-2 focus:ring-yellow-500/50 focus:border-yellow-500/50 transition-all outline-none"
                required
              />

              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Senha"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full p-3.5 sm:p-4 pr-12 rounded-xl bg-black/50 border border-zinc-800 text-white placeholder:text-zinc-500 focus:ring-2 focus:ring-yellow-500/50 focus:border-yellow-500/50 transition-all outline-none"
                  required
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white transition-colors p-1"
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-yellow-500 hover:bg-yellow-400 text-black font-bold p-3.5 sm:p-4 rounded-xl transition-all active:scale-[0.98] mt-2 disabled:opacity-50"
              >
                {loading ? "Carregando..." : "Entrar"}
              </button>
            </form>
          ) : (
            // FIRST ACCESS FORM
            <form onSubmit={handleFirstAccessEmail} className="space-y-4">
              <input
                type="email"
                placeholder="Seu e-mail de compra"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full p-3.5 sm:p-4 rounded-xl bg-black/50 border border-zinc-800 text-white placeholder:text-zinc-500 focus:ring-2 focus:ring-yellow-500/50 focus:border-yellow-500/50 transition-all outline-none"
                required
              />

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-yellow-500 hover:bg-yellow-400 text-black font-bold p-3.5 sm:p-4 rounded-xl transition-all active:scale-[0.98] mt-2 disabled:opacity-50"
              >
                {loading ? "Enviando..." : (authSuccess ? "Reenviar e-mail" : "Enviar link de acesso")}
              </button>
            </form>
          )}

          {isFirstAccess && (
            <div className="text-center mt-4">
              <button
                type="button"
                onClick={() => {
                  setIsFirstAccess(false);
                  setAuthError('');
                  setAuthSuccess('');
                  setAccountAlreadyActive(false);
                }}
                className="text-yellow-500 hover:text-yellow-400 transition-colors mt-2 text-sm font-medium"
              >
                Já tem conta? Entrar
              </button>
            </div>
          )}

          {!isFirstAccess && (
            <div className="text-center mt-4">
              <button
                onClick={() => setShowForgotPassword(true)}
                className="text-sm text-zinc-400 hover:text-white transition-colors"
              >
                Esqueceu a senha?
              </button>
            </div>
          )}

          {onEnterOfflineMode && (
            <div className="mt-6 pt-4 border-t border-zinc-800/80 text-center">
              <button
                type="button"
                onClick={onEnterOfflineMode}
                className="w-full py-3 px-4 rounded-xl bg-zinc-800/90 hover:bg-zinc-700 text-amber-400 font-bold border border-amber-500/30 flex items-center justify-center space-x-2 text-sm transition-all shadow-md active:scale-95 cursor-pointer"
              >
                <WifiOff size={16} />
                <span>Usar App Offline (Estudos Baixados)</span>
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}