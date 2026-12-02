import { Search, Music, Clock, CheckCircle2, ChevronDown, ChevronRight, Folder, FileAudio, PlayCircle, BookOpen, BookText, Wifi, Heart, Download } from 'lucide-react';
import React, { useState, useEffect } from 'react';
import { SheetMusic } from '../data/mockData';
import { motion, AnimatePresence } from 'motion/react';
import { getDownloadedSheetIds } from '../utils/offlineStorage';
import { safeLocalStorage, safeJsonParse, safeJsonStringify } from '../utils/storage';

interface LibraryProps {
  library: SheetMusic[];
  onSelect: (sheet: SheetMusic) => void;
}

export function Library({ library, onSelect }: LibraryProps) {
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [downloadedSheetIds, setDownloadedSheetIds] = useState<Set<string>>(new Set());
  const [favorites, setFavorites] = useState<string[]>(() => {
    const saved = safeLocalStorage.getItem('favoritos');
    return safeJsonParse<string[]>(saved, []);
  });

  useEffect(() => {
    getDownloadedSheetIds().then(setDownloadedSheetIds).catch(console.error);
  }, []);

  useEffect(() => {
    const jsonStr = safeJsonStringify(favorites);
    if (jsonStr) {
      safeLocalStorage.setItem('favoritos', jsonStr);
    }
  }, [favorites]);


  const toggleFavorite = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setFavorites(prev => prev.includes(id) ? prev.filter(f => f !== id) : [...prev, id]);
  };

  const groupedLibrary = library.reduce((acc, sheet) => {
    if (!acc[sheet.category]) {
      acc[sheet.category] = [];
    }
    acc[sheet.category].push(sheet);
    return acc;
  }, {} as Record<string, SheetMusic[]>);

  const favoriteSheets = library.filter(sheet => favorites.includes(sheet.id));

  return (
    <div className="flex flex-col max-w-screen-md mx-auto relative z-10 w-full pb-24">
      <header className="mb-4 pt-1">
        <h1 className="text-xl sm:text-2xl font-bold font-display tracking-tight text-transparent bg-clip-text bg-gradient-to-r from-orange-400 to-amber-200">POZZOLI RÍTMICO NO BOLSO</h1>
      </header>

      <div className="flex flex-col gap-3">

        <div key="Favoritos" className="bg-blue-500/5 backdrop-blur-xl rounded-3xl border border-blue-500/20 overflow-hidden shadow-xl shadow-black/20">
          <button
            onClick={() => setExpandedCategory(expandedCategory === 'Favoritos' ? null : 'Favoritos')}
            className="w-full flex items-center justify-between p-4 hover:bg-white/5 transition-colors group"
          >
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-2xl border flex items-center justify-center transition-transform group-hover:scale-105 bg-gradient-to-br from-blue-500/20 to-blue-600/5 border-blue-500/20 text-blue-400">
                <Heart className="w-5 h-5 fill-blue-500/20" />
              </div>
              <div className="text-left">
                <h2 className="text-lg font-bold font-display tracking-wide text-slate-100">Favoritos</h2>
                <p className="text-xs font-medium text-slate-400">{favoriteSheets.length} {favoriteSheets.length === 1 ? 'exercício' : 'exercícios'}</p>
              </div>
            </div>
            <div className={`text-slate-500 transition-transform duration-300 ${expandedCategory === 'Favoritos' ? 'rotate-180 text-blue-400' : ''}`}>
              <ChevronDown className="w-5 h-5" />
            </div>
          </button>

          <AnimatePresence>
            {expandedCategory === 'Favoritos' && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="p-3 pt-0 flex flex-col gap-2">
                  {favoriteSheets.length === 0 ? (
                    <div className="text-center py-6 text-slate-500 text-sm">
                      Nenhum exercício favoritado ainda.
                    </div>
                  ) : favoriteSheets.map((sheet) => {
                    const isCompleted = sheet.progress === 100;
                    return (
                      <div
                        key={sheet.id}
                        onClick={() => onSelect(sheet)}
                        className={`group/item rounded-2xl p-2.5 sm:p-3 flex gap-3 sm:gap-4 items-center cursor-pointer active:scale-[0.98] transition-all border ${isCompleted
                          ? 'bg-orange-500/10 border-orange-500/30 hover:bg-orange-500/20 hover:border-orange-500/50 shadow-lg shadow-orange-500/5'
                          : 'bg-white/5 hover:bg-white/10 border-white/5 hover:border-white/10'
                          }`}
                      >
                        <div className={`w-14 h-16 rounded-xl overflow-hidden flex-shrink-0 relative flex items-center justify-center border transition-colors ${isCompleted
                          ? 'bg-gradient-to-b from-orange-500/25 to-transparent border-orange-500/30'
                          : sheet.textContent
                            ? 'bg-gradient-to-b from-indigo-500/10 to-transparent border-white/5 group-hover/item:border-indigo-500/30'
                            : 'bg-gradient-to-b from-blue-500/10 to-transparent border-white/5 group-hover/item:border-blue-500/30'
                          }`}>
                          {sheet.textContent ? (
                            <BookText className="w-6 h-6 text-white opacity-90 group-hover/item:opacity-100 group-hover/item:scale-110 transition-all drop-shadow-[0_0_12px_rgba(255,255,255,0.4)]" />
                          ) : (
                            <FileAudio className="w-6 h-6 text-white opacity-90 group-hover/item:opacity-100 group-hover/item:scale-110 transition-all drop-shadow-[0_0_12px_rgba(255,255,255,0.4)]" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <h3 className={`text-sm font-bold font-display mb-1 ${isCompleted ? 'text-orange-200' : 'text-slate-100'}`}>{sheet.title}</h3>

                          <div className="flex items-center gap-3 mt-0.5 text-[11px] font-medium text-slate-400">
                            {sheet.bpm > 0 && (
                              <span className="flex items-center gap-1.5 bg-black/20 px-2 py-0.5 rounded-md border border-white/5">
                                <Clock className="w-3 h-3 text-white" />
                                {sheet.bpm} BPM
                              </span>
                            )}
                            {sheet.progress > 0 && (
                              <span className={`flex items-center gap-1 ${isCompleted ? 'text-orange-400 font-bold' : 'text-white'}`}>
                                <CheckCircle2 className={`w-3.5 h-3.5 ${isCompleted ? 'text-orange-400 fill-orange-400/20' : 'text-white'}`} /> {sheet.progress}%
                              </span>
                            )}
                            {(downloadedSheetIds.has(sheet.id) || downloadedSheetIds.has(`${sheet.category}::${sheet.title}`)) && (
                              <span className="flex items-center gap-1 text-[10px] text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20 font-semibold">
                                <Download className="w-3 h-3 text-emerald-400" />
                                Offline
                              </span>
                            )}
                            <span className="flex items-center gap-1 text-slate-400">
                              {sheet.category}
                            </span>
                          </div>
                        </div>

                        <button
                          onClick={(e) => toggleFavorite(e, sheet.id)}
                          className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 transition-colors border border-transparent hover:bg-white/10"
                        >
                          <Heart className={`w-5 h-5 transition-transform hover:scale-110 ${favorites.includes(sheet.id) ? 'fill-white text-white' : 'text-white'}`} />
                        </button>

                        <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 transition-colors border shadow-lg ${isCompleted
                          ? 'bg-orange-500 border-orange-500 text-white shadow-orange-500/20'
                          : sheet.textContent
                            ? 'bg-indigo-500/10 group-hover/item:bg-indigo-500 border-indigo-500/20 group-hover/item:border-indigo-500 shadow-indigo-500/0 group-hover/item:shadow-indigo-500/20'
                            : 'bg-blue-500/10 group-hover/item:bg-blue-500 border-blue-500/20 group-hover/item:border-blue-500 shadow-blue-500/0 group-hover/item:shadow-blue-500/20'
                          }`}>
                          {sheet.textContent ? (
                            <BookOpen className={`w-5 h-5 transition-colors text-white group-hover/item:text-white`} />
                          ) : (
                            <PlayCircle className="w-5 h-5 text-white group-hover/item:text-white transition-colors" />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {Object.entries(groupedLibrary).sort(([catA], [catB]) => {
          const matchA = catA.match(/(\d+)/);
          const matchB = catB.match(/(\d+)/);
          if (matchA && matchB) {
            return parseInt(matchA[1], 10) - parseInt(matchB[1], 10);
          }
          if (catA === 'GUIA TEÓRICO-PRÁTICO') return -1;
          if (catB === 'GUIA TEÓRICO-PRÁTICO') return 1;
          return catA.localeCompare(catB);
        }).map(([category, sheets], index) => {
          const isExpanded = expandedCategory === category;

          return (
            <div key={category} className="bg-white/5 backdrop-blur-xl rounded-3xl border border-white/10 overflow-hidden shadow-xl shadow-black/20">
              <button
                onClick={() => setExpandedCategory(isExpanded ? null : category)}
                className="w-full flex items-center justify-between p-4 hover:bg-white/5 transition-colors group"
              >
                <div className="flex items-center gap-4 flex-1 pr-4">
                  <div className={`w-10 h-10 flex-shrink-0 rounded-2xl border flex items-center justify-center transition-transform group-hover:scale-105 ${category === 'GUIA TEÓRICO-PRÁTICO' ? 'bg-gradient-to-br from-indigo-500/20 to-indigo-600/5 border-indigo-500/20 text-indigo-400' : 'bg-gradient-to-br from-orange-500/20 to-orange-600/5 border-orange-500/20 text-orange-400'}`}>
                    {category === 'GUIA TEÓRICO-PRÁTICO' ? (
                      <BookOpen className="w-5 h-5 fill-indigo-500/20" />
                    ) : (
                      <Folder className="w-5 h-5 fill-orange-500/20" />
                    )}
                  </div>
                  <div className="text-left flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <h2 className="text-lg font-bold font-display tracking-wide text-slate-100 truncate pr-2">{category}</h2>
                      <span className="text-[10px] font-bold text-orange-400 bg-orange-500/10 px-1.5 py-0.5 rounded border border-orange-500/20 flex-shrink-0">
                        {Math.round(sheets.reduce((acc, sheet) => acc + (sheet.progress || 0), 0) / (sheets.length || 1))}%
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-xs font-medium text-slate-400 flex-shrink-0">{sheets.length} {sheets.length === 1 ? (category === 'GUIA TEÓRICO-PRÁTICO' ? 'documento' : 'exercício') : (category === 'GUIA TEÓRICO-PRÁTICO' ? 'documentos' : 'exercícios')}</p>
                      <div className="h-1.5 flex-1 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${category === 'GUIA TEÓRICO-PRÁTICO' ? 'bg-indigo-500' : 'bg-orange-500'}`}
                          style={{ width: `${Math.round(sheets.reduce((acc, sheet) => acc + (sheet.progress || 0), 0) / (sheets.length || 1))}%` }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
                <div className={`text-slate-500 flex-shrink-0 transition-transform duration-300 ${isExpanded ? 'rotate-180 text-orange-400' : ''}`}>
                  <ChevronDown className="w-5 h-5" />
                </div>
              </button>

              <AnimatePresence>
                {isExpanded && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    className="overflow-hidden"
                  >
                    <div className="p-3 pt-0 flex flex-col gap-2">
                      {sheets.map((sheet) => {
                        const isCompleted = sheet.progress === 100;
                        return (
                          <div
                            key={sheet.id}
                            onClick={() => onSelect(sheet)}
                            className={`group/item rounded-2xl p-2.5 sm:p-3 flex gap-3 sm:gap-4 items-center cursor-pointer active:scale-[0.98] transition-all border ${isCompleted
                              ? 'bg-orange-500/10 border-orange-500/30 hover:bg-orange-500/20 hover:border-orange-500/50 shadow-lg shadow-orange-500/5'
                              : 'bg-white/5 hover:bg-white/10 border-white/5 hover:border-white/10'
                              }`}
                          >
                            <div className={`w-14 h-16 rounded-xl overflow-hidden flex-shrink-0 relative flex items-center justify-center border transition-colors ${isCompleted
                              ? 'bg-gradient-to-b from-orange-500/25 to-transparent border-orange-500/30'
                              : sheet.textContent
                                ? 'bg-gradient-to-b from-indigo-500/10 to-transparent border-white/5 group-hover/item:border-indigo-500/30'
                                : 'bg-gradient-to-b from-orange-500/10 to-transparent border-white/5 group-hover/item:border-orange-500/30'
                              }`}>
                              {sheet.textContent ? (
                                <BookText className="w-6 h-6 text-white opacity-90 group-hover/item:opacity-100 group-hover/item:scale-110 transition-all drop-shadow-[0_0_12px_rgba(255,255,255,0.4)]" />
                              ) : (
                                <FileAudio className="w-6 h-6 text-white opacity-90 group-hover/item:opacity-100 group-hover/item:scale-110 transition-all drop-shadow-[0_0_12px_rgba(255,255,255,0.4)]" />
                              )}
                            </div>

                            <div className="flex-1 min-w-0">
                              <h3 className={`text-sm font-bold font-display mb-1 ${isCompleted ? 'text-orange-200' : 'text-slate-100'}`}>{sheet.title}</h3>

                              <div className="flex items-center gap-3 mt-0.5 text-[11px] font-medium text-slate-400">
                                {sheet.bpm > 0 && (
                                  <span className="flex items-center gap-1.5 bg-black/20 px-2 py-0.5 rounded-md border border-white/5">
                                    <Clock className="w-3 h-3 text-white" />
                                    {sheet.bpm} BPM
                                  </span>
                                )}
                                {sheet.progress > 0 && (
                                  <span className={`flex items-center gap-1 ${isCompleted ? 'text-orange-400 font-bold' : 'text-white'}`}>
                                    <CheckCircle2 className={`w-3.5 h-3.5 ${isCompleted ? 'text-orange-400 fill-orange-400/20' : 'text-white'}`} /> {sheet.progress}%
                                  </span>
                                )}
                                {sheet.textContent && (
                                  <span className="flex items-center gap-1.5 text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-md border border-indigo-500/20">
                                    Leitura
                                  </span>
                                )}
                                {downloadedSheetIds.has(sheet.id) && (
                                  <span className="flex items-center gap-1 text-[10px] text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/20 font-semibold">
                                    <Download className="w-3 h-3 text-emerald-400" />
                                    Offline
                                  </span>
                                )}
                              </div>
                            </div>

                            <button
                              onClick={(e) => toggleFavorite(e, sheet.id)}
                              className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 transition-colors border border-transparent hover:bg-white/10"
                            >
                              <Heart className={`w-5 h-5 transition-transform hover:scale-110 ${favorites.includes(sheet.id) ? 'fill-white text-white' : 'text-white'}`} />
                            </button>

                            <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 transition-colors border shadow-lg ${isCompleted
                              ? 'bg-orange-500 border-orange-500 text-white shadow-orange-500/20'
                              : sheet.textContent
                                ? 'bg-indigo-500/10 group-hover/item:bg-indigo-500 border-indigo-500/20 group-hover/item:border-indigo-500 shadow-indigo-500/0 group-hover/item:shadow-indigo-500/20'
                                : 'bg-orange-500/10 group-hover/item:bg-orange-500 border-orange-500/20 group-hover/item:border-orange-500 shadow-orange-500/0 group-hover/item:shadow-orange-500/20'
                              }`}>
                              {sheet.textContent ? (
                                <BookOpen className={`w-5 h-5 transition-colors text-white group-hover/item:text-white`} />
                              ) : (
                                <PlayCircle className="w-5 h-5 text-white group-hover/item:text-white transition-colors" />
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}

        {Object.keys(groupedLibrary).length === 0 && (
          <div className="text-center py-10 text-slate-500">
            <p>Nenhum exercício encontrado.</p>
          </div>
        )}
      </div>
    </div>
  );
}
