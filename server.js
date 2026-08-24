import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import authRoutes from './src/backend/routes/authRoutes.js';
import adminAuthRoutes from './src/backend/routes/adminAuthRoutes.js';
import adminRoutes from './src/backend/routes/adminRoutes.js';
import cardRoutes from './src/backend/routes/cardRoutes.js';
import { requireAdminJwt } from './src/backend/middleware/authMiddleware.js';

const app = express();
const PORT = process.env.PORT || 3000;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(express.json());

app.use('/api', authRoutes);
app.use('/api/cards', cardRoutes);
app.use('/api/admin/auth', adminAuthRoutes);
app.use('/api/admin', requireAdminJwt, adminRoutes);

app.post('/api/chat', async (req, res) => {
  const { question, history = [], system } = req.body;
  try {
    const { Resend } = await import('resend');
    // Use Anthropic API via fetch
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY || '',
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 300,
        system: system || 'אתה עוזר אישי של מועדון היתרון. ענה תמיד בעברית בקצרה.',
        messages: [...history, { role: 'user', content: question }],
      }),
    });
    if (!response.ok) throw new Error('anthropic error');
    const data = await response.json();
    const answer = (data.content || []).map(b => b.text || '').join('').trim();
    res.json({ answer });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

import { getDatabase } from './src/backend/db/database.js';
import { findUserByEmail } from './src/backend/services/userService.js';

app.get('/api/users', (req, res) => {
  res.json({ users: [] });
});

app.get('/api/votes', async (req, res) => {
  try {
    const db = await getDatabase();
    const month = new Date().toISOString().slice(0, 7);
    const { rows } = await db.query(`
      SELECT optionId, COUNT(*) AS count
      FROM member_votes
      WHERE month = $1
      GROUP BY optionId
    `, [month]);
    const userEmail = String(req.query.userEmail || '').trim().toLowerCase();
    const selection = userEmail
      ? (await db.query('SELECT optionid AS "optionId" FROM member_votes WHERE month = $1 AND useremail = $2', [month, userEmail])).rows[0]
      : null;
    res.json({ votes: rows, month, selectedOptionId: selection?.optionId || null });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/votes', async (req, res) => {
  try {
    const db = await getDatabase();
    const optionId = String(req.body.optionId || '').trim();
    const userEmail = String(req.body.userEmail || '').trim().toLowerCase();
    if (!optionId || !userEmail || !(await findUserByEmail(userEmail))) {
      return res.status(400).json({ error: 'יש להתחבר כדי להצביע למוצר' });
    }
    const month = new Date().toISOString().slice(0, 7);
    await db.query(`
      INSERT INTO member_votes (month, userEmail, optionId)
      VALUES ($1, $2, $3)
      ON CONFLICT(month, userEmail) DO UPDATE SET
        optionId = EXCLUDED.optionId,
        updatedAt = CURRENT_TIMESTAMP
    `, [month, userEmail, optionId]);
    const { rows } = await db.query(`
      SELECT optionId, COUNT(*) AS count
      FROM member_votes
      WHERE month = $1
      GROUP BY optionId
    `, [month]);
    res.json({ votes: rows, month, selectedOptionId: optionId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/community-posts', async (req, res) => {
  try {
    const db = await getDatabase();
    const { rows: posts } = await db.query("SELECT * FROM community_posts WHERE status != 'hidden' ORDER BY createdat DESC");
    res.json({ posts });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/community-posts', async (req, res) => {
  try {
    const db = await getDatabase();
    const { author, text } = req.body;
    const { rows } = await db.query("INSERT INTO community_posts (author, text, status) VALUES ($1, $2, 'visible') RETURNING *", [author || 'אתם', text]);
    const post = rows[0];
    res.status(201).json({ post });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.use(express.static(path.join(__dirname, 'dist')));

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
