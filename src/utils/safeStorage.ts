/**
 * Safe wrapper for localStorage and sessionStorage to prevent app crashes on iOS/iPadOS Safari
 * in Private Browsing, restricted iframe, or when storage access is blocked by WebKit.
 */
const memoryStorage = new Map<string, string>();

export const safeStorage = {
  getItem(key: string): string | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key);
      }
    } catch (e) {
      console.warn(`[safeStorage] getItem failed for key "${key}":`, e);
    }
    return memoryStorage.get(key) || null;
  },

  setItem(key: string, value: string): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, value);
        memoryStorage.set(key, value);
        return;
      }
    } catch (e) {
      console.warn(`[safeStorage] setItem failed for key "${key}":`, e);
    }
    memoryStorage.set(key, value);
  },

  removeItem(key: string): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
      }
    } catch (e) {
      console.warn(`[safeStorage] removeItem failed for key "${key}":`, e);
    }
    memoryStorage.delete(key);
  },

  clear(): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.clear();
      }
    } catch (e) {
      console.warn('[safeStorage] clear failed:', e);
    }
    memoryStorage.clear();
  }
};
