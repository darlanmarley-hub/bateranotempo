import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const STATUS_APROVADOS = new Set([
  "completed",
  "paid",
  "approved",
  "active",
  "pago",
  "aprovado",
  "aprovada",
]);

const STATUS_REEMBOLSO = new Set([
  "refunded",
  "charged_back",
  "chargeback",
  "canceled",
  "cancelled",
  "reembolsado",
  "estornado",
  "cancelado",
]);

type SyncPayProduct = {
  name?: string;
  type?: string;
  amount?: number;
};

type PlanoRow = {
  id: string;
  nome: string | null;
  duracao_dias: number | null;
  syncpay_plano: string | null;
  ativo: boolean | null;
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function generateTempPassword(length = 16): string {
  const alphabet =
    "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

function extractSyncPayFields(payload: unknown) {
  const root = asRecord(payload);
  const data = asRecord(root?.data);
  const client = asRecord(data?.client);
  const debtor = asRecord(data?.debtor_account);
  const products = Array.isArray(data?.products)
    ? (data?.products as SyncPayProduct[])
    : [];
  const firstProduct = products[0] ?? null;

  return {
    transaction_id: asString(data?.id),
    status: asString(data?.status)?.toLowerCase() ?? null,
    customer_email: asString(client?.email)?.toLowerCase() ?? null,
    customer_name: asString(client?.name),
    document:
      asString(client?.document) ??
      asString(debtor?.document) ??
      null,
    product_name: asString(firstProduct?.name),
    amount: Number(firstProduct?.amount ?? data?.amount ?? 0),
  };
}

function resolvePassword(documentRaw: string | null): string {
  if (documentRaw) {
    const digits = documentRaw.replace(/\D/g, "");
    if (digits.length >= 6) {
      return digits.substring(0, 6);
    }
  }
  return generateTempPassword();
}

async function saveRawEvent(type: string, payload: unknown) {
  const [{ error }, { error: webhookErr }] = await Promise.all([
    supabase.from("raw_events").insert({ type, payload }),
    supabase.from("webhook_raw_events").insert({ type, payload }),
  ]);

  if (error) {
    console.error("[SyncPay] Erro ao salvar raw_event:", error);
  }
  if (webhookErr) {
    console.warn("[SyncPay] Aviso ao salvar webhook_raw_events:", webhookErr.message);
  }
}

async function sendWelcomeEmail(
  userId: string,
  email: string,
  name: string | null,
  isAnnualPro: boolean,
): Promise<{ ok: boolean; status?: number; error?: string }> {
  const brevoApiKey = Deno.env.get("BREVO_API_KEY");
  const senderEmail = Deno.env.get("BREVO_SENDER");
  const senderName = Deno.env.get("BREVO_NAME");
  const siteUrl = (Deno.env.get("SITE_URL") || "https://bateranotempo.vercel.app").replace(/\/$/, "");

  if (!brevoApiKey || !senderEmail || !senderName) {
    return { ok: false, error: "Brevo secrets não configuradas" };
  }

  try {
    const code = crypto.randomUUID();
    const expiredAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const { error: otpError } = await supabase.from("admin_otp_email").upsert(
      { id: userId, code, expired_at: expiredAt },
      { onConflict: "id" },
    );

    if (otpError) {
      return { ok: false, error: `Erro ao gerar OTP: ${otpError.message}` };
    }

    const setupLink = `${siteUrl}/change-password?id=${userId}&code=${code}`;
    const greeting = name ? `Olá, ${name}!` : "Olá!";
    const planLabel = isAnnualPro ? "Plano Anual Premium" : "Acesso Vitalício";

    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": brevoApiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email }],
        subject: `Seu acesso está liberado (${planLabel}) - Batera no Tempo`,
        htmlContent: `
          <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
            <h2>Bem-vindo ao Batera no Tempo!</h2>
            <p>${greeting}</p>
            <p>Sua compra do <strong>${planLabel}</strong> foi aprovada. Clique no botão abaixo para cadastrar sua senha e acessar o app:</p>
            <p><a href="${setupLink}" style="display:inline-block;padding:12px 24px;background:#eab308;color:#000;text-decoration:none;border-radius:8px;font-weight:bold;">Cadastrar minha senha</a></p>
            <p style="color:#666;font-size:13px;">Ou acesse <a href="${siteUrl}">${siteUrl}</a> e clique em "Primeiro Acesso".</p>
          </div>
        `,
      }),
    });

    return { ok: response.ok, status: response.status };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Erro ao enviar e-mail",
    };
  }
}

function isAnnualOrProPlan(
  productName: string | null,
  queryPlan: string | null,
  amount: number,
  plano: PlanoRow | null,
): boolean {
  const qp = (queryPlan ?? "").toLowerCase().trim();
  if (
    qp === "anual" ||
    qp === "annual" ||
    qp === "pro" ||
    qp === "premium" ||
    qp === "87"
  ) {
    return true;
  }

  if (plano) {
    if (plano.duracao_dias && plano.duracao_dias > 0 && plano.duracao_dias <= 366) {
      return true;
    }
    const pNome = `${plano.nome ?? ""} ${plano.syncpay_plano ?? ""}`.toLowerCase();
    if (pNome.includes("anual") || pNome.includes("annual") || pNome.includes("premium") || pNome.includes("pro")) {
      return true;
    }
  }

  const text = (productName ?? "").toLowerCase();
  if (
    text.includes("anual") ||
    text.includes("annual") ||
    text.includes("premium") ||
    text.includes("pro") ||
    text.includes("completo") ||
    text.includes("desbloqueio") ||
    text.includes("inward") ||
    text.includes("partitura") ||
    text.includes("87")
  ) {
    return true;
  }

  if (!Number.isNaN(amount) && amount > 0) {
    if ((amount >= 80 && amount <= 1000) || amount >= 8000) {
      return true;
    }
  }

  return false;
}

async function findPlano(
  productName: string | null,
  queryPlan: string | null,
  amount: number,
): Promise<PlanoRow | null> {
  if (productName) {
    const normalizedName =
      productName.trim().toLowerCase() === "teste"
        ? "BATERA NO TEMPO VITALÍCIO"
        : productName.trim();

    const { data: exactMatch } = await supabase
      .from("planos")
      .select("id, nome, duracao_dias, syncpay_plano, ativo")
      .ilike("syncpay_plano", normalizedName)
      .eq("ativo", true)
      .maybeSingle();

    if (exactMatch) return exactMatch;
  }

  const wantsAnnual = isAnnualOrProPlan(productName, queryPlan, amount, null);

  if (wantsAnnual) {
    const { data: annualPlan } = await supabase
      .from("planos")
      .select("id, nome, duracao_dias, syncpay_plano, ativo")
      .eq("ativo", true)
      .or("duracao_dias.eq.365,nome.ilike.%Anual%,syncpay_plano.ilike.%ANUAL%")
      .limit(1)
      .maybeSingle();

    if (annualPlan) return annualPlan;
  }

  const { data: vitalicioPlan } = await supabase
    .from("planos")
    .select("id, nome, duracao_dias, syncpay_plano, ativo")
    .eq("ativo", true)
    .or("syncpay_plano.ilike.%VITAL%,nome.ilike.%Vital%")
    .order("syncpay_plano", { ascending: true, nullsFirst: false })
    .limit(1)
    .maybeSingle();

  return vitalicioPlan ?? null;
}

function resolveDataFinal(
  plano: PlanoRow | null,
  isAnnualPro: boolean,
  existingExpiry?: string | null,
): string | null {
  if (!isAnnualPro) {
    const duracao = plano?.duracao_dias ?? 36500;
    if (duracao >= 36500 || (plano?.nome ?? "").toLowerCase().includes("vital")) {
      return null;
    }
  }

  const days =
    plano?.duracao_dias && plano.duracao_dias > 0 && plano.duracao_dias < 36500
      ? plano.duracao_dias
      : 365;

  const baseMs =
    existingExpiry && new Date(existingExpiry).getTime() > Date.now()
      ? new Date(existingExpiry).getTime()
      : Date.now();

  return new Date(baseMs + days * 24 * 60 * 60 * 1000).toISOString();
}

async function provisionCustomer(params: {
  email: string;
  name: string | null;
  productName: string | null;
  document: string | null;
  transactionId: string | null;
  plano: PlanoRow | null;
  isAnnualPro: boolean;
}) {
  const { email, name, productName, document, transactionId, plano, isAnnualPro } = params;
  const password = resolvePassword(document);
  const nowIso = new Date().toISOString();

  const { data: existingUser, error: checkError } = await supabase
    .from("customers")
    .select("*")
    .ilike("email", email)
    .maybeSingle();

  if (checkError) {
    throw new Error(`Erro ao buscar customer: ${checkError.message}`);
  }

  if (existingUser) {
    const isAlreadyActive = existingUser.status === "approved";

    // Só reseta a senha se o usuário ainda não tinha ativado a conta
    if (!isAlreadyActive) {
      const { error: updateAuthError } = await supabase.auth.admin
        .updateUserById(existingUser.id, { password });

      if (updateAuthError) {
        throw new Error(`Erro ao atualizar senha: ${updateAuthError.message}`);
      }
    }

    const existingProActive =
      existingUser.plan === "pro" &&
      (!existingUser.pro_expires_at ||
        new Date(existingUser.pro_expires_at).getTime() > Date.now());

    const finalPlan = isAnnualPro || existingProActive ? "pro" : "standard";
    const dataFinal = isAnnualPro
      ? resolveDataFinal(plano, true, existingUser.pro_expires_at)
      : existingUser.pro_expires_at ?? null;

    const existingFeatures: string[] = Array.isArray(existingUser.unlocked_features)
      ? existingUser.unlocked_features
      : [];
    const mergedFeatures = Array.from(
      new Set([
        ...existingFeatures,
        ...(finalPlan === "pro" ? ["inward", "score_creator"] : []),
      ]),
    );

    const updatePayload: Record<string, unknown> = {
      status: isAlreadyActive ? "approved" : "first-access",
      name: name ?? existingUser.name ?? undefined,
      product: productName ?? existingUser.product ?? undefined,
      purchased_at: existingUser.purchased_at ?? nowIso,
      plan: finalPlan,
      pro_expires_at: dataFinal,
      unlocked_features: mergedFeatures,
    };

    if (plano?.id) {
      updatePayload.plano_id = plano.id;
    }

    const { error: updateDbError } = await supabase
      .from("customers")
      .update(updatePayload)
      .eq("id", existingUser.id);

    if (updateDbError) {
      throw new Error(`Erro ao atualizar customer: ${updateDbError.message}`);
    }

    // Atualizar também na tabela users_plano (modelo Pozzoli)
    const { error: usersPlanoErr } = await supabase.from("users_plano").upsert(
      {
        id: existingUser.id,
        plano_id: plano?.id ?? existingUser.plano_id ?? null,
        data_inicio: nowIso,
        data_final: dataFinal,
        status: isAlreadyActive ? "ativo" : "primeiro-acesso",
        updated_at: nowIso,
      },
      { onConflict: "id" },
    );

    if (usersPlanoErr) {
      console.error("[SyncPay] Aviso ao salvar users_plano:", usersPlanoErr.message);
    }

    const profilePlano = finalPlan === "pro" ? "anual" : "vitalicio";
    const { error: profileErr } = await supabase.from("profiles").upsert(
      {
        id: existingUser.id,
        email,
        nome: name ?? existingUser.name ?? null,
        plano: profilePlano,
        plano_expira_em: dataFinal,
        updated_at: nowIso,
      },
      { onConflict: "id" },
    );
    if (profileErr) {
      console.error("[SyncPay] Aviso ao salvar profiles:", profileErr.message);
    }

    const tipoPlano = isAnnualPro ? "anual" : "vitalicio";
    const { error: userPlansErr } = await supabase.from("user_plans").upsert(
      {
        user_id: existingUser.id,
        plano_id: tipoPlano,
        data_inicio: nowIso,
        data_final: dataFinal,
        status: "ativo",
        updated_at: nowIso,
        syncpay_transaction_id: transactionId,
      },
      { onConflict: "user_id,plano_id" },
    );
    if (userPlansErr) {
      console.error("[SyncPay] Aviso ao salvar user_plans:", userPlansErr.message);
    }

    return {
      user_id: existingUser.id,
      email,
      created: false,
      plan: finalPlan,
      plano_perfil: profilePlano,
      plano_id: plano?.id ?? null,
      data_inicio: nowIso,
      data_final: dataFinal,
    };
  }

  const { data: user, error: authError } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      nome: name,
      temporary_password: !document,
    },
  });

  if (authError || !user.user) {
    throw new Error(
      `Erro ao criar Auth: ${authError?.message || "usuário sem id"}`,
    );
  }

  const finalPlan = isAnnualPro ? "pro" : "standard";
  const dataFinal = resolveDataFinal(plano, isAnnualPro, null);
  const unlockedFeatures = finalPlan === "pro" ? ["inward", "score_creator"] : [];

  const insertPayload: Record<string, unknown> = {
    id: user.user.id,
    email,
    name,
    product: productName,
    status: "first-access",
    purchased_at: nowIso,
    plan: finalPlan,
    pro_expires_at: dataFinal,
    unlocked_features: unlockedFeatures,
  };

  if (plano?.id) {
    insertPayload.plano_id = plano.id;
  }

  const { error: dbError } = await supabase.from("customers").insert(
    insertPayload,
  );

  if (dbError) {
    throw new Error(`Erro ao criar customer: ${dbError.message}`);
  }

  const { error: usersPlanoErr } = await supabase.from("users_plano").upsert(
    {
      id: user.user.id,
      plano_id: plano?.id ?? null,
      data_inicio: nowIso,
      data_final: dataFinal,
      status: "primeiro-acesso",
      updated_at: nowIso,
    },
    { onConflict: "id" },
  );

  if (usersPlanoErr) {
    console.error("[SyncPay] Aviso ao salvar users_plano:", usersPlanoErr.message);
  }

  const profilePlano = finalPlan === "pro" ? "anual" : "vitalicio";
  const { error: profileErr } = await supabase.from("profiles").upsert(
    {
      id: user.user.id,
      email,
      nome: name,
      plano: profilePlano,
      plano_expira_em: dataFinal,
      updated_at: nowIso,
    },
    { onConflict: "id" },
  );
  if (profileErr) {
    console.error("[SyncPay] Aviso ao salvar profiles:", profileErr.message);
  }

  const tipoPlano = finalPlan === "pro" ? "anual" : "vitalicio";
  const { error: userPlansErr } = await supabase.from("user_plans").upsert(
    {
      user_id: user.user.id,
      plano_id: tipoPlano,
      data_inicio: nowIso,
      data_final: dataFinal,
      status: "ativo",
      updated_at: nowIso,
      syncpay_transaction_id: transactionId,
    },
    { onConflict: "user_id,plano_id" },
  );
  if (userPlansErr) {
    console.error("[SyncPay] Aviso ao salvar user_plans:", userPlansErr.message);
  }

  const brevo = await sendWelcomeEmail(user.user.id, email, name, finalPlan === "pro");

  return {
    user_id: user.user.id,
    email,
    created: true,
    plan: finalPlan,
    plano_perfil: profilePlano,
    plano_id: plano?.id ?? null,
    data_inicio: nowIso,
    data_final: dataFinal,
    brevo,
  };
}

async function deleteCustomerByEmail(email: string) {
  const { data: customer, error: fetchError } = await supabase
    .from("customers")
    .select("id, email")
    .ilike("email", email)
    .maybeSingle();

  if (fetchError) {
    throw new Error(`Erro ao buscar customer: ${fetchError.message}`);
  }

  if (!customer) {
    return { deleted: false, message: "Usuário não encontrado" };
  }

  await supabase.from("user_plans").delete().eq("user_id", customer.id);
  await supabase.from("users_plano").delete().eq("id", customer.id);
  await supabase.from("profiles").delete().eq("id", customer.id);

  const { error: deleteError } = await supabase.auth.admin.deleteUser(
    customer.id,
  );

  if (deleteError) {
    throw new Error(`Erro ao excluir usuário: ${deleteError.message}`);
  }

  return { deleted: true, user_id: customer.id };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const urlObj = new URL(req.url);
    const queryPlan = urlObj.searchParams.get("plan");

    const payload = await req.json();
    console.log("[SyncPay] Payload recebido:", JSON.stringify(payload));

    const fields = extractSyncPayFields(payload);
    const eventType = fields.status ?? "syncpay-webhook";

    await saveRawEvent(eventType, payload);

    const root = asRecord(payload);
    if (root?.test === true) {
      return jsonResponse({
        ok: true,
        message: "Webhook de teste recebido",
      });
    }

    if (!fields.status) {
      return jsonResponse({
        ok: true,
        processed: false,
        reason: "status ausente em data.status",
      });
    }

    if (STATUS_REEMBOLSO.has(fields.status)) {
      if (!fields.customer_email) {
        return jsonResponse({
          ok: true,
          user_deleted: false,
          reason: "customer_email ausente",
        });
      }

      const deleteResult = await deleteCustomerByEmail(fields.customer_email);
      return jsonResponse({
        ok: true,
        user_deleted: deleteResult.deleted === true,
        ...deleteResult,
      });
    }

    if (!STATUS_APROVADOS.has(fields.status)) {
      return jsonResponse({
        ok: true,
        user_provisioned: false,
        reason: `status ignorado: ${fields.status}`,
      });
    }

    if (!fields.customer_email) {
      return jsonResponse(
        { error: "E-mail do cliente não informado" },
        400,
      );
    }

    const plano = await findPlano(
      fields.product_name,
      queryPlan,
      fields.amount,
    );
    const isAnnualPro = isAnnualOrProPlan(
      fields.product_name,
      queryPlan,
      fields.amount,
      plano,
    );

    const provision = await provisionCustomer({
      email: fields.customer_email,
      name: fields.customer_name,
      productName: fields.product_name,
      document: fields.document,
      transactionId: fields.transaction_id,
      plano,
      isAnnualPro,
    });

    return jsonResponse({
      ok: true,
      user_provisioned: true,
      product_name: fields.product_name,
      ...provision,
    });
  } catch (err) {
    console.error("[SyncPay] Erro geral:", err);
    return jsonResponse(
      {
        error: err instanceof Error ? err.message : "Erro interno",
      },
      500,
    );
  }
});
