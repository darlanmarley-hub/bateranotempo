import React from 'react';
import { Megaphone, ArrowUpRight, BookOpen, Music } from 'lucide-react';

export default function NewsView() {
  return (
    <div className="absolute inset-0 flex flex-col bg-black p-4 sm:p-6 overflow-y-auto pb-28 sm:pb-32">
      <div className="flex items-center space-x-3 mb-6">
        <Megaphone className="text-yellow-500" size={28} />
        <h2 className="text-2xl font-black text-white tracking-tight">News</h2>
      </div>

      <div className="space-y-6 max-w-3xl">
        {/* Pozzoli no Bolso */}
        <div className="bg-gradient-to-r from-indigo-500/10 via-zinc-900 to-sky-500/10 border border-indigo-500/30 rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6 relative overflow-hidden shadow-lg">
          <div className="relative z-10 flex-1 text-center sm:text-left w-full">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-indigo-500/15 border border-indigo-500/30 text-indigo-300 text-[11px] font-black uppercase tracking-wider mb-3">
              <BookOpen size={12} />
              Leitura Rítmica
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-white mb-2">
              Pozzoli no Bolso
            </h3>
            <p className="text-zinc-300 text-sm sm:text-base max-w-xl mx-auto sm:mx-0 break-words">
              Estude leitura rítmica e solfejo no método Pozzoli direto do seu celular ou computador.
            </p>
          </div>

          <div className="relative z-10 shrink-0">
            <a
              href="https://www.pozzolinobolso.com.br/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 bg-yellow-500 hover:bg-yellow-400 text-black font-black px-6 py-3 text-sm rounded-xl transition-all hover:scale-105 active:scale-95 shadow-[0_0_15px_rgba(234,179,8,0.3)]"
            >
              <span>Acessar Pozzoli no Bolso</span>
              <ArrowUpRight size={16} />
            </a>
          </div>
        </div>

        {/* Curso Darlan Marley */}
        <div className="bg-gradient-to-r from-yellow-500/10 to-yellow-600/10 border border-yellow-500/25 rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-6 relative overflow-hidden shadow-lg">
          <div className="absolute top-0 right-0 -mt-4 -mr-4 w-32 h-32 bg-yellow-500/20 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 -mb-4 -ml-4 w-24 h-24 bg-yellow-500/20 rounded-full blur-2xl pointer-events-none" />

          <div className="relative z-10 flex-1 text-center sm:text-left w-full">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-yellow-500/15 border border-yellow-500/30 text-yellow-300 text-[11px] font-black uppercase tracking-wider mb-3">
              <Music size={12} />
              Curso Online
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-white mb-2">
              Quer aprender sobre: Baião, Samba, Maracatu, Frevo, Forró, Xote e muito mais?
            </h3>
            <p className="text-zinc-300 text-sm sm:text-base max-w-xl mx-auto sm:mx-0 break-words mt-2">
              Transforme sua forma de tocar bateria com metodologia comprovada e prática.
            </p>
          </div>

          <div className="relative z-10 shrink-0">
            <a
              href="https://darlanmarley.com"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 bg-green-500 text-black font-black px-6 py-3 text-sm rounded-xl hover:bg-green-400 transition-all hover:scale-105 active:scale-95 shadow-[0_0_15px_rgba(34,197,94,0.3)]"
            >
              <span>Saiba Mais</span>
              <ArrowUpRight size={16} />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
