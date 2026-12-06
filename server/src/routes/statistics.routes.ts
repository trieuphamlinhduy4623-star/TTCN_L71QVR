import { Router } from 'express';
import * as statisticsController from '../controllers/statistics.controller';
import { authenticateToken } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/rbac.middleware';

const router = Router();

router.use(authenticateToken);

// GET /api/statistics/overview - Tổng quan hệ thống (admin only)
router.get('/overview', requireRole(['admin']), statisticsController.getOverview);

export default router;
