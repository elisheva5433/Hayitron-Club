import {
  createAuditLog,
  createBanner,
  createBroadcast,
  createCommunityAnnouncement,
  createCommunityPost,
  createPurchaseGroup,
  createVotingRoundAdmin,
  createVotingCandidate,
  creditUser,
  deleteCommunityAnnouncement,
  deletePurchaseGroup,
  deleteVotingRound,
  deleteVotingCandidate,
  getAdminSummary,
  getAuditLogs,
  getAllUsers,
  getCardOrders,
  getBanners,
  getBroadcastRecipients,
  getBroadcastsAdmin,
  getCommunityAnnouncementsAdmin,
  getCommunityPosts,
  getPurchaseGroupOrders,
  getPurchaseGroups,
  getVotingRoundsAdmin,
  sanitizeBroadcastRecipients,
  setVotingWindow,
  updateCommunityAnnouncement,
  updateCommunityPostStatus,
  updateBannerStatus,
  updatePurchaseGroup,
  updateUserStatus,
  updateVotingRound,
  updateVotingCandidate,
  createCommunityContentItem,
  deleteCommunityContentItem,
  createForumBlock,
  getCommunityContentAdmin,
  getForumAdminQueue,
  getForumBlocks,
  getForumBlocksByUserId,
  getForumRepliesByThreadId,
  removeForumReply,
  updateCommunityContentItem,
  updateForumThreadStatus,
  cancelForumBlock,
  updateForumBlock,
} from '../services/userService.js';
import { sendBulkBroadcast } from '../services/emailService.js';

export async function adminSummaryController(req, res) {
  res.json(await getAdminSummary());
}

export async function adminUsersController(req, res) {
  const { limit, offset, search } = req.query;
  const { rows, total } = await getAllUsers({ limit, offset, search });
  res.json({ users: rows, total });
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

export async function votingRoundsController(req, res) {
  try {
    const rounds = await getVotingRoundsAdmin({ status: req.query.status, query: req.query.q });
    res.json({ rounds });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בטעינת סבבי הצבעה' });
  }
}

export async function createVotingRoundController(req, res) {
  try {
    const round = await createVotingRoundAdmin(req.body);
    await createAuditLog({
      actorEmail: req.adminUser.email,
      action: 'VOTING_ROUND_CREATE',
      entityType: 'voting_round',
      entityId: round.id,
      details: { title: round.title, endsAt: round.endsAt },
    });
    res.status(201).json({ round });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה ביצירת סבב הצבעה' });
  }
}

export async function updateVotingRoundController(req, res) {
  try {
    const previousRounds = await getVotingRoundsAdmin();
    const previousRound = previousRounds.find((item) => Number(item.id) === Number(req.params.roundId));
    const round = await updateVotingRound(req.params.roundId, req.body);
    await createAuditLog({
      actorEmail: req.adminUser.email,
      action: previousRound?.status === 'closed' && round.status === 'active' ? 'VOTING_ROUND_REOPEN' : 'VOTING_ROUND_UPDATE',
      entityType: 'voting_round',
      entityId: req.params.roundId,
      details: req.body,
    });
    res.json({ round });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בעדכון סבב הצבעה' });
  }
}

export async function deleteVotingRoundController(req, res) {
  try {
    const result = await deleteVotingRound(req.params.roundId);
    await createAuditLog({
      actorEmail: req.adminUser.email,
      action: 'VOTING_ROUND_DELETE',
      entityType: 'voting_round',
      entityId: req.params.roundId,
      details: {},
    });
    res.json(result);
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה במחיקת סבב הצבעה' });
  }
}

export async function createVotingCandidateController(req, res) {
  try {
    const candidate = await createVotingCandidate({ ...req.body, roundId: req.params.roundId });
    await createAuditLog({
      actorEmail: req.adminUser.email,
      action: 'VOTING_CANDIDATE_CREATE',
      entityType: 'voting_candidate',
      entityId: candidate.id,
      details: { name: candidate.name },
    });
    res.status(201).json({ candidate });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בהוספת מועמד' });
  }
}

export async function updateVotingCandidateController(req, res) {
  try {
    const candidate = await updateVotingCandidate(req.params.candidateId, req.body);
    await createAuditLog({
      actorEmail: req.adminUser.email,
      action: req.body?.status === 'active' ? 'VOTING_CANDIDATE_RESTORE' : 'VOTING_CANDIDATE_UPDATE',
      entityType: 'voting_candidate',
      entityId: req.params.candidateId,
      details: req.body,
    });
    res.json({ candidate });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בעדכון מועמד' });
  }
}

export async function deleteVotingCandidateController(req, res) {
  try {
    const result = await deleteVotingCandidate(req.params.candidateId);
    await createAuditLog({
      actorEmail: req.adminUser.email,
      action: 'VOTING_CANDIDATE_DELETE',
      entityType: 'voting_candidate',
      entityId: req.params.candidateId,
      details: {},
    });
    res.json(result);
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה במחיקת מועמד' });
  }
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

export async function adminAnnouncementsController(req, res) {
  try {
    res.json(await getCommunityAnnouncementsAdmin({ limit: req.query.limit, offset: req.query.offset }));
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בטעינת הודעות מנהל' });
  }
}

export async function createAdminAnnouncementController(req, res) {
  try {
    const announcement = await createCommunityAnnouncement(req.body);
    await createAuditLog({
      actorEmail: req.adminUser.email,
      action: 'ANNOUNCEMENT_CREATE',
      entityType: 'community_announcement',
      entityId: announcement.id,
      details: { bannerText: announcement.bannerText },
    });
    res.status(201).json({ announcement });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה ביצירת הודעה' });
  }
}

export async function updateAdminAnnouncementController(req, res) {
  try {
    const { announcementId } = req.params;
    const announcement = await updateCommunityAnnouncement(Number(announcementId), req.body);
    await createAuditLog({
      actorEmail: req.adminUser.email,
      action: 'ANNOUNCEMENT_UPDATE',
      entityType: 'community_announcement',
      entityId: announcementId,
      details: req.body,
    });
    res.json({ announcement });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בעדכון הודעה' });
  }
}

export async function deleteAdminAnnouncementController(req, res) {
  try {
    const { announcementId } = req.params;
    const result = await deleteCommunityAnnouncement(Number(announcementId));
    await createAuditLog({
      actorEmail: req.adminUser.email,
      action: 'ANNOUNCEMENT_DELETE',
      entityType: 'community_announcement',
      entityId: announcementId,
      details: {},
    });
    res.json(result);
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה במחיקת הודעה' });
  }
}

export async function broadcastsController(req, res) {
  res.json(await getBroadcastsAdmin({ limit: req.query.limit, offset: req.query.offset }));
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
  const { status, limit, offset } = req.query;
  const { groups, total } = await getPurchaseGroups({ status, limit, offset });
  res.json({ groups, total });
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

export async function purchaseGroupOrdersController(req, res) {
  try {
    const orders = await getPurchaseGroupOrders(req.params.groupId);
    res.json({ orders });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בטעינת נרשמים' });
  }
}

export async function deletePurchaseGroupController(req, res) {
  try {
    const { groupId } = req.params;
    const result = await deletePurchaseGroup(Number(groupId));
    await createAuditLog({
      actorEmail: req.adminUser.email,
      action: result.deleted ? 'PURCHASE_GROUP_DELETE' : 'PURCHASE_GROUP_ARCHIVE',
      entityType: 'purchase_group',
      entityId: groupId,
      details: {},
    });
    res.json(result);
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה במחיקת קבוצת רכישה' });
  }
}

export async function auditLogsController(req, res) {
  const { limit, beforeId } = req.query;
  const { logs, nextCursor } = await getAuditLogs({ limit, beforeId });
  res.json({ logs, nextCursor });
}

export async function forumQueueController(req, res) {
  const { status = 'pending', limit, offset } = req.query;
  const { threads, total } = await getForumAdminQueue({ status: String(status), limit, offset });
  res.json({ threads, total });
}

export async function forumThreadStatusController(req, res) {
  try {
    const thread = await updateForumThreadStatus({
      threadId: req.params.threadId,
      status: req.body.status,
      title: req.body.title,
      text: req.body.text,
      categoryId: req.body.categoryId,
      keywords: req.body.keywords,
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

export async function forumThreadRepliesController(req, res) {
  try {
    const replies = await getForumRepliesByThreadId(req.params.threadId);
    res.json({ replies });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בטעינת תגובות' });
  }
}

export async function forumBlocksController(req, res) {
  res.json(await getForumBlocks({ limit: req.query.limit, offset: req.query.offset }));
}

export async function userBanHistoryController(req, res) {
  try {
    const blocks = await getForumBlocksByUserId(Number(req.params.userId));
    res.json({ blocks });
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה בטעינת היסטוריית חסימות' });
  }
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
  res.json(await getCommunityContentAdmin({ limit: req.query.limit, offset: req.query.offset }));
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

export async function deleteCommunityContentItemController(req, res) {
  try {
    const result = await deleteCommunityContentItem(req.params.itemId);
    await createAuditLog({
      actorEmail: req.adminUser.email,
      action: 'COMMUNITY_CONTENT_DELETE',
      entityType: 'community_content_item',
      entityId: req.params.itemId,
      details: {},
    });
    res.json(result);
  } catch (error) {
    res.status(error.statusCode || 500).json({ error: error.message || 'שגיאה במחיקת תוכן קהילתי' });
  }
}


