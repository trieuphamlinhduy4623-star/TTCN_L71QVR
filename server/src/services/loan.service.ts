import { pool } from '../config/database';
import { PoolClient } from 'pg';

// Interface cho loan
interface CreateLoanFromReservationInput {
  reservation_id: number;
  librarian_id: number;
  notes?: string;
}

interface CreateDirectLoanInput {
  book_id: number;
  user_id: number;
  librarian_id: number;
  notes?: string;
}

interface LoanFilters {
  user_id?: number;
  status?: string;
  book_id?: number;
}

// ============================================
// SERVICE: Tạo phiếu mượn từ đặt trước (Librarian)
// ============================================
export async function createLoanFromReservation(input: CreateLoanFromReservationInput) {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { reservation_id, librarian_id, notes } = input;
    
    console.log('🔍 Bắt đầu lập phiếu mượn từ đặt trước...');
    
    // ────────────────────────────────────────────────────
    // 1. KIỂM TRA RESERVATION
    // ────────────────────────────────────────────────────
    const resCheck = await client.query(
      `SELECT 
        r.reservation_id,
        r.book_id,
        r.user_id,
        r.status,
        r.expiry_date,
        b.title as book_title,
        u.full_name as user_name,
        c.card_id,
        c.status as card_status,
        c.expiry_date as card_expiry
       FROM book_reservations r
       JOIN books b ON r.book_id = b.book_id
       JOIN users u ON r.user_id = u.user_id
       JOIN library_cards c ON r.user_id = c.user_id
       WHERE r.reservation_id = $1
       FOR UPDATE`,
      [reservation_id]
    );
    
    if (resCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return { error: 'Không tìm thấy đặt trước này.' };
    }
    
    const reservation = resCheck.rows[0];
    
    // Kiểm tra status = 'da_duyet'
    if (reservation.status !== 'da_duyet') {
      await client.query('ROLLBACK');
      return { error: `Không thể lập phiếu mượn. Trạng thái hiện tại: ${reservation.status}` };
    }
    
    // Kiểm tra chưa quá expiry_date
    if (reservation.expiry_date && new Date(reservation.expiry_date) < new Date()) {
      await client.query('ROLLBACK');
      return { error: 'Yêu cầu đặt trước đã hết hạn nhận sách.' };
    }
    
    console.log(`✓ Đặt trước hợp lệ: ${reservation.book_title} cho ${reservation.user_name}`);
    
    // ────────────────────────────────────────────────────
    // 2. KIỂM TRA LẠI THẺ ĐỘC GIẢ
    // ────────────────────────────────────────────────────
    if (reservation.card_status !== 'active') {
      await client.query('ROLLBACK');
      return { error: 'Thẻ độc giả đã bị khóa. Không thể cho mượn.' };
    }
    
    if (new Date(reservation.card_expiry) < new Date()) {
      await client.query('ROLLBACK');
      return { error: 'Thẻ độc giả đã hết hạn.' };
    }
    
    // ────────────────────────────────────────────────────
    // 3. LẤY CẤU HÌNH HỆ THỐNG
    // ────────────────────────────────────────────────────
    const settingsResult = await client.query(
      `SELECT key, value FROM system_settings 
       WHERE key IN ('loan_period_days', 'max_loan_days', 'max_renewals')`
    );
    
    const settings: any = {};
    settingsResult.rows.forEach(row => {
      settings[row.key] = row.value;
    });
    
    const loanPeriodDays = parseInt(settings.loan_period_days || settings.max_loan_days || '14');
    const maxRenewals = parseInt(settings.max_renewals || '2');
    
    // Tính due_date
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + loanPeriodDays);
    
    console.log(`✓ Thời gian mượn: ${loanPeriodDays} ngày (hạn trả: ${dueDate.toLocaleDateString('vi-VN')})`);
    
    // ────────────────────────────────────────────────────
    // 4. TẠO PHIẾU MƯỢN
    // ────────────────────────────────────────────────────
    const loanResult = await client.query(
      `INSERT INTO book_loans (
        book_id,
        user_id,
        reservation_id,
        loan_date,
        due_date,
        renewed_count,
        max_renewals,
        status,
        notes,
        created_by
      )
      VALUES ($1, $2, $3, NOW(), $4, 0, $5, 'dang_muon', $6, $7)
      RETURNING *`,
      [
        reservation.book_id,
        reservation.user_id,
        reservation_id,
        dueDate,
        maxRenewals,
        notes || null,
        librarian_id
      ]
    );
    
    const loan = loanResult.rows[0];
    console.log(`✓ Tạo phiếu mượn #${loan.loan_id} thành công`);
    
    // ────────────────────────────────────────────────────
    // 5. CẬP NHẬT RESERVATION → 'da_muon'
    // ────────────────────────────────────────────────────
    await client.query(
      `UPDATE book_reservations 
       SET status = 'da_muon', updated_at = NOW()
       WHERE reservation_id = $1`,
      [reservation_id]
    );
    
    console.log(`✓ Cập nhật đặt trước → 'da_muon'`);
    
    // LƯU Ý: KHÔNG thay đổi available_quantity
    // (Đã giảm khi đặt trước, chỉ trả lại khi trả sách)
    
    await client.query('COMMIT');
    
    console.log('✅ LẬP PHIẾU MƯỢN THÀNH CÔNG');
    
    return {
      success: true,
      loan,
      message: `Lập phiếu mượn thành công cho ${reservation.user_name}. Hạn trả: ${dueDate.toLocaleDateString('vi-VN')}`
    };
    
  } catch (error: any) {
    await client.query('ROLLBACK');
    console.error('❌ Lỗi lập phiếu mượn:', error.message);
    throw error;
  } finally {
    client.release();
  }
}

// ============================================
// SERVICE: Cho mượn trực tiếp tại quầy (Librarian)
// ============================================
export async function createDirectLoan(input: CreateDirectLoanInput) {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { book_id, user_id, librarian_id, notes } = input;
    
    console.log('🔍 Bắt đầu cho mượn trực tiếp...');
    
    // ────────────────────────────────────────────────────
    // 1. KIỂM TRA THẺ ĐỘC GIẢ
    // ────────────────────────────────────────────────────
    const cardCheck = await client.query(
      `SELECT card_id, status, expiry_date, max_books
       FROM library_cards
       WHERE user_id = $1`,
      [user_id]
    );
    
    if (cardCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return { error: 'Độc giả chưa có thẻ.' };
    }
    
    const card = cardCheck.rows[0];
    
    if (card.status !== 'active') {
      await client.query('ROLLBACK');
      return { error: 'Thẻ độc giả đã bị khóa.' };
    }
    
    if (new Date(card.expiry_date) < new Date()) {
      await client.query('ROLLBACK');
      return { error: 'Thẻ độc giả đã hết hạn.' };
    }
    
    console.log('✓ Thẻ độc giả hợp lệ');
    
    // ────────────────────────────────────────────────────
    // 2. KIỂM TRA SỐ SÁCH ĐANG MƯỢN
    // ────────────────────────────────────────────────────
    const currentLoansResult = await client.query(
      `SELECT COUNT(*) as count 
       FROM book_loans 
       WHERE user_id = $1 AND return_date IS NULL`,
      [user_id]
    );
    
    const currentLoans = parseInt(currentLoansResult.rows[0].count);
    
    if (currentLoans >= card.max_books) {
      await client.query('ROLLBACK');
      return { error: `Độc giả đã mượn ${currentLoans}/${card.max_books} sách. Không thể mượn thêm.` };
    }
    
    console.log(`✓ Số sách hiện tại: ${currentLoans}/${card.max_books}`);
    
    // ────────────────────────────────────────────────────
    // 3. KIỂM TRA NỢ PHẠT VÀ SÁCH QUÁ HẠN
    // ────────────────────────────────────────────────────
    const fineCheck = await client.query(
      `SELECT SUM(fine_amount) as total_fine
       FROM book_loans
       WHERE user_id = $1 AND fine_amount > 0 AND fine_paid = FALSE`,
      [user_id]
    );
    
    const totalFine = parseFloat(fineCheck.rows[0].total_fine || 0);
    
    if (totalFine > 0) {
      await client.query('ROLLBACK');
      return { error: `Độc giả còn nợ phí phạt ${totalFine.toLocaleString('vi-VN')} VNĐ. Vui lòng thanh toán trước.` };
    }
    
    const overdueCheck = await client.query(
      `SELECT COUNT(*) as count
       FROM book_loans
       WHERE user_id = $1 AND status = 'qua_han' AND return_date IS NULL`,
      [user_id]
    );
    
    const overdueBooks = parseInt(overdueCheck.rows[0].count);
    
    if (overdueBooks > 0) {
      await client.query('ROLLBACK');
      return { error: `Độc giả có ${overdueBooks} sách quá hạn chưa trả.` };
    }
    
    console.log('✓ Không có nợ phạt hoặc sách quá hạn');
    
    // ────────────────────────────────────────────────────
    // 4. KIỂM TRA VÀ GIẢM TỒN KHO (FOR UPDATE)
    // ────────────────────────────────────────────────────
    const bookCheck = await client.query(
      `SELECT book_id, title, available_quantity
       FROM books
       WHERE book_id = $1
       FOR UPDATE`,
      [book_id]
    );
    
    if (bookCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return { error: 'Không tìm thấy sách này.' };
    }
    
    const book = bookCheck.rows[0];
    
    if (book.available_quantity <= 0) {
      await client.query('ROLLBACK');
      return { error: `Sách "${book.title}" đã hết.` };
    }
    
    // Giảm available_quantity
    await client.query(
      `UPDATE books 
       SET available_quantity = available_quantity - 1,
           updated_at = NOW()
       WHERE book_id = $1`,
      [book_id]
    );
    
    console.log(`✓ Giảm tồn kho: ${book.available_quantity} → ${book.available_quantity - 1}`);
    
    // ────────────────────────────────────────────────────
    // 5. LẤY CẤU HÌNH VÀ TẠO PHIẾU MƯỢN
    // ────────────────────────────────────────────────────
    const settingsResult = await client.query(
      `SELECT key, value FROM system_settings 
       WHERE key IN ('loan_period_days', 'max_loan_days', 'max_renewals')`
    );
    
    const settings: any = {};
    settingsResult.rows.forEach(row => {
      settings[row.key] = row.value;
    });
    
    const loanPeriodDays = parseInt(settings.loan_period_days || settings.max_loan_days || '14');
    const maxRenewals = parseInt(settings.max_renewals || '2');
    
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + loanPeriodDays);
    
    const loanResult = await client.query(
      `INSERT INTO book_loans (
        book_id,
        user_id,
        reservation_id,
        loan_date,
        due_date,
        renewed_count,
        max_renewals,
        status,
        notes,
        created_by
      )
      VALUES ($1, $2, NULL, NOW(), $3, 0, $4, 'dang_muon', $5, $6)
      RETURNING *`,
      [book_id, user_id, dueDate, maxRenewals, notes || null, librarian_id]
    );
    
    const loan = loanResult.rows[0];
    
    await client.query('COMMIT');
    
    console.log('✅ CHO MƯỢN TRỰC TIẾP THÀNH CÔNG');
    
    return {
      success: true,
      loan,
      message: `Cho mượn sách "${book.title}" thành công. Hạn trả: ${dueDate.toLocaleDateString('vi-VN')}`
    };
    
  } catch (error: any) {
    await client.query('ROLLBACK');
    console.error('❌ Lỗi cho mượn trực tiếp:', error.message);
    throw error;
  } finally {
    client.release();
  }
}

// ============================================
// SERVICE: Trả sách (Librarian)
// ============================================
export async function returnBook(loan_id: number, librarian_id: number) {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    console.log('🔍 Bắt đầu xử lý trả sách...');
    
    // ────────────────────────────────────────────────────
    // 1. LẤY THÔNG TIN PHIẾU MƯỢN
    // ────────────────────────────────────────────────────
    const loanCheck = await client.query(
      `SELECT l.*, b.title as book_title
       FROM book_loans l
       JOIN books b ON l.book_id = b.book_id
       WHERE l.loan_id = $1 AND l.return_date IS NULL
       FOR UPDATE`,
      [loan_id]
    );
    
    if (loanCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return { error: 'Không tìm thấy phiếu mượn hoặc sách đã được trả.' };
    }
    
    const loan = loanCheck.rows[0];
    
    // Kiểm tra nếu sách đã báo hỏng/mất thì không cho trả
    if (loan.status === 'sach_hong' || loan.status === 'sach_mat') {
      await client.query('ROLLBACK');
      return { 
        error: loan.status === 'sach_hong' 
          ? 'Sách đã được báo cáo HỎNG. Vui lòng thu phí phạt và đóng phiếu mượn này.'
          : 'Sách đã được báo cáo MẤT. Vui lòng thu phí bồi thường và đóng phiếu mượn này.'
      };
    }
    
    console.log(`✓ Tìm thấy phiếu mượn #${loan_id}: ${loan.book_title}`);
    
    // ────────────────────────────────────────────────────
    // 2. TÍNH PHÍ PHẠT (NẾU QUÁ HẠN)
    // ────────────────────────────────────────────────────
    const returnDate = new Date();
    const dueDate = new Date(loan.due_date);
    
    let fineAmount = 0;
    let overdueDays = 0;
    
    if (returnDate > dueDate) {
      overdueDays = Math.ceil((returnDate.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));
      
      // Lấy mức phạt từ settings
      const fineResult = await client.query(
        `SELECT value FROM system_settings WHERE key = 'fine_per_day'`
      );
      const finePerDay = parseFloat(fineResult.rows[0]?.value || '5000');
      
      fineAmount = overdueDays * finePerDay;
      
      console.log(`⚠️ Trả trễ ${overdueDays} ngày → Phạt ${fineAmount.toLocaleString('vi-VN')} VNĐ`);
    } else {
      console.log('✓ Trả đúng hạn, không phạt');
    }
    
    // ────────────────────────────────────────────────────
    // 3. CẬP NHẬT PHIẾU MƯỢN
    // ────────────────────────────────────────────────────
    await client.query(
      `UPDATE book_loans 
       SET return_date = NOW(),
           status = 'da_tra',
           fine_amount = $1,
           updated_at = NOW()
       WHERE loan_id = $2`,
      [fineAmount, loan_id]
    );
    
    console.log('✓ Cập nhật phiếu mượn → "da_tra"');
    
    // ────────────────────────────────────────────────────
    // 4. TRẢ SÁCH VÀO KHO (TĂNG AVAILABLE_QUANTITY)
    // ────────────────────────────────────────────────────
    await client.query(
      `UPDATE books 
       SET available_quantity = available_quantity + 1,
           updated_at = NOW()
       WHERE book_id = $1`,
      [loan.book_id]
    );
    
    console.log('✓ Trả sách vào kho: available_quantity + 1');
    
    await client.query('COMMIT');
    
    console.log('✅ TRẢ SÁCH THÀNH CÔNG');
    
    return {
      success: true,
      overdue_days: overdueDays,
      fine_amount: fineAmount,
      message: overdueDays > 0 
        ? `Trả sách thành công. Phí phạt: ${fineAmount.toLocaleString('vi-VN')} VNĐ (${overdueDays} ngày)`
        : 'Trả sách thành công.'
    };
    
  } catch (error: any) {
    await client.query('ROLLBACK');
    console.error('❌ Lỗi trả sách:', error.message);
    throw error;
  } finally {
    client.release();
  }
}

// ============================================
// SERVICE: Gia hạn sách (Reader/Librarian)
// ============================================
export async function renewLoan(loan_id: number, user_id: number) {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    console.log('🔍 Bắt đầu gia hạn sách...');
    
    // ────────────────────────────────────────────────────
    // 1. KIỂM TRA PHIẾU MƯỢN
    // ────────────────────────────────────────────────────
    const loanCheck = await client.query(
      `SELECT l.*, b.title as book_title, b.book_id
       FROM book_loans l
       JOIN books b ON l.book_id = b.book_id
       WHERE l.loan_id = $1 AND l.user_id = $2 AND l.return_date IS NULL
       FOR UPDATE`,
      [loan_id, user_id]
    );
    
    if (loanCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return { error: 'Không tìm thấy phiếu mượn hoặc sách đã trả.' };
    }
    
    const loan = loanCheck.rows[0];
    
    console.log(`✓ Tìm thấy phiếu mượn: ${loan.book_title}`);
    
    // ────────────────────────────────────────────────────
    // 2. KIỂM TRA CÁC ĐIỀU KIỆN GIA HẠN
    // ────────────────────────────────────────────────────
    
    // QT6.1: Chưa quá hạn
    const now = new Date();
    const dueDate = new Date(loan.due_date);
    
    if (now > dueDate) {
      await client.query('ROLLBACK');
      return { error: 'Không thể gia hạn sách đã quá hạn. Vui lòng trả sách.' };
    }
    
    // QT6.2: Chưa vượt số lần gia hạn tối đa
    if (loan.renewed_count >= loan.max_renewals) {
      await client.query('ROLLBACK');
      return { error: `Đã đạt số lần gia hạn tối đa (${loan.max_renewals} lần).` };
    }
    
    // QT6.3: Không có người khác đang đặt sách này
    const reservationCheck = await client.query(
      `SELECT COUNT(*) as count 
       FROM book_reservations 
       WHERE book_id = $1 AND status IN ('cho_duyet', 'da_duyet')`,
      [loan.book_id]
    );
    
    const hasReservation = parseInt(reservationCheck.rows[0].count) > 0;
    
    if (hasReservation) {
      await client.query('ROLLBACK');
      return { error: 'Không thể gia hạn vì có người khác đang đặt trước sách này.' };
    }
    
    console.log('✓ Đủ điều kiện gia hạn');
    
    // ────────────────────────────────────────────────────
    // 3. TÍNH HẠN TRẢ MỚI
    // ────────────────────────────────────────────────────
    const settingsResult = await client.query(
      `SELECT value FROM system_settings WHERE key IN ('loan_period_days', 'max_loan_days') LIMIT 1`
    );
    const loanPeriodDays = parseInt(settingsResult.rows[0]?.value || '14');
    
    const newDueDate = new Date(loan.due_date);
    newDueDate.setDate(newDueDate.getDate() + loanPeriodDays);
    
    console.log(`✓ Hạn trả mới: ${newDueDate.toLocaleDateString('vi-VN')} (cộng thêm ${loanPeriodDays} ngày)`);
    
    // ────────────────────────────────────────────────────
    // 4. CẬP NHẬT PHIẾU MƯỢN
    // ────────────────────────────────────────────────────
    await client.query(
      `UPDATE book_loans 
       SET due_date = $1,
           renewed_count = renewed_count + 1,
           updated_at = NOW()
       WHERE loan_id = $2`,
      [newDueDate, loan_id]
    );
    
    await client.query('COMMIT');
    
    console.log('✅ GIA HẠN THÀNH CÔNG');
    
    return {
      success: true,
      new_due_date: newDueDate,
      renewed_count: loan.renewed_count + 1,
      max_renewals: loan.max_renewals,
      message: `Gia hạn thành công. Hạn trả mới: ${newDueDate.toLocaleDateString('vi-VN')}. Đã gia hạn ${loan.renewed_count + 1}/${loan.max_renewals} lần.`
    };
    
  } catch (error: any) {
    await client.query('ROLLBACK');
    console.error('❌ Lỗi gia hạn:', error.message);
    throw error;
  } finally {
    client.release();
  }
}

// ============================================
// SERVICE: Lấy danh sách mượn của tôi (Reader)
// ============================================
export async function getMyLoans(user_id: number) {
  try {
    console.log(`📖 Fetching loans for user_id: ${user_id}`);
    
    const result = await pool.query(
      `SELECT 
        l.loan_id,
        l.book_id,
        b.title,
        b.isbn,
        b.cover_image,
        l.loan_date,
        l.due_date,
        l.return_date,
        l.renewed_count,
        l.max_renewals,
        l.status,
        l.fine_amount,
        l.fine_paid,
        l.notes,
        c.name as category_name,
        COALESCE(
          json_agg(
            json_build_object('author_id', a.author_id, 'name', a.name)
          ) FILTER (WHERE a.author_id IS NOT NULL),
          '[]'
        ) as authors
      FROM book_loans l
      JOIN books b ON l.book_id = b.book_id
      LEFT JOIN categories c ON b.category_id = c.category_id
      LEFT JOIN book_authors ba ON b.book_id = ba.book_id
      LEFT JOIN authors a ON ba.author_id = a.author_id
      WHERE l.user_id = $1
      GROUP BY l.loan_id, b.book_id, b.title, b.isbn, b.cover_image, 
               c.name, l.loan_date, l.due_date, l.return_date,
               l.renewed_count, l.max_renewals, l.status, l.fine_amount, 
               l.fine_paid, l.notes
      ORDER BY l.loan_date DESC`,
      [user_id]
    );
    
    console.log(`✓ Found ${result.rows.length} loans`);
    return result.rows;
  } catch (error: any) {
    console.error('❌ Error in getMyLoans:', error.message);
    console.error('Stack:', error.stack);
    throw error;
  }
}

// ============================================
// SERVICE: Lấy tất cả phiếu mượn (Librarian)
// ============================================
export async function getAllLoans(filters: LoanFilters = {}) {
  let query = `
    SELECT 
      l.loan_id,
      l.book_id,
      b.title,
      b.isbn,
      l.user_id,
      u.full_name,
      u.email,
      u.phone,
      l.reservation_id,
      l.loan_date,
      l.due_date,
      l.return_date,
      l.renewed_count,
      l.max_renewals,
      l.status,
      l.fine_amount,
      l.fine_paid,
      l.notes,
      l.created_by,
      lib.full_name as librarian_name,
      COALESCE(
        json_agg(
          json_build_object('author_id', a.author_id, 'name', a.name)
        ) FILTER (WHERE a.author_id IS NOT NULL),
        '[]'
      ) as authors
    FROM book_loans l
    JOIN books b ON l.book_id = b.book_id
    JOIN users u ON l.user_id = u.user_id
    LEFT JOIN users lib ON l.created_by = lib.user_id
    LEFT JOIN book_authors ba ON b.book_id = ba.book_id
    LEFT JOIN authors a ON ba.author_id = a.author_id
  `;
  
  const conditions: string[] = [];
  const params: any[] = [];
  let paramIndex = 1;
  
  if (filters.user_id) {
    conditions.push(`l.user_id = $${paramIndex++}`);
    params.push(filters.user_id);
  }
  
  if (filters.status) {
    conditions.push(`l.status = $${paramIndex++}`);
    params.push(filters.status);
  }
  
  if (filters.book_id) {
    conditions.push(`l.book_id = $${paramIndex++}`);
    params.push(filters.book_id);
  }
  
  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }
  
  query += `
    GROUP BY l.loan_id, b.book_id, b.title, b.isbn,
             u.user_id, u.full_name, u.email, u.phone,
             l.reservation_id, l.loan_date, l.due_date, l.return_date,
             l.renewed_count, l.max_renewals, l.status, l.fine_amount,
             l.fine_paid, l.notes, l.created_by, lib.full_name
    ORDER BY l.loan_date DESC
  `;
  
  const result = await pool.query(query, params);
  return result.rows;
}

// ============================================
// SERVICE: Thanh toán phí phạt (Librarian)
// ============================================
export async function payFine(loan_id: number, librarian_id: number) {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    console.log(`💰 Bắt đầu thu phí phạt cho phiếu mượn #${loan_id}`);
    
    // Lấy thông tin phiếu mượn
    const loanCheck = await client.query(
      `SELECT loan_id, fine_amount, status, return_date FROM book_loans WHERE loan_id = $1`,
      [loan_id]
    );
    
    if (loanCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      console.log(`❌ Không tìm thấy phiếu mượn #${loan_id}`);
      return { error: 'Không tìm thấy phiếu mượn.' };
    }
    
    const loan = loanCheck.rows[0];
    console.log(`✓ Tìm thấy phiếu: loan_id=${loan.loan_id}, fine_amount=${loan.fine_amount}, status=${loan.status}`);
    
    if (loan.fine_amount <= 0) {
      await client.query('ROLLBACK');
      console.log(`❌ Phiếu mượn không có phí phạt`);
      return { error: 'Phiếu mượn này không có phí phạt.' };
    }
    
    // SAU KHI THU PHÍ PHẠT → TỰ ĐỘNG ĐÓNG PHIẾU (CHUYỂN SANG "ĐÃ TRẢ")
    console.log(`💵 Thu phí ${loan.fine_amount} VNĐ và đóng phiếu...`);
    
    const updateResult = await client.query(
      `UPDATE book_loans 
       SET fine_paid = TRUE, 
           return_date = COALESCE(return_date, NOW()),
           status = 'da_tra',
           updated_at = NOW()
       WHERE loan_id = $1
       RETURNING loan_id, fine_amount, status`,
      [loan_id]
    );
    
    console.log(`✓ Cập nhật thành công:`, updateResult.rows[0]);
    
    await client.query('COMMIT');
    
    console.log(`✅ THU PHÍ THÀNH CÔNG`);
    
    return {
      success: true,
      message: `Đã thu phí phạt ${loan.fine_amount.toLocaleString('vi-VN')} VNĐ. Phiếu mượn đã được đóng.`
    };
    
  } catch (error: any) {
    await client.query('ROLLBACK');
    console.error('❌ LỖI THU PHÍ:', error.message);
    console.error('Stack:', error.stack);
    throw error;
  } finally {
    client.release();
  }
}

// ============================================
// SERVICE: Báo cáo sách hỏng/mất (Librarian)
// ============================================
export async function reportDamagedOrLost(
  loan_id: number, 
  librarian_id: number,
  condition: 'damaged' | 'lost',
  damage_note?: string
) {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    console.log(`\n🔍 Báo cáo sách ${condition === 'damaged' ? 'hỏng' : 'mất'}...`);
    console.log(`Loan ID: ${loan_id}, Condition: ${condition}`);
    
    // ────────────────────────────────────────────────────
    // 1. LẤY THÔNG TIN PHIẾU MƯỢN VÀ SÁCH
    // ────────────────────────────────────────────────────
    const loanCheck = await client.query(
      `SELECT l.*, b.title, b.book_id
       FROM book_loans l
       JOIN books b ON l.book_id = b.book_id
       WHERE l.loan_id = $1 AND l.return_date IS NULL
       FOR UPDATE`,
      [loan_id]
    );
    
    if (loanCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      console.log('❌ Không tìm thấy phiếu mượn');
      return { error: 'Không tìm thấy phiếu mượn hoặc sách đã được trả.' };
    }
    
    const loan = loanCheck.rows[0];
    console.log(`✓ Tìm thấy phiếu mượn #${loan_id}: ${loan.title}`);
    
    // ────────────────────────────────────────────────────
    // 2. TÍNH PHÍ ĐỐN GIẢN
    // ────────────────────────────────────────────────────
    const bookPrice = 100000; // 100,000 VNĐ
    let damageFine = 0;
    let overdueFine = 0;
    let overdueDays = 0;
    
    // Phí sách hỏng/mất
    if (condition === 'damaged') {
      damageFine = 50000; // 50% = 50,000 VNĐ
    } else {
      damageFine = 100000; // 100% = 100,000 VNĐ
    }
    
    console.log(`💰 Phí ${condition === 'damaged' ? 'hỏng' : 'mất'}: ${damageFine.toLocaleString('vi-VN')} VNĐ`);
    
    // Phí quá hạn (nếu có)
    try {
      const dueDate = new Date(loan.due_date);
      const now = new Date();
      
      if (now > dueDate) {
        overdueDays = Math.ceil((now.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));
        overdueFine = overdueDays * 5000; // 5,000 VNĐ/ngày
        console.log(`⚠️ Sách quá hạn ${overdueDays} ngày → Phạt: ${overdueFine.toLocaleString('vi-VN')} VNĐ`);
      }
    } catch (err) {
      console.log('⚠️ Không tính được phí quá hạn, bỏ qua');
    }
    
    const totalFine = damageFine + overdueFine;
    console.log(`💰 TỔNG PHÍ: ${totalFine.toLocaleString('vi-VN')} VNĐ`);
    
    // ────────────────────────────────────────────────────
    // 3. CẬP NHẬT PHIẾU MƯỢN
    // ────────────────────────────────────────────────────
    const newStatus = condition === 'damaged' ? 'sach_hong' : 'sach_mat';
    
    let noteText = `[${condition === 'damaged' ? 'SÁCH HỎNG' : 'SÁCH MẤT'}] `;
    noteText += `Phí ${condition === 'damaged' ? 'hỏng' : 'mất'}: ${damageFine.toLocaleString('vi-VN')} VNĐ`;
    
    if (overdueDays > 0) {
      noteText += ` + Phí quá hạn ${overdueDays} ngày: ${overdueFine.toLocaleString('vi-VN')} VNĐ`;
    }
    
    noteText += `. Tổng: ${totalFine.toLocaleString('vi-VN')} VNĐ. ${damage_note || ''}`;
    
    console.log('🔄 Đang cập nhật phiếu mượn...');
    
    await client.query(
      `UPDATE book_loans 
       SET status = $1,
           fine_amount = $2,
           notes = COALESCE(notes || E'\n', '') || $3,
           updated_at = NOW()
       WHERE loan_id = $4`,
      [newStatus, totalFine, noteText, loan_id]
    );
    
    console.log(`✓ Cập nhật phiếu mượn → "${newStatus}"`);
    
    // ────────────────────────────────────────────────────
    // 4. XỬ LÝ TỒN KHO
    // ────────────────────────────────────────────────────
    if (condition === 'lost') {
      console.log('🔄 Giảm tổng số sách...');
      await client.query(
        `UPDATE books 
         SET quantity = GREATEST(quantity - 1, 0)
         WHERE book_id = $1`,
        [loan.book_id]
      );
      console.log('✓ Đã giảm quantity');
    } else {
      console.log('🔄 Trả sách vào kho (sách hỏng)...');
      await client.query(
        `UPDATE books 
         SET available_quantity = available_quantity + 1
         WHERE book_id = $1`,
        [loan.book_id]
      );
      console.log('✓ Đã tăng available_quantity');
    }
    
    await client.query('COMMIT');
    
    console.log('✅ BÁO CÁO THÀNH CÔNG!\n');
    
    const message = overdueDays > 0
      ? `Đã báo cáo sách ${condition === 'damaged' ? 'hỏng' : 'mất'}. Tổng phạt: ${totalFine.toLocaleString('vi-VN')} VNĐ (Phí ${condition === 'damaged' ? 'hỏng' : 'mất'}: ${damageFine.toLocaleString('vi-VN')} + Quá hạn ${overdueDays} ngày: ${overdueFine.toLocaleString('vi-VN')}).`
      : `Đã báo cáo sách ${condition === 'damaged' ? 'hỏng' : 'mất'}. Phạt ${damageFine.toLocaleString('vi-VN')} VNĐ.`;
    
    return {
      success: true,
      condition,
      fine_amount: totalFine,
      overdue_days: overdueDays,
      damage_fine: damageFine,
      overdue_fine: overdueFine,
      message: message
    };
    
  } catch (error: any) {
    await client.query('ROLLBACK');
    console.error('\n❌ LỖI BÁO CÁO SÁCH HỎNG/MẤT:');
    console.error('Loan ID:', loan_id);
    console.error('Condition:', condition);
    console.error('Error message:', error.message);
    console.error('Error stack:', error.stack);
    console.error('');
    throw error;
  } finally {
    client.release();
  }
}
