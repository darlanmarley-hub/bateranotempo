import { safeStorage } from './safeStorage';

const STORAGE_KEY = 'batera_app_installed';

// Global listener for PWA install prompt to ensure it's captured on first page load
let deferredPrompt: any = null;
const promptListeners = new Set<(prompt: any) => void>();
const installListeners = new Set<(isInstalled: boolean) => void>();

export function isAppInstalled(): boolean {
  if (typeof window === 'undefined') return false;

  // 1. Standalone display mode check (opened from home screen icon)
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as any).standalone === true ||
    (typeof document !== 'undefined' && document.referrer && document.referrer.includes('android-app://'));

  if (isStandalone) {
    safeStorage.setItem(STORAGE_KEY, 'true');
    return true;
  }

  // 2. Previously marked as added to home screen
  return safeStorage.getItem(STORAGE_KEY) === 'true';
}

export function markAppAsInstalled(): void {
  safeStorage.setItem(STORAGE_KEY, 'true');
  installListeners.forEach((listener) => listener(true));
}

export function subscribeToInstallStatus(listener: (isInstalled: boolean) => void) {
  installListeners.add(listener);
  // Send current value immediately
  listener(isAppInstalled());
  return () => {
    installListeners.delete(listener);
  };
}

if (typeof window !== 'undefined') {
  // Check if index.html already caught the prompt
  if ((window as any).deferredInstallPrompt) {
    deferredPrompt = (window as any).deferredInstallPrompt;
  }

  window.addEventListener('batera-prompt-ready', ((e: CustomEvent) => {
    deferredPrompt = e.detail;
    promptListeners.forEach((listener) => listener(deferredPrompt));
  }) as EventListener);

  window.addEventListener('beforeinstallprompt', (e) => {
    // Prevent the mini-infobar from appearing on mobile
    e.preventDefault();
    deferredPrompt = e;
    (window as any).deferredInstallPrompt = e;
    promptListeners.forEach((listener) => listener(deferredPrompt));
  });

  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    if (typeof window !== 'undefined') {
      (window as any).deferredInstallPrompt = null;
    }
    markAppAsInstalled();
    console.log('Batera no Tempo foi instalado com sucesso!');
  });
}

export function getDeferredPrompt() {
  return deferredPrompt || (typeof window !== 'undefined' ? (window as any).deferredInstallPrompt : null);
}

export function subscribeToInstallPrompt(listener: (prompt: any) => void) {
  promptListeners.add(listener);
  listener(getDeferredPrompt());
  return () => {
    promptListeners.delete(listener);
  };
}

export function triggerNativePrompt(): 'prompted' | 'no-prompt' {
  const promptEvent = getDeferredPrompt();
  if (!promptEvent) return 'no-prompt';
  try {
    promptEvent.prompt();
    promptEvent.userChoice.then((choiceResult: any) => {
      if (choiceResult?.outcome === 'accepted') {
        deferredPrompt = null;
        if (typeof window !== 'undefined') {
          (window as any).deferredInstallPrompt = null;
        }
        markAppAsInstalled();
      }
    }).catch(() => {});
    return 'prompted';
  } catch (err) {
    console.warn('Install prompt error:', err);
    return 'no-prompt';
  }
}

export function isRunningStandalone(): boolean {
  return isAppInstalled();
}
