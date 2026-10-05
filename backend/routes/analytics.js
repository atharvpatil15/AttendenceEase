import { Router } from 'express';
import { getDashboardKPIs, getDefaulters } from '../controllers/analyticsController.js';

const router = Router();

router.get('/dashboard', getDashboardKPIs);
router.get('/defaulters', getDefaulters);

export default router;
