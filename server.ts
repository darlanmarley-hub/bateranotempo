import express from 'express';
import { createServer as createViteServer } from 'vite';
import multer from 'multer';
import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

// Ensure uploads directory exists
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Setup SQLite
const db = new Database('loops.db');
db.exec(`
  CREATE TABLE IF NOT EXISTS loops (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    filename TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// Setup Multer
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'uploads/');
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});
const upload = multer({ storage: storage });

app.use(express.json());

// Serve uploaded files statically
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// API Routes
app.get('/api/loops', (req, res) => {
  try {
    const loops = db.prepare('SELECT * FROM loops ORDER BY created_at DESC').all();
    res.json(loops);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch loops' });
  }
});

app.post('/api/loops', upload.single('audio'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No audio file uploaded' });
    }
    
    const name = req.body.name || req.file.originalname;
    const filename = req.file.filename;

    const stmt = db.prepare('INSERT INTO loops (name, filename) VALUES (?, ?)');
    const info = stmt.run(name, filename);

    const newLoop = db.prepare('SELECT * FROM loops WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json(newLoop);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to upload loop' });
  }
});

app.delete('/api/loops/:id', (req, res) => {
  try {
    const id = req.params.id;
    const loop = db.prepare('SELECT * FROM loops WHERE id = ?').get(id) as any;
    
    if (!loop) {
      return res.status(404).json({ error: 'Loop not found' });
    }

    // Delete file
    const filePath = path.join(__dirname, 'uploads', loop.filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    // Delete from DB
    db.prepare('DELETE FROM loops WHERE id = ?').run(id);
    
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete loop' });
  }
});

// Vite middleware setup
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // In production, serve dist folder
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
