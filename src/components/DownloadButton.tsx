import React from 'react';
import { Download, Check, Loader2 } from 'lucide-react';
import { useOfflineMedia } from '../hooks/useOfflineMedia';

interface DownloadButtonProps {
  url: string | undefined;
  className?: string;
}

export function DownloadButton({ url, className = '' }: DownloadButtonProps) {
  const { isDownloaded, isDownloading, toggleDownload } = useOfflineMedia(url);

  if (!url) return null;

  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        toggleDownload();
      }}
      disabled={isDownloading}
      className={`flex items-center justify-center p-2 rounded-full transition-colors ${
        isDownloaded
          ? 'text-green-500 bg-green-500/10 hover:bg-green-500/20'
          : 'text-zinc-400 bg-zinc-800 hover:bg-zinc-700 hover:text-white'
      } ${className}`}
      title={isDownloaded ? 'Remover download' : 'Baixar para ouvir offline'}
    >
      {isDownloading ? (
        <Loader2 size={20} className="animate-spin" />
      ) : isDownloaded ? (
        <Check size={20} />
      ) : (
        <Download size={20} />
      )}
    </button>
  );
}
