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

async function sendFirstAccessEmail(
  to: string,
  name: string | null,
  setupLink: string,
) {
  const brevoApiKey = Deno.env.get("BREVO_API_KEY");
  const senderEmail = Deno.env.get("BREVO_SENDER");
  const senderName = Deno.env.get("BREVO_NAME");

  if (!brevoApiKey) {
    throw new Error("BREVO_API_KEY não configurada");
  }

  if (!senderEmail || !senderName) {
    throw new Error("BREVO_SENDER ou BREVO_NAME não configurados");
  }

  const greeting = name ? `Olá, ${name}!` : "Olá!";

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": brevoApiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      sender: {
        name: senderName,
        email: senderEmail,
      },
      to: [{ email: to }],
      subject: "Primeiro acesso - Batera no Tempo",
      htmlContent: `
        <div style="font-family: sans-serif; max-width: 480px; margin: 0 auto;">
          <h2>Primeiro acesso</h2>
          <p>${greeting}</p>
          <p>Bem-vindo ao Batera no Tempo! Clique no link abaixo para cadastrar sua nova senha e ativar sua conta. O link expira em 24 horas.</p>
          <p><a href="${setupLink}" style="display:inline-block;padding:12px 24px;background:#eab308;color:#000;text-decoration:none;border-radius:8px;font-weight:bold;">Cadastrar senha</a></p>
          <p style="color:#666;font-size:14px;">Se você não solicitou este acesso, ignore este e-mail.</p>
        </div>
      `,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`Erro ao enviar e-mail: ${errorBody}`);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { email } = await req.json();

    if (!email || typeof email !== "string") {
      return new Response(
        JSON.stringify({ error: "E-mail é obrigatório" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const normalizedEmail = email.trim().toLowerCase();

    const { data: customer, error: customerError } = await supabase
      .from("customers")
      .select("id, email, name, status")
      .ilike("email", normalizedEmail)
      .maybeSingle();

    if (customerError) {
      console.error("Erro ao buscar customer:", customerError);
      return new Response(
        JSON.stringify({ error: "Erro interno" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    if (!customer) {
      return new Response(
        JSON.stringify({
          error:
            "E-mail não encontrado. Verifique se utilizou o mesmo e-mail da compra.",
        }),
        {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    if (customer.status !== "first-access") {
      return new Response(
        JSON.stringify({
          error:
            "Esta conta já foi ativada. Utilize a recuperação de senha caso tenha esquecido sua senha.",
        }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const code = crypto.randomUUID();
    const expiredAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();

    const { error: otpError } = await supabase.from("admin_otp_email").upsert(
      {
        id: customer.id,
        code,
        expired_at: expiredAt,
      },
      { onConflict: "id" },
    );

    if (otpError) {
      console.error("Erro ao salvar OTP:", otpError);
      return new Response(
        JSON.stringify({ error: "Erro ao gerar código de acesso" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const siteUrl = Deno.env.get("SITE_URL")?.replace(/\/$/, "");
    if (!siteUrl) {
      console.error("SITE_URL não configurada");
      return new Response(
        JSON.stringify({ error: "Configuração do servidor incompleta" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const setupLink =
      `${siteUrl}/change-password?id=${customer.id}&code=${code}`;

    await sendFirstAccessEmail(customer.email, customer.name, setupLink);

    console.log("E-mail de primeiro acesso enviado para:", customer.email);

    return new Response(
      JSON.stringify({
        message:
          "E-mail enviado! Verifique sua caixa de entrada para cadastrar sua senha.",
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (err) {
    console.error("Erro geral:", err);
    return new Response(
      JSON.stringify({ error: "Erro interno" }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});
