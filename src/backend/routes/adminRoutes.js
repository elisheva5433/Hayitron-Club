import express from 'express';
import {
	auditLogsController,
	adminCardOrdersController,
	adminSummaryController,
	adminPostsController,
	adminUsersController,
	bannersController,
	createPurchaseGroupController,
	createCommunityPostController,
	createBannerController,
	createBroadcastController,
	purchaseGroupsController,
	updateAdminPostController,
	updateAdminUserController,
	updateBannerController,
	forumQueueController,
	forumThreadStatusController,
	forumDeleteReplyController,
	forumBlocksController,
	createForumBlockController,
	cancelForumBlockController,
	updateForumBlockController,
	communityContentAdminController,
	createCommunityContentItemController,
	updateCommunityContentItemController,
	purchaseGroupProductsController,
	createPurchaseGroupProductController,
	deletePurchaseGroupProductController,
	updatePurchaseGroupProductController,
	updatePurchaseGroupController,
	updateVotingWindowController,
} from '../controllers/adminController.js';

const router = express.Router();

router.get('/summary', adminSummaryController);
router.get('/audit-logs', auditLogsController);
router.get('/users', adminUsersController);
router.get('/card-orders', adminCardOrdersController);
router.patch('/users/:userId', updateAdminUserController);
router.patch('/voting-window', updateVotingWindowController);
router.get('/posts', adminPostsController);
router.post('/posts', createCommunityPostController);
router.patch('/posts/:postId', updateAdminPostController);
router.get('/purchase-groups', purchaseGroupsController);
router.post('/purchase-groups', createPurchaseGroupController);
router.patch('/purchase-groups/:groupId', updatePurchaseGroupController);
router.get('/banners', bannersController);
router.post('/banners', createBannerController);
router.patch('/banners/:bannerId', updateBannerController);
router.post('/broadcasts', createBroadcastController);
router.get('/forum/threads', forumQueueController);
router.patch('/forum/threads/:threadId', forumThreadStatusController);
router.delete('/forum/replies/:replyId', forumDeleteReplyController);
router.get('/forum/blocks', forumBlocksController);
router.post('/forum/blocks', createForumBlockController);
router.patch('/forum/blocks/:blockId', updateForumBlockController);
router.patch('/forum/blocks/:blockId/cancel', cancelForumBlockController);
router.get('/community-content', communityContentAdminController);
router.post('/community-content', createCommunityContentItemController);
router.patch('/community-content/:itemId', updateCommunityContentItemController);
router.get('/purchase-group-products', purchaseGroupProductsController);
router.post('/purchase-group-products', createPurchaseGroupProductController);
router.patch('/purchase-group-products/:productRowId', updatePurchaseGroupProductController);
router.delete('/purchase-group-products/:productRowId', deletePurchaseGroupProductController);

export default router;
