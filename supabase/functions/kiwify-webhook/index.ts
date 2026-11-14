import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const supabase = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

function extractEventType(
  payload: Record<string, unknown>,
  fallback: string,
): string {
  if (
    typeof payload.webhook_event_type === "string" &&
    payload.webhook_event_type
  ) {
    return payload.webhook_event_type;
  }
  if (typeof payload.order_status === "string" && payload.order_status) {
    return payload.order_status;
  }
  return fallback;
}

async function saveRawEvent(
  type: string,
  payload: Record<string, unknown>,
) {
  const { error } = await supabase.from("raw_events").insert({ type, payload });
  if (error) {
    console.error("Erro ao salvar raw_event:", error);
  }
}

Deno.serve(async (req) => {
  console.log("🚀 Webhook recebido");

  try {
    const body = await req.json();
    console.log("📦 Payload recebido:", JSON.stringify(body, null, 2));

    const order = body as Record<string, unknown>;

    await saveRawEvent(extractEventType(order, "kiwify-webhook"), order);

    console.log("🧾 Pedido:", order.order_id);
    console.log("💰 Status:", order.order_status);

    if (order.order_status !== "paid") {
      console.log("⏭️ Ignorado (não pago)");
      return new Response("Not paid", { status: 200 });
    }

    const customer = order.Customer as Record<string, unknown> | undefined;
    const product = order.Product as Record<string, unknown> | undefined;

    if (!customer || !product) {
      console.error("❌ Estrutura inválida");
      return new Response("Invalid structure", { status: 400 });
    }

    const email = customer.email as string;
    const name = customer.full_name as string;
    const productName = product.product_name as string;

    const documentRaw = customer.CPF || customer.cpf || customer.CNPJ ||
      customer.cnpj;

    if (!email || !documentRaw) {
      console.error("❌ Dados obrigatórios faltando: email ou cpf/cnpj");
      return new Response("Missing data", { status: 400 });
    }

    const document = String(documentRaw).replace(/\D/g, "");

    if (document.length < 6) {
      console.error("❌ Documento inválido para gerar senha");
      return new Response("Invalid document", { status: 400 });
    }

    const password = document.substring(0, 6);

    console.log("👤 Cliente:", name);
    console.log("📧 Email:", email);
    console.log(
      "🪪 Documento detectado:",
      document.length === 11
        ? "CPF"
        : document.length === 14
        ? "CNPJ"
        : "Outro",
    );
    console.log("🔑 Nova senha definida");

    console.log("🔍 Verificando se usuário existe...");
    const { data: existingUser, error: checkError } = await supabase
      .from("customers")
      .select("*")
      .eq("email", email)
      .maybeSingle();

    if (checkError) {
      console.error("❌ Erro ao buscar:", checkError);
      return new Response("Erro DB", { status: 500 });
    }

    if (existingUser) {
      console.log("⚠️ Usuário já existe:", existingUser.id);

      console.log("🔐 Atualizando senha no Auth...");
      const { error: updateAuthError } = await supabase.auth.admin
        .updateUserById(
          existingUser.id,
          { password },
        );

      if (updateAuthError) {
        console.error("❌ Erro ao atualizar senha:", updateAuthError);
        return new Response("Erro Auth Update", { status: 500 });
      }

      console.log("✅ Senha atualizada");

      console.log("💾 Atualizando status para first-access...");
      const { error: updateDbError } = await supabase
        .from("customers")
        .update({ status: "first-access" })
        .eq("id", existingUser.id);

      if (updateDbError) {
        console.error("❌ Erro ao atualizar DB:", updateDbError);
        return new Response("Erro DB Update", { status: 500 });
      }

      console.log("🎉 Usuário atualizado com sucesso!");

      return new Response("Usuário atualizado", { status: 200 });
    }

    console.log("🆕 Criando novo usuário...");

    const { data: user, error: authError } = await supabase.auth.admin
      .createUser({
        email,
        password,
        email_confirm: true,
      });

    if (authError) {
      console.error("❌ Erro Auth:", authError);
      return new Response("Erro Auth", { status: 500 });
    }

    console.log("✅ Auth criado:", user.user.id);

    const { error: dbError } = await supabase.from("customers").insert({
      id: user.user.id,
      email,
      name,
      product: productName,
      status: "first-access",
    });

    if (dbError) {
      console.error("❌ Erro DB:", dbError);
      return new Response("Erro DB", { status: 500 });
    }

    console.log("🎉 Novo usuário criado com sucesso!");

    return new Response("Usuário criado", { status: 200 });
  } catch (err) {
    console.error("💥 Erro geral:", err);
    return new Response("Erro interno", { status: 500 });
  }
});
