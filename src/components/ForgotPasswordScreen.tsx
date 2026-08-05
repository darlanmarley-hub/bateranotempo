import React, { useState } from 'react';
import { supabase } from '../lib/supabase';
import { KeyRound, ArrowLeft, Activity } from 'lucide-react';
import { getEdgeFunctionUrl } from '../lib/edgeFunctions';

interface ForgotPasswordScreenProps {
  onBack: () => void;
}

export default function ForgotPasswordScreen({ onBack }: ForgotPasswordScreenProps) {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error', text: string } | null>(null);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      const response = await fetch(getEdgeFunctionUrl('recovery-password'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
      });

      if (!response.ok) {
        let errorMsg = 'Erro ao processar solicitação de recuperação.';
        try {
          const errorData = await response.json();
          errorMsg = errorData.message || errorData.error || errorMsg;
        } catch (e) {
          // Fallback se não for JSON ou não tiver mensagem de erro amigável
        }
        throw new Error(errorMsg);
      }
      
      setMessage({
        type: 'success',
        text: 'E-mail de recuperação enviado! Verifique sua caixa de entrada.'
      });
    } catch (error: any) {
      setMessage({
        type: 'error',
        text: error.message || 'Ocorreu um erro ao enviar o e-mail.'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-black flex flex-col items-center justify-center p-6 relative overflow-hidden">
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-yellow-500/20 rounded-full blur-[120px] pointer-events-none"></div>

      <div className="w-full max-w-md z-10">
        <div className="flex flex-col items-center text-center mb-10">
          <div className="flex items-center justify-center w-20 h-20 bg-yellow-500 rounded-3xl mb-6 shadow-2xl shadow-yellow-500/20 transform rotate-3">
            <Activity size={40} className="text-black -rotate-3" />
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight mb-2">Recuperar Senha</h1>
          <p className="text-zinc-400">
            Digite seu e-mail para receber um link de recuperação
          </p>
        </div>

        <div className="bg-zinc-900/80 backdrop-blur-xl border border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-2xl">
          {message && (
            <div className={`px-4 py-3 rounded-xl mb-6 text-sm font-bold text-center border ${
              message.type === 'success' 
                ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-500' 
                : 'bg-red-500/10 border-red-500/20 text-red-500'
            }`}>
              {message.text}
            </div>
          )}

          <form onSubmit={handleReset} className="space-y-5">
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

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center space-x-2 bg-yellow-500 hover:bg-yellow-400 text-black font-black py-4 rounded-xl transition-transform active:scale-95 shadow-lg shadow-yellow-500/20 mt-8 disabled:opacity-50"
            >
              {loading ? (
                <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-black"></div>
              ) : (
                <>
                  <KeyRound size={20} />
                  <span>Enviar E-mail de Recuperação</span>
                </>
              )}
            </button>
          </form>

          <div className="mt-6 flex justify-center">
            <button 
              type="button" 
              onClick={onBack} 
              className="flex items-center space-x-2 text-zinc-400 hover:text-yellow-500 transition-colors text-sm font-bold"
            >
              <ArrowLeft size={16} />
              <span>Voltar para o Login</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
