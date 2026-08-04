import React, { useState } from 'react';
import { supabase, hasSupabaseConfig } from '../lib/supabase';
import { Activity, Eye, EyeOff, UserPlus, LogIn, CheckCircle2 } from 'lucide-react';
import ForgotPasswordScreen from './ForgotPasswordScreen';
import { getDeviceId } from '../utils/deviceId';

export default function AuthScreen() {
  const [mode, setMode] = useState<'login' | 'register'>('register');
  
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');
  const [showForgotPassword, setShowForgotPassword] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasSupabaseConfig) return;

    setLoading(true);
    setAuthError('');
    setAuthSuccess('');

    try {
      const { data: authData, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setAuthError("E-mail ou senha inválidos.");
        return;
      }

      if (authData?.user) {
        // Track session device
        const deviceId = getDeviceId();
        const uId = authData.user.id;
        const { data: dbSession } = await supabase
          .from('user_sessions')
          .select('*')
          .eq('user_id', uId)
          .maybeSingle();

        await supabase.from('user_sessions').upsert({
          id: dbSession?.id,
          user_id: uId,
          device_id: deviceId,
          revoked: false
        }, { onConflict: 'user_id' });
      }
    } catch (error: any) {
      setAuthError(error.message || 'Erro ao autenticar.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasSupabaseConfig) return;

    setAuthError('');
    setAuthSuccess('');

    if (password.length < 6) {
      setAuthError('A senha deve ter pelo menos 6 caracteres.');
      return;
    }

    if (password !== confirmPassword) {
      setAuthError('As senhas não coincidem.');
      return;
    }

    setLoading(true);

    try {
      const cleanEmail = email.trim().toLowerCase();
      const cleanName = name.trim() || cleanEmail.split('@')[0];

      // 1. Try server registration endpoint first
      let registeredViaApi = false;
      try {
        const response = await fetch('/api/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: cleanName,
            email: cleanEmail,
            password
          })
        });

        if (response.ok) {
          registeredViaApi = true;
        } else {
          const errRes = await response.json().catch(() => ({}));
          if (errRes.error) {
            console.warn('API Registration notice:', errRes.error);
          }
        }
      } catch (err) {
        console.warn('Server API not reachable, falling back to client Supabase registration:', err);
      }

      // 2. Fallback to direct Supabase Auth client signup if API wasn't reachable
      if (!registeredViaApi) {
        const { error: signUpError } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            data: { name: cleanName }
          }
        });

        if (signUpError && !signUpError.message.includes('already registered')) {
          throw signUpError;
        }
      }

      // 3. Log the user in with their credentials
      const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (signInError) {
        throw new Error('Conta criada! Faça login com seu e-mail e senha.');
      }

      // 4. Save/Update user_sessions with device_id
      if (signInData?.user) {
        const uId = signInData.user.id;
        const deviceId = getDeviceId();
        const { data: dbSession } = await supabase
          .from('user_sessions')
          .select('*')
          .eq('user_id', uId)
          .maybeSingle();

        await supabase.from('user_sessions').upsert({
          id: dbSession?.id,
          user_id: uId,
          device_id: deviceId,
          revoked: false
        }, { onConflict: 'user_id' });
      }

      setAuthSuccess('Conta criada e ativada com sucesso! Entrando...');
    } catch (error: any) {
      setAuthError(error.message || 'Erro ao realizar cadastro.');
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
        <p className="text-red-500 font-bold">Supabase não configurado</p>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-black flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md -mt-8 sm:-mt-16">

        {/* Header Logo */}
        <div className="text-center mb-6 sm:mb-8">
          <div className="w-16 h-16 sm:w-20 sm:h-20 bg-yellow-500 rounded-2xl sm:rounded-3xl flex items-center justify-center mx-auto mb-3 shadow-lg shadow-yellow-500/20">
            <Activity className="text-black w-8 h-8 sm:w-10 sm:h-10" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">Batera no Tempo</h1>
          
          {/* Toggle Switch */}
          <div className="mt-4 inline-flex p-1 bg-zinc-900 border border-zinc-800 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setAuthError('');
                setAuthSuccess('');
              }}
              className={`px-5 py-2 text-sm font-bold rounded-xl transition-all ${
                mode === 'login'
                  ? 'bg-yellow-500 text-black shadow-md'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Entrar
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setAuthError('');
                setAuthSuccess('');
              }}
              className={`px-5 py-2 text-sm font-bold rounded-xl transition-all ${
                mode === 'register'
                  ? 'bg-yellow-500 text-black shadow-md'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Cadastrar-se
            </button>
          </div>
        </div>

        {/* Card Form */}
        <div className="bg-zinc-900/80 backdrop-blur-md p-6 sm:p-8 rounded-3xl border border-zinc-800/50 shadow-2xl">

          {authError && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-xl mb-4 text-center text-sm font-semibold">
              {authError}
            </div>
          )}

          {authSuccess && (
            <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 p-3 rounded-xl mb-4 text-center text-sm font-semibold flex items-center justify-center space-x-2">
              <CheckCircle2 size={18} />
              <span>{authSuccess}</span>
            </div>
          )}

          {mode === 'login' ? (
            /* LOGIN FORM */
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5">E-mail</label>
                <input
                  type="email"
                  placeholder="seu@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full p-3.5 rounded-xl bg-black/50 border border-zinc-800 text-white placeholder:text-zinc-600 focus:ring-2 focus:ring-yellow-500/50 focus:border-yellow-500/50 transition-all outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5">Senha</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="Sua senha"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full p-3.5 pr-12 rounded-xl bg-black/50 border border-zinc-800 text-white placeholder:text-zinc-600 focus:ring-2 focus:ring-yellow-500/50 focus:border-yellow-500/50 transition-all outline-none"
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
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-yellow-500 hover:bg-yellow-400 text-black font-bold p-3.5 sm:p-4 rounded-xl transition-all active:scale-[0.98] mt-2 flex items-center justify-center space-x-2 disabled:opacity-50"
              >
                {loading ? (
                  <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-black"></div>
                ) : (
                  <>
                    <LogIn size={20} />
                    <span>Entrar</span>
                  </>
                )}
              </button>

              <div className="flex justify-between items-center text-xs text-zinc-400 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForgotPassword(true)}
                  className="hover:text-white transition-colors"
                >
                  Esqueceu a senha?
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setAuthError('');
                    setAuthSuccess('');
                  }}
                  className="text-yellow-500 hover:underline font-bold"
                >
                  Criar uma conta
                </button>
              </div>
            </form>
          ) : (
            /* REGISTER / CADASTRO FORM */
            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5">Nome Completo</label>
                <input
                  type="text"
                  placeholder="Seu nome"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full p-3.5 rounded-xl bg-black/50 border border-zinc-800 text-white placeholder:text-zinc-600 focus:ring-2 focus:ring-yellow-500/50 focus:border-yellow-500/50 transition-all outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5">E-mail</label>
                <input
                  type="email"
                  placeholder="seu@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full p-3.5 rounded-xl bg-black/50 border border-zinc-800 text-white placeholder:text-zinc-600 focus:ring-2 focus:ring-yellow-500/50 focus:border-yellow-500/50 transition-all outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5">Senha (mínimo 6 caracteres)</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    placeholder="Crie uma senha"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full p-3.5 pr-12 rounded-xl bg-black/50 border border-zinc-800 text-white placeholder:text-zinc-600 focus:ring-2 focus:ring-yellow-500/50 focus:border-yellow-500/50 transition-all outline-none"
                    required
                    minLength={6}
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white transition-colors p-1"
                  >
                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1.5">Confirmar Senha</label>
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Repita a senha"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full p-3.5 rounded-xl bg-black/50 border border-zinc-800 text-white placeholder:text-zinc-600 focus:ring-2 focus:ring-yellow-500/50 focus:border-yellow-500/50 transition-all outline-none"
                  required
                  minLength={6}
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-yellow-500 hover:bg-yellow-400 text-black font-bold p-3.5 sm:p-4 rounded-xl transition-all active:scale-[0.98] mt-2 flex items-center justify-center space-x-2 disabled:opacity-50"
              >
                {loading ? (
                  <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-black"></div>
                ) : (
                  <>
                    <UserPlus size={20} />
                    <span>Criar Conta e Acessar</span>
                  </>
                )}
              </button>

              <div className="text-center text-xs text-zinc-400 pt-2">
                <span>Já possui uma conta? </span>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setAuthError('');
                    setAuthSuccess('');
                  }}
                  className="text-yellow-500 hover:underline font-bold"
                >
                  Fazer Login
                </button>
              </div>
            </form>
          )}

        </div>
      </div>
    </div>
  );
}