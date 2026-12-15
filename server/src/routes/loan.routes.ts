import { Router } from 'express';
import * as loanController from '../controllers/loan.controller';
import { authenticateToken } from '../middleware/auth.middleware';
import { requireRole } from '../middleware/rbac.middleware';

const router = Router();

// Tất cả routes cần authentication
router.use(authenticateToken);

// ============================================
// READER ROUTES
// ============================================

// GET /api/loans/my - Lấy phiếu mượn của tôi
router.get('/my', loanController.getMyLoans);

// POST /api/loans/:id/renew - Gia hạn sách
router.post('/:id/renew', loanController.renewLoan);

// ============================================
// LIBRARIAN & ADMIN ROUTES
// ============================================

// POST /api/loans/from-reservation - Lập phiếu mượn từ đặt trước
router.post('/from-reservation', requireRole(['librarian', 'admin']), loanController.createLoanFromReservation);

// POST /api/loans/direct - Cho mượn trực tiếp tại quầy
router.post('/direct', requireRole(['librarian', 'admin']), loanController.createDirectLoan);

// POST /api/loans/:id/return - Trả sách
router.post('/:id/return', requireRole(['librarian', 'admin']), loanController.returnBook);

// GET /api/loans - Lấy tất cả phiếu mượn (có filter)
router.get('/', requireRole(['librarian', 'admin']), loanController.getAllLoans);

// POST /api/loans/:id/pay-fine - Thanh toán phí phạt
router.post('/:id/pay-fine', requireRole(['librarian', 'admin']), loanController.payFine);

// POST /api/loans/:id/report-damage - Báo cáo sách hỏng/mất
router.post('/:id/report-damage', requireRole(['librarian', 'admin']), loanController.reportDamage);

export default router;
