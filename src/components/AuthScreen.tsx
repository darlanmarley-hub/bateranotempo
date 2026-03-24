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
  const [isSignUp, setIsSignUp] = useState(false);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasSupabaseConfig) return;

    setLoading(true);
    setAuthError('');
    setAuthSuccess('');

    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
        });

        if (error) throw error;

        if (data.user && !data.session) {
          setAuthSuccess('Conta criada! Verifique seu e-mail.');
        } else {
          setAuthSuccess('Conta criada com sucesso!');
        }

      } else {
        // 🔐 LOGIN
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) throw error;

        // 🔒 VERIFICAR SE COMPROU
        const { data: customer, error: customerError } = await supabase
          .from("customers")
          .select("*")
          .eq("email", email)
          .eq("status", "approved")
          .single();

        if (customerError || !customer) {
          await supabase.auth.signOut();
          throw new Error("Acesso negado. Você não possui uma compra ativa.");
        }
      }

    } catch (error: any) {
      setAuthError(error.message || 'Erro ao autenticar.');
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
          <p className="text-zinc-400">
            {isSignUp ? 'Crie sua conta' : 'Faça login para acessar'}
          </p>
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

          <form onSubmit={handleAuth} className="space-y-4">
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
              {loading ? "Carregando..." : isSignUp ? "Criar conta" : "Entrar"}
            </button>
          </form>

          <div className="text-center mt-4">
            <button
              onClick={() => setIsSignUp(!isSignUp)}
              className="text-yellow-500"
            >
              {isSignUp ? "Já tem conta? Entrar" : "Criar conta"}
            </button>
          </div>

          {!isSignUp && (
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