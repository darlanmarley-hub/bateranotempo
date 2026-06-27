import { openDB, DBSchema, IDBPDatabase } from 'idb';

interface VideoDBSchema extends DBSchema {
  videos: {
    key: string;
    value: {
      id: string;
      blob: Blob;
      timestamp: number;
    };
  };
}

let dbPromise: Promise<IDBPDatabase<VideoDBSchema>> | null = null;

const getDB = () => {
  if (!dbPromise) {
    dbPromise = openDB<VideoDBSchema>('video-store', 1, {
      upgrade(db) {
        db.createObjectStore('videos', { keyPath: 'id' });
      },
    });
  }
  return dbPromise;
};

export const saveVideo = async (id: string, blob: Blob) => {
  const db = await getDB();
  await db.put('videos', { id, blob, timestamp: Date.now() });
};

export const getVideo = async (id: string) => {
  const db = await getDB();
  const result = await db.get('videos', id);
  return result ? result.blob : null;
};

export const deleteVideo = async (id: string) => {
  const db = await getDB();
  await db.delete('videos', id);
};

export const getAllDownloadedVideoIds = async () => {
  const db = await getDB();
  const keys = await db.getAllKeys('videos');
  return keys;
};
