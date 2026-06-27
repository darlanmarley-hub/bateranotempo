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

  app.get("/api/proxy-video", async (req, res) => {
    const videoUrl = req.query.url as string;
    if (!videoUrl) {
      return res.status(400).send("No URL provided");
    }

    try {
      const response = await fetch(videoUrl, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
          "Accept": "video/mp4,video/*;q=0.9,*/*;q=0.8"
        }
      });
      if (!response.ok) {
        return res.status(response.status).send(response.statusText);
      }
      
      const contentLength = response.headers.get("content-length");
      if (contentLength) {
        res.setHeader("Content-Length", contentLength);
      }
      const contentType = response.headers.get("content-type");
      if (contentType) {
        res.setHeader("Content-Type", contentType);
      }
      
      if (response.body) {
        // @ts-ignore
        const stream = Readable.fromWeb(response.body);
        stream.pipe(res);
      } else {
        res.status(500).send("No body");
      }
    } catch (error: any) {
      console.error("Proxy video error:", error);
      res.status(500).send(error.message);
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
      
      // Kiwify sends 'order_status'. We only care about 'approved'
      if (payload.order_status === "approved" || payload.order_status === "paid") {
        const email = payload.Customer?.email || payload.email;
        const name = payload.Customer?.first_name || payload.first_name;

        if (email) {
          const supabaseUrl = process.env.VITE_SUPABASE_URL;
          const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

          if (supabaseUrl && supabaseServiceKey) {
            // Use the Service Role Key to bypass RLS and invite users
            const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);
            
            // Invite user via email
            const { data, error } = await supabaseAdmin.auth.admin.inviteUserByEmail(email, {
              data: { name: name }
            });

            if (error) {
              console.error("Error inviting user:", error);
              return res.status(500).json({ error: error.message });
            }
            console.log(`User invited successfully: ${email}`);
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
