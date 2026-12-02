let sharedCtx: AudioContext | null = null;
let hasPlayedSilentUnlock = false;

/**
 * Retorna (ou cria) um AudioContext único compartilhado para evitar múltiplos contextos
 * e garantir compatibilidade com limites de AudioContext em celulares (iOS/Android).
 */
export function getSharedAudioContext(): AudioContext {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

  if (!sharedCtx || sharedCtx.state === 'closed') {
    sharedCtx = new AudioCtx();
    hasPlayedSilentUnlock = false;
  }
  return sharedCtx;
}

/**
 * Deve ser chamada SINCRONAMENTE dentro de um evento de clique/toque (onClick/onTouchStart).
 * Desbloqueia o áudio no iOS Safari, Android WebView e Samsung Internet, inclusive quando
 * o iPhone está com a chave lateral no modo silencioso (via AudioSession API no iOS 17+).
 */
export function unlockAudioContext(): AudioContext | null {
  try {
    // iOS 17+: permite reprodução mesmo com chave física no silencioso
    const nav = navigator as unknown as { audioSession?: { type: string } };
    if (nav.audioSession && nav.audioSession.type !== 'playback') {
      try {
        nav.audioSession.type = 'playback';
      } catch {
        // Ignora caso o navegador não permita alterar audioSession
      }
    }

    const ctx = getSharedAudioContext();

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    if (!hasPlayedSilentUnlock) {
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
      hasPlayedSilentUnlock = true;
    }

    return ctx;
  } catch {
    return null;
  }
}
