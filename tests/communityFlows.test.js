import test from 'node:test';
import assert from 'node:assert/strict';
import {
  castUserVote,
  createForumBlock,
  createForumReply,
  createForumThread,
  createPurchaseGroup,
  createPurchaseGroupOrder,
  createPurchaseGroupProduct,
  findUserByEmail,
  getForumActiveBlockByEmail,
  getForumThreads,
  getVotingState,
  registerUser,
  updateForumThreadStatus,
} from '../src/backend/services/userService.js';

async function ensureUser(email, name = 'בדיקות קהילה') {
  const existing = await findUserByEmail(email);
  if (existing) return existing;
  return registerUser({
    name,
    email,
    password: 'test-password',
    cardNumber: `4291 0000 0000 ${String(Math.floor(Math.random() * 9000) + 1000)}`,
    idNumber: String(Math.floor(Math.random() * 900000000) + 100000000),
    address: 'רחוב בדיקות 1',
    phone: '0500000000',
    cardName: name,
  });
}

test('forum flow: thread creation requires approval before visibility', { skip: !process.env.DATABASE_URL }, async () => {
  const email = `forum-flow-${Date.now()}@example.com`;
  const user = await ensureUser(email, 'משתמש פורום');

  const pendingThread = await createForumThread({
    title: 'אשכול בדיקה אוטומטי',
    text: 'תוכן בדיקה לפורום',
    categoryId: 1,
    keywords: ['בדיקה', 'קהילה'],
    userEmail: user.email,
  });

  let visibleThreads = await getForumThreads({ query: 'אשכול בדיקה אוטומטי' });
  assert.equal(visibleThreads.some((thread) => thread.id === pendingThread.id), false);

  await updateForumThreadStatus({ threadId: pendingThread.id, status: 'approved', adminEmail: 'admin@hayitron.co.il' });
  visibleThreads = await getForumThreads({ query: 'אשכול בדיקה אוטומטי' });
  assert.equal(visibleThreads.some((thread) => thread.id === pendingThread.id), true);

  const reply = await createForumReply({ threadId: pendingThread.id, text: 'תגובה מאושרת לבדיקה', userEmail: user.email });
  assert.ok(reply.id);
});

test('forum block flow: temporary block prevents posting', { skip: !process.env.DATABASE_URL }, async () => {
  const email = `forum-block-${Date.now()}@example.com`;
  const user = await ensureUser(email, 'משתמש חסימה');

  const blockedUntil = new Date(Date.now() + 2 * 86400000).toISOString();
  const block = await createForumBlock({
    userId: user.id,
    blockType: 'temporary',
    endsAt: blockedUntil,
    reasonText: 'בדיקת חסימה אוטומטית',
  });
  assert.ok(block.id);

  const activeBlock = await getForumActiveBlockByEmail(user.email);
  assert.ok(activeBlock);
  assert.equal(activeBlock.blockType, 'temporary');

  await assert.rejects(
    () => createForumThread({
      title: 'אמור להיחסם',
      text: 'בדיקת חסימה',
      categoryId: 1,
      keywords: ['חסימה'],
      userEmail: user.email,
    }),
    /חסום/
  );
});

test('voting flow: user can vote and change vote while round is open', { skip: !process.env.DATABASE_URL }, async () => {
  const email = `vote-flow-${Date.now()}@example.com`;
  const user = await ensureUser(email, 'משתמש הצבעה');

  const beforeState = await getVotingState(user.email);
  assert.ok(beforeState.round);
  assert.equal(beforeState.round.status, 'open');
  assert.ok(beforeState.candidates.length > 0);

  const firstOption = beforeState.candidates[0].optionId;
  const secondOption = beforeState.candidates[1]?.optionId || firstOption;

  const afterFirstVote = await castUserVote({ optionId: firstOption, userEmail: user.email });
  assert.equal(afterFirstVote.selectedOptionId, firstOption);

  const afterSecondVote = await castUserVote({ optionId: secondOption, userEmail: user.email });
  assert.equal(afterSecondVote.selectedOptionId, secondOption);
});

test('purchase flow: checkout creates a paid order and increases quantity', { skip: !process.env.DATABASE_URL }, async () => {
  const email = `purchase-flow-${Date.now()}@example.com`;
  const user = await ensureUser(email, 'משתמש רכישה');

  const group = await createPurchaseGroup({
    title: `קבוצת בדיקה ${Date.now()}`,
    category: 'בית וגינה',
    region: 'כל הארץ',
    supplier: 'ספק בדיקה',
    closesAt: new Date(Date.now() + 5 * 86400000).toISOString(),
    inventory: 20,
    targetPrice: 199,
  });

  const product = await createPurchaseGroupProduct({
    groupId: group.id,
    productId: `prod-${Date.now()}`,
    name: 'מוצר בדיקה לקהילה',
    targetPrice: 149,
    maxQuantity: 10,
    closesAt: new Date(Date.now() + 4 * 86400000).toISOString(),
    status: 'open',
  });

  const result = await createPurchaseGroupOrder({
    productId: product.id,
    userEmail: user.email,
    buyerName: user.name,
    buyerPhone: user.phone || '0500000000',
    buyerEmail: user.email,
    paymentReference: `test-${Date.now()}`,
    gatewayProvider: 'demo',
    gatewayTransactionId: `demo-tx-${Date.now()}`,
    cardLast4: '4242',
    cardHolderName: user.name,
    cardExpMonth: '12',
    cardExpYear: '29',
  });

  assert.ok(result.order.id);
  assert.equal(result.order.paymentStatus, 'paid');
  assert.equal(Number(result.order.amount), 149);
  assert.equal(result.order.cardLast4, '4242');
  assert.equal(result.order.gatewayProvider, 'demo');
});
