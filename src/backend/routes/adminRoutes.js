import express from 'express';
import {
	auditLogsController,
	adminCardOrdersController,
	adminSummaryController,
	adminPostsController,
	adminUsersController,
	adminAnnouncementsController,
	userBanHistoryController,
	bannersController,
	createPurchaseGroupController,
	createCommunityPostController,
	createBannerController,
	createBroadcastController,
	broadcastsController,
	createAdminAnnouncementController,
	purchaseGroupsController,
	updateAdminPostController,
	updateAdminUserController,
	updateBannerController,
	updateAdminAnnouncementController,
	deleteAdminAnnouncementController,
	forumQueueController,
	forumThreadStatusController,
	forumThreadRepliesController,
	forumDeleteReplyController,
	forumBlocksController,
	createForumBlockController,
	cancelForumBlockController,
	updateForumBlockController,
	communityContentAdminController,
	createCommunityContentItemController,
	updateCommunityContentItemController,
	deleteCommunityContentItemController,
	updatePurchaseGroupController,
	purchaseGroupOrdersController,
	deletePurchaseGroupController,
	updateVotingWindowController,
	votingRoundsController,
	createVotingRoundController,
	updateVotingRoundController,
	deleteVotingRoundController,
	createVotingCandidateController,
	updateVotingCandidateController,
	deleteVotingCandidateController,
} from '../controllers/adminController.js';

const router = express.Router();

router.get('/summary', adminSummaryController);
router.get('/audit-logs', auditLogsController);
router.get('/users', adminUsersController);
router.get('/card-orders', adminCardOrdersController);
router.patch('/users/:userId', updateAdminUserController);
router.get('/users/:userId/blocks', userBanHistoryController);
router.patch('/voting-window', updateVotingWindowController);
router.get('/voting-rounds', votingRoundsController);
router.post('/voting-rounds', createVotingRoundController);
router.patch('/voting-rounds/:roundId', updateVotingRoundController);
router.delete('/voting-rounds/:roundId', deleteVotingRoundController);
router.post('/voting-rounds/:roundId/candidates', createVotingCandidateController);
router.patch('/voting-candidates/:candidateId', updateVotingCandidateController);
router.delete('/voting-candidates/:candidateId', deleteVotingCandidateController);
router.get('/posts', adminPostsController);
router.post('/posts', createCommunityPostController);
router.patch('/posts/:postId', updateAdminPostController);
router.get('/purchase-groups', purchaseGroupsController);
router.post('/purchase-groups', createPurchaseGroupController);
router.patch('/purchase-groups/:groupId', updatePurchaseGroupController);
router.get('/purchase-groups/:groupId/orders', purchaseGroupOrdersController);
router.delete('/purchase-groups/:groupId', deletePurchaseGroupController);
router.get('/banners', bannersController);
router.post('/banners', createBannerController);
router.patch('/banners/:bannerId', updateBannerController);
router.get('/announcements', adminAnnouncementsController);
router.post('/announcements', createAdminAnnouncementController);
router.patch('/announcements/:announcementId', updateAdminAnnouncementController);
router.delete('/announcements/:announcementId', deleteAdminAnnouncementController);
router.post('/broadcasts', createBroadcastController);
router.get('/broadcasts', broadcastsController);
router.get('/forum/threads', forumQueueController);
router.patch('/forum/threads/:threadId', forumThreadStatusController);
router.get('/forum/threads/:threadId/replies', forumThreadRepliesController);
router.delete('/forum/replies/:replyId', forumDeleteReplyController);
router.get('/forum/blocks', forumBlocksController);
router.post('/forum/blocks', createForumBlockController);
router.patch('/forum/blocks/:blockId', updateForumBlockController);
router.patch('/forum/blocks/:blockId/cancel', cancelForumBlockController);
router.get('/community-content', communityContentAdminController);
router.post('/community-content', createCommunityContentItemController);
router.patch('/community-content/:itemId', updateCommunityContentItemController);
router.delete('/community-content/:itemId', deleteCommunityContentItemController);

export default router;
