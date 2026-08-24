import express from 'express';
import {
  adminLoginController,
  adminMeController,
  twoFactorDisableController,
  twoFactorEnableController,
  twoFactorSetupController,
} from '../controllers/adminAuthController.js';
import { requireAdminJwt } from '../middleware/authMiddleware.js';

const router = express.Router();

// Public: dedicated admin login endpoint (email + password, optional 2FA code).
router.post('/login', adminLoginController);

// Everything below requires a valid admin JWT.
router.get('/me', requireAdminJwt, adminMeController);
router.post('/2fa/setup', requireAdminJwt, twoFactorSetupController);
router.post('/2fa/enable', requireAdminJwt, twoFactorEnableController);
router.post('/2fa/disable', requireAdminJwt, twoFactorDisableController);

export default router;
