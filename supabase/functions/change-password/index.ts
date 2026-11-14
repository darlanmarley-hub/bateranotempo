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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const { user_id, code, password } = await req.json();

    if (!user_id || !code || !password) {
      return new Response(
        JSON.stringify({ error: "user_id, code e password são obrigatórios" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    if (typeof password !== "string" || password.length < 6) {
      return new Response(
        JSON.stringify({ error: "A senha deve ter no mínimo 6 caracteres" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const { data: otp, error: otpError } = await supabase
      .from("admin_otp_email")
      .select("id, code, expired_at")
      .eq("id", user_id)
      .eq("code", code)
      .maybeSingle();

    if (otpError) {
      console.error("Erro ao buscar OTP:", otpError);
      return new Response(
        JSON.stringify({ error: "Erro interno" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    if (!otp) {
      return new Response(
        JSON.stringify({ error: "Código inválido" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const expiredAt = new Date(otp.expired_at).getTime();
    if (Number.isNaN(expiredAt) || expiredAt <= Date.now()) {
      return new Response(
        JSON.stringify({ error: "Código expirado" }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const { error: updateError } = await supabase.auth.admin.updateUserById(
      user_id,
      { password },
    );

    if (updateError) {
      console.error("Erro ao atualizar senha:", updateError);
      return new Response(
        JSON.stringify({ error: "Erro ao alterar senha" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const { data: customer } = await supabase
      .from("customers")
      .select("status")
      .eq("id", user_id)
      .maybeSingle();

    if (customer?.status === "first-access") {
      const { error: statusError } = await supabase
        .from("customers")
        .update({ status: "approved" })
        .eq("id", user_id);

      if (statusError) {
        console.error("Erro ao ativar conta:", statusError);
        return new Response(
          JSON.stringify({ error: "Erro ao ativar conta" }),
          {
            status: 500,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }
    }

    await supabase
      .from("users_plano")
      .update({ status: "ativo", updated_at: new Date().toISOString() })
      .eq("id", user_id);

    await supabase.from("admin_otp_email").delete().eq("id", user_id);

    return new Response(
      JSON.stringify({ message: "Senha alterada com sucesso" }),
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
