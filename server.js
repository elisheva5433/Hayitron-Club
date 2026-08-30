import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import authRoutes from './src/backend/routes/authRoutes.js';
import adminAuthRoutes from './src/backend/routes/adminAuthRoutes.js';
import adminRoutes from './src/backend/routes/adminRoutes.js';
import benefitRoutes from './src/backend/routes/benefitRoutes.js';
import cardRoutes from './src/backend/routes/cardRoutes.js';
import { requireAdminJwt } from './src/backend/middleware/authMiddleware.js';

const app = express();
const PORT = process.env.PORT || 3000;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(express.json({ limit: '10mb' }));

app.use('/api', authRoutes);
app.use('/api/benefits', benefitRoutes);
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
import {
  castUserVote,
  createForumReply,
  createForumThread,
  createPurchaseGroupOrder,
  getCommunityAnnouncements,
  getCommunityContent,
  getCommunityOpenGroups,
  getForumActiveBlockByEmail,
  getForumCategories,
  getForumThread,
  getForumThreads,
  getOpenGroupProducts,
  getPurchaseProductForCheckout,
  getVotingState,
} from './src/backend/services/userService.js';
import { sendCardOrderConfirmation } from './src/backend/services/emailService.js';
import { chargeCreditCard } from './src/backend/services/paymentGatewayService.js';

app.get('/api/users', (req, res) => {
  res.json({ users: [] });
});

app.get('/api/votes', async (req, res) => {
  try {
    const userEmail = String(req.query.userEmail || '').trim().toLowerCase();
    const state = await getVotingState(userEmail);
    const month = new Date().toISOString().slice(0, 7);
    res.json({
      votes: state.totals.map((item) => ({ optionId: item.optionId, count: Number(item.count || 0) })),
      month,
      selectedOptionId: state.selectedOptionId,
      round: state.round,
      candidates: state.candidates,
      votingOpen: state.votingOpen,
      votingWindowOpen: state.votingWindowOpen,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/votes', async (req, res) => {
  try {
    const state = await castUserVote(req.body);
    const month = new Date().toISOString().slice(0, 7);
    res.json({
      votes: state.totals.map((item) => ({ optionId: item.optionId, count: Number(item.count || 0) })),
      month,
      selectedOptionId: state.selectedOptionId,
      round: state.round,
      candidates: state.candidates,
      votingOpen: state.votingOpen,
      votingWindowOpen: state.votingWindowOpen,
    });
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
});

app.get('/api/community/announcements', async (req, res) => {
  try {
    res.json({ announcements: await getCommunityAnnouncements() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/community/forum/categories', async (req, res) => {
  try {
    res.json({ categories: await getForumCategories() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/community/forum/threads', async (req, res) => {
  try {
    const { q = '', categoryId = '' } = req.query;
    res.json({ threads: await getForumThreads({ query: q, categoryId }) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/community/forum/threads/:threadId', async (req, res) => {
  try {
    res.json(await getForumThread(req.params.threadId));
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
});

app.post('/api/community/forum/threads', async (req, res) => {
  try {
    const thread = await createForumThread(req.body);
    res.status(201).json({ thread });
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
});

app.post('/api/community/forum/threads/:threadId/replies', async (req, res) => {
  try {
    const reply = await createForumReply({
      threadId: req.params.threadId,
      text: req.body.text,
      userEmail: req.body.userEmail,
    });
    res.status(201).json({ reply });
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
});

app.get('/api/community/forum/block-status', async (req, res) => {
  try {
    const userEmail = String(req.query.userEmail || '').trim().toLowerCase();
    if (!userEmail) {
      return res.json({ blocked: false, block: null });
    }
    const block = await getForumActiveBlockByEmail(userEmail);
    return res.json({ blocked: Boolean(block), block });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.get('/api/community/purchase-products', async (req, res) => {
  try {
    res.json({ products: await getOpenGroupProducts() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/community/purchase-groups', async (req, res) => {
  try {
    res.json({ groups: await getCommunityOpenGroups() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/community/purchase-products/:productId/checkout', async (req, res) => {
  try {
    const checkoutProduct = await getPurchaseProductForCheckout(req.params.productId);
    const payment = await chargeCreditCard({
      amount: Number(checkoutProduct.targetPrice || 0),
      card: req.body.card,
      buyer: {
        name: req.body.buyerName,
        email: req.body.buyerEmail,
        phone: req.body.buyerPhone,
      },
    });

    const { order, product } = await createPurchaseGroupOrder({
      productId: req.params.productId,
      userEmail: req.body.userEmail,
      buyerName: req.body.buyerName,
      buyerPhone: req.body.buyerPhone,
      buyerEmail: req.body.buyerEmail,
      paymentReference: payment.reference,
      paymentStatus: 'paid',
      gatewayProvider: payment.provider,
      gatewayTransactionId: payment.transactionId,
      cardLast4: payment.cardLast4,
      cardHolderName: payment.cardHolderName,
      cardExpMonth: payment.expMonth,
      cardExpYear: payment.expYear,
    });
    sendCardOrderConfirmation({
      purchaserName: order.buyerName,
      purchaserEmail: order.buyerEmail,
      cardHolderName: order.cardHolderName || order.buyerName,
      cardNumber: `**** **** **** ${order.cardLast4 || '0000'}`,
      cardTitle: `קבוצת רכישה: ${product.name}`,
      totalAmount: order.amount,
    }).catch(() => {});
    res.status(201).json({ order, product, payment: { provider: payment.provider, reference: payment.reference } });
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
});

app.get('/api/community/content', async (req, res) => {
  try {
    res.json(await getCommunityContent());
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

// Uploaded images (banners, purchase groups) are written to public/uploads at runtime,
// but `vite build` only copies public/ into dist/ at build time - serve them directly so new uploads are visible without a rebuild.
app.use('/uploads', express.static(path.join(__dirname, 'public', 'uploads')));
app.use(express.static(path.join(__dirname, 'dist')));

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'dist', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
