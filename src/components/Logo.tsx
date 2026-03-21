import React from 'react';
import { Activity } from 'lucide-react';

export default function Logo({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center space-x-3 ${className}`}>
      <div className="relative flex items-center justify-center w-11 h-11">
        {/* Fundo escuro com borda sutil */}
        <div className="absolute inset-0 bg-gradient-to-b from-zinc-800 to-black rounded-xl border border-zinc-700/80 shadow-lg"></div>
        
        {/* Efeito de brilho amarelo (Glow) */}
        <div className="absolute inset-0 bg-yellow-500/20 blur-md rounded-xl"></div>
        
        {/* Ícone Activity (Pulso) com sombra projetada e traço mais grosso */}
        <Activity 
          className="relative z-10 w-6 h-6 text-yellow-400 drop-shadow-[0_0_10px_rgba(250,204,21,0.8)]" 
          strokeWidth={3} 
        />
      </div>
      <span className="text-2xl font-extrabold tracking-tight text-white">
        Batera no Tempo
      </span>
    </div>
  );
}
