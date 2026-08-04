import express from "express";
import { Readable } from "stream";
import { createServer as createViteServer } from "vite";
import { createClient } from "@supabase/supabase-js";
import path from "path";
import dotenv from "dotenv";

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // API routes FIRST
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // User Registration Endpoint
  app.post("/api/register", async (req, res) => {
    try {
      const { name, email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ error: "E-mail e senha são obrigatórios." });
      }

      if (password.length < 6) {
        return res.status(400).json({ error: "A senha deve ter no mínimo 6 caracteres." });
      }

      const supabaseUrl = process.env.VITE_SUPABASE_URL;
      const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

      if (!supabaseUrl || !supabaseServiceKey) {
        return res.status(500).json({ error: "Configuração do Supabase não encontrada no servidor." });
      }

      const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

      const cleanEmail = email.trim().toLowerCase();
      const cleanName = (name || cleanEmail.split('@')[0]).trim();

      // 1. Check if user already exists in auth.users
      const { data: usersData, error: listErr } = await supabaseAdmin.auth.admin.listUsers();
      
      let userId: string | null = null;

      if (!listErr && usersData?.users) {
        const existingUser = usersData.users.find((u: any) => u.email?.toLowerCase() === cleanEmail);
        if (existingUser) {
          userId = existingUser.id;
          // Update user password and confirm email
          const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(userId, {
            password,
            email_confirm: true,
            user_metadata: { name: cleanName }
          });
          if (updateErr) {
            console.error("Error updating user password:", updateErr);
            return res.status(400).json({ error: updateErr.message });
          }
        }
      }

      if (!userId) {
        // 2. Create new user in auth.users
        const { data: createData, error: createErr } = await supabaseAdmin.auth.admin.createUser({
          email: cleanEmail,
          password,
          email_confirm: true,
          user_metadata: { name: cleanName }
        });

        if (createErr || !createData.user) {
          console.error("Error creating user:", createErr);
          return res.status(400).json({ error: createErr?.message || "Erro ao criar usuário." });
        }
        userId = createData.user.id;
      }

      // 3. Insert or Update row in customers table (using userId as primary key)
      const { data: existingCust } = await supabaseAdmin
        .from('customers')
        .select('*')
        .or(`id.eq.${userId},email.eq.${cleanEmail}`)
        .maybeSingle();

      if (existingCust) {
        const { error: custUpdErr } = await supabaseAdmin
          .from('customers')
          .update({
            id: userId,
            email: cleanEmail,
            name: cleanName,
            status: 'approved',
            product: 'BATERA NO TEMPO'
          })
          .eq('id', existingCust.id);

        if (custUpdErr) {
          console.error("Error updating customer record:", custUpdErr);
        }
      } else {
        const { error: custInsErr } = await supabaseAdmin
          .from('customers')
          .insert({
            id: userId,
            email: cleanEmail,
            name: cleanName,
            product: 'BATERA NO TEMPO',
            status: 'approved'
          });

        if (custInsErr) {
          console.error("Error inserting customer record:", custInsErr);
        }
      }

      return res.status(200).json({
        success: true,
        message: "Cadastro realizado com sucesso!"
      });
    } catch (error: any) {
      console.error("Register endpoint error:", error);
      return res.status(500).json({ error: error.message || "Erro interno do servidor." });
    }
  });

  // Kiwify Webhook Endpoint
  app.post("/api/webhooks/kiwify", async (req, res) => {
    try {
      // Basic security check using a token in the query string
      // e.g., /api/webhooks/kiwify?token=YOUR_SECRET_TOKEN
      const { token } = req.query;
      const WEBHOOK_TOKEN = process.env.KIWIFY_WEBHOOK_TOKEN;
      
      if (!WEBHOOK_TOKEN || token !== WEBHOOK_TOKEN) {
        return res.status(401).json({ error: "Unauthorized" });
      }

      const payload = req.body;
      console.log("Received Kiwify Webhook:", payload.order_status);
      
      // Kiwify sends 'order_status'. We care about 'approved' or 'paid'
      if (payload.order_status === "approved" || payload.order_status === "paid") {
        const email = (payload.Customer?.email || payload.email || "").trim().toLowerCase();
        const name = (payload.Customer?.first_name || payload.first_name || email.split('@')[0]).trim();

        if (email) {
          const supabaseUrl = process.env.VITE_SUPABASE_URL;
          const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

          if (supabaseUrl && supabaseServiceKey) {
            const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

            // Check if user exists in auth.users
            const { data: usersData } = await supabaseAdmin.auth.admin.listUsers();
            let userId: string | null = null;

            if (usersData?.users) {
              const existingUser = usersData.users.find((u: any) => u.email?.toLowerCase() === email);
              if (existingUser) {
                userId = existingUser.id;
              }
            }

            if (!userId) {
              const { data: inviteData, error: inviteErr } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
                data: { name: name }
              });
              if (inviteErr) {
                console.error("Error inviting user:", inviteErr);
              } else if (inviteData?.user) {
                userId = inviteData.user.id;
              }
            }

            if (userId) {
              const { data: existingCust } = await supabaseAdmin
                .from('customers')
                .select('*')
                .or(`id.eq.${userId},email.eq.${email}`)
                .maybeSingle();

              if (existingCust) {
                await supabaseAdmin
                  .from('customers')
                  .update({
                    id: userId,
                    email,
                    name,
                    status: 'approved',
                    product: 'BATERA NO TEMPO'
                  })
                  .eq('id', existingCust.id);
              } else {
                await supabaseAdmin
                  .from('customers')
                  .insert({
                    id: userId,
                    email,
                    name,
                    product: 'BATERA NO TEMPO',
                    status: 'approved'
                  });
              }
            }
            console.log(`Kiwify purchase processed for: ${email}`);
          } else {
            console.error("Supabase Admin credentials not configured");
            return res.status(500).json({ error: "Server configuration error" });
          }
        }
      }

      res.status(200).json({ received: true });
    } catch (error) {
      console.error("Webhook error:", error);
      res.status(500).json({ error: "Internal server error" });
    }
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
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
