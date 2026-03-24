import React, { useState } from 'react';
import { supabase, hasSupabaseConfig } from '../lib/supabase';
import { LogIn, AlertCircle, Activity, Eye, EyeOff, CheckCircle2, XCircle, RefreshCw } from 'lucide-react';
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
  
  // Diagnostic state
  const [showDiagnostics, setShowDiagnostics] = useState(false);
  const [diagnosticResults, setDiagnosticResults] = useState<{
    connection: boolean | null;
    devicesTable: boolean | null;
    customersTable: boolean | null;
    setlistsTable: boolean | null;
  }>({
    connection: null,
    devicesTable: null,
    customersTable: null,
    setlistsTable: null,
  });
  const [runningDiagnostics, setRunningDiagnostics] = useState(false);

  const runDiagnostics = async () => {
    setRunningDiagnostics(true);
    
    const results = {
      connection: false,
      devicesTable: false,
      customersTable: false,
      setlistsTable: false,
    };

    try {
      // 1. Test Connection
      const { error: connError } = await supabase.auth.getSession();
      results.connection = !connError;

      // 2. Test 'devices' table
      const { error: devError } = await supabase.from('devices').select('id').limit(1);
      // 42P01 is the Postgres error code for "relation does not exist"
      results.devicesTable = devError?.code !== '42P01';

      // 3. Test 'customers' table
      const { error: custError } = await supabase.from('customers').select('id').limit(1);
      results.customersTable = custError?.code !== '42P01';

      // 4. Test 'setlists' table
      const { error: setlistError } = await supabase.from('setlists').select('id').limit(1);
      results.setlistsTable = setlistError?.code !== '42P01';

    } catch (err) {
      console.error("Diagnostic error:", err);
    } finally {
      setDiagnosticResults(results);
      setRunningDiagnostics(false);
    }
  };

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
          setAuthSuccess('Conta criada com sucesso! Verifique seu e-mail para confirmar o cadastro.');
        } else {
          setAuthSuccess('Conta criada com sucesso!');
        }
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

  if (showForgotPassword) {
    return <ForgotPasswordScreen onBack={() => setShowForgotPassword(false)} />;
  }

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
            {isSignUp ? 'Crie sua conta para começar' : 'Faça login para acessar seus estudos'}
          </p>
        </div>

        <div className="bg-zinc-900/80 backdrop-blur-xl border border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-2xl">
          {authError && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-500 px-4 py-3 rounded-xl mb-6 text-sm font-bold text-center">
              {authError}
            </div>
          )}
          {authSuccess && (
            <div className="bg-green-500/10 border border-green-500/20 text-green-500 px-4 py-3 rounded-xl mb-6 text-sm font-bold text-center">
              {authSuccess}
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
            
            <div>
              <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">Senha</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-black/50 border border-zinc-800 rounded-xl p-4 pr-12 text-white focus:outline-none focus:border-yellow-500 transition-colors"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white transition-colors"
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center space-x-2 bg-yellow-500 hover:bg-yellow-400 text-black font-black py-4 rounded-xl transition-transform active:scale-95 shadow-lg shadow-yellow-500/20 mt-8 disabled:opacity-50"
            >
              {loading ? (
                <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-black"></div>
              ) : (
                <>
                  <LogIn size={20} />
                  <span>{isSignUp ? 'Criar Conta' : 'Entrar no App'}</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-6 flex flex-col space-y-4 text-center text-sm">
            <button 
              type="button" 
              onClick={() => {
                setIsSignUp(!isSignUp);
                setAuthError('');
                setAuthSuccess('');
              }} 
              className="text-white font-bold hover:text-yellow-500 transition-colors"
            >
              {isSignUp ? 'Já tem uma conta? Entre aqui' : 'Não tem uma conta? Crie aqui'}
            </button>
            
            {!isSignUp && (
              <button type="button" onClick={() => setShowForgotPassword(true)} className="text-zinc-400 hover:text-yellow-500 transition-colors">
                Esqueceu sua senha?
              </button>
            )}

            <button 
              type="button" 
              onClick={() => {
                setShowDiagnostics(!showDiagnostics);
                if (!showDiagnostics) runDiagnostics();
              }} 
              className="text-zinc-600 hover:text-zinc-400 transition-colors mt-4 text-xs flex items-center justify-center space-x-1"
            >
              <Activity size={14} />
              <span>Diagnóstico do Sistema</span>
            </button>
          </div>
          
          {/* Diagnostic Panel */}
          {showDiagnostics && (
            <div className="mt-6 p-4 bg-black/40 border border-zinc-800 rounded-xl text-left">
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-sm font-bold text-white flex items-center space-x-2">
                  <Activity size={16} className="text-yellow-500" />
                  <span>Status do Supabase</span>
                </h4>
                <button 
                  onClick={runDiagnostics}
                  disabled={runningDiagnostics}
                  className="text-zinc-400 hover:text-white disabled:opacity-50"
                >
                  <RefreshCw size={16} className={runningDiagnostics ? "animate-spin" : ""} />
                </button>
              </div>
              
              <div className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-zinc-400">Conexão com Servidor:</span>
                  {diagnosticResults.connection === null ? <span className="text-zinc-600">...</span> : 
                   diagnosticResults.connection ? <CheckCircle2 size={16} className="text-green-500" /> : <XCircle size={16} className="text-red-500" />}
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-400">Tabela 'devices':</span>
                  {diagnosticResults.devicesTable === null ? <span className="text-zinc-600">...</span> : 
                   diagnosticResults.devicesTable ? <CheckCircle2 size={16} className="text-green-500" /> : <XCircle size={16} className="text-red-500" />}
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-400">Tabela 'customers':</span>
                  {diagnosticResults.customersTable === null ? <span className="text-zinc-600">...</span> : 
                   diagnosticResults.customersTable ? <CheckCircle2 size={16} className="text-green-500" /> : <XCircle size={16} className="text-red-500" />}
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-zinc-400">Tabela 'setlists':</span>
                  {diagnosticResults.setlistsTable === null ? <span className="text-zinc-600">...</span> : 
                   diagnosticResults.setlistsTable ? <CheckCircle2 size={16} className="text-green-500" /> : <XCircle size={16} className="text-red-500" />}
                </div>
              </div>
              
              {(!diagnosticResults.devicesTable || !diagnosticResults.customersTable || !diagnosticResults.setlistsTable) && !runningDiagnostics && (
                <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg text-xs text-red-400">
                  Algumas tabelas não foram encontradas. Verifique se você rodou os scripts SQL no painel do Supabase.
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
