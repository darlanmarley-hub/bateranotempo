import { useState, useEffect, useRef } from 'react';
import { saveVideo, getVideo, deleteVideo, getAllDownloadedVideoIds } from './videoDb';

export type DownloadStatus = 'idle' | 'downloading' | 'paused' | 'downloaded' | 'error';

interface DownloadTask {
  status: DownloadStatus;
  progress: number;
  reader?: ReadableStreamDefaultReader<Uint8Array>;
  controller?: AbortController;
  chunks?: Uint8Array[];
  receivedLength?: number;
  contentLength?: number;
  error?: string;
}

export function useVideoDownload() {
  const [downloadedIds, setDownloadedIds] = useState<string[]>([]);
  const [tasks, setTasks] = useState<Record<string, DownloadTask>>({});
  const activePumps = useRef<Record<string, boolean>>({});

  useEffect(() => {
    loadDownloadedIds();
  }, []);

  const loadDownloadedIds = async () => {
    try {
      const ids = await getAllDownloadedVideoIds();
      setDownloadedIds(ids);
    } catch (e) {
      console.error("Error loading downloaded videos:", e);
    }
  };

  const startDownload = async (id: string, url: string) => {
    try {
      const controller = new AbortController();
      
      setTasks(prev => ({
        ...prev,
        [id]: { status: 'downloading', progress: 0, controller, chunks: [], receivedLength: 0 }
      }));

      // Try direct URL first, then proxy if it fails due to CORS
      let response: Response;
      try {
        response = await fetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
      } catch (e: any) {
        if (e.name === 'AbortError') throw e;
        const proxyUrl = `/api/proxy-video?url=${encodeURIComponent(url)}`;
        response = await fetch(proxyUrl, { signal: controller.signal });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
      }
      if (!response.body) throw new Error("No response body");

      const contentLengthStr = response.headers.get('content-length');
      const contentLength = contentLengthStr ? parseInt(contentLengthStr, 10) : 0;
      
      const reader = response.body.getReader();
      
      setTasks(prev => ({
        ...prev,
        [id]: { ...prev[id], status: 'downloading', reader, contentLength }
      }));

      activePumps.current[id] = true;
      pump(id, reader, contentLength, 0, [], controller);
    } catch (e: any) {
      if (e.name !== 'AbortError') {
        console.error("Download error:", e);
        setTasks(prev => ({
          ...prev,
          [id]: { status: 'error', progress: 0, error: e.message }
        }));
      }
    }
  };

  const pump = async (
    id: string, 
    reader: ReadableStreamDefaultReader<Uint8Array>, 
    contentLength: number, 
    receivedLength: number, 
    chunks: Uint8Array[],
    controller: AbortController
  ) => {
    try {
      if (!activePumps.current[id]) {
        // Paused. Update state to reflect current chunks.
        setTasks(prev => {
          if (prev[id]?.status === 'downloading') {
             return { ...prev, [id]: { ...prev[id], status: 'paused', chunks, receivedLength } };
          }
          return prev;
        });
        return;
      }

      const { done, value } = await reader.read();

      if (done) {
        // Finished
        const blob = new Blob(chunks, { type: 'video/mp4' });
        await saveVideo(id, blob);
        
        setTasks(prev => {
          const newTasks = { ...prev };
          delete newTasks[id];
          return newTasks;
        });
        setDownloadedIds(prev => [...prev, id]);
        delete activePumps.current[id];
        return;
      }

      const newChunks = [...chunks, value];
      const newReceivedLength = receivedLength + value.length;
      const progress = contentLength ? Math.round((newReceivedLength / contentLength) * 100) : 0;

      setTasks(prev => ({
        ...prev,
        [id]: { ...prev[id], progress, chunks: newChunks, receivedLength: newReceivedLength }
      }));

      // Continue reading
      pump(id, reader, contentLength, newReceivedLength, newChunks, controller);
    } catch (e: any) {
      if (e.name !== 'AbortError') {
        console.error("Pump error:", e);
        setTasks(prev => ({
          ...prev,
          [id]: { status: 'error', progress: 0, error: e.message }
        }));
      }
    }
  };

  const pauseDownload = (id: string) => {
    activePumps.current[id] = false;
  };

  const resumeDownload = (id: string) => {
    const task = tasks[id];
    if (task && task.status === 'paused' && task.reader) {
      activePumps.current[id] = true;
      setTasks(prev => ({ ...prev, [id]: { ...prev[id], status: 'downloading' } }));
      pump(id, task.reader, task.contentLength || 0, task.receivedLength || 0, task.chunks || [], task.controller!);
    }
  };

  const cancelDownload = (id: string) => {
    const task = tasks[id];
    if (task?.controller) {
      task.controller.abort();
    }
    delete activePumps.current[id];
    setTasks(prev => {
      const newTasks = { ...prev };
      delete newTasks[id];
      return newTasks;
    });
  };

  const removeVideo = async (id: string) => {
    await deleteVideo(id);
    setDownloadedIds(prev => prev.filter(vid => vid !== id));
  };

  return {
    downloadedIds,
    tasks,
    startDownload,
    pauseDownload,
    resumeDownload,
    cancelDownload,
    removeVideo
  };
}
