/**
 * Encode an AudioBuffer into a downloadable 16-bit PCM WAV Blob.
 */
export function encodeAudioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, buffer.numberOfChannels);
  const sampleRate = buffer.sampleRate;
  const numFrames = buffer.length;
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = numFrames * blockAlign;
  const wavBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(wavBuffer);

  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, dataSize, true);

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(buffer.getChannelData(ch));
  }

  let offset = 44;
  for (let i = 0; i < numFrames; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([wavBuffer], { type: 'audio/wav' });
}

/**
 * Fallback local browser drum-attenuation preview (when cloud AI REPLICATE_API_TOKEN is not configured).
 * Uses transient + percussive-center attenuation so the user can test the mixer & player locally.
 */
export async function processLocalDrumPreview(file: File): Promise<{
  noDrumsUrl: string;
  drumsUrl: string;
  originalUrl: string;
  duration: number;
}> {
  const originalUrl = URL.createObjectURL(file);
  const arrayBuf = await file.arrayBuffer();
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const decodeCtx = new AudioCtx();
  const decoded = await decodeCtx.decodeAudioData(arrayBuf.slice(0));
  await decodeCtx.close();

  const sampleRate = decoded.sampleRate;
  const length = decoded.length;
  const numChannels = Math.min(2, decoded.numberOfChannels);

  const noDrumsCtx = new OfflineAudioContext(numChannels, length, sampleRate);
  const drumsCtx = new OfflineAudioContext(numChannels, length, sampleRate);

  const noDrumsBuf = noDrumsCtx.createBuffer(numChannels, length, sampleRate);
  const drumsBuf = drumsCtx.createBuffer(numChannels, length, sampleRate);

  const left = decoded.getChannelData(0);
  const right = numChannels > 1 ? decoded.getChannelData(1) : left;

  const outNoL = noDrumsBuf.getChannelData(0);
  const outNoR = numChannels > 1 ? noDrumsBuf.getChannelData(1) : null;
  const outDrumsL = drumsBuf.getChannelData(0);
  const outDrumsR = numChannels > 1 ? drumsBuf.getChannelData(1) : null;

  // Fast/slow envelope follower to detect sharp percussive drum transients (kick/snare/hihat hits)
  let fastEnv = 0;
  let slowEnv = 0;
  const fastAlpha = 1 - Math.exp(-1 / (sampleRate * 0.004));
  const slowAlpha = 1 - Math.exp(-1 / (sampleRate * 0.065));

  for (let i = 0; i < length; i++) {
    const l = left[i];
    const r = right[i];
    const mid = 0.5 * (l + r);
    const side = 0.5 * (l - r);
    const absMid = Math.abs(mid);

    fastEnv += fastAlpha * (absMid - fastEnv);
    slowEnv += slowAlpha * (absMid - slowEnv);

    // Transient ratio: sharp drum attacks push fastEnv well above slowEnv
    const transientExcess = Math.max(0, fastEnv - slowEnv * 1.18);
    const drumMask = Math.min(0.85, transientExcess / (fastEnv + 1e-5));

    // Attenuate percussive center transients while keeping stereo band & harmonic sustain intact
    const attenuatedMid = mid * (1 - drumMask * 0.88);
    const bandL = attenuatedMid + side;
    const bandR = attenuatedMid - side;

    outNoL[i] = bandL;
    if (outNoR) outNoR[i] = bandR;

    const drumSample = mid - attenuatedMid;
    outDrumsL[i] = drumSample;
    if (outDrumsR) outDrumsR[i] = drumSample;
  }

  const noDrumsBlob = encodeAudioBufferToWav(noDrumsBuf);
  const drumsBlob = encodeAudioBufferToWav(drumsBuf);

  return {
    noDrumsUrl: URL.createObjectURL(noDrumsBlob),
    drumsUrl: URL.createObjectURL(drumsBlob),
    originalUrl,
    duration: decoded.duration,
  };
}
