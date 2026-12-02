import { useState, useEffect, useCallback, useRef } from 'react';
import {
  getVideoBlobBySheetOrTitle,
  saveVideoBlob,
  deleteVideoBlob,
  downloadVideoWithProgress,
} from '../utils/offlineStorage';

interface UseOfflineVideoParams {
  sheetId: string;
  category?: string;
  title?: string;
  videoUrl?: string | null;
  desktopVideoUrl?: string | null;
  partKey?: string;
}

export function useOfflineVideo({
  sheetId,
  category,
  title,
  videoUrl,
  desktopVideoUrl,
  partKey = 'main',
}: UseOfflineVideoParams) {
  const [isDownloaded, setIsDownloaded] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [localBlobUrl, setLocalBlobUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const storageId = `${sheetId}_${partKey}`;
  const localBlobUrlRef = useRef<string | null>(null);

  const cleanupBlobUrl = useCallback(() => {
    if (localBlobUrlRef.current) {
      const urlToRevoke = localBlobUrlRef.current;
      localBlobUrlRef.current = null;
      setLocalBlobUrl(null);
      // Small timeout to allow active video elements to release object URL before revoking
      setTimeout(() => {
        try {
          URL.revokeObjectURL(urlToRevoke);
        } catch (e) {}
      }, 300);
    }
  }, []);

  const createSafeBlobUrl = (blob: Blob) => {
    const mimeType = blob.type && blob.type.startsWith('video/') ? blob.type : 'video/mp4';
    const safeBlob = blob.type === mimeType ? blob : new Blob([blob], { type: mimeType });
    return URL.createObjectURL(safeBlob);
  };

  // Determine active video URL based on requested partKey
  const activeVideoUrl =
    partKey === 'desktop'
      ? desktopVideoUrl || videoUrl
      : videoUrl;

  // Check if video is already downloaded
  const checkOfflineStatus = useCallback(async () => {
    if (!activeVideoUrl && !videoUrl) {
      setIsDownloaded(false);
      cleanupBlobUrl();
      return;
    }

    try {
      const blob = await getVideoBlobBySheetOrTitle(sheetId, title, category, partKey);
      if (blob && blob.size > 0) {
        const objectUrl = createSafeBlobUrl(blob);
        if (localBlobUrlRef.current !== objectUrl) {
          cleanupBlobUrl();
          localBlobUrlRef.current = objectUrl;
          setLocalBlobUrl(objectUrl);
        }
        setIsDownloaded(true);
      } else {
        cleanupBlobUrl();
        setIsDownloaded(false);
      }
    } catch (err) {
      console.error('Erro ao verificar vídeo offline:', err);
      setIsDownloaded(false);
    }
  }, [sheetId, title, category, partKey, activeVideoUrl, videoUrl, cleanupBlobUrl]);

  useEffect(() => {
    checkOfflineStatus();
    return () => {
      cleanupBlobUrl();
    };
  }, [checkOfflineStatus, cleanupBlobUrl]);

  const downloadOffline = async () => {
    const itemsToDownload: { key: string; url: string }[] = [];

    if (videoUrl) itemsToDownload.push({ key: 'main', url: videoUrl });
    if (desktopVideoUrl) itemsToDownload.push({ key: 'desktop', url: desktopVideoUrl });

    if (itemsToDownload.length === 0) {
      setError('Nenhum vídeo disponível para download neste exercício.');
      return;
    }

    setIsDownloading(true);
    setDownloadProgress(0);
    setError(null);

    try {
      const totalCount = itemsToDownload.length;
      for (let i = 0; i < totalCount; i++) {
        const item = itemsToDownload[i];
        const key = item.key;
        const currentStorageId = `${sheetId}_${key}`;

        const blob = await downloadVideoWithProgress(item.url, (partProgress) => {
          const overallProgress = Math.round(((i + partProgress / 100) / totalCount) * 100);
          setDownloadProgress(overallProgress);
        });

        await saveVideoBlob(currentStorageId, sheetId, item.url, blob, title, category, key);
      }

      setDownloadProgress(100);
      setIsDownloading(false);
      await checkOfflineStatus();
    } catch (err: any) {
      console.error('Erro no download offline:', err);
      setError(err?.message || 'Erro ao baixar o vídeo. Tente novamente.');
      setIsDownloading(false);
      setDownloadProgress(0);
    }
  };

  const removeOffline = async () => {
    try {
      await deleteVideoBlob(storageId, sheetId, title, category);
      cleanupBlobUrl();
      setIsDownloaded(false);
      setDownloadProgress(0);
      setError(null);
    } catch (err: any) {
      console.error('Erro ao remover vídeo offline:', err);
      setError('Erro ao excluir vídeo salvo.');
    }
  };

  return {
    isDownloaded,
    isDownloading,
    downloadProgress,
    localBlobUrl,
    error,
    downloadOffline,
    removeOffline,
  };
}

