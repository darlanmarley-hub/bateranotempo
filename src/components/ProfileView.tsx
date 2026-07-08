import React, { useState, useEffect } from 'react';
import { supabase, hasSupabaseConfig } from '../lib/supabase';
import type { User } from '@supabase/supabase-js';
import { LogOut, User as UserIcon, AlertCircle, Save, RefreshCw, Download } from 'lucide-react';

export default function ProfileView() {
  const handleRefresh = () => {
    window.location.reload();
  };
  const [user, setUser] = useState<User | null>(null);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  useEffect(() => {
    if (!hasSupabaseConfig) return;

    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setDeferredPrompt(null);
      }
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut({ scope: 'local' });
  };

  if (!hasSupabaseConfig) {
    return (
      <div className="absolute inset-0 flex flex-col p-4 sm:p-6 overflow-y-auto pb-24 sm:pb-28">
        <div className="flex items-center space-x-3 mb-6">
          <UserIcon className="text-yellow-500" size={28} />
          <h2 className="text-2xl font-black text-white tracking-tight">Perfil & Nuvem</h2>
        </div>
        
        <div className="bg-red-500/10 border border-red-500/20 rounded-3xl p-6 flex flex-col items-center text-center space-y-4">
          <AlertCircle className="text-red-500" size={48} />
          <h3 className="text-xl font-bold text-white">Supabase Não Configurado</h3>
          <p className="text-zinc-400 text-sm">
            Para ativar o login e o salvamento na nuvem, você precisa configurar as variáveis de ambiente do Supabase.
          </p>
        </div>

        <div className="mt-6 bg-zinc-900 border border-zinc-800 rounded-3xl p-6 shadow-lg">
          <h3 className="text-lg font-bold text-white mb-2">Atualizar App</h3>
          <p className="text-zinc-400 text-sm mb-4">
            Se o aplicativo estiver apresentando problemas ou você quiser recarregar a versão mais recente, clique no botão abaixo.
          </p>
          <button
            onClick={handleRefresh}
            className="w-full flex items-center justify-center space-x-2 bg-zinc-800 hover:bg-zinc-700 text-white font-bold py-3 rounded-xl transition-colors"
          >
            <RefreshCw size={18} />
            <span>Recarregar Aplicativo</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="absolute inset-0 flex flex-col p-4 sm:p-6 overflow-y-auto pb-24 sm:pb-28">
      <div className="flex items-center space-x-3 mb-6">
        <UserIcon className="text-yellow-500" size={28} />
        <h2 className="text-2xl font-black text-white tracking-tight">Perfil & Nuvem</h2>
      </div>

      {user && (
        <div className="space-y-6">
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 shadow-lg">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-bold text-white">Conta Conectada</h3>
                <p className="text-zinc-400 text-sm">{user.email}</p>
              </div>
              <div className="bg-green-500/10 text-green-500 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">
                Online
              </div>
            </div>
            
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center space-x-2 bg-zinc-800 hover:bg-zinc-700 text-white font-bold py-3 rounded-xl transition-colors"
            >
              <LogOut size={18} />
              <span>Sair da Conta</span>
            </button>
          </div>

          <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-3xl p-6">
            <h3 className="text-yellow-500 font-bold mb-2 flex items-center gap-2">
              <Save size={20} />
              Sincronização na Nuvem
            </h3>
            <p className="text-zinc-400 text-sm mb-4">
              Sua conta está pronta para salvar seus cronogramas, recordes e setlists na nuvem. 
              (A sincronização automática será implementada em breve).
            </p>
          </div>

          <div className="bg-blue-500/10 border border-blue-500/20 rounded-3xl p-6">
            <h3 className="text-blue-500 font-bold mb-2 flex items-center gap-2">
              <AlertCircle size={20} />
              Solução de Problemas
            </h3>
            <p className="text-zinc-300 text-sm mb-4">
              Se alguma funcionalidade do sistema não estiver aparecendo, siga as etapas abaixo na ordem indicada. Após cada etapa, verifique se o problema foi resolvido antes de prosseguir para a próxima.
            </p>
            <div className="text-zinc-400 text-sm space-y-2">
              <p>1. Acesse <strong>Perfil</strong> e toque em <strong>Recarregar Aplicativo</strong>.</p>
              <p>2. Saia da sua conta e faça login novamente.</p>
              <p>3. Verifique se o sistema operacional do seu dispositivo (<strong>Android</strong> ou <strong>iOS</strong>) está atualizado.</p>
              <p>4. Confira se o seu navegador está na versão mais recente.</p>
              <p>5. Caso o problema persista, utilize outro navegador e faça login novamente com seu e-mail e senha.</p>
            </div>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 shadow-lg">
            <h3 className="text-lg font-bold text-white mb-2">Atualizar App</h3>
            <p className="text-zinc-400 text-sm mb-4">
              Se o aplicativo estiver apresentando problemas ou você quiser recarregar a versão mais recente, clique no botão abaixo.
            </p>
            <button
              onClick={handleRefresh}
              className="w-full flex items-center justify-center space-x-2 bg-zinc-800 hover:bg-zinc-700 text-white font-bold py-3 rounded-xl transition-colors mb-4"
            >
              <RefreshCw size={18} />
              <span>Recarregar Aplicativo</span>
            </button>

            {deferredPrompt && (
              <>
                <h3 className="text-lg font-bold text-white mb-2 mt-6 border-t border-zinc-800 pt-6">Instalar Aplicativo</h3>
                <p className="text-zinc-400 text-sm mb-4">
                  Instale o Batera no Tempo no seu dispositivo para acesso rápido e offline.
                </p>
                <button
                  onClick={handleInstall}
                  className="w-full flex items-center justify-center space-x-2 bg-yellow-500 hover:bg-yellow-400 text-black font-bold py-3 rounded-xl transition-colors shadow-[0_0_15px_rgba(234,179,8,0.3)]"
                >
                  <Download size={18} />
                  <span>Instalar App</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
