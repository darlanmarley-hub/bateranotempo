import { getDropboxDirectStreamUrl } from './dropbox';

const DB_NAME = 'pozzoli_offline_db';
const DB_VERSION = 1;
const STORE_NAME = 'videos';

export interface DownloadedVideo {
  id: string;
  sheetId: string;
  videoUrl: string;
  blob: Blob | ArrayBuffer;
  size: number;
  downloadedAt: string;
  title?: string;
  category?: string;
  partKey?: string;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB não é suportado neste navegador.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onerror = () => {
      reject(request.error || new Error('Erro ao abrir o banco de dados IndexedDB.'));
    };
  });
}

/**
 * Downloads a video from a URL with real-time progress reporting and fetch fallback.
 */
export function downloadVideoWithProgress(
  url: string,
  onProgress?: (progress: number) => void
): Promise<Blob> {
  return new Promise(async (resolve, reject) => {
    const directUrl = getDropboxDirectStreamUrl(url);

    // Try XHR first for progress monitoring
    const xhr = new XMLHttpRequest();
    xhr.open('GET', directUrl, true);
    xhr.responseType = 'blob';

    xhr.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const percentComplete = Math.round((event.loaded / event.total) * 100);
        onProgress?.(percentComplete);
      } else {
        const estimatedTotal = 15 * 1024 * 1024; // 15MB estimate fallback
        const percent = Math.min(95, Math.round((event.loaded / estimatedTotal) * 100));
        onProgress?.(percent);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300 && xhr.response) {
        onProgress?.(100);
        resolve(xhr.response);
      } else {
        // Fallback to fetch API if XHR returns non-2xx status
        fallbackFetch(directUrl, onProgress).then(resolve).catch(reject);
      }
    };

    xhr.onerror = () => {
      // Fallback to fetch API on network error
      fallbackFetch(directUrl, onProgress).then(resolve).catch(reject);
    };

    xhr.onabort = () => {
      reject(new Error('Download cancelado.'));
    };

    try {
      xhr.send();
    } catch (e) {
      fallbackFetch(directUrl, onProgress).then(resolve).catch(reject);
    }
  });
}

async function fallbackFetch(url: string, onProgress?: (progress: number) => void): Promise<Blob> {
  try {
    const response = await fetch(url, { mode: 'cors' });
    if (!response.ok) {
      throw new Error(`Falha no download (Status HTTP: ${response.status})`);
    }
    const blob = await response.blob();
    onProgress?.(100);
    return blob;
  } catch (err: any) {
    throw new Error(err?.message || 'Erro de rede ao baixar o vídeo.');
  }
}

/**
 * Saves a video blob in IndexedDB as an ArrayBuffer for cross-browser safety (especially iOS Safari).
 */
export async function saveVideoBlob(
  id: string,
  sheetId: string,
  videoUrl: string,
  blob: Blob,
  title?: string,
  category?: string,
  partKey?: string
): Promise<void> {
  try {
    const db = await openDB();
    const arrayBuffer = await blob.arrayBuffer();

    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);

      const record: DownloadedVideo = {
        id,
        sheetId,
        videoUrl,
        blob: arrayBuffer,
        size: blob.size || arrayBuffer.byteLength,
        downloadedAt: new Date().toISOString(),
        title,
        category,
        partKey,
      };

      const request = store.put(record);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error || new Error('Erro ao salvar vídeo offline.'));
    });
  } catch (err) {
    console.warn('Armazenamento IndexedDB desativado ou indisponível:', err);
    throw err;
  }
}

/**
 * Normalizes a record blob to a safe Blob instance.
 */
function recordToBlob(record?: DownloadedVideo | null): Blob | null {
  if (!record || !record.blob) return null;
  if (record.blob instanceof Blob) {
    const type = record.blob.type || 'video/mp4';
    return record.blob.type ? record.blob : new Blob([record.blob], { type });
  }
  return new Blob([record.blob as ArrayBuffer], { type: 'video/mp4' });
}

/**
 * Retrieves a downloaded video blob from IndexedDB by exact key ID.
 */
export async function getVideoBlob(id: string): Promise<Blob | null> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const request = store.get(id);

      request.onsuccess = () => {
        const result = request.result as DownloadedVideo | undefined;
        resolve(recordToBlob(result));
      };

      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.warn('Erro ao buscar vídeo offline no IndexedDB:', err);
    return null;
  }
}

function normCategory(c?: string): string {
  if (!c) return '';
  const cat = c.trim().toLowerCase();
  if (cat.includes('guia')) return 'GUIA TEÓRICO-PRÁTICO';

  const numMatch = cat.match(/(\d+)/);
  if (numMatch) {
    const num = parseInt(numMatch[1], 10);
    if (num >= 1 && num <= 17) {
      return `${num}ª Série`;
    }
  }

  if (cat.includes('décima sétima') || cat.includes('decima setima')) return '17ª Série';
  if (cat.includes('décima sexta') || cat.includes('decima sexta')) return '16ª Série';
  if (cat.includes('décima quinta') || cat.includes('decima quinta')) return '15ª Série';
  if (cat.includes('décima quarta') || cat.includes('decima quarta')) return '14ª Série';
  if (cat.includes('décima terceira') || cat.includes('decima terceira')) return '13ª Série';
  if (cat.includes('décima segunda') || cat.includes('decima segunda')) return '12ª Série';
  if (cat.includes('décima primeira') || cat.includes('decima primeira')) return '11ª Série';
  if (cat.includes('décima') || cat.includes('decima')) return '10ª Série';
  if (cat.includes('nona')) return '9ª Série';
  if (cat.includes('oitava')) return '8ª Série';
  if (cat.includes('sétima') || cat.includes('setima')) return '7ª Série';
  if (cat.includes('sexta')) return '6ª Série';
  if (cat.includes('quinta')) return '5ª Série';
  if (cat.includes('quarta')) return '4ª Série';
  if (cat.includes('terceira')) return '3ª Série';
  if (cat.includes('segunda')) return '2ª Série';
  if (cat.includes('primeira')) return '1ª Série';

  return c.trim();
}

/**
 * Retrieves a video blob matching sheetId OR title+category combination for offline resilience.
 */
export async function getVideoBlobBySheetOrTitle(
  sheetId: string,
  title?: string,
  category?: string,
  partKey: string = 'main'
): Promise<Blob | null> {
  try {
    const primaryId = `${sheetId}_${partKey}`;
    const directBlob = await getVideoBlob(primaryId);
    if (directBlob && directBlob.size > 0) {
      return directBlob;
    }

    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const request = store.getAll();

      request.onsuccess = () => {
        const records = (request.result as DownloadedVideo[]) || [];
        const match = records.find(r => {
          const matchPart = r.partKey === partKey || r.id.endsWith(`_${partKey}`);
          if (!matchPart) return false;

          if (r.sheetId === sheetId) return true;
          if (title && category && r.title && r.category) {
            if (r.title.trim() === title.trim() && normCategory(r.category) === normCategory(category)) {
              return true;
            }
          }
          return false;
        });

        resolve(recordToBlob(match));
      };

      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.warn('Erro ao buscar vídeo por título/categoria:', err);
    return null;
  }
}

/**
 * Checks whether a video is saved offline.
 */
export async function hasVideoBlob(id: string): Promise<boolean> {
  const blob = await getVideoBlob(id);
  return blob !== null && blob.size > 0;
}

/**
 * Deletes all video blobs associated with a sheet (by sheetId or title+category).
 */
export async function deleteVideoBlob(id: string, sheetId?: string, title?: string, category?: string): Promise<void> {
  try {
    const db = await openDB();
    const recordsToDelete: string[] = [id];

    // Find any related part records for this exercise
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const request = store.getAll();

      request.onsuccess = () => {
        const records = (request.result as DownloadedVideo[]) || [];
        records.forEach(r => {
          if (
            r.sheetId === sheetId ||
            r.id.startsWith(`${sheetId}_`) ||
            (title && category && r.title === title && r.category === category)
          ) {
            if (!recordsToDelete.includes(r.id)) {
              recordsToDelete.push(r.id);
            }
          }
        });
        resolve();
      };
      request.onerror = () => resolve();
    });

    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      let remaining = recordsToDelete.length;

      if (remaining === 0) {
        resolve();
        return;
      }

      recordsToDelete.forEach(recordId => {
        const req = store.delete(recordId);
        req.onsuccess = req.onerror = () => {
          remaining--;
          if (remaining === 0) resolve();
        };
      });
    });
  } catch (err) {
    console.warn('Erro ao excluir vídeo offline no IndexedDB:', err);
  }
}

/**
 * Returns a list of all downloaded video IDs.
 */
export async function getAllDownloadedVideoIds(): Promise<string[]> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const request = store.getAllKeys();

      request.onsuccess = () => {
        resolve((request.result as string[]) || []);
      };

      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error('Erro ao listar vídeos baixados:', err);
    return [];
  }
}

/**
 * Returns a set of sheet identifiers (sheetIds and title+category keys) that have offline videos saved.
 */
export async function getDownloadedSheetIds(): Promise<Set<string>> {
  try {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const request = store.getAll();

      request.onsuccess = () => {
        const records = (request.result as DownloadedVideo[]) || [];
        const identifiers = new Set<string>();
        records.forEach(r => {
          if (r.sheetId) identifiers.add(r.sheetId);
          if (r.title && r.category) identifiers.add(`${r.category}::${r.title}`);
        });
        resolve(identifiers);
      };

      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error('Erro ao listar IDs de lições baixadas:', err);
    return new Set();
  }
}

