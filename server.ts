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
      // Basic security check using a token in the query string
      // e.g., /api/webhooks/kiwify?token=YOUR_SECRET_TOKEN
      const { token } = req.query;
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
            // Invite user via email in Auth
            const { error: inviteErr } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
              data: { name: name }
            });
            if (inviteErr) {
              console.log("Notice on inviteUserByEmail:", inviteErr.message);
            }

            // Record customer as approved in database
            const { error: dbErr } = await supabaseAdmin.from('customers').upsert({
              email: email,
              name: name,
              status: 'approved',
              updated_at: new Date().toISOString()
            }, { onConflict: 'email' });

            if (dbErr) {
              console.error("Error upserting customer:", dbErr.message);
            } else {
              console.log(`Customer approved & upserted: ${email}`);
            }
          } else if (orderStatus === "refunded" || orderStatus === "charged_back" || orderStatus === "canceled") {
            // Mark customer status as canceled/refunded
            await supabaseAdmin.from('customers').upsert({
              email: email,
              status: orderStatus,
              updated_at: new Date().toISOString()
            }, { onConflict: 'email' });
            console.log(`Customer status updated to ${orderStatus} for ${email}`);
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
