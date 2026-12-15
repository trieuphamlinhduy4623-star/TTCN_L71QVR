import { Request, Response } from 'express';
import * as loanService from '../services/loan.service';

// ============================================
// POST /api/loans/from-reservation - Lập phiếu mượn từ đặt trước
// ============================================
export async function createLoanFromReservation(req: Request, res: Response) {
  try {
    const { reservation_id, notes } = req.body;
    const librarian_id = (req as any).user.userId;
    
    if (!reservation_id) {
      return res.status(400).json({ error: 'Thiếu thông tin reservation_id' });
    }
    
    const result = await loanService.createLoanFromReservation({
      reservation_id,
      librarian_id,
      notes
    });
    
    if (result.error) {
      return res.status(400).json({ error: result.error });
    }
    
    return res.status(201).json(result);
    
  } catch (error: any) {
    console.error('Error creating loan from reservation:', error);
    return res.status(500).json({ error: 'Lỗi server khi lập phiếu mượn' });
  }
}

// ============================================
// POST /api/loans/direct - Cho mượn trực tiếp tại quầy
// ============================================
export async function createDirectLoan(req: Request, res: Response) {
  try {
    const { book_id, user_id, notes } = req.body;
    const librarian_id = (req as any).user.userId;
    
    if (!book_id || !user_id) {
      return res.status(400).json({ error: 'Thiếu thông tin book_id hoặc user_id' });
    }
    
    const result = await loanService.createDirectLoan({
      book_id,
      user_id,
      librarian_id,
      notes
    });
    
    if (result.error) {
      return res.status(400).json({ error: result.error });
    }
    
    return res.status(201).json(result);
    
  } catch (error: any) {
    console.error('Error creating direct loan:', error);
    return res.status(500).json({ error: 'Lỗi server khi cho mượn trực tiếp' });
  }
}

// ============================================
// POST /api/loans/:id/return - Trả sách
// ============================================
export async function returnBook(req: Request, res: Response) {
  try {
    const loan_id = parseInt(req.params.id);
    const librarian_id = (req as any).user.userId;
    
    if (isNaN(loan_id)) {
      return res.status(400).json({ error: 'ID phiếu mượn không hợp lệ' });
    }
    
    const result = await loanService.returnBook(loan_id, librarian_id);
    
    if (result.error) {
      return res.status(400).json({ error: result.error });
    }
    
    return res.json(result);
    
  } catch (error: any) {
    console.error('Error returning book:', error);
    return res.status(500).json({ error: 'Lỗi server khi trả sách' });
  }
}

// ============================================
// POST /api/loans/:id/renew - Gia hạn sách
// ============================================
export async function renewLoan(req: Request, res: Response) {
  try {
    const loan_id = parseInt(req.params.id);
    const user_id = (req as any).user.userId;
    
    if (isNaN(loan_id)) {
      return res.status(400).json({ error: 'ID phiếu mượn không hợp lệ' });
    }
    
    const result = await loanService.renewLoan(loan_id, user_id);
    
    if (result.error) {
      return res.status(400).json({ error: result.error });
    }
    
    return res.json(result);
    
  } catch (error: any) {
    console.error('Error renewing loan:', error);
    return res.status(500).json({ error: 'Lỗi server khi gia hạn sách' });
  }
}

// ============================================
// GET /api/loans/my - Lấy phiếu mượn của tôi
// ============================================
export async function getMyLoans(req: Request, res: Response) {
  try {
    const user_id = (req as any).user.userId;
    
    const loans = await loanService.getMyLoans(user_id);
    
    return res.json(loans);
    
  } catch (error: any) {
    console.error('Error getting my loans:', error);
    return res.status(500).json({ error: 'Lỗi server khi lấy danh sách mượn sách' });
  }
}

// ============================================
// GET /api/loans - Lấy tất cả phiếu mượn (Librarian)
// ============================================
export async function getAllLoans(req: Request, res: Response) {
  try {
    const { user_id, status, book_id } = req.query;
    
    const filters: any = {};
    if (user_id) filters.user_id = parseInt(user_id as string);
    if (status) filters.status = status as string;
    if (book_id) filters.book_id = parseInt(book_id as string);
    
    const loans = await loanService.getAllLoans(filters);
    
    return res.json(loans);
    
  } catch (error: any) {
    console.error('Error getting all loans:', error);
    return res.status(500).json({ error: 'Lỗi server khi lấy danh sách phiếu mượn' });
  }
}

// ============================================
// POST /api/loans/:id/pay-fine - Thanh toán phí phạt
// ============================================
export async function payFine(req: Request, res: Response) {
  try {
    const loan_id = parseInt(req.params.id);
    const librarian_id = (req as any).user.userId;
    
    console.log(`\n📥 Request thu phí: loan_id=${loan_id}, librarian_id=${librarian_id}`);
    
    if (isNaN(loan_id)) {
      console.log('❌ ID không hợp lệ');
      return res.status(400).json({ error: 'ID phiếu mượn không hợp lệ' });
    }
    
    const result = await loanService.payFine(loan_id, librarian_id);
    
    if (result.error) {
      console.log('❌ Lỗi từ service:', result.error);
      return res.status(400).json({ error: result.error });
    }
    
    console.log('✅ Trả response thành công:', result);
    return res.json(result);
    
  } catch (error: any) {
    console.error('❌ LỖI TRONG CONTROLLER:', error.message);
    console.error('Stack:', error.stack);
    return res.status(500).json({ error: 'Lỗi server khi thanh toán phí phạt' });
  }
}

// ============================================
// POST /api/loans/:id/report-damage - Báo cáo sách hỏng/mất
// ============================================
export async function reportDamage(req: Request, res: Response) {
  try {
    const loan_id = parseInt(req.params.id);
    const librarian_id = (req as any).user.userId;
    const { condition, damage_note } = req.body;
    
    console.log(`\n📥 [REPORT DAMAGE] Request nhận được:`);
    console.log(`   loan_id: ${loan_id}`);
    console.log(`   librarian_id: ${librarian_id}`);
    console.log(`   condition: ${condition}`);
    console.log(`   damage_note: ${damage_note}`);
    
    if (isNaN(loan_id)) {
      console.log('❌ [REPORT DAMAGE] ID không hợp lệ');
      return res.status(400).json({ error: 'ID phiếu mượn không hợp lệ' });
    }
    
    if (!condition || !['damaged', 'lost'].includes(condition)) {
      console.log('❌ [REPORT DAMAGE] Condition không hợp lệ:', condition);
      return res.status(400).json({ error: 'Condition phải là "damaged" hoặc "lost"' });
    }
    
    console.log('✅ [REPORT DAMAGE] Validation OK, gọi service...\n');
    
    const result = await loanService.reportDamagedOrLost(
      loan_id,
      librarian_id,
      condition,
      damage_note
    );
    
    if (result.error) {
      console.log('❌ [REPORT DAMAGE] Service trả về lỗi:', result.error);
      return res.status(400).json({ error: result.error });
    }
    
    console.log('✅ [REPORT DAMAGE] Thành công, trả response:', result);
    return res.json(result);
    
  } catch (error: any) {
    console.error('Error reporting damage:', error);
    return res.status(500).json({ error: 'Lỗi server khi báo cáo sách hỏng/mất' });
  }
}
