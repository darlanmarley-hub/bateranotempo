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
  if (url.includes('www.dropbox.com')) {
    return url.replace('www.dropbox.com', 'dl.dropboxusercontent.com');
  }
  return url;
}

/**
 * Downloads audio file via fetch and stores the Blob in IndexedDB.
 */
export async function saveAudioOffline(
  id: string,
  url: string,
  name: string,
  onProgress?: (progress: number) => void
): Promise<boolean> {
  try {
    const targetUrl = normalizeAudioUrl(url);
    let response: Response;

    try {
      response = await fetch(targetUrl);
    } catch (fetchErr) {
      console.warn('Direct fetch failed, retrying original URL:', fetchErr);
      response = await fetch(url);
    }

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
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
      blob = new Blob(chunks, { type: response.headers.get('content-type') || 'audio/mpeg' });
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
