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
    textFields.includes('mhxlok') ||
    textFields.includes('a33610e8') ||
    textFields.includes('a3375782')
  ) {
    return 'pro';
  }

  // Check amount (reais or cents)
  const rawAmount =
    payload?.amount ??
    payload?.total_amount ??
    payload?.value ??
    payload?.price ??
    payload?.data?.amount ??
    payload?.data?.total_amount ??
    payload?.data?.value ??
    0;

  const numAmount = Number(rawAmount);
  if (!isNaN(numAmount) && numAmount > 0) {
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

export default async function handler(req: IncomingMessage & { query?: any; headers: any; body?: any }, res: ServerResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, x-syncpay-token, x-webhook-token');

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
    const queryToken = urlObj.searchParams.get('token') || req.query?.token;
    const queryPlan = urlObj.searchParams.get('plan') || req.query?.plan;
    const queryFeature = urlObj.searchParams.get('feature') || req.query?.feature;
    const headerToken = (req.headers['x-syncpay-token'] || req.headers['x-webhook-token']) as string;
    const authHeader = req.headers.authorization;
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : undefined;

    const receivedToken = queryToken || headerToken || bearerToken;
    const WEBHOOK_TOKEN = process.env.SYNCPAY_WEBHOOK_TOKEN;

    if (WEBHOOK_TOKEN && receivedToken !== WEBHOOK_TOKEN) {
      console.warn('[SyncPay Webhook] Tentativa de acesso não autorizada');
      res.statusCode = 401;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: 'Não autorizado.' }));
      return;
    }

    const payload = await getRequestBody(req);
    console.log('[SyncPay Webhook] Payload recebido:', JSON.stringify(payload));

    const rawStatus = String(
      payload.event ||
      payload.status ||
      payload.order_status ||
      payload.transaction_status ||
      payload.data?.status ||
      payload.data?.event ||
      ''
    ).toLowerCase();

    const email = String(
      payload.customer?.email ||
      payload.buyer?.email ||
      payload.email ||
      payload.data?.customer?.email ||
      payload.data?.buyer?.email ||
      ''
    ).trim().toLowerCase();

    const name = String(
      payload.customer?.name ||
      payload.customer?.first_name ||
      payload.buyer?.name ||
      payload.name ||
      payload.data?.customer?.name ||
      ''
    ).trim();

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

      const isApproved =
        rawStatus.includes('approved') ||
        rawStatus.includes('paid') ||
        rawStatus.includes('completed') ||
        rawStatus.includes('success') ||
        rawStatus === 'pago' ||
        rawStatus === 'aprovado';

      const isRefundedOrCanceled =
        rawStatus.includes('refund') ||
        rawStatus.includes('cancel') ||
        rawStatus.includes('chargeback') ||
        rawStatus === 'reembolsado' ||
        rawStatus === 'estornado';

      if (isApproved) {
        const { error: inviteErr } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
          data: { name: name }
        });
        if (inviteErr) {
          console.log('[SyncPay Webhook] Aviso inviteUserByEmail:', inviteErr.message);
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

        if (dbErr && (dbErr.message?.includes('plan') || dbErr.message?.includes('unlocked_features') || dbErr.message?.includes('pro_expires_at'))) {
          if (dbErr.message?.includes('pro_expires_at')) delete upsertData.pro_expires_at;
          if (dbErr.message?.includes('unlocked_features')) delete upsertData.unlocked_features;
          if (dbErr.message?.includes('plan')) delete upsertData.plan;
          const retry = await supabaseAdmin.from('customers').upsert(upsertData, { onConflict: 'email' });
          dbErr = retry.error;
        }

        if (dbErr) {
          console.error('[SyncPay Webhook] Erro ao gravar cliente:', dbErr.message);
        } else {
          console.log(`[SyncPay Webhook] Cliente aprovado & cadastrado: ${email} (Plano: ${finalPlan})`);
        }
      } else if (isRefundedOrCanceled) {
        await revokeGoogleDrivePermission(email, supabaseAdmin);

        const statusToSave = rawStatus.includes('refund') ? 'refunded' : 'canceled';
        await supabaseAdmin.from('customers').upsert({
          email: email,
          status: statusToSave,
          drive_unlocked: false,
          drive_permission_id: null,
          updated_at: new Date().toISOString()
        }, { onConflict: 'email' });
        console.log(`[SyncPay Webhook] Status atualizado para ${statusToSave} para ${email}`);
      }
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ received: true, provider: 'syncpay' }));
  } catch (error: any) {
    console.error('[SyncPay Webhook Erro]:', error);
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ error: 'Erro interno no servidor.' }));
  }
}
