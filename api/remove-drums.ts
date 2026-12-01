import dotenv from 'dotenv';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFile } from 'child_process';
import { promisify } from 'util';

dotenv.config();

const execFileAsync = promisify(execFile);

const DEMUCS_VERSION =
  '25a173108cff36ef9f80f854c162d01df9e6528be175794b81158fa03836d953';

export const STEMS_BASE_DIR = path.join(os.tmpdir(), 'bateranotempo-stems');

export interface RemoveDrumsResult {
  ok: boolean;
  mode?: 'ai_demucs' | 'local_demucs';
  missingToken?: boolean;
  noDrumsUrl?: string;
  drumsUrl?: string;
  message?: string;
}

function getLocalDemucsPython(): string | null {
  const candidates = [
    path.join(process.cwd(), '.demucs-venv', 'Scripts', 'python.exe'),
    path.join(process.cwd(), '.demucs-venv', 'bin', 'python'),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

/**
 * Run Meta HTDemucs locally via Python `.demucs-venv` (100% free on localhost).
 */
export async function separateDrumsLocally(
  audioBuffer: Buffer,
  fileName: string
): Promise<RemoveDrumsResult | null> {
  const pythonExe = getLocalDemucsPython();
  if (!pythonExe) return null;

  const jobId = `job-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const jobDir = path.join(STEMS_BASE_DIR, jobId);
  const outDir = path.join(jobDir, 'out');
  fs.mkdirSync(outDir, { recursive: true });

  const safeExt = path.extname(fileName || '.mp3') || '.mp3';
  const inputPath = path.join(jobDir, `input${safeExt}`);
  fs.writeFileSync(inputPath, audioBuffer);

  // Ensure WinGet FFmpeg links directory is on PATH for torchaudio/demucs
  const winGetLinks = process.env.LOCALAPPDATA
    ? path.join(process.env.LOCALAPPDATA, 'Microsoft', 'WinGet', 'Links')
    : '';
  const extraPath = winGetLinks && fs.existsSync(winGetLinks) ? `${winGetLinks}${path.delimiter}` : '';

  const jobs = String(Math.min(4, Math.max(1, os.cpus().length)));

  await execFileAsync(
    pythonExe,
    ['-m', 'demucs.separate', '--two-stems=drums', '-n', 'htdemucs', '-j', jobs, '-o', outDir, inputPath],
    {
      env: {
        ...process.env,
        PATH: `${extraPath}${process.env.PATH || ''}`,
      },
      maxBuffer: 20 * 1024 * 1024,
      timeout: 900_000,
    }
  );

  // Demucs outputs to outDir/htdemucs/input/{no_drums.wav, drums.wav}
  const stemDir = path.join(outDir, 'htdemucs', 'input');
  const noDrumsPath = path.join(stemDir, 'no_drums.wav');
  const drumsPath = path.join(stemDir, 'drums.wav');

  if (!fs.existsSync(noDrumsPath)) {
    throw new Error('Demucs local concluiu, mas não gerou no_drums.wav.');
  }

  return {
    ok: true,
    mode: 'local_demucs',
    noDrumsUrl: `/api/remove-drums/stem/${jobId}/no_drums.wav`,
    drumsUrl: fs.existsSync(drumsPath)
      ? `/api/remove-drums/stem/${jobId}/drums.wav`
      : undefined,
  };
}

/**
 * Upload an audio buffer to Replicate Files API so large songs work reliably,
 * then run Meta HTDemucs (stem="drums") to return studio-quality `no_drums` + `drums`.
 */
export async function separateDrumsWithReplicate(
  audioBuffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<RemoveDrumsResult> {
  // Prefer local Demucs on localhost when `.demucs-venv` is installed
  const localResult = await separateDrumsLocally(audioBuffer, fileName);
  if (localResult) return localResult;

  const token = process.env.REPLICATE_API_TOKEN;
  if (!token) {
    return {
      ok: false,
      missingToken: true,
      message:
        'REPLICATE_API_TOKEN não configurado no .env. Adicione uma chave da Replicate para usar a separação por IA (HTDemucs).',
    };
  }

  // 1. Upload file to Replicate Files API
  const form = new FormData();
  const blob = new Blob([new Uint8Array(audioBuffer)], {
    type: mimeType || 'audio/mpeg',
  });
  form.append('content', blob, fileName || 'music.mp3');

  const uploadRes = await fetch('https://api.replicate.com/v1/files', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: form,
  });

  if (!uploadRes.ok) {
    const errText = await uploadRes.text();
    throw new Error(`Falha ao enviar áudio para IA (${uploadRes.status}): ${errText}`);
  }

  const uploadedFile: any = await uploadRes.json();
  const audioUrl = uploadedFile?.urls?.get;
  if (!audioUrl) {
    throw new Error('Replicate não retornou URL do áudio enviado.');
  }

  // 2. Start Demucs prediction (stem="drums" -> outputs { drums, no_drums })
  const predRes = await fetch('https://api.replicate.com/v1/predictions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Prefer: 'wait=60',
    },
    body: JSON.stringify({
      version: DEMUCS_VERSION,
      input: {
        audio: audioUrl,
        model_name: 'htdemucs',
        stem: 'drums',
        output_format: 'mp3',
        mp3_bitrate: 320,
      },
    }),
  });

  if (!predRes.ok) {
    const errText = await predRes.text();
    throw new Error(`Erro ao iniciar separação por IA (${predRes.status}): ${errText}`);
  }

  let prediction: any = await predRes.json();

  // 3. Poll until complete (up to 180 seconds)
  const startedAt = Date.now();
  while (
    prediction.status === 'starting' ||
    prediction.status === 'processing'
  ) {
    if (Date.now() - startedAt > 180_000) {
      throw new Error('Tempo limite excedido ao separar a bateria da música.');
    }
    await new Promise((r) => setTimeout(r, 2000));
    const pollRes = await fetch(
      `https://api.replicate.com/v1/predictions/${prediction.id}`,
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (!pollRes.ok) {
      throw new Error(`Erro ao acompanhar processamento (${pollRes.status}).`);
    }
    prediction = await pollRes.json();
  }

  if (prediction.status !== 'succeeded') {
    throw new Error(
      prediction.error || `Falha no processamento de IA: ${prediction.status}`
    );
  }

  const output = prediction.output || {};
  const noDrumsUrl = output.no_drums || output.other;
  const drumsUrl = output.drums;

  if (!noDrumsUrl) {
    throw new Error('A IA concluiu, mas não retornou a faixa sem bateria.');
  }

  return {
    ok: true,
    mode: 'ai_demucs',
    noDrumsUrl,
    drumsUrl,
  };
}
