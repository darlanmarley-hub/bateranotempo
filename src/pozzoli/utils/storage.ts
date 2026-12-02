/**
 * Safe wrapper for localStorage, sessionStorage, and JSON operations
 * to prevent uncaught exceptions in restricted environments (e.g. Safari Private Browsing, WebViews, QuotaExceeded)
 */

export const safeLocalStorage = {
  getItem: (key: string): string | null => {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return null;
      return window.localStorage.getItem(key);
    } catch (e) {
      console.warn(`[safeStorage] Erro ao ler key "${key}" no localStorage:`, e);
      return null;
    }
  },
  setItem: (key: string, value: string): boolean => {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return false;
      window.localStorage.setItem(key, value);
      return true;
    } catch (e) {
      console.warn(`[safeStorage] Erro ao gravar key "${key}" no localStorage:`, e);
      return false;
    }
  },
  removeItem: (key: string): boolean => {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return false;
      window.localStorage.removeItem(key);
      return true;
    } catch (e) {
      console.warn(`[safeStorage] Erro ao remover key "${key}" no localStorage:`, e);
      return false;
    }
  },
};

export const safeSessionStorage = {
  getItem: (key: string): string | null => {
    try {
      if (typeof window === 'undefined' || !window.sessionStorage) return null;
      return window.sessionStorage.getItem(key);
    } catch (e) {
      console.warn(`[safeStorage] Erro ao ler key "${key}" no sessionStorage:`, e);
      return null;
    }
  },
  setItem: (key: string, value: string): boolean => {
    try {
      if (typeof window === 'undefined' || !window.sessionStorage) return false;
      window.sessionStorage.setItem(key, value);
      return true;
    } catch (e) {
      console.warn(`[safeStorage] Erro ao gravar key "${key}" no sessionStorage:`, e);
      return false;
    }
  },
  removeItem: (key: string): boolean => {
    try {
      if (typeof window === 'undefined' || !window.sessionStorage) return false;
      window.sessionStorage.removeItem(key);
      return true;
    } catch (e) {
      console.warn(`[safeStorage] Erro ao remover key "${key}" no sessionStorage:`, e);
      return false;
    }
  },
};

export function safeJsonParse<T>(jsonString: string | null | undefined, fallback: T): T {
  if (!jsonString) return fallback;
  try {
    return JSON.parse(jsonString) as T;
  } catch (e) {
    console.warn('[safeStorage] Erro ao fazer parse de JSON:', e);
    return fallback;
  }
}

export function safeJsonStringify(data: any): string | null {
  try {
    return JSON.stringify(data);
  } catch (e) {
    console.warn('[safeStorage] Erro ao serializar JSON:', e);
    return null;
  }
}
