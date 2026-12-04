import { Router } from 'express';
import * as reservationController from '../controllers/reservation.controller';
import { authenticateToken } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/rbac.middleware';

const router = Router();

// Tất cả routes cần authentication
router.use(authenticateToken);

// ============================================
// READER ROUTES
// ============================================

// POST /api/reservations - Tạo đặt trước sách
router.post('/', reservationController.createReservation);

// GET /api/reservations/my - Lấy đặt trước của tôi
router.get('/my', reservationController.getMyReservations);

// DELETE /api/reservations/:id - Hủy đặt trước
router.delete('/:id', reservationController.cancelReservation);

// ============================================
// LIBRARIAN & ADMIN ROUTES
// ============================================

// GET /api/reservations - Lấy tất cả đặt trước (có filter)
router.get('/', requireRole(['librarian', 'admin']), reservationController.getAllReservations);

// POST /api/reservations/:id/approve - Duyệt đặt trước
router.post('/:id/approve', requireRole(['librarian', 'admin']), reservationController.approveReservation);

// POST /api/reservations/:id/reject - Từ chối đặt trước
router.post('/:id/reject', requireRole(['librarian', 'admin']), reservationController.rejectReservation);

export default router;
