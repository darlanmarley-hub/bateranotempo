import type { IncomingMessage, ServerResponse } from 'http';
import { createClient } from '@supabase/supabase-js';
import { google } from 'googleapis';
import dotenv from 'dotenv';

dotenv.config();


function detectUnlockedFeature(payload: any, queryFeature?: string): string | null {
  const qf = (queryFeature || '').toLowerCase().trim();
  if (qf === 'inward' || qf === 'inward-paradiddles' || qf === 'paradiddles') return 'inward';
  if (qf === 'score_creator' || qf === 'score-creator' || qf === 'partitura' || qf === 'criador') return 'score_creator';

  const textFields = [
    payload?.product?.name,
    payload?.product_name,
    payload?.offer?.name,
    payload?.offer_name,
    payload?.plan?.name,
    payload?.plan_name,
    payload?.item?.title,
    payload?.item?.name,
    payload?.data?.product?.name,
    payload?.data?.offer?.name,
    payload?.data?.plan?.name,
    payload?.description,
    payload?.checkout_url,
    payload?.url,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (textFields.includes('partitura') || textFields.includes('criador') || textFields.includes('score')) {
    return 'score_creator';
  }
  if (textFields.includes('inward') || textFields.includes('33xd1r')) {
    return 'inward';
  }
  return null;
}

function detectCustomerPlan(payload: any, queryPlan?: string): 'standard' | 'pro' {
  const qp = (queryPlan || '').toLowerCase().trim();
  if (qp === 'pro' || qp === '87' || qp === 'completo' || qp === 'premium' || qp === 'upgrade' || qp === 'anual' || qp === 'annual') {
    return 'pro';
  }
  if (qp === 'standard' || qp === '67' || qp === 'essencial') {
    return 'standard';
  }

  // Check product / offer / plan names in payload
  const textFields = [
    payload?.Product?.product_name,
    payload?.Product?.name,
    payload?.Subscription?.plan?.name,
    payload?.offer?.name,
    payload?.offer_name,
    payload?.plan_name,
    payload?.product_name,
    payload?.checkout_link,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

  if (
    textFields.includes('87') ||
    textFields.includes('pro') ||
    textFields.includes('completo') ||
    textFields.includes('premium') ||
    textFields.includes('anual') ||
    textFields.includes('annual') ||
    textFields.includes('desbloqueio') ||
    textFields.includes('upgrade') ||
    textFields.includes('inward') ||
    textFields.includes('a33610e8') ||
    textFields.includes('a3375782')
  ) {
    return 'pro';
  }

  // Check amount (reais or cents)
  const rawAmount =
    payload?.Commissions?.charge_amount ??
    payload?.Commissions?.product_base_price ??
    payload?.order_amount ??
    payload?.amount ??
    payload?.value ??
    0;

  const numAmount = Number(rawAmount);
  if (!isNaN(numAmount) && numAmount > 0) {
    // If in cents (e.g. 8700) or in BRL (e.g. 87.00)
    if ((numAmount >= 80 && numAmount <= 1000) || numAmount >= 8000) {
      return 'pro';
    }
  }

  return 'standard';
}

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

async function revokeGoogleDrivePermission(email: string, supabaseAdmin: any) {
  try {
    const fileId = process.env.GOOGLE_DRIVE_FILE_ID;
    if (!fileId) return;

    const { data: customer } = await supabaseAdmin
      .from('customers')
      .select('drive_permission_id')
      .ilike('email', email)
      .maybeSingle();

    if (customer?.drive_permission_id) {
      const drive = getGoogleDriveClient();
      if (drive) {
        await drive.permissions.delete({
          fileId: fileId,
          permissionId: customer.drive_permission_id,
        });
        console.log(`[Google Drive] Revoked permission ${customer.drive_permission_id} for ${email}`);
      }
    }
  } catch (err: any) {
    console.error(`[Google Drive Error] Revoke failed for ${email}:`, err.message || err);
  }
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

export default async function handler(req: IncomingMessage & { query?: any; body?: any }, res: ServerResponse) {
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
    const urlObj = new URL(req.url || '', 'http://localhost');
    const token = urlObj.searchParams.get('token') || req.query?.token;
    const queryPlan = urlObj.searchParams.get('plan') || req.query?.plan;
    const queryFeature = urlObj.searchParams.get('feature') || req.query?.feature;
    const WEBHOOK_TOKEN = process.env.KIWIFY_WEBHOOK_TOKEN;

    if (WEBHOOK_TOKEN && token !== WEBHOOK_TOKEN) {
      res.statusCode = 401;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Não autorizado.' }));
      return;
    }

    const payload = await getRequestBody(req);
    console.log('[Kiwify Webhook] Status recebido:', payload.order_status);

    const orderStatus = (payload.order_status || '').toLowerCase();
    const email = (payload.Customer?.email || payload.email || '').trim().toLowerCase();
    const name = payload.Customer?.first_name || payload.first_name || '';

    if (email) {
      const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
      const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

      if (!supabaseUrl || !supabaseServiceKey) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ error: 'Configuração do Supabase ausente.' }));
        return;
      }

      const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

      if (orderStatus === 'approved' || orderStatus === 'paid') {
        const { error: inviteErr } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
          data: { name: name }
        });
        if (inviteErr) {
          console.log('[Kiwify Webhook] Aviso inviteUserByEmail:', inviteErr.message);
        }

        const { data: existingCust } = await supabaseAdmin
          .from('customers')
          .select('*')
          .ilike('email', email)
          .maybeSingle();

        const purchasedAt = existingCust?.purchased_at || new Date().toISOString();
        const detectedPlan = detectCustomerPlan(payload, queryPlan);
        const existingProActive =
          existingCust?.plan === 'pro' &&
          (!existingCust?.pro_expires_at || new Date(existingCust.pro_expires_at).getTime() > Date.now());
        const finalPlan = existingProActive ? 'pro' : detectedPlan;
        const detectedFeature = detectUnlockedFeature(payload, queryFeature);
        const existingFeatures: string[] = Array.isArray(existingCust?.unlocked_features) ? existingCust.unlocked_features : [];
        const mergedFeatures = Array.from(new Set([
          ...existingFeatures,
          ...(detectedFeature ? [detectedFeature] : []),
          ...(finalPlan === 'pro' ? ['inward', 'score_creator'] : [])
        ]));

        const baseExpiryMs =
          existingCust?.pro_expires_at && new Date(existingCust.pro_expires_at).getTime() > Date.now()
            ? new Date(existingCust.pro_expires_at).getTime()
            : Date.now();
        const proExpiresAt =
          detectedPlan === 'pro'
            ? new Date(baseExpiryMs + 365 * 24 * 60 * 60 * 1000).toISOString()
            : existingCust?.pro_expires_at ?? null;

        const upsertData: Record<string, any> = {
          email: email,
          name: name || undefined,
          status: 'approved',
          plan: finalPlan,
          pro_expires_at: proExpiresAt,
          unlocked_features: mergedFeatures,
          purchased_at: purchasedAt,
          updated_at: new Date().toISOString()
        };

        let { error: dbErr } = await supabaseAdmin
          .from('customers')
          .upsert(upsertData, { onConflict: 'email' });

        // Fallback if optional columns are not created yet in Supabase
        if (dbErr && (dbErr.message?.includes('plan') || dbErr.message?.includes('unlocked_features') || dbErr.message?.includes('pro_expires_at'))) {
          if (dbErr.message?.includes('pro_expires_at')) delete upsertData.pro_expires_at;
          if (dbErr.message?.includes('unlocked_features')) delete upsertData.unlocked_features;
          if (dbErr.message?.includes('plan')) delete upsertData.plan;
          const retry = await supabaseAdmin.from('customers').upsert(upsertData, { onConflict: 'email' });
          dbErr = retry.error;
        }

        if (dbErr) {
          console.error('[Kiwify Webhook] Erro ao gravar cliente:', dbErr.message);
        } else {
          console.log(`[Kiwify Webhook] Cliente aprovado & cadastrado: ${email} (Plano: ${finalPlan})`);
        }
      } else if (orderStatus === 'refunded' || orderStatus === 'charged_back' || orderStatus === 'canceled') {
        await revokeGoogleDrivePermission(email, supabaseAdmin);

        await supabaseAdmin.from('customers').upsert({
          email: email,
          status: orderStatus,
          drive_unlocked: false,
          drive_permission_id: null,
          updated_at: new Date().toISOString()
        }, { onConflict: 'email' });
        console.log(`[Kiwify Webhook] Status atualizado para ${orderStatus} para ${email}`);
      }
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ received: true, provider: 'kiwify' }));
  } catch (error: any) {
    console.error('[Kiwify Webhook Erro]:', error);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Erro interno no servidor.' }));
  }
}
