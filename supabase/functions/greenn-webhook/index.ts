import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-webhook-token",
};

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

const STATUS_APROVADOS = new Set([
  "paid",
  "approved",
  "completed",
  "active",
]);

const STATUS_REEMBOLSO = new Set([
  "refunded",
  "chargedback",
  "charged_back",
  "chargeback",
  "canceled",
  "cancelled",
]);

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
  if (typeof value === "number" && !Number.isNaN(value)) {
    return String(value);
  }
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function generateTempPassword(length = 16): string {
  const alphabet =
    "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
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

function extractGreennFields(payload: unknown) {
  const root = asRecord(payload);
  const sale = asRecord(root?.sale);
  const contract = asRecord(root?.contract);
  const product = asRecord(root?.product);
  const client = asRecord(root?.client) ?? asRecord(root?.buyer);

  const event = asString(root?.event)?.toLowerCase() ?? null;
  const type = asString(root?.type)?.toLowerCase() ?? null;
  const currentStatus =
    asString(root?.currentStatus ?? sale?.status ?? contract?.status)?.toLowerCase() ??
    null;

  const email = asString(client?.email)?.toLowerCase() ?? null;
  const name = asString(client?.name) ?? null;
  const document =
    asString(client?.cpf_cnpj ?? client?.cpf ?? client?.document) ?? null;

  const productName = asString(product?.name) ?? null;
  const productType = asString(product?.type)?.toUpperCase() ?? null;

  const amount = Number(
    sale?.amount ?? sale?.valor ?? contract?.amount ?? product?.amount ?? 0,
  );

  const rawTxId = asString(sale?.id ?? contract?.id);
  const transactionId = rawTxId ? `greenn_${rawTxId}` : null;

  return {
    event,
    type,
    currentStatus,
    customer_email: email,
    customer_name: name,
    document,
    product_name: productName,
    product_type: productType,
    amount,
    transaction_id: transactionId,
    contract_period_end: asString(contract?.current_period_end),
  };
}

async function saveRawEvent(type: string, payload: unknown) {
  const [{ error }, { error: webhookErr }] = await Promise.all([
    supabase.from("raw_events").insert({ type, payload }),
    supabase.from("webhook_raw_events").insert({ type, payload }),
  ]);

  if (error) {
    console.error("[Greenn] Erro ao salvar raw_event:", error);
  }
  if (webhookErr) {
    console.warn("[Greenn] Aviso ao salvar webhook_raw_events:", webhookErr.message);
  }
}

async function sendWelcomeEmail(
  _userId: string,
  email: string,
  name: string | null,
  isAnnualPro: boolean,
): Promise<{ ok: boolean; status?: number; error?: string }> {
  const brevoApiKey = Deno.env.get("BREVO_API_KEY");
  const senderEmail = Deno.env.get("BREVO_SENDER");
  const senderName = Deno.env.get("BREVO_NAME");
  const siteUrl = (
    Deno.env.get("SITE_URL") || "https://bateranotempo.vercel.app"
  ).replace(/\/$/, "");

  if (!brevoApiKey || !senderEmail || !senderName) {
    return { ok: false, error: "Brevo secrets não configuradas" };
  }

  try {
    const validateLink = `${siteUrl}/?validar=1`;

    if (isAnnualPro) {
      const greeting = name ? `Olá, ${name}!` : "Olá!";
      const response = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "api-key": brevoApiKey,
          "Content-Type": "application/json; charset=utf-8",
        },
        body: JSON.stringify({
          sender: { name: senderName, email: senderEmail },
          to: [{ email }],
          subject: "Plano Anual Premium liberado! - Batera no Tempo",
          htmlContent: `
            <div style="font-family: sans-serif; max-width: 520px; margin: 0 auto;">
              <h2>Plano Anual Premium liberado!</h2>
              <p>${greeting}</p>
              <p>Sua assinatura do <strong>Plano Anual Premium</strong> foi confirmada! Todos os recursos completos do <strong>App Web Batera no Tempo</strong> já estão liberados para você por <strong>1 ano</strong>:</p>
              <ul style="color:#333;font-size:14px;line-height:1.6;">
                <li>40 Rudimentos, Aquecimento, Polirritmia e Leitura Rítmica</li>
                <li>Resistência No Samba (Claves de samba interativas)</li>
                <li>Resistência Progressiva (10 estudos progressivos)</li>
                <li>Eco Rítmico (Ouça e Repita • Ritmos infinitos)</li>
                <li>Inward Paradiddles e Stick Control interativo</li>
                <li>Criador de Partitura (PC)</li>
                <li>Play-Along IA (tire a bateria da música)</li>
                <li>Pozzoli Rítmico, Memória Rítmica e Desafio Rítmico</li>
              </ul>
              <p><strong>E-mail de acesso:</strong> ${email}</p>
              <p>Valide seu acesso clicando no botão abaixo para criar sua senha:</p>
              <p><a href="${validateLink}" style="display:inline-block;padding:12px 24px;background:#eab308;color:#000;text-decoration:none;border-radius:8px;font-weight:bold;">VALIDAR MEU ACESSO</a></p>
            </div>
          `,
        }),
      });

      return { ok: response.ok, status: response.status };
    }

    const greeting = name ? `Parabéns, ${name}!` : "Parabéns!";

    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": brevoApiKey,
        "Content-Type": "application/json; charset=utf-8",
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email }],
        subject: "Validar seu acesso - Batera no Tempo",
        htmlContent: `
          <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
            <h2>${greeting}</h2>
            <p>Só mais alguns passos e você estará dentro do <strong>App Web Batera no Tempo</strong>.</p>
            <p><strong>E-mail de acesso:</strong> ${email}</p>
            <p>Valide seu acesso clicando no botão abaixo.</p>
            <p><a href="${validateLink}" style="display:inline-block;padding:12px 24px;background:#eab308;color:#000;text-decoration:none;border-radius:8px;font-weight:bold;">VALIDAR MEU ACESSO</a></p>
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

async function sendUpgradeEmail(
  email: string,
  name: string | null,
): Promise<{ ok: boolean; status?: number; error?: string }> {
  const brevoApiKey = Deno.env.get("BREVO_API_KEY");
  const senderEmail = Deno.env.get("BREVO_SENDER");
  const senderName = Deno.env.get("BREVO_NAME");
  const siteUrl = (
    Deno.env.get("SITE_URL") || "https://bateranotempo.vercel.app"
  ).replace(/\/$/, "");

  if (!brevoApiKey || !senderEmail || !senderName) {
    return { ok: false, error: "Brevo secrets não configuradas" };
  }

  try {
    const greeting = name ? `Olá, ${name}!` : "Olá!";

    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": brevoApiKey,
        "Content-Type": "application/json; charset=utf-8",
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email }],
        subject: "Plano Anual Premium liberado! - Batera no Tempo",
        htmlContent: `
          <div style="font-family: sans-serif; max-width: 520px; margin: 0 auto;">
            <h2>Plano Anual Premium liberado!</h2>
            <p>${greeting}</p>
            <p>Seu upgrade para o <strong>Plano Anual Premium</strong> foi confirmado! Todos os recursos avançados já estão destravados na sua conta por <strong>1 ano</strong> (mantendo o seu acesso vitalício normalmente):</p>
            <ul style="color:#333;font-size:14px;line-height:1.6;">
              <li>Resistência (10 estudos progressivos)</li>
              <li>Inward Paradiddles</li>
              <li>Stick Control interativo</li>
              <li>Criador de Partitura (PC)</li>
              <li>Play-Along IA (tire a bateria da música)</li>
              <li>Pozzoli Rítmico, Memória Rítmica e Desafio Rítmico</li>
            </ul>
            <p><a href="${siteUrl}" style="display:inline-block;padding:12px 24px;background:#eab308;color:#000;text-decoration:none;border-radius:8px;font-weight:bold;">Acessar o Batera no Tempo</a></p>
            <p style="color:#666;font-size:13px;">Basta entrar com o mesmo e-mail e senha que você já utiliza (<a href="${siteUrl}">${siteUrl}</a>).</p>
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
  productType: string | null,
  eventType: string | null,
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
  if (qp === "standard" || qp === "vitalicio") {
    return false;
  }

  if (productType === "SUBSCRIPTION" || eventType === "contract") {
    return true;
  }

  if (plano) {
    if (plano.duracao_dias && plano.duracao_dias > 0 && plano.duracao_dias <= 366) {
      return true;
    }
    const pNome = `${plano.nome ?? ""} ${plano.syncpay_plano ?? ""}`.toLowerCase();
    if (
      pNome.includes("anual") ||
      pNome.includes("annual") ||
      pNome.includes("premium") ||
      pNome.includes("pro")
    ) {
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
    text.includes("87")
  ) {
    return true;
  }

  if (!Number.isNaN(amount) && amount >= 80 && amount <= 1000) {
    return true;
  }

  return false;
}

async function findPlano(
  productName: string | null,
  productType: string | null,
  eventType: string | null,
  queryPlan: string | null,
  amount: number,
): Promise<PlanoRow | null> {
  const wantsAnnual = isAnnualOrProPlan(
    productName,
    productType,
    eventType,
    queryPlan,
    amount,
    null,
  );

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
  const { email, name, productName, document, transactionId, plano, isAnnualPro } =
    params;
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

    await supabase.from("users_plano").upsert(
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

    const profilePlano = finalPlan === "pro" ? "anual" : "vitalicio";
    await supabase.from("profiles").upsert(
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

    const tipoPlano = isAnnualPro ? "anual" : "vitalicio";
    await supabase.from("user_plans").upsert(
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

    let brevo: { ok: boolean; status?: number; error?: string } | undefined;
    if (!isAlreadyActive) {
      brevo = await sendWelcomeEmail(
        existingUser.id,
        email,
        name ?? existingUser.name ?? null,
        finalPlan === "pro",
      );
    } else if (isAnnualPro) {
      brevo = await sendUpgradeEmail(email, name ?? existingUser.name ?? null);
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
      ...(brevo ? { brevo } : {}),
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

  const { error: dbError } = await supabase.from("customers").insert(insertPayload);

  if (dbError) {
    throw new Error(`Erro ao criar customer: ${dbError.message}`);
  }

  await supabase.from("users_plano").upsert(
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

  const profilePlano = finalPlan === "pro" ? "anual" : "vitalicio";
  await supabase.from("profiles").upsert(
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

  const tipoPlano = finalPlan === "pro" ? "anual" : "vitalicio";
  await supabase.from("user_plans").upsert(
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

async function handleRefundByEmail(email: string, isAnnualRefund: boolean) {
  const { data: customer, error: fetchError } = await supabase
    .from("customers")
    .select("id, email, status")
    .ilike("email", email)
    .maybeSingle();

  if (fetchError) {
    throw new Error(`Erro ao buscar customer: ${fetchError.message}`);
  }

  if (!customer) {
    return { deleted: false, message: "Usuário não encontrado" };
  }

  if (isAnnualRefund) {
    const { data: vitalicioRow } = await supabase
      .from("user_plans")
      .select("id")
      .eq("user_id", customer.id)
      .eq("plano_id", "vitalicio")
      .maybeSingle();

    if (vitalicioRow) {
      const nowIso = new Date().toISOString();
      await supabase
        .from("user_plans")
        .delete()
        .eq("user_id", customer.id)
        .in("plano_id", ["anual", "premium"]);

      const { data: vitalicioPlan } = await supabase
        .from("planos")
        .select("id")
        .eq("ativo", true)
        .or("syncpay_plano.ilike.%VITAL%,nome.ilike.%Vital%")
        .limit(1)
        .maybeSingle();

      await supabase
        .from("customers")
        .update({
          plan: "standard",
          pro_expires_at: null,
          unlocked_features: [],
          status: customer.status === "first-access" ? "first-access" : "approved",
          ...(vitalicioPlan?.id ? { plano_id: vitalicioPlan.id } : {}),
        })
        .eq("id", customer.id);

      await supabase
        .from("profiles")
        .update({
          plano: "vitalicio",
          plano_expira_em: null,
          updated_at: nowIso,
        })
        .eq("id", customer.id);

      await supabase
        .from("users_plano")
        .update({
          ...(vitalicioPlan?.id ? { plano_id: vitalicioPlan.id } : {}),
          data_final: null,
          status: customer.status === "first-access" ? "primeiro-acesso" : "ativo",
          updated_at: nowIso,
        })
        .eq("id", customer.id);

      return {
        deleted: false,
        downgraded_to_vitalicio: true,
        user_id: customer.id,
      };
    }
  }

  await supabase.from("user_plans").delete().eq("user_id", customer.id);
  await supabase.from("users_plano").delete().eq("id", customer.id);
  await supabase.from("profiles").delete().eq("id", customer.id);

  const { error: deleteError } = await supabase.auth.admin.deleteUser(customer.id);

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
    const expectedToken = Deno.env.get("GREENN_WEBHOOK_TOKEN");
    const incomingToken = req.headers.get("x-webhook-token");

    if (expectedToken && incomingToken !== expectedToken) {
      return jsonResponse({ error: "Unauthorized X-Webhook-Token" }, 401);
    }

    const payload = await req.json();
    console.log("[Greenn] Payload recebido:", JSON.stringify(payload));

    const fields = extractGreennFields(payload);
    const eventType =
      fields.event ?? fields.currentStatus ?? "greenn-webhook";

    await saveRawEvent(eventType, payload);

    const root = asRecord(payload);
    if (root?.test === true) {
      return jsonResponse({
        ok: true,
        message: "Webhook Greenn de teste recebido",
      });
    }

    if (!fields.currentStatus) {
      return jsonResponse({
        ok: true,
        processed: false,
        reason: "currentStatus ausente no payload Greenn",
      });
    }

    if (STATUS_REEMBOLSO.has(fields.currentStatus)) {
      if (!fields.customer_email) {
        return jsonResponse({
          ok: true,
          user_deleted: false,
          reason: "E-mail do cliente ausente",
        });
      }

      const isAnnualRefund = isAnnualOrProPlan(
        fields.product_name,
        fields.product_type,
        fields.type,
        queryPlan,
        fields.amount,
        null,
      );
      const refundResult = await handleRefundByEmail(
        fields.customer_email,
        isAnnualRefund,
      );
      return jsonResponse({
        ok: true,
        gateway: "greenn",
        user_deleted: refundResult.deleted === true,
        ...refundResult,
      });
    }

    if (!STATUS_APROVADOS.has(fields.currentStatus)) {
      return jsonResponse({
        ok: true,
        gateway: "greenn",
        user_provisioned: false,
        reason: `status ignorado: ${fields.currentStatus}`,
      });
    }

    if (!fields.customer_email) {
      return jsonResponse(
        { error: "E-mail do cliente não informado no payload Greenn" },
        400,
      );
    }

    const plano = await findPlano(
      fields.product_name,
      fields.product_type,
      fields.type,
      queryPlan,
      fields.amount,
    );
    const isAnnualPro = isAnnualOrProPlan(
      fields.product_name,
      fields.product_type,
      fields.type,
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
      gateway: "greenn",
      user_provisioned: true,
      product_name: fields.product_name,
      ...provision,
    });
  } catch (err) {
    console.error("[Greenn] Erro geral:", err);
    return jsonResponse(
      {
        error: err instanceof Error ? err.message : "Erro interno",
      },
      500,
    );
  }
});
