import {
  createAuditLog,
  createBanner,
  createBroadcast,
  createCommunityPost,
  createPurchaseGroup,
  creditUser,
  getAdminSummary,
  getAuditLogs,
  getAllUsers,
  getCardOrders,
  getBanners,
  getBroadcastRecipients,
  getCommunityPosts,
  getPurchaseGroups,
  sanitizeBroadcastRecipients,
  setVotingWindow,
  updateCommunityPostStatus,
  updateBannerStatus,
  updatePurchaseGroup,
  updateUserStatus,
  createCommunityContentItem,
  createForumBlock,
  createPurchaseGroupProduct,
  deletePurchaseGroupProduct,
  getCommunityContentAdmin,
  getForumAdminQueue,
  getForumBlocks,
  getPurchaseGroupProducts,
  removeForumReply,
  updateCommunityContentItem,
  updateForumThreadStatus,
  updatePurchaseGroupProduct,
  cancelForumBlock,
  updateForumBlock,
} from '../services/userService.js';
import { sendBulkBroadcast } from '../services/emailService.js';

export async function adminSummaryController(req, res) {
  res.json(await getAdminSummary());
}

export async function adminUsersController(req, res) {
  res.json({ users: await getAllUsers() });
}

export async function adminCardOrdersController(req, res) {
  res.json({ orders: await getCardOrders() });
}

export async function updateAdminUserController(req, res) {
  try {
    const { userId } = req.params;
    const { status, creditAmount } = req.body;

    if (typeof creditAmount === 'number') {
      const user = await creditUser(Number(userId), creditAmount);
      await createAuditLog({
        actorEmail: req.adminUser.email,
        action: 'USER_CREDIT',
        entityType: 'user',
        entityId: userId,
        details: { creditAmount, nextBalance: user?.balance },
      });
      return res.json({ user });
    }

    if (status) {
      const user = await updateUserStatus(Number(userId), status);
      await createAuditLog({
        actorEmail: req.adminUser.email,
        action: 'USER_STATUS_UPDATE',
        entityType: 'user',
        entityId: userId,
        details: { status },
      });
      return res.json({ user });
    }

    return res.status(400).json({ error: 'לא התקבל עדכון חוקי' });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בעדכון משתמש' });
  }
}

export async function updateVotingWindowController(req, res) {
  const { votingOpen } = req.body;
  const result = await setVotingWindow(Boolean(votingOpen));
  await createAuditLog({
    actorEmail: req.adminUser.email,
    action: 'VOTING_WINDOW_UPDATE',
    entityType: 'admin_settings',
    entityId: 'votingOpen',
    details: { votingOpen: Boolean(votingOpen) },
  });
  res.json(result);
}

export async function bannersController(req, res) {
  res.json({ banners: await getBanners() });
}

export async function createBannerController(req, res) {
  try {
    const banner = await createBanner(req.body);
    await createAuditLog({
      actorEmail: req.adminUser.email,
      action: 'BANNER_CREATE',
      entityType: 'banner',
      entityId: banner.id,
      details: { title: banner.title, placement: banner.placement, status: banner.status },
    });
    res.status(201).json({ banner });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה ביצירת באנר' });
  }
}

export async function updateBannerController(req, res) {
  try {
    const { bannerId } = req.params;
    const banner = await updateBannerStatus(Number(bannerId), req.body.status);
    await createAuditLog({
      actorEmail: req.adminUser.email,
      action: 'BANNER_STATUS_UPDATE',
      entityType: 'banner',
      entityId: bannerId,
      details: { status: req.body.status },
    });
    res.json({ banner });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בעדכון באנר' });
  }
}

export function createBroadcastController(req, res) {
  Promise.resolve()
    .then(async () => {
      const message = await createBroadcast(req.body);
      const recipients = await getBroadcastRecipients();
      const { accepted, invalid } = sanitizeBroadcastRecipients(recipients);
      const delivery = await sendBulkBroadcast({
        recipients: accepted,
        subject: req.body.subject,
        body: req.body.body,
      });
      await createAuditLog({
        actorEmail: req.adminUser.email,
        action: 'BROADCAST_SEND',
        entityType: 'broadcast',
        entityId: message.id,
        details: {
          requestedRecipients: recipients.length,
          acceptedRecipients: accepted.length,
          invalidRecipients: invalid.length,
          subject: req.body.subject,
        },
      });
      res.status(201).json({
        message,
        delivery: {
          ...delivery,
          requestedRecipients: recipients.length,
          acceptedRecipients: accepted.length,
          invalidRecipients: invalid.length,
        },
      });
    })
    .catch((error) => {
      res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בשליחת הודעה' });
    });
}

export async function adminPostsController(req, res) {
  res.json({ posts: await getCommunityPosts() });
}

export async function updateAdminPostController(req, res) {
  try {
    const { postId } = req.params;
    const post = await updateCommunityPostStatus(Number(postId), req.body.status);
    await createAuditLog({
      actorEmail: req.adminUser.email,
      action: 'POST_STATUS_UPDATE',
      entityType: 'community_post',
      entityId: postId,
      details: { status: req.body.status },
    });
    res.json({ post });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בעדכון פוסט' });
  }
}

export async function createCommunityPostController(req, res) {
  try {
    const post = await createCommunityPost(req.body);
    res.status(201).json({ post });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה ביצירת פוסט' });
  }
}

export async function purchaseGroupsController(req, res) {
  res.json({ groups: await getPurchaseGroups() });
}

export async function createPurchaseGroupController(req, res) {
  try {
    const group = await createPurchaseGroup(req.body);
    await createAuditLog({
      actorEmail: req.adminUser.email,
      action: 'PURCHASE_GROUP_CREATE',
      entityType: 'purchase_group',
      entityId: group.id,
      details: {
        title: group.title,
        category: group.category,
        region: group.region,
        targetPrice: group.targetPrice,
      },
    });
    res.status(201).json({ group });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה ביצירת קבוצת רכישה' });
  }
}

export async function updatePurchaseGroupController(req, res) {
  try {
    const { groupId } = req.params;
    const group = await updatePurchaseGroup(Number(groupId), req.body);
    await createAuditLog({
      actorEmail: req.adminUser.email,
      action: 'PURCHASE_GROUP_UPDATE',
      entityType: 'purchase_group',
      entityId: groupId,
      details: req.body,
    });
    res.json({ group });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בעדכון קבוצת רכישה' });
  }
}

export async function auditLogsController(req, res) {
  const limit = req.query.limit;
  res.json({ logs: await getAuditLogs(limit) });
}

export async function forumQueueController(req, res) {
  const status = String(req.query.status || 'pending');
  res.json({ threads: await getForumAdminQueue({ status }) });
}

export async function forumThreadStatusController(req, res) {
  try {
    const thread = await updateForumThreadStatus({
      threadId: req.params.threadId,
      status: req.body.status,
      adminEmail: req.adminUser.email,
    });
    await createAuditLog({
      actorEmail: req.adminUser.email,
      action: 'FORUM_THREAD_STATUS_UPDATE',
      entityType: 'forum_thread',
      entityId: req.params.threadId,
      details: { status: req.body.status },
    });
    res.json({ thread });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בעדכון אשכול' });
  }
}

export async function forumDeleteReplyController(req, res) {
  try {
    const removed = await removeForumReply(req.params.replyId);
    await createAuditLog({
      actorEmail: req.adminUser.email,
      action: 'FORUM_REPLY_DELETE',
      entityType: 'forum_reply',
      entityId: req.params.replyId,
      details: {},
    });
    res.json({ removed });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה במחיקת תגובה' });
  }
}

export async function forumBlocksController(req, res) {
  res.json({ blocks: await getForumBlocks() });
}

export async function createForumBlockController(req, res) {
  try {
    const block = await createForumBlock(req.body);
    await createAuditLog({
      actorEmail: req.adminUser.email,
      action: 'FORUM_BLOCK_CREATE',
      entityType: 'forum_block',
      entityId: block.id,
      details: req.body,
    });
    res.status(201).json({ block });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה ביצירת חסימה' });
  }
}

export async function cancelForumBlockController(req, res) {
  try {
    const block = await cancelForumBlock(req.params.blockId, req.adminUser.email);
    await createAuditLog({
      actorEmail: req.adminUser.email,
      action: 'FORUM_BLOCK_CANCEL',
      entityType: 'forum_block',
      entityId: req.params.blockId,
      details: {},
    });
    res.json({ block });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בביטול חסימה' });
  }
}

export async function updateForumBlockController(req, res) {
  try {
    const block = await updateForumBlock(req.params.blockId, req.body);
    await createAuditLog({
      actorEmail: req.adminUser.email,
      action: 'FORUM_BLOCK_UPDATE',
      entityType: 'forum_block',
      entityId: req.params.blockId,
      details: req.body,
    });
    res.json({ block });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בעדכון חסימה' });
  }
}

export async function communityContentAdminController(req, res) {
  res.json({ items: await getCommunityContentAdmin() });
}

export async function createCommunityContentItemController(req, res) {
  try {
    const item = await createCommunityContentItem(req.body);
    await createAuditLog({
      actorEmail: req.adminUser.email,
      action: 'COMMUNITY_CONTENT_CREATE',
      entityType: 'community_content_item',
      entityId: item.id,
      details: { itemType: item.itemType, title: item.title },
    });
    res.status(201).json({ item });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה ביצירת תוכן קהילתי' });
  }
}

export async function updateCommunityContentItemController(req, res) {
  try {
    const item = await updateCommunityContentItem(req.params.itemId, req.body);
    await createAuditLog({
      actorEmail: req.adminUser.email,
      action: 'COMMUNITY_CONTENT_UPDATE',
      entityType: 'community_content_item',
      entityId: req.params.itemId,
      details: req.body,
    });
    res.json({ item });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בעדכון תוכן קהילתי' });
  }
}

export async function purchaseGroupProductsController(req, res) {
  const groupId = req.query.groupId;
  res.json({ products: await getPurchaseGroupProducts(groupId) });
}

export async function createPurchaseGroupProductController(req, res) {
  try {
    const product = await createPurchaseGroupProduct(req.body);
    await createAuditLog({
      actorEmail: req.adminUser.email,
      action: 'PURCHASE_GROUP_PRODUCT_CREATE',
      entityType: 'purchase_group_product',
      entityId: product.id,
      details: req.body,
    });
    res.status(201).json({ product });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה ביצירת מוצר קבוצת רכישה' });
  }
}

export async function updatePurchaseGroupProductController(req, res) {
  try {
    const product = await updatePurchaseGroupProduct(req.params.productRowId, req.body);
    await createAuditLog({
      actorEmail: req.adminUser.email,
      action: 'PURCHASE_GROUP_PRODUCT_UPDATE',
      entityType: 'purchase_group_product',
      entityId: req.params.productRowId,
      details: req.body,
    });
    res.json({ product });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בעדכון מוצר קבוצת רכישה' });
  }
}

export async function deletePurchaseGroupProductController(req, res) {
  try {
    const removed = await deletePurchaseGroupProduct(req.params.productRowId);
    await createAuditLog({
      actorEmail: req.adminUser.email,
      action: 'PURCHASE_GROUP_PRODUCT_DELETE',
      entityType: 'purchase_group_product',
      entityId: req.params.productRowId,
      details: {},
    });
    res.json({ removed });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה במחיקת מוצר קבוצת רכישה' });
  }
}
