import React, { useState, useEffect } from 'react';
import { supabase, hasSupabaseConfig } from '../lib/supabase';
import { Lock, AlertCircle, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { getEdgeFunctionUrl } from '../lib/edgeFunctions';

export default function ChangePasswordScreen() {
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [authChecking, setAuthChecking] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const urlParams = new URLSearchParams(window.location.search);
  const isFirstAccessLink = Boolean(urlParams.get('id') && urlParams.get('code'));

  useEffect(() => {
    const idParam = urlParams.get('id');
    const codeParam = urlParams.get('code');

    if (idParam && codeParam) {
      setIsAuthenticated(true);
      setAuthChecking(false);
      return;
    }

    if (!hasSupabaseConfig) {
      setError('Configuração do Supabase ausente.');
      setAuthChecking(false);
      return;
    }

    // Give Supabase a moment to process the hash/recovery session
    const checkUser = async () => {
      // Delay check slightly to let any hash parameters handle session setup
      await new Promise(resolve => setTimeout(resolve, 800));
      
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        setIsAuthenticated(true);
      } else {
        // Double check directly via user
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          setIsAuthenticated(true);
        } else {
          setIsAuthenticated(false);
        }
      }
      setAuthChecking(false);
    };

    checkUser();

    // Listen to auth state updates in case it resolves slightly later
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        setIsAuthenticated(true);
        setAuthChecking(false);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const handleSetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (novaSenha.length < 6) {
      setError('A senha deve ter pelo menos 6 caracteres.');
      return;
    }

    if (novaSenha !== confirmPassword) {
      setError('As senhas não coincidem.');
      return;
    }

    setLoading(true);

    try {
      const idParam = urlParams.get('id');
      const codeParam = urlParams.get('code');

      if (idParam && codeParam) {
        const response = await fetch(getEdgeFunctionUrl('change-password'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            user_id: idParam,
            code: codeParam,
            password: novaSenha,
          }),
        });

        if (!response.ok) {
          let errorMsg = 'Erro ao alterar a senha.';
          try {
            const errorData = await response.json();
            errorMsg = errorData.message || errorData.error || errorMsg;
          } catch (e) {
            // fallback
          }
          throw new Error(errorMsg);
        }
      } else {
        // Fallback para comportamento padrão do Supabase
        const { error } = await supabase.auth.updateUser({
          password: novaSenha
        });

        if (error) throw error;
      }

      setSuccess(true);
      setTimeout(() => {
        window.location.href = '/';
      }, 2000);
    } catch (err: any) {
      console.error('Error setting password:', err);
      setError(err.message || 'Ocorreu um erro ao definir a senha.');
    } finally {
      setLoading(false);
    }
  };

  if (authChecking) {
    return (
      <div className="min-h-[100dvh] bg-black flex flex-col items-center justify-center p-6 text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-yellow-500 mb-4"></div>
        <p className="text-zinc-400 font-medium">Verificando autenticação...</p>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-black flex flex-col items-center justify-center p-6 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-yellow-500/10 rounded-full blur-[120px] pointer-events-none"></div>

      <div className="w-full max-w-md z-10">
        <div className="flex flex-col items-center text-center mb-10">
          <div className="flex items-center justify-center w-20 h-20 bg-yellow-500 rounded-3xl mb-6 shadow-2xl shadow-yellow-500/20 transform rotate-3">
            <Lock size={40} className="text-black -rotate-3" />
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight mb-2">
            {isFirstAccessLink ? 'Ativar Conta' : 'Alterar Senha'}
          </h1>
          <p className="text-zinc-400">
            {isFirstAccessLink
              ? 'Cadastre sua senha para ativar sua conta'
              : 'Crie uma nova senha segura para acessar sua conta'}
          </p>
        </div>

        <div className="bg-zinc-900/80 backdrop-blur-xl border border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-2xl">
          {!isAuthenticated ? (
            <div className="text-center py-4 space-y-4">
              <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl flex flex-col items-center space-y-2">
                <AlertCircle size={32} className="shrink-0 text-red-500" />
                <h3 className="font-bold text-white text-base">Não Autenticado</h3>
                <p className="text-zinc-400 text-sm">
                  O link de ativação ou recuperação de senha pode ter expirado ou é inválido.
                </p>
              </div>
              <button
                onClick={() => window.location.href = '/'}
                className="w-full bg-zinc-800 hover:bg-zinc-700 text-white font-bold py-3 px-4 rounded-xl transition-colors border border-zinc-800"
              >
                Voltar para o Início
              </button>
            </div>
          ) : success ? (
            <div className="bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 p-4 rounded-xl flex items-center space-x-3">
              <CheckCircle2 size={24} className="shrink-0" />
              <p className="font-bold">
                {isFirstAccessLink
                  ? 'Conta ativada com sucesso! Redirecionando...'
                  : 'Senha alterada com sucesso! Redirecionando...'}
              </p>
            </div>
          ) : (
            <form onSubmit={handleSetPassword} className="space-y-5">
              {error && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-xl flex items-start space-x-3 text-sm font-bold">
                  <AlertCircle size={18} className="shrink-0 mt-0.5" />
                  <p>{error}</p>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">Nova Senha</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={novaSenha}
                    onChange={(e) => setNovaSenha(e.target.value)}
                    className="w-full bg-black/50 border border-zinc-800 rounded-xl p-4 pr-12 text-white focus:outline-none focus:border-yellow-500 transition-colors"
                    placeholder="Mínimo 6 caracteres"
                    required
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

              <div>
                <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">Confirmar Senha</label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full bg-black/50 border border-zinc-800 rounded-xl p-4 pr-12 text-white focus:outline-none focus:border-yellow-500 transition-colors"
                    placeholder="Digite a senha novamente"
                    required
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
                className="w-full flex items-center justify-center space-x-2 bg-yellow-500 hover:bg-yellow-400 text-black font-black py-4 rounded-xl transition-transform active:scale-95 shadow-lg shadow-yellow-500/10 mt-8 disabled:opacity-50"
              >
                {loading ? (
                  <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-black"></div>
                ) : (
                  <>
                    <Lock size={20} />
                    <span>Confirmar Mudança de Senha</span>
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
