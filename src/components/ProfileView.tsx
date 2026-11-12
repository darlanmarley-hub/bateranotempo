import React, { useState, useEffect, useRef } from 'react';
import { supabase, hasSupabaseConfig } from '../lib/supabase';
import type { User } from '@supabase/supabase-js';
import { LogOut, User as UserIcon, AlertCircle, Save, RefreshCw, Download, Camera, Trash2, CheckCircle2, Loader2, Smartphone, Crown, ArrowUpRight } from 'lucide-react';
import { safeStorage } from '../utils/safeStorage';

interface ProfileViewProps {
  onLogout?: () => void;
  userPlan?: 'standard' | 'pro';
  userEmail?: string;
}

export default function ProfileView({ onLogout, userPlan = 'standard', userEmail }: ProfileViewProps = {}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [user, setUser] = useState<User | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [photoSuccess, setPhotoSuccess] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [installTab, setInstallTab] = useState<'android' | 'ios'>(() => {
    if (typeof window !== 'undefined' && /iPhone|iPad|iPod/i.test(navigator.userAgent)) {
      return 'ios';
    }
    return 'android';
  });

  const rawUpgradeUrl = (import.meta as any).env?.VITE_UPGRADE_URL || 'https://link.syncpayments.com.br/33XD1r';
  const upgradeCheckoutUrl = rawUpgradeUrl
    ? (userEmail ? `${rawUpgradeUrl}${rawUpgradeUrl.includes('?') ? '&' : '?'}email=${encodeURIComponent(userEmail)}` : rawUpgradeUrl)
    : '';

  const handleRefresh = () => {
    safeStorage.setItem('batera_last_visit', Date.now().toString());
    window.location.reload();
  };

  useEffect(() => {
    if (!hasSupabaseConfig) {
      const savedGuest = safeStorage.getItem('batera_avatar_guest');
      if (savedGuest) setAvatarUrl(savedGuest);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      const u = session?.user ?? null;
      setUser(u);
      if (u) {
        const savedLocal = safeStorage.getItem(`batera_avatar_${u.id}`);
        const savedMeta = u.user_metadata?.avatar_url;
        setAvatarUrl(savedLocal || savedMeta || null);
      }
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const u = session?.user ?? null;
      setUser(u);
      if (u) {
        const savedLocal = safeStorage.getItem(`batera_avatar_${u.id}`);
        const savedMeta = u.user_metadata?.avatar_url;
        setAvatarUrl(savedLocal || savedMeta || null);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const handler = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setPhotoError('Por favor selecione um arquivo de imagem.');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setPhotoError('A imagem deve ter no máximo 5MB.');
      return;
    }

    setPhotoUploading(true);
    setPhotoError('');
    setPhotoSuccess('');

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = async () => {
        try {
          const canvas = document.createElement('canvas');
          const MAX_SIZE = 300;
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > MAX_SIZE) {
              height = Math.round((height * MAX_SIZE) / width);
              width = MAX_SIZE;
            }
          } else {
            if (height > MAX_SIZE) {
              width = Math.round((width * MAX_SIZE) / height);
              height = MAX_SIZE;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx?.drawImage(img, 0, 0, width, height);

          const compressedBase64 = canvas.toDataURL('image/jpeg', 0.85);
          setAvatarUrl(compressedBase64);

          if (hasSupabaseConfig && user) {
            await supabase.auth.updateUser({
              data: { avatar_url: compressedBase64 }
            });
            safeStorage.setItem(`batera_avatar_${user.id}`, compressedBase64);
          } else {
            safeStorage.setItem('batera_avatar_guest', compressedBase64);
          }

          setPhotoSuccess('Foto de perfil atualizada com sucesso!');
        } catch (err: any) {
          setPhotoError('Erro ao salvar a imagem.');
        } finally {
          setPhotoUploading(false);
        }
      };

      img.onerror = () => {
        setPhotoError('Erro ao carregar o arquivo de imagem.');
        setPhotoUploading(false);
      };

      img.src = event.target?.result as string;
    };

    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = async () => {
    setPhotoUploading(true);
    setPhotoError('');
    setPhotoSuccess('');

    try {
      setAvatarUrl(null);
      if (hasSupabaseConfig && user) {
        await supabase.auth.updateUser({
          data: { avatar_url: null }
        });
        safeStorage.removeItem(`batera_avatar_${user.id}`);
      } else {
        safeStorage.removeItem('batera_avatar_guest');
      }
      setPhotoSuccess('Foto de perfil removida.');
    } catch (err: any) {
      setPhotoError('Erro ao remover foto.');
    } finally {
      setPhotoUploading(false);
    }
  };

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
    safeStorage.setItem('batera_last_visit', Date.now().toString());

    // 1. Immediately remove offline auth & session storage items
    try {
      safeStorage.removeItem('batera_offline_auth');
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith('sb-') || key.includes('auth') || key.includes('token'))) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach(k => localStorage.removeItem(k));
      sessionStorage.clear();
    } catch (e) {
      console.error('Error clearing storage on logout:', e);
    }

    setUser(null);

    // 2. Call Supabase signOut with timeout so network hangs never break logout on iOS
    try {
      if (hasSupabaseConfig) {
        await Promise.race([
          supabase.auth.signOut({ scope: 'local' }),
          new Promise(resolve => setTimeout(resolve, 1000))
        ]);
      }
    } catch (e) {
      console.warn('SignOut error ignored:', e);
    }

    if (onLogout) {
      onLogout();
    } else {
      window.location.reload();
    }
  };

  return (
    <div className="absolute inset-0 flex flex-col p-4 sm:p-6 overflow-y-auto pb-24 sm:pb-28">
      <div className="flex items-center space-x-3 mb-6">
        <UserIcon className="text-yellow-500" size={28} />
        <h2 className="text-2xl font-black text-white tracking-tight">Perfil & Nuvem</h2>
      </div>

      <div className="space-y-6">
        {/* PROFILE PHOTO CARD */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 shadow-lg flex flex-col items-center text-center relative overflow-hidden">
          <div className="relative group mb-3 cursor-pointer" onClick={() => fileInputRef.current?.click()}>
            <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full border-4 border-yellow-500/40 bg-zinc-800 flex items-center justify-center overflow-hidden shadow-xl shadow-yellow-500/10 transition-transform duration-300 group-hover:scale-105 group-hover:border-yellow-500">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt="Foto de perfil"
                  className="w-full h-full object-cover"
                />
              ) : (
                <UserIcon size={56} className="text-zinc-500 group-hover:text-yellow-500 transition-colors" />
              )}
            </div>

            {/* Camera Overlay Icon on the circle */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                fileInputRef.current?.click();
              }}
              disabled={photoUploading}
              className="absolute bottom-1 right-1 bg-yellow-500 hover:bg-yellow-400 text-black p-2.5 rounded-full shadow-lg transition-all active:scale-90"
              title="Alterar foto de perfil"
            >
              {photoUploading ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <Camera size={18} />
              )}
            </button>
          </div>

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="image/*"
            className="hidden"
          />

          <h3 className="text-lg font-bold text-white mb-0.5">Foto de Perfil</h3>
          <p className="text-zinc-400 text-xs sm:text-sm mb-2">
            Toque no ícone da câmera para escolher uma imagem.
          </p>

          {avatarUrl && (
            <button
              type="button"
              onClick={handleRemovePhoto}
              disabled={photoUploading}
              className="mt-1 flex items-center space-x-1.5 text-zinc-400 hover:text-red-400 text-xs transition-colors py-1 px-2.5 rounded-lg hover:bg-red-500/10"
              title="Remover foto"
            >
              <Trash2 size={14} />
              <span>Remover foto</span>
            </button>
          )}


          {photoSuccess && (
            <div className="mt-3 flex items-center gap-1.5 text-xs text-green-400 bg-green-500/10 px-3 py-1.5 rounded-lg border border-green-500/20">
              <CheckCircle2 size={14} />
              <span>{photoSuccess}</span>
            </div>
          )}

          {photoError && (
            <div className="mt-3 flex items-center gap-1.5 text-xs text-red-400 bg-red-500/10 px-3 py-1.5 rounded-lg border border-red-500/20">
              <AlertCircle size={14} />
              <span>{photoError}</span>
            </div>
          )}
        </div>

        {/* ACCOUNT STATUS CARD */}
        {user ? (
          <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 shadow-lg space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-lg font-bold text-white">Conta Conectada</h3>
                <p className="text-zinc-400 text-sm truncate">{user.email}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  {userPlan === 'pro' ? (
                    <span className="inline-flex items-center gap-1.5 bg-yellow-500/15 text-yellow-400 border border-yellow-500/30 px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider">
                      <Crown size={14} />
                      Plano Completo • Vitalício
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 bg-zinc-800 text-zinc-300 border border-zinc-700 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">
                      Plano Standard • Vitalício
                    </span>
                  )}
                </div>
              </div>
              <div className="bg-green-500/10 text-green-500 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider shrink-0">
                Online
              </div>
            </div>

            {userPlan !== 'pro' && upgradeCheckoutUrl && (
              <div className="bg-gradient-to-r from-yellow-500/10 via-amber-500/10 to-yellow-500/5 border border-yellow-500/30 rounded-2xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div>
                  <p className="text-yellow-400 font-extrabold text-xs sm:text-sm flex items-center gap-1.5">
                    <Crown size={16} />
                    Upgrade para o Plano Completo
                  </p>
                  <p className="text-zinc-300 text-xs mt-0.5">
                    Desbloqueie os 9 Estudos de Inward Paradiddles com partitura interativa.
                  </p>
                </div>
                <a
                  href={upgradeCheckoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-1.5 bg-yellow-500 hover:bg-yellow-400 text-black font-black text-xs px-4 py-2.5 rounded-xl transition-all shadow-md"
                >
                  <span>Upgrade (R$ 20)</span>
                  <ArrowUpRight size={15} />
                </a>
              </div>
            )}
            
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center space-x-2 bg-zinc-800 hover:bg-zinc-700 text-white font-bold py-3 rounded-xl transition-colors"
            >
              <LogOut size={18} />
              <span>Sair da Conta</span>
            </button>
          </div>
        ) : !hasSupabaseConfig && (
          <div className="bg-red-500/10 border border-red-500/20 rounded-3xl p-6 flex flex-col items-center text-center space-y-4">
            <AlertCircle className="text-red-500" size={48} />
            <h3 className="text-xl font-bold text-white">Supabase Não Configurado</h3>
            <p className="text-zinc-400 text-sm">
              Para ativar o login e o salvamento na nuvem, você precisa configurar as variáveis de ambiente do Supabase.
            </p>
          </div>
        )}

        {/* CLOUD SYNC CARD */}
        <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-3xl p-6">
          <h3 className="text-yellow-500 font-bold mb-2 flex items-center gap-2">
            <Save size={20} />
            Sincronização na Nuvem
          </h3>
          <p className="text-zinc-400 text-sm">
            Sua conta está pronta para salvar seus cronogramas, recordes e setlists na nuvem.
          </p>
        </div>

        {/* INSTALLATION GUIDE CARD */}
        <div className="bg-zinc-900 border border-zinc-800 rounded-3xl p-6 shadow-lg">
          <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <Smartphone size={20} className="text-yellow-500" />
            Como Adicionar à Tela Inicial
          </h3>

          {/* TAB BUTTONS SWITCHER */}
          <div className="bg-zinc-950 p-1.5 rounded-2xl border border-zinc-800/80 flex gap-2 mb-5">
            <button
              type="button"
              onClick={() => setInstallTab('android')}
              className={`flex-1 py-2.5 px-4 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all duration-200 ${
                installTab === 'android'
                  ? 'bg-gradient-to-r from-yellow-500 to-amber-500 text-black shadow-lg shadow-yellow-500/20 scale-[1.02]'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-800/50'
              }`}
            >
              <Smartphone size={16} />
              <span>Android (Chrome)</span>
            </button>

            <button
              type="button"
              onClick={() => setInstallTab('ios')}
              className={`flex-1 py-2.5 px-4 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all duration-200 ${
                installTab === 'ios'
                  ? 'bg-gradient-to-r from-yellow-500 to-amber-500 text-black shadow-lg shadow-yellow-500/20 scale-[1.02]'
                  : 'text-zinc-400 hover:text-white hover:bg-zinc-800/50'
              }`}
            >
              <Smartphone size={16} />
              <span>iPhone (Safari)</span>
            </button>
          </div>

          {/* TAB CONTENT */}
          {installTab === 'android' ? (
            <div className="bg-zinc-800/50 rounded-2xl p-4 sm:p-5 border border-zinc-700/50 space-y-4 animate-in fade-in duration-200">
              <h4 className="text-white font-bold text-sm sm:text-base">
                Como fazer no Android (Google Chrome)
              </h4>

              <ol className="text-zinc-300 text-xs sm:text-sm space-y-2 list-decimal list-inside marker:text-yellow-500 font-medium">
                <li>Abra o Google Chrome e entre no site.</li>
                <li>Toque nos três pontos no canto superior direito.</li>
                <li>Procure por <strong className="text-white font-semibold">Adicionar à tela inicial</strong> ou <strong className="text-white font-semibold">Instalar aplicativo</strong>.</li>
                <li>Confirme o nome do atalho e toque em <strong className="text-white font-semibold">Adicionar</strong>.</li>
              </ol>

              {/* Video demonstration behaving like a GIF */}
              <div className="mt-3 rounded-2xl overflow-hidden border border-zinc-700/60 max-w-xs mx-auto shadow-xl bg-black">
                <video
                  src="/android-google.mp4"
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-full h-auto object-cover rounded-2xl"
                />
              </div>
            </div>
          ) : (
            <div className="bg-zinc-800/50 rounded-2xl p-4 sm:p-5 border border-zinc-700/50 space-y-4 animate-in fade-in duration-200">
              <h4 className="text-white font-bold text-sm sm:text-base">
                Como fazer no iPhone (Safari)
              </h4>

              <ol className="text-zinc-300 text-xs sm:text-sm space-y-2 list-decimal list-inside marker:text-yellow-500 font-medium">
                <li>Abra o Safari e acesse o site desejado.</li>
                <li>Toque no botão de compartilhamento (o ícone de quadrado com uma seta para cima na barra inferior).</li>
                <li>Role a lista para baixo e toque em <strong className="text-white font-semibold">Adicionar à Tela de Início</strong>.</li>
                <li>Confirme o nome e toque em <strong className="text-white font-semibold">Adicionar</strong> no canto superior direito.</li>
              </ol>

              {/* Video demonstration behaving like a GIF */}
              <div className="mt-3 rounded-2xl overflow-hidden border border-zinc-700/60 max-w-xs mx-auto shadow-xl bg-black">
                <video
                  src="/Iphone-Safari.mp4"
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="w-full h-auto object-cover rounded-2xl"
                />
              </div>
            </div>
          )}
        </div>

        {/* TROUBLESHOOTING CARD */}
        <div className="bg-blue-500/10 border border-blue-500/20 rounded-3xl p-6">
          <h3 className="text-blue-500 font-bold mb-2 flex items-center gap-2">
            <AlertCircle size={20} />
            Solução de Problemas
          </h3>
          <p className="text-zinc-300 text-sm mb-4">
            Se alguma funcionalidade do sistema não estiver aparecendo, siga as etapas abaixo na ordem indicada:
          </p>
          <div className="text-zinc-400 text-sm space-y-2">
            <p>1. Acesse <strong>Perfil</strong> e toque em <strong>Recarregar Aplicativo</strong>.</p>
            <p>2. Saia da sua conta e faça login novamente.</p>
            <p>3. Verifique se o sistema operacional do seu dispositivo (<strong>Android</strong> ou <strong>iOS</strong>) está atualizado.</p>
            <p>4. Confira se o seu navegador está na versão mais recente.</p>
            <p>5. Caso o problema persista, utilize outro navegador e faça login novamente.</p>
          </div>
        </div>

        {/* UPDATE & INSTALL APP CARD */}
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
    </div>
  );
}
