import React, { useState } from 'react';
import { supabase, hasSupabaseConfig } from '../lib/supabase';
import { LogIn, AlertCircle, Activity, Eye, EyeOff } from 'lucide-react';
import ForgotPasswordScreen from './ForgotPasswordScreen';
import { getDeviceId } from '../utils/deviceId';

export default function AuthScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  
  const [isFirstAccess, setIsFirstAccess] = useState(false);
  const [firstAccessStep, setFirstAccessStep] = useState<'email' | 'password'>('email');
  const [cpfPrefix, setCpfPrefix] = useState('');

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
        const user = authData.user;
        const device_id = getDeviceId();

        try {
          // Verify user_sessions table
          const { data: dbSession, error: dbSessionError } = await supabase
            .from('user_sessions')
            .select('*')
            .eq('user_id', user.id)
            .maybeSingle();

          if (dbSessionError) throw dbSessionError;

          if (!dbSession || !dbSession.device_id) {
            // "caso em em user_sessions nao tenha device_id também, apenas salvar no banco."
            if (!dbSession) {
              await supabase.from('user_sessions').insert({
                user_id: user.id,
                device_id: device_id,
                revoked: false
              });
            } else {
              await supabase.from('user_sessions')
                .update({
                  device_id: device_id,
                  revoked: false
                })
                .eq('id', dbSession.id);
            }
          } else {
            // Check if device_id is equal to local device_id
            if (dbSession.device_id !== device_id) {
              // "se nao for, perguntar ao usuário se ele deseja mudar para o dispositivo atual."
              const confirmChange = window.confirm(
                "Sua conta já está ativa em outro dispositivo.\n\nDeseja alterar o acesso para este dispositivo atual e desconectar o outro aparelho?"
              );

              if (confirmChange) {
                await supabase.from('user_sessions')
                  .update({
                    device_id: device_id,
                    revoked: false
                  })
                  .eq('id', dbSession.id);
              } else {
                await supabase.auth.signOut();
                setLoading(false);
                return;
              }
            }
          }
        } catch (err) {
          console.error("Erro ao validar sessão do dispositivo:", err);
        }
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

    try {
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .eq('email', email)
        .eq('status', 'first-access')
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        setAuthError('E-mail não encontrado ou já ativado.');
        return;
      }

      setFirstAccessStep('password');
    } catch (error: any) {
      setAuthError(error.message || 'Erro ao verificar e-mail.');
    } finally {
      setLoading(false);
    }
  };

  const handleFirstAccessPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasSupabaseConfig) return;

    setLoading(true);
    setAuthError('');
    setAuthSuccess('');

    try {
      // 1. Sign in with the default password (first 6 digits of CPF)
      const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password: cpfPrefix,
      });

      if (signInError) {
        throw new Error('Os primeiros 6 dígitos do CPF estão incorretos.');
      }

      // 2. Update the user's password to the new one
      const { error: updateAuthError } = await supabase.auth.updateUser({
        password: password,
      });

      if (updateAuthError) throw updateAuthError;

      // 3. Update customer status to approved
      const { error: updateError } = await supabase
        .from('customers')
        .update({ status: 'approved' })
        .eq('email', email);

      if (updateError) throw updateError;

      // 4. Save/Update user_sessions with device_id
      if (signInData?.user) {
        const uId = signInData.user.id;
        const deviceId = getDeviceId();
        const { data: dbSession } = await supabase
          .from('user_sessions')
          .select('*')
          .eq('user_id', uId)
          .maybeSingle();

        if (!dbSession) {
          await supabase.from('user_sessions').insert({
            user_id: uId,
            device_id: deviceId,
            revoked: false
          });
        } else {
          await supabase.from('user_sessions')
            .update({
              device_id: deviceId,
              revoked: false
            })
            .eq('id', dbSession.id);
        }
      }

      setAuthSuccess('Senha atualizada e conta ativada com sucesso!');
    } catch (error: any) {
      setAuthError(error.message || 'Erro ao ativar conta.');
      // Sign out just in case it failed midway
      await supabase.auth.signOut();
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
            {isFirstAccess 
              ? (firstAccessStep === 'email' ? <span className="text-yellow-500 font-black text-lg sm:text-xl uppercase tracking-widest">Primeiro Acesso</span> : 'Crie sua senha') 
              : (
                <>
                  <span className="text-sm sm:text-base">Faça login para acessar</span>
                  <button 
                    type="button"
                    onClick={() => {
                      setIsFirstAccess(true);
                      setFirstAccessStep('email');
                      setAuthError('');
                      setAuthSuccess('');
                    }}
                    className="mt-5 text-base sm:text-lg text-zinc-400 hover:text-yellow-500 transition-colors"
                  >
                    <span className="font-bold text-white">PRIMEIRA VEZ AQUI?</span> <span className="underline decoration-yellow-500/50 underline-offset-4">Cadastre-se aqui!</span>
                  </button>
                </>
              )}
          </div>
        </div>

        <div className="bg-zinc-900/80 backdrop-blur-md p-6 sm:p-8 rounded-3xl sm:rounded-[2rem] border border-zinc-800/50 shadow-2xl">

          {authError && (
            <div className="bg-red-500/10 text-red-500 p-3 rounded mb-4 text-center">
              {authError}
            </div>
          )}

          {authSuccess && (
            <div className="bg-green-500/10 text-green-500 p-3 rounded mb-4 text-center">
              {authSuccess}
            </div>
          )}

          {!isFirstAccess ? (
            // LOGIN FORM
            <form onSubmit={handleLogin} className="space-y-4">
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
                className="w-full bg-yellow-500 hover:bg-yellow-400 text-black font-bold p-3.5 sm:p-4 rounded-xl transition-all active:scale-[0.98] mt-2"
              >
                {loading ? "Carregando..." : "Entrar"}
              </button>
            </form>
          ) : (
            // FIRST ACCESS FORM
            <form onSubmit={firstAccessStep === 'email' ? handleFirstAccessEmail : handleFirstAccessPassword} className="space-y-4">
              <input
                type="email"
                placeholder="Seu e-mail de compra"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={firstAccessStep === 'password'}
                className="w-full p-3.5 sm:p-4 rounded-xl bg-black/50 border border-zinc-800 text-white placeholder:text-zinc-500 focus:ring-2 focus:ring-yellow-500/50 focus:border-yellow-500/50 transition-all outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                required
              />

              {firstAccessStep === 'password' && (
                <div className="space-y-4">
                  <input
                    type="text"
                    placeholder="Primeiros 6 dígitos do CPF"
                    value={cpfPrefix}
                    onChange={(e) => setCpfPrefix(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full p-3.5 sm:p-4 rounded-xl bg-black/50 border border-zinc-800 text-white placeholder:text-zinc-500 focus:ring-2 focus:ring-yellow-500/50 focus:border-yellow-500/50 transition-all outline-none"
                    required
                    maxLength={6}
                    minLength={6}
                  />

                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      placeholder="Crie uma nova senha"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full p-3.5 sm:p-4 pr-12 rounded-xl bg-black/50 border border-zinc-800 text-white placeholder:text-zinc-500 focus:ring-2 focus:ring-yellow-500/50 focus:border-yellow-500/50 transition-all outline-none"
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
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-yellow-500 hover:bg-yellow-400 text-black font-bold p-3.5 sm:p-4 rounded-xl transition-all active:scale-[0.98] mt-2"
              >
                {loading ? "Carregando..." : (firstAccessStep === 'email' ? "Continuar" : "Criar Senha e Acessar")}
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
                }}
                className="text-yellow-500 hover:text-yellow-400 transition-colors mt-2"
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

        </div>
      </div>
    </div>
  );
}