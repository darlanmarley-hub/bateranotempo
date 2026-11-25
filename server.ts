import express from "express";
import multer from "multer";
import { Readable } from "stream";
import { createServer as createViteServer } from "vite";
import { createClient } from "@supabase/supabase-js";
import path from "path";
import dotenv from "dotenv";
import { google } from "googleapis";
import { separateDrumsWithReplicate, STEMS_BASE_DIR } from "./api/remove-drums";
import fs from "fs";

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

  const textFields = [
    payload?.Product?.product_name,
    payload?.Product?.name,
    payload?.Subscription?.plan?.name,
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

  const rawAmount =
    payload?.Commissions?.charge_amount ??
    payload?.Commissions?.product_base_price ??
    payload?.order_amount ??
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
  // Format private key if escaped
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


async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // API routes FIRST
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Media Proxy for CORS-free offline downloading
  app.get("/api/proxy", async (req, res) => {
    try {
      const rawUrl = req.query.url as string;
      if (!rawUrl) {
        return res.status(400).send("Missing url parameter");
      }
      const targetUrl = rawUrl.includes("www.dropbox.com")
        ? rawUrl.replace("www.dropbox.com", "dl.dropboxusercontent.com")
        : rawUrl;

      const targetRes = await fetch(targetUrl);
      if (!targetRes.ok) {
        return res.status(targetRes.status).send(`Upstream error: ${targetRes.statusText}`);
      }

      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "*");

      const contentType = targetRes.headers.get("content-type") || "application/octet-stream";
      const contentLength = targetRes.headers.get("content-length");

      res.setHeader("Content-Type", contentType);
      if (contentLength) {
        res.setHeader("Content-Length", contentLength);
      }

      const arrayBuffer = await targetRes.arrayBuffer();
      res.send(Buffer.from(arrayBuffer));
    } catch (error: any) {
      console.error("Proxy error:", error);
      res.status(500).send(error.message || "Internal proxy error");
    }
  });

  // Kiwify Webhook Endpoint
  app.post("/api/webhooks/kiwify", async (req, res) => {
    try {
      const { token, plan } = req.query;
      const WEBHOOK_TOKEN = process.env.KIWIFY_WEBHOOK_TOKEN;

      if (!WEBHOOK_TOKEN || token !== WEBHOOK_TOKEN) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const payload = req.body;
      console.log("Received Kiwify Webhook:", payload.order_status);

      const orderStatus = (payload.order_status || "").toLowerCase();
      const email = (payload.Customer?.email || payload.email || "").trim().toLowerCase();
      const name = payload.Customer?.first_name || payload.first_name || "";

      if (email) {
        const supabaseUrl = process.env.VITE_SUPABASE_URL;
        const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

        if (supabaseUrl && supabaseServiceKey) {
          const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

          if (orderStatus === "approved" || orderStatus === "paid") {
            const { error: inviteErr } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
              data: { name: name }
            });
            if (inviteErr) {
              console.log("Notice on inviteUserByEmail:", inviteErr.message);
            }

            const { data: existingCust } = await supabaseAdmin
              .from('customers')
              .select('*')
              .ilike('email', email)
              .maybeSingle();

            const purchasedAt = existingCust?.purchased_at || new Date().toISOString();
            const detectedPlan = detectCustomerPlan(payload, plan as string | undefined);
            const existingProActive =
              existingCust?.plan === 'pro' &&
              (!existingCust?.pro_expires_at || new Date(existingCust.pro_expires_at).getTime() > Date.now());
            const finalPlan = existingProActive ? 'pro' : detectedPlan;
            const detectedFeature = detectUnlockedFeature(payload, req.query.feature as string | undefined);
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

            let { error: dbErr } = await supabaseAdmin.from('customers').upsert(upsertData, { onConflict: 'email' });

            if (dbErr && (dbErr.message?.includes('plan') || dbErr.message?.includes('unlocked_features') || dbErr.message?.includes('pro_expires_at'))) {
              if (dbErr.message?.includes('pro_expires_at')) delete upsertData.pro_expires_at;
              if (dbErr.message?.includes('unlocked_features')) delete upsertData.unlocked_features;
              if (dbErr.message?.includes('plan')) delete upsertData.plan;
              const retry = await supabaseAdmin.from('customers').upsert(upsertData, { onConflict: 'email' });
              dbErr = retry.error;
            }

            if (dbErr) {
              console.error("Error upserting customer:", dbErr.message);
            } else {
              console.log(`Customer approved & upserted: ${email} (Plan: ${finalPlan})`);
            }
          } else if (orderStatus === "refunded" || orderStatus === "charged_back" || orderStatus === "canceled") {
            await revokeGoogleDrivePermission(email, supabaseAdmin);

            await supabaseAdmin.from('customers').upsert({
              email: email,
              status: orderStatus,
              drive_unlocked: false,
              drive_permission_id: null,
              updated_at: new Date().toISOString()
            }, { onConflict: 'email' });
            console.log(`Customer status updated to ${orderStatus} for ${email} (Drive permission revoked)`);
          }
        } else {
          console.error("Supabase Admin credentials not configured");
          return res.status(500).json({ error: "Server configuration error" });
        }
      }

      res.status(200).json({ received: true });
    } catch (error) {
      console.error("Webhook error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // SyncPay Webhook Endpoint
  app.post("/api/webhooks/syncpay", async (req, res) => {
    try {
      const queryToken = req.query.token as string;
      const queryPlan = req.query.plan as string | undefined;
      const queryFeature = req.query.feature as string | undefined;
      const headerToken = (req.headers["x-syncpay-token"] || req.headers["x-webhook-token"]) as string;
      const authHeader = req.headers.authorization;
      const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.substring(7) : undefined;

      const receivedToken = queryToken || headerToken || bearerToken;
      const WEBHOOK_TOKEN = process.env.SYNCPAY_WEBHOOK_TOKEN;

      if (WEBHOOK_TOKEN && receivedToken !== WEBHOOK_TOKEN) {
        console.warn("Unauthorized SyncPay Webhook attempt");
        return res.status(401).json({ error: "Unauthorized" });
      }

      const payload = req.body || {};
      console.log("Received SyncPay Webhook payload:", JSON.stringify(payload));

      const rawStatus = String(
        payload.event ||
        payload.status ||
        payload.order_status ||
        payload.transaction_status ||
        payload.data?.status ||
        payload.data?.event ||
        ""
      ).toLowerCase();

      const email = String(
        payload.customer?.email ||
        payload.buyer?.email ||
        payload.email ||
        payload.data?.customer?.email ||
        payload.data?.buyer?.email ||
        ""
      ).trim().toLowerCase();

      const name = String(
        payload.customer?.name ||
        payload.customer?.first_name ||
        payload.buyer?.name ||
        payload.name ||
        payload.data?.customer?.name ||
        ""
      ).trim();

      if (email) {
        const supabaseUrl = process.env.VITE_SUPABASE_URL;
        const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

        if (supabaseUrl && supabaseServiceKey) {
          const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

          const isApproved =
            rawStatus.includes("approved") ||
            rawStatus.includes("paid") ||
            rawStatus.includes("completed") ||
            rawStatus.includes("success") ||
            rawStatus === "pago" ||
            rawStatus === "aprovado";

          const isRefundedOrCanceled =
            rawStatus.includes("refund") ||
            rawStatus.includes("cancel") ||
            rawStatus.includes("chargeback") ||
            rawStatus === "reembolsado" ||
            rawStatus === "estornado";

          if (isApproved) {
            const { error: inviteErr } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
              data: { name: name }
            });
            if (inviteErr) {
              console.log("Notice on inviteUserByEmail (SyncPay):", inviteErr.message);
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

            let { error: dbErr } = await supabaseAdmin.from('customers').upsert(upsertData, { onConflict: 'email' });

            if (dbErr && (dbErr.message?.includes('plan') || dbErr.message?.includes('unlocked_features') || dbErr.message?.includes('pro_expires_at'))) {
              if (dbErr.message?.includes('pro_expires_at')) delete upsertData.pro_expires_at;
              if (dbErr.message?.includes('unlocked_features')) delete upsertData.unlocked_features;
              if (dbErr.message?.includes('plan')) delete upsertData.plan;
              const retry = await supabaseAdmin.from('customers').upsert(upsertData, { onConflict: 'email' });
              dbErr = retry.error;
            }

            if (dbErr) {
              console.error("Error upserting customer (SyncPay):", dbErr.message);
            } else {
              console.log(`[SyncPay] Customer approved & upserted: ${email} (Plan: ${finalPlan})`);
            }
          } else if (isRefundedOrCanceled) {
            await revokeGoogleDrivePermission(email, supabaseAdmin);

            const statusToSave = rawStatus.includes("refund") ? "refunded" : "canceled";
            await supabaseAdmin.from('customers').upsert({
              email: email,
              status: statusToSave,
              drive_unlocked: false,
              drive_permission_id: null,
              updated_at: new Date().toISOString()
            }, { onConflict: 'email' });
            console.log(`[SyncPay] Customer status updated to ${statusToSave} for ${email} (Drive permission revoked)`);
          }
        } else {
          console.error("Supabase Admin credentials not configured");
          return res.status(500).json({ error: "Server configuration error" });
        }
      }

      res.status(200).json({ received: true, provider: "syncpay" });
    } catch (error) {
      console.error("SyncPay Webhook error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Google Drive Grant / Check Access Endpoint
  app.post("/api/drive/grant-access", async (req, res) => {
    try {
      const email = (req.body?.email || "").trim().toLowerCase();
      if (!email) {
        return res.status(400).json({ error: "E-mail é obrigatório." });
      }

      const supabaseUrl = process.env.VITE_SUPABASE_URL;
      const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      if (!supabaseUrl || !supabaseServiceKey) {
        return res.status(500).json({ error: "Configuração do servidor ausente." });
      }

      const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);
      const { data: customer, error: dbErr } = await supabaseAdmin
        .from('customers')
        .select('*')
        .ilike('email', email)
        .maybeSingle();

      if (dbErr) {
        console.error("Error fetching customer for Drive access:", dbErr.message);
        return res.status(500).json({ error: "Erro ao consultar cadastro do cliente." });
      }

      if (!customer) {
        return res.status(404).json({ error: "Cadastro não encontrado para este e-mail." });
      }

      const blockedStatuses = ['canceled', 'cancelado', 'refunded', 'reembolsado', 'refused', 'recusado', 'charged_back', 'chargeback', 'blocked', 'bloqueado'];
      const status = (customer.status || '').toLowerCase().trim();
      if (blockedStatuses.includes(status)) {
        return res.status(403).json({ error: "Acesso bloqueado ou cancelado." });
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
        return res.json({
          unlocked: false,
          daysRemaining,
          unlockDate: unlockDate.toISOString(),
          purchasedAt: purchasedAtStr,
          message: `Faltam ${daysRemaining} dia(s) para a liberação do seu bônus no Google Drive.`
        });
      }

      // If already unlocked and permission saved
      if (customer.drive_unlocked && customer.drive_permission_id) {
        return res.json({
          unlocked: true,
          fileId,
          driveUrl,
          message: "Acesso já liberado no seu Google Drive!"
        });
      }

      // Attempt granting permission via Google Drive API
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
          console.log(`[Google Drive] Permission granted to ${email}, permissionId: ${permissionId}`);
        } catch (driveErr: any) {
          console.error(`[Google Drive Error] Failed to create permission for ${email}:`, driveErr.message || driveErr);
        }
      } else {
        console.warn("[Google Drive Warning] GOOGLE_CLIENT_EMAIL, GOOGLE_PRIVATE_KEY or GOOGLE_DRIVE_FILE_ID not configured.");
      }

      // Update Supabase customer record
      await supabaseAdmin.from('customers').update({
        drive_unlocked: true,
        drive_permission_id: permissionId,
        updated_at: new Date().toISOString()
      }).ilike('email', email);

      return res.json({
        unlocked: true,
        fileId,
        driveUrl,
        message: "Acesso liberado com sucesso no seu Google Drive!"
      });
    } catch (error: any) {
      console.error("Error granting Drive access:", error);
      res.status(500).json({ error: "Erro interno do servidor ao solicitar acesso ao Drive." });
    }
  });

  // Play-Along IA (Sem Bateria): AI drum removal endpoint
  const uploadAudio = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 40 * 1024 * 1024 },
  });

  app.post("/api/remove-drums", uploadAudio.single("audio"), async (req, res) => {
    req.setTimeout(900_000);
    res.setTimeout(900_000);
    try {
      const file = (req as any).file as Express.Multer.File | undefined;
      if (!file) {
        return res.status(400).json({ error: "Envie um arquivo de áudio (MP3, WAV, M4A, OGG ou FLAC)." });
      }
      const result = await separateDrumsWithReplicate(
        file.buffer,
        file.originalname,
        file.mimetype
      );
      return res.json(result);
    } catch (error: any) {
      console.error("[remove-drums] Error:", error?.message || error);
      return res.status(500).json({
        error: error?.message || "Erro ao processar remoção da bateria.",
      });
    }
  });

  app.get("/api/remove-drums/stem/:jobId/:fileName", (req, res) => {
    const jobId = path.basename(req.params.jobId || "");
    const fileName = path.basename(req.params.fileName || "");
    if (!jobId || (fileName !== "no_drums.wav" && fileName !== "drums.wav")) {
      return res.status(400).json({ error: "Arquivo inválido." });
    }
    const filePath = path.join(STEMS_BASE_DIR, jobId, "out", "htdemucs", "input", fileName);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: "Faixa separada não encontrada." });
    }
    res.setHeader("Content-Type", "audio/wav");
    return res.sendFile(filePath);
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT} and accessible on host network (0.0.0.0:${PORT})`);
  });
}

startServer();
