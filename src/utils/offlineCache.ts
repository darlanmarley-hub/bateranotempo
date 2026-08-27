import { openDB, DBSchema, IDBPDatabase } from 'idb';

interface BateraOfflineDB extends DBSchema {
  audios: {
    key: string; // URL or ID of the audio
    value: {
      id: string;
      url: string;
      name: string;
      blob: Blob;
      mimeType: string;
      timestamp: number;
    };
  };
}

const DB_NAME = 'batera_offline_db';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<BateraOfflineDB>> | null = null;

function getDB(): Promise<IDBPDatabase<BateraOfflineDB>> {
  if (!dbPromise) {
    dbPromise = openDB<BateraOfflineDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('audios')) {
          db.createObjectStore('audios', { keyPath: 'id' });
        }
      },
    }).catch(err => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

// In-memory ObjectURL cache to avoid creating multiple ObjectURLs for the same Blob
const objectUrlCache = new Map<string, string>();

/**
 * Normalizes Dropbox URLs to direct download links on dl.dropboxusercontent.com
 * to bypass 302 redirect CORS issues in browser fetch().
 */
export function normalizeAudioUrl(url: string): string {
  if (!url) return url;
  if (url.includes('www.dropbox.com')) {
    return url.replace('www.dropbox.com', 'dl.dropboxusercontent.com');
  }
  return url;
}

/**
 * Downloads audio/video file via proxy or fetch and stores the Blob in IndexedDB.
 */
export async function saveAudioOffline(
  id: string,
  url: string,
  name: string,
  onProgress?: (progress: number) => void
): Promise<boolean> {
  try {
    const targetUrl = normalizeAudioUrl(url);
    let response: Response | null = null;
    let fetchError: any = null;

    // Strategy 1: Call app backend proxy /api/proxy?url=...
    const localProxyUrl = `/api/proxy?url=${encodeURIComponent(targetUrl)}`;
    try {
      const proxyRes = await fetch(localProxyUrl);
      if (proxyRes.ok) {
        response = proxyRes;
      }
    } catch (err) {
      console.warn('Local proxy fetch failed, trying direct or CORS fallbacks:', err);
    }

    // Strategy 2: Try direct fetch
    if (!response) {
      try {
        const directRes = await fetch(targetUrl);
        if (directRes.ok) {
          response = directRes;
        }
      } catch (err) {
        fetchError = err;
        console.warn('Direct fetch failed, trying public CORS proxies:', err);
      }
    }

    // Strategy 3: Try public CORS proxies if direct fetch failed
    if (!response) {
      const publicProxies = [
        `https://corsproxy.io/?${encodeURIComponent(targetUrl)}`,
        `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`,
      ];

      for (const fallbackUrl of publicProxies) {
        try {
          const fallbackRes = await fetch(fallbackUrl);
          if (fallbackRes.ok) {
            response = fallbackRes;
            break;
          }
        } catch (e) {
          // keep trying
        }
      }
    }

    if (!response || !response.ok) {
      throw fetchError || new Error(`Failed to fetch media file from url: ${url}`);
    }

    const contentLength = response.headers.get('content-length');
    const totalBytes = contentLength ? parseInt(contentLength, 10) : 0;

    let blob: Blob;

    if (response.body && onProgress) {
      const reader = response.body.getReader();
      let receivedBytes = 0;
      const chunks: Uint8Array[] = [];

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          receivedBytes += value.length;
          if (totalBytes > 0) {
            onProgress(Math.round((receivedBytes / totalBytes) * 100));
          } else {
            // Estimated progress for unknown total size
            const est = Math.min(95, Math.round(receivedBytes / 50000));
            onProgress(est);
          }
        }
      }

      const contentTypeHeader = response.headers.get('content-type');
      const fallbackType = url.toLowerCase().includes('.mp4') ? 'video/mp4' : 'audio/mpeg';
      blob = new Blob(chunks, { type: contentTypeHeader || fallbackType });
      onProgress(100);
    } else {
      blob = await response.blob();
      if (onProgress) onProgress(100);
    }

    const db = await getDB();
    await db.put('audios', {
      id,
      url,
      name,
      blob,
      mimeType: blob.type || 'audio/mpeg',
      timestamp: Date.now(),
    });

    return true;
  } catch (error) {
    console.error('Error saving audio offline:', error);
    return false;
  }
}

/**
 * Checks if an audio ID or URL is saved in IndexedDB.
 */
export async function isAudioDownloaded(id: string): Promise<boolean> {
  try {
    const db = await getDB();
    const item = await db.get('audios', id);
    return !!item;
  } catch (error) {
    console.error('Error checking offline status:', error);
    return false;
  }
}

/**
 * Retrieves a playable URL for an audio.
 * If cached offline in IndexedDB, returns a blob ObjectURL (`blob:...`).
 * Otherwise, returns the original web URL.
 */
export async function getPlayableAudioUrl(id: string, originalUrl: string): Promise<string> {
  try {
    const db = await getDB();
    const item = await db.get('audios', id);
    if (item && item.blob) {
      if (objectUrlCache.has(id)) {
        return objectUrlCache.get(id)!;
      }
      const objectUrl = URL.createObjectURL(item.blob);
      objectUrlCache.set(id, objectUrl);
      return objectUrl;
    }
  } catch (error) {
    console.error('Error getting offline audio URL:', error);
  }
  return originalUrl;
}

/**
 * Removes a saved audio from IndexedDB and revokes any associated ObjectURL.
 */
export async function removeOfflineAudio(id: string): Promise<boolean> {
  try {
    const db = await getDB();
    await db.delete('audios', id);
    
    if (objectUrlCache.has(id)) {
      URL.revokeObjectURL(objectUrlCache.get(id)!);
      objectUrlCache.delete(id);
    }
    return true;
  } catch (error) {
    console.error('Error removing offline audio:', error);
    return false;
  }
}

/**
 * Returns a list of all audio IDs saved in IndexedDB.
 */
export async function getAllDownloadedAudioIds(): Promise<string[]> {
  try {
    const db = await getDB();
    const keys = await db.getAllKeys('audios');
    return keys.map(k => String(k));
  } catch (error) {
    console.error('Error getting downloaded audio IDs:', error);
    return [];
  }
}
