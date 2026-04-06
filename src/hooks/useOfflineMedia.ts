import { useState, useEffect } from 'react';
import { downloadMedia, isMediaDownloaded, removeMedia } from '../lib/offlineMedia';

export function useOfflineMedia(url: string | undefined) {
  const [isDownloaded, setIsDownloaded] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  useEffect(() => {
    if (!url) return;
    
    let isMounted = true;
    isMediaDownloaded(url).then(downloaded => {
      if (isMounted) setIsDownloaded(downloaded);
    });
    
    return () => {
      isMounted = false;
    };
  }, [url]);

  const toggleDownload = async () => {
    if (!url) return;
    
    try {
      if (isDownloaded) {
        await removeMedia(url);
        setIsDownloaded(false);
      } else {
        setIsDownloading(true);
        await downloadMedia(url);
        setIsDownloaded(true);
      }
    } catch (error) {
      console.error('Failed to toggle media download:', error);
      alert('Erro ao baixar o arquivo. Verifique sua conexão.');
    } finally {
      setIsDownloading(false);
    }
  };

  return { isDownloaded, isDownloading, toggleDownload };
}
