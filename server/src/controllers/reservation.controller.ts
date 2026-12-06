import { Request, Response } from 'express';
import * as reservationService from '../services/reservation.service';

// ============================================
// POST /api/reservations - Tạo đặt trước sách
// ============================================
export async function createReservation(req: Request, res: Response) {
  try {
    const { book_id, notes } = req.body;
    const user_id = (req as any).user.userId;  // JWT has userId not user_id
    
    if (!book_id) {
      return res.status(400).json({ error: 'Thiếu thông tin book_id' });
    }
    
    const result = await reservationService.createReservation({
      book_id,
      user_id,
      notes
    });
    
    if (result.error) {
      return res.status(400).json({ error: result.error });
    }
    
    return res.status(201).json(result.reservation);
    
  } catch (error: any) {
    console.error('Error creating reservation:', error);
    return res.status(500).json({ error: 'Lỗi server khi tạo đặt trước' });
  }
}

// ============================================
// GET /api/reservations/my - Lấy đặt trước của tôi
// ============================================
export async function getMyReservations(req: Request, res: Response) {
  try {
    const user_id = (req as any).user.userId;  // JWT has userId
    
    const reservations = await reservationService.getMyReservations(user_id);
    
    return res.json(reservations);
    
  } catch (error: any) {
    console.error('Error getting my reservations:', error);
    return res.status(500).json({ error: 'Lỗi server khi lấy danh sách đặt trước' });
  }
}

// ============================================
// DELETE /api/reservations/:id - Hủy đặt trước
// ============================================
export async function cancelReservation(req: Request, res: Response) {
  try {
    const reservation_id = parseInt(req.params.id);
    const user_id = (req as any).user.userId;  // JWT has userId
    
    if (isNaN(reservation_id)) {
      return res.status(400).json({ error: 'ID đặt trước không hợp lệ' });
    }
    
    const result = await reservationService.cancelReservation(reservation_id, user_id);
    
    if (result.error) {
      return res.status(400).json({ error: result.error });
    }
    
    return res.json({ message: result.message });
    
  } catch (error: any) {
    console.error('Error canceling reservation:', error);
    return res.status(500).json({ error: 'Lỗi server khi hủy đặt trước' });
  }
}

// ============================================
// GET /api/reservations - Lấy tất cả đặt trước (Librarian)
// ============================================
export async function getAllReservations(req: Request, res: Response) {
  try {
    const { user_id, status, book_id } = req.query;
    
    const filters: any = {};
    if (user_id) filters.user_id = parseInt(user_id as string);
    if (status) filters.status = status as string;
    if (book_id) filters.book_id = parseInt(book_id as string);
    
    const reservations = await reservationService.getAllReservations(filters);
    
    return res.json(reservations);
    
  } catch (error: any) {
    console.error('Error getting all reservations:', error);
    return res.status(500).json({ error: 'Lỗi server khi lấy danh sách đặt trước' });
  }
}

// ============================================
// POST /api/reservations/:id/approve - Duyệt đặt trước
// ============================================
export async function approveReservation(req: Request, res: Response) {
  try {
    const reservation_id = parseInt(req.params.id);
    const librarian_id = (req as any).user.userId;  // JWT has userId
    const { expiry_days } = req.body;
    
    if (isNaN(reservation_id)) {
      return res.status(400).json({ error: 'ID đặt trước không hợp lệ' });
    }
    
    const result = await reservationService.approveReservation(
      reservation_id,
      librarian_id,
      expiry_days || 3
    );
    
    if (result.error) {
      return res.status(400).json({ error: result.error });
    }
    
    return res.json({ message: result.message });
    
  } catch (error: any) {
    console.error('Error approving reservation:', error);
    return res.status(500).json({ error: 'Lỗi server khi duyệt đặt trước' });
  }
}

// ============================================
// POST /api/reservations/:id/reject - Từ chối đặt trước
// ============================================
export async function rejectReservation(req: Request, res: Response) {
  try {
    const reservation_id = parseInt(req.params.id);
    const librarian_id = (req as any).user.userId;  // JWT has userId
    const { rejection_reason } = req.body;
    
    if (isNaN(reservation_id)) {
      return res.status(400).json({ error: 'ID đặt trước không hợp lệ' });
    }
    
    if (!rejection_reason) {
      return res.status(400).json({ error: 'Vui lòng nhập lý do từ chối' });
    }
    
    const result = await reservationService.rejectReservation(
      reservation_id,
      librarian_id,
      rejection_reason
    );
    
    if (result.error) {
      return res.status(400).json({ error: result.error });
    }
    
    return res.json({ message: result.message });
    
  } catch (error: any) {
    console.error('Error rejecting reservation:', error);
    return res.status(500).json({ error: 'Lỗi server khi từ chối đặt trước' });
  }
}
