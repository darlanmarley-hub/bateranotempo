import React, { useState, useRef, useEffect } from 'react';
import { Play, Square, BookOpen } from 'lucide-react';

export interface Rudiment {
  id: string;
  name: string;
  imageUrl: string;
  audioUrl: string;
}

// Placeholder list of rudiments. You can update the URLs when you have them!
const RUDIMENTS: Rudiment[] = [
  {
    id: '1',
    name: 'Single Stroke Roll',
    imageUrl: 'https://www.dropbox.com/scl/fi/5jrt2jgc5h3ew99uh82bw/single-stroke-roll.jpeg?rlkey=1bm266ehck1w956kpbbklpqlc&st=oubalhon&raw=1',
    audioUrl: 'https://www.dropbox.com/scl/fi/i5dfd0u91041t515ulkv2/Single-Stroke-Roll.mp3?rlkey=vurrygnmrlyvncsic7c14e5v0&st=d0k330ae&raw=1',
  }
];

export default function RudimentsView() {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
    };
  }, []);

  const togglePlay = (rudiment: Rudiment) => {
    if (!rudiment.audioUrl) {
      alert('O áudio para este rudimento ainda não foi adicionado.');
      return;
    }

    if (activeId === rudiment.id && isPlaying) {
      setIsPlaying(false);
      if (audioRef.current) {
        audioRef.current.pause();
      }
    } else {
      setActiveId(rudiment.id);
      setIsPlaying(true);
      
      if (audioRef.current) {
        audioRef.current.src = rudiment.audioUrl;
        audioRef.current.load();
        
        const playPromise = audioRef.current.play();
        if (playPromise !== undefined) {
          playPromise.catch(e => {
            console.error("Audio play error:", e);
            setIsPlaying(false);
            alert(`Erro ao reproduzir o áudio: ${rudiment.audioUrl}`);
          });
        }
      }
    }
  };

  return (
    <div className="flex flex-col h-full bg-black p-4 sm:p-6 overflow-y-auto pb-36">
      <div className="flex items-center space-x-3 mb-6">
        <BookOpen className="text-yellow-500" size={28} />
        <h2 className="text-2xl font-black text-white tracking-tight">40 Rudimentos</h2>
      </div>
      
      <audio 
        ref={audioRef} 
        onEnded={() => setIsPlaying(false)} 
        playsInline 
        preload="auto" 
      />

      <div className="space-y-6">
        {RUDIMENTS.map(rudiment => (
          <div key={rudiment.id} className="bg-zinc-900 border border-zinc-800 rounded-3xl p-5 sm:p-6 flex flex-col space-y-5 shadow-lg">
            <h3 className="text-xl font-black text-white">{rudiment.name}</h3>
            
            {/* Image Container */}
            <div className="w-full bg-white rounded-2xl overflow-hidden flex items-center justify-center min-h-[120px] border border-zinc-800/50 p-4">
              {rudiment.imageUrl ? (
                <img 
                  src={rudiment.imageUrl} 
                  alt={`Partitura de ${rudiment.name}`} 
                  className="w-full h-auto object-contain rounded-xl" 
                  referrerPolicy="no-referrer" 
                />
              ) : (
                <span className="text-zinc-500 text-sm font-medium uppercase tracking-wider">Imagem não disponível</span>
              )}
            </div>

            {/* Play Button */}
            <div className="flex justify-end">
              <button 
                onClick={() => togglePlay(rudiment)}
                className={`px-6 py-3 rounded-full flex items-center space-x-2 font-bold transition-all transform hover:scale-105 active:scale-95 shadow-lg ${
                  activeId === rudiment.id && isPlaying 
                    ? 'bg-red-500 text-white shadow-red-500/20' 
                    : 'bg-yellow-500 text-black shadow-yellow-500/20'
                }`}
              >
                {activeId === rudiment.id && isPlaying ? (
                  <>
                    <Square size={20} fill="currentColor" />
                    <span>Parar Áudio</span>
                  </>
                ) : (
                  <>
                    <Play size={20} fill="currentColor" />
                    <span>Ouvir Exemplo</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
