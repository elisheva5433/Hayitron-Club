import express from 'express';
import { businessJoinController, contactController, createCardOrderController, loginController, payCardOrderController, profileController, registerController, topupController, transactionsController } from '../controllers/authController.js';

const router = express.Router();

router.post('/register', registerController);
router.post('/login', loginController);
router.post('/topup', topupController);
router.get('/profile', profileController);
router.get('/transactions', transactionsController);
router.post('/card-orders', createCardOrderController);
router.post('/card-orders/:orderId/pay', payCardOrderController);
router.post('/business-join', businessJoinController);
router.post('/contact', contactController);

export default router;
