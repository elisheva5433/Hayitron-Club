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
