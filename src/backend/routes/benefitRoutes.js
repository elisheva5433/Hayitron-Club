import express from 'express';
import { benefitDetailsController, listBenefitsController } from '../controllers/benefitController.js';

const router = express.Router();

router.get('/', listBenefitsController);
router.get('/:benefitId', benefitDetailsController);

export default router;