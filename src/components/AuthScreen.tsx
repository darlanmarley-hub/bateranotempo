import React, { useState } from 'react';
import { supabase, hasSupabaseConfig } from '../lib/supabase';
import { LogIn, AlertCircle, Activity, Eye, EyeOff } from 'lucide-react';
import ForgotPasswordScreen from './ForgotPasswordScreen';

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
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setAuthError("E-mail ou senha inválidos");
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
    <div className="min-h-screen bg-black flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-md">

        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-yellow-500 rounded-3xl flex items-center justify-center mx-auto mb-4">
            <Activity size={40} className="text-black" />
          </div>
          <h1 className="text-3xl font-bold text-white">Batera no Tempo</h1>
          <div className="text-zinc-400 mt-2">
            {isFirstAccess 
              ? (firstAccessStep === 'email' ? <span className="text-yellow-500 font-black text-xl uppercase tracking-widest">Primeiro Acesso</span> : 'Crie sua senha') 
              : 'Faça login para acessar'}
          </div>
        </div>

        <div className="bg-zinc-900 p-6 rounded-3xl">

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
                className="w-full p-4 rounded bg-black text-white"
                required
              />

              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Senha"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full p-4 rounded bg-black text-white"
                  required
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-4 text-white"
                >
                  {showPassword ? <EyeOff /> : <Eye />}
                </button>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-yellow-500 text-black font-bold p-4 rounded"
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
                className="w-full p-4 rounded bg-black text-white disabled:opacity-50"
                required
              />

              {firstAccessStep === 'password' && (
                <div className="space-y-4">
                  <input
                    type="text"
                    placeholder="Primeiros 6 dígitos do CPF"
                    value={cpfPrefix}
                    onChange={(e) => setCpfPrefix(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full p-4 rounded bg-black text-white"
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
                      className="w-full p-4 rounded bg-black text-white"
                      required
                      minLength={6}
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-4 text-white"
                    >
                      {showPassword ? <EyeOff /> : <Eye />}
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-yellow-500 text-black font-bold p-4 rounded"
              >
                {loading ? "Carregando..." : (firstAccessStep === 'email' ? "Continuar" : "Criar Senha e Acessar")}
              </button>
            </form>
          )}

          <div className="text-center mt-4">
            <button
              onClick={() => {
                setIsFirstAccess(!isFirstAccess);
                setFirstAccessStep('email');
                setAuthError('');
                setAuthSuccess('');
              }}
              className="text-yellow-500 hover:text-yellow-400 transition-colors mt-2"
            >
              {isFirstAccess ? "Já tem conta? Entrar" : <span className="font-bold underline decoration-2 underline-offset-4 text-lg">Primeiro Acesso</span>}
            </button>
          </div>

          {!isFirstAccess && (
            <div className="text-center mt-2">
              <button
                onClick={() => setShowForgotPassword(true)}
                className="text-zinc-400"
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