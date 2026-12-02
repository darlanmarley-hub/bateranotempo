import React, { useState } from 'react';
import {
  X,
  Check
} from 'lucide-react';

// Apple Logo SVG
const AppleIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 170 170" fill="currentColor">
    <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.35.13-9.16-1.9-14.42-6.08-3.7-3.07-7.74-7.94-12.13-14.62-5.77-8.8-10.15-18.9-13.14-30.3-2.99-11.4-4.49-22.37-4.49-32.9 0-14.35 3.42-26.06 10.26-35.13 6.84-9.08 15.42-13.68 25.75-13.8 4.35 0 9.27 1.2 14.75 3.6 5.48 2.41 9.4 3.67 11.77 3.8 2.22-.13 6.27-1.4 12.13-3.8 5.86-2.4 10.5-3.55 13.91-3.44 12.87.64 23.01 5.39 30.43 14.25-11.19 6.77-16.66 16.03-16.42 27.79.25 9.77 4.09 17.9 11.53 24.39 4.1 3.59 8.7 6.13 13.8 7.62-2.12 6.4-4.66 12.63-7.63 18.7zM119.22 31.84c0-7.39 2.66-14.43 7.99-21.13 5.33-6.7 11.96-10.71 19.9-12.03.22 1.3.33 2.5.33 3.6 0 7.39-2.78 14.4-8.33 21.03-5.55 6.63-12.23 10.64-20.04 12.03-.22-1.09-.33-2.26-.33-3.5z" />
  </svg>
);

// Android Logo SVG
const AndroidIcon = ({ className = 'w-4 h-4' }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M17.523 15.3414c-.5511 0-.9993-.4486-.9993-.9997s.4482-.9993.9993-.9993c.551 0 .9993.4482.9993.9993.0001.5511-.4482.9997-.9993.9997m-11.046 0c-.5511 0-.9993-.4486-.9993-.9997s.4482-.9993.9993-.9993c.5511 0 .9993.4482.9993.9993 0 .5511-.4482.9997-.9993.9997m11.4045-6.02l1.9973-3.4592a.416.416 0 00-.1521-.5676.416.416 0 00-.5676.1521l-2.0223 3.503C15.5896 8.375 13.8569 8 12 8s-3.5896.375-5.1368.9497L4.8409 5.4467a.416.416 0 00-.5676-.1521.416.416 0 00-.1521.5676l1.9973 3.4592C2.6889 11.1867.3432 14.6589 0 18.761h24c-.3432-4.1021-2.6889-7.5743-6.1185-9.4396" />
  </svg>
);

interface InstallAppAreaProps {
  allowDismiss?: boolean;
  className?: string;
  onDismiss?: () => void;
}

export default function InstallAppArea({
  allowDismiss = true,
  className = '',
  onDismiss,
}: InstallAppAreaProps) {
  const [showIosManual, setShowIosManual] = useState(false);
  const [showAndroidManual, setShowAndroidManual] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  // Só sai da tela se o usuário clicar explicitamente no X para fechar
  if (isDismissed) {
    return null;
  }

  const handleAndroidClick = () => {
    setShowAndroidManual(true);
  };

  // Só fecha quando o usuário clica explicitamente no botão X
  const handleDismiss = () => {
    setIsDismissed(true);
    onDismiss?.();
  };

  const handleIosDone = () => {
    setShowIosManual(false);
  };

  return (
    <>
      {/* BARRA FIXA NO METRÔNOMO: ANDROID (1 TOQUE) E IPHONE (MANUAL) */}
      <div
        className={`w-full shrink-0 bg-zinc-900/95 border border-zinc-800 rounded-2xl p-3 sm:p-3.5 shadow-lg relative ${className}`}
      >
        <button
          type="button"
          onClick={handleDismiss}
          className="absolute top-2.5 right-2.5 z-10 text-yellow-400 hover:text-yellow-300 bg-yellow-500/20 hover:bg-yellow-500/30 border border-yellow-400/70 p-1.5 rounded-full transition-all shadow-[0_0_12px_rgba(250,204,21,0.4)] active:scale-90 cursor-pointer"
          title="Fechar"
          aria-label="Fechar"
        >
          <X size={16} strokeWidth={3} className="text-yellow-400" />
        </button>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="text-left pr-9 sm:pr-0">
            <span className="text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
              <span>📲</span>
              <span>Adicionar à tela inicial:</span>
            </span>
            <span className="text-[11px] text-zinc-400 block mt-0.5">
              Abra em 1 toque em tela cheia como aplicativo
            </span>
          </div>

          <div className="flex items-center gap-2 sm:pr-8">
            {/* BOTÃO ANDROID (MANUAL DE INSTALAÇÃO) */}
            <button
              type="button"
              onClick={handleAndroidClick}
              className="flex-1 sm:flex-initial flex items-center justify-center space-x-1.5 py-2 px-3.5 rounded-xl bg-emerald-950/70 hover:bg-emerald-900/80 active:scale-95 text-emerald-400 font-bold text-xs border border-emerald-500/50 transition-all cursor-pointer shadow-sm"
              title="Ver como adicionar à tela inicial no Android"
            >
              <AndroidIcon className="w-4 h-4 text-[#00c853]" />
              <span>Android (Manual)</span>
            </button>

            {/* BOTÃO IPHONE (MANUAL DE INSTALAÇÃO) */}
            <button
              type="button"
              onClick={() => setShowIosManual(true)}
              className="flex-1 sm:flex-initial flex items-center justify-center space-x-1.5 py-2 px-3.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 active:scale-95 text-white font-bold text-xs border border-zinc-700 transition-all cursor-pointer shadow-sm"
              title="Ver manual de instalação no iPhone"
            >
              <AppleIcon className="w-4 h-4 text-white" />
              <span>iPhone (Manual)</span>
            </button>
          </div>
        </div>
      </div>

      {/* MANUAL DO IPHONE (iOS - SAFARI) - APENAS PARA IPHONE */}
      {showIosManual && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-sm p-5 shadow-2xl relative max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800 shrink-0">
              <div className="flex items-center space-x-2">
                <AppleIcon className="w-5 h-5 text-white" />
                <div>
                  <h3 className="text-base font-bold text-white">Manual iPhone (Safari)</h3>
                  <span className="text-[11px] text-zinc-400 block">Siga o passo a passo abaixo</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIosManual(false)}
                className="text-yellow-400 hover:text-yellow-300 bg-yellow-500/20 hover:bg-yellow-500/30 border border-yellow-400/70 p-1 rounded-full transition-colors cursor-pointer"
              >
                <X size={18} strokeWidth={3} className="text-yellow-400" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-3 pt-3 text-xs text-zinc-300">
              <ol className="space-y-2 list-decimal list-inside font-medium marker:text-yellow-500">
                <li>
                  No rodapé do Safari, toque no botão <strong className="text-white">Compartilhar</strong> (ícone ⎋ quadrado com seta).
                </li>
                <li>
                  Role a lista para baixo e toque em <strong className="text-white">Adicionar à Tela de Início</strong> (ícone com sinal de +).
                </li>
                <li>
                  Toque em <strong className="text-white">Adicionar</strong> no canto superior direito da tela.
                </li>
              </ol>
            </div>

            <div className="pt-3 border-t border-zinc-800 mt-3 shrink-0 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleIosDone}
                className="w-full bg-yellow-500 hover:bg-yellow-400 text-black font-extrabold py-2.5 rounded-xl text-xs transition-colors flex items-center justify-center space-x-1.5 shadow-md"
              >
                <Check size={16} />
                <span>Entendi</span>
              </button>
              <button
                type="button"
                onClick={() => setShowIosManual(false)}
                className="w-full bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold py-2 rounded-xl text-xs transition-colors"
              >
                Fechar Manual
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MANUAL DO ANDROID (CHROME) - SOMENTE TEXTO */}
      {showAndroidManual && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-sm p-5 shadow-2xl relative max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800 shrink-0">
              <div className="flex items-center space-x-2">
                <AndroidIcon className="w-5 h-5 text-[#00c853]" />
                <div>
                  <h3 className="text-base font-bold text-white">Manual Android (Chrome)</h3>
                  <span className="text-[11px] text-zinc-400 block">Siga o passo a passo abaixo</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAndroidManual(false)}
                className="text-yellow-400 hover:text-yellow-300 bg-yellow-500/20 hover:bg-yellow-500/30 border border-yellow-400/70 p-1 rounded-full transition-colors cursor-pointer"
              >
                <X size={18} strokeWidth={3} className="text-yellow-400" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-3 pt-3 text-xs text-zinc-300">
              <ol className="space-y-2 list-decimal list-inside font-medium marker:text-emerald-400">
                <li>
                  No canto superior direito do Chrome, toque no menu <strong className="text-white">⋮</strong> (três pontinhos).
                </li>
                <li>
                  Toque em <strong className="text-white">Adicionar à tela inicial</strong> (ou <strong className="text-white">Instalar aplicativo</strong>).
                </li>
                <li>
                  Confirme tocando em <strong className="text-white">Adicionar</strong> (ou <strong className="text-white">Instalar</strong>).
                </li>
              </ol>
            </div>

            <div className="pt-3 border-t border-zinc-800 mt-3 shrink-0 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setShowAndroidManual(false)}
                className="w-full bg-yellow-500 hover:bg-yellow-400 text-black font-extrabold py-2.5 rounded-xl text-xs transition-colors flex items-center justify-center space-x-1.5 shadow-md"
              >
                <Check size={16} />
                <span>Entendi</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAndroidManual(false)}
                className="w-full bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-bold py-2 rounded-xl text-xs transition-colors"
              >
                Fechar Manual
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
