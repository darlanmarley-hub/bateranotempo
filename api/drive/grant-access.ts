import type { IncomingMessage, ServerResponse } from 'http';
import { createClient } from '@supabase/supabase-js';
import { google } from 'googleapis';

function getGoogleDriveClient() {
  const clientEmail = process.env.GOOGLE_CLIENT_EMAIL;
  let privateKey = process.env.GOOGLE_PRIVATE_KEY;
  if (!clientEmail || !privateKey) {
    return null;
  }
  privateKey = privateKey.replace(/\\n/g, '\n');

  const auth = new google.auth.JWT({
    email: clientEmail,
    key: privateKey,
    scopes: ['https://www.googleapis.com/auth/drive'],
  });

  return google.drive({ version: 'v3', auth });
}

async function getRequestBody(req: any): Promise<any> {
  if (req.body) {
    if (typeof req.body === 'object') return req.body;
    if (typeof req.body === 'string') {
      try {
        return JSON.parse(req.body);
      } catch (e) {
        return {};
      }
    }
  }
  const buffers: Buffer[] = [];
  for await (const chunk of req) {
    buffers.push(chunk);
  }
  const dataStr = Buffer.concat(buffers).toString('utf-8');
  if (!dataStr) return {};
  try {
    return JSON.parse(dataStr);
  } catch (e) {
    return {};
  }
}

export default async function handler(req: IncomingMessage & { body?: any }, res: ServerResponse) {
  // CORS Headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.statusCode = 200;
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Método não permitido.' }));
    return;
  }

  try {
    const body = await getRequestBody(req);

    const email = (body?.email || '').trim().toLowerCase();
    res.setHeader('Content-Type', 'application/json');

    if (!email) {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: 'E-mail é obrigatório.' }));
      return;
    }

    const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !supabaseServiceKey) {
      res.statusCode = 500;
      res.end(JSON.stringify({ error: 'Configuração do Supabase ausente no servidor.' }));
      return;
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);
    const { data: customer, error: dbErr } = await supabaseAdmin
      .from('customers')
      .select('*')
      .ilike('email', email)
      .maybeSingle();

    if (dbErr) {
      console.error('Error fetching customer for Drive access:', dbErr.message);
      res.statusCode = 500;
      res.end(JSON.stringify({ error: 'Erro ao consultar cadastro do cliente.' }));
      return;
    }

    if (!customer) {
      res.statusCode = 404;
      res.end(JSON.stringify({ error: 'Cadastro não encontrado para este e-mail.' }));
      return;
    }

    const blockedStatuses = ['canceled', 'cancelado', 'refunded', 'reembolsado', 'refused', 'recusado', 'charged_back', 'chargeback', 'blocked', 'bloqueado'];
    const status = (customer.status || '').toLowerCase().trim();
    if (blockedStatuses.includes(status)) {
      res.statusCode = 403;
      res.end(JSON.stringify({ error: 'Acesso bloqueado ou cancelado.' }));
      return;
    }

    const purchasedAtStr = customer.purchased_at || customer.created_at || customer.updated_at || new Date().toISOString();
    const purchasedAt = new Date(purchasedAtStr);
    const now = new Date();
    const diffMs = now.getTime() - purchasedAt.getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);
    const requiredDays = 7;

    const fileId = process.env.GOOGLE_DRIVE_FILE_ID;
    const driveUrl = fileId ? `https://drive.google.com/drive/folders/${fileId}?usp=sharing` : null;

    if (diffDays < requiredDays) {
      const daysRemaining = Math.ceil(requiredDays - diffDays);
      const unlockDate = new Date(purchasedAt.getTime() + requiredDays * 24 * 60 * 60 * 1000);
      res.statusCode = 200;
      res.end(JSON.stringify({
        unlocked: false,
        daysRemaining,
        unlockDate: unlockDate.toISOString(),
        purchasedAt: purchasedAtStr,
        message: `Faltam ${daysRemaining} dia(s) para a liberação do seu bônus no Google Drive.`
      }));
      return;
    }

    // Already unlocked
    if (customer.drive_unlocked && customer.drive_permission_id) {
      res.statusCode = 200;
      res.end(JSON.stringify({
        unlocked: true,
        fileId,
        driveUrl,
        message: 'Acesso já liberado no seu Google Drive!'
      }));
      return;
    }

    // Grant permission via Google Drive API
    let permissionId = customer.drive_permission_id || null;
    const drive = getGoogleDriveClient();

    if (drive && fileId) {
      try {
        const driveRes = await drive.permissions.create({
          fileId: fileId,
          sendNotificationEmail: true,
          requestBody: {
            role: 'reader',
            type: 'user',
            emailAddress: email
          }
        });
        permissionId = driveRes.data.id || null;
      } catch (driveErr: any) {
        console.error('[Google Drive Error] Failed to create permission:', driveErr.message || driveErr);
      }
    }

    await supabaseAdmin.from('customers').update({
      drive_unlocked: true,
      drive_permission_id: permissionId,
      updated_at: new Date().toISOString()
    }).ilike('email', email);

    res.statusCode = 200;
    res.end(JSON.stringify({
      unlocked: true,
      fileId,
      driveUrl,
      message: 'Acesso liberado com sucesso no seu Google Drive!'
    }));
  } catch (error: any) {
    console.error('Error granting Drive access:', error);
    res.statusCode = 500;
    res.end(JSON.stringify({ error: 'Erro interno do servidor ao solicitar acesso ao Drive.' }));
  }
}
