import { safeStorage } from './safeStorage';

const DISMISSED_KEY = 'batera_install_area_dismissed';

// Global listener for PWA install prompt to ensure it's captured on first page load
let deferredPrompt: any = null;
const promptListeners = new Set<(prompt: any) => void>();
const installListeners = new Set<(isDismissed: boolean) => void>();

export function isAppInstalled(): boolean {
  if (typeof window === 'undefined') return false;
  // Só oculta quando o usuário clicou explicitamente no X para fechar
  return safeStorage.getItem(DISMISSED_KEY) === 'true';
}

export function markAppAsInstalled(): void {
  safeStorage.setItem(DISMISSED_KEY, 'true');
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
