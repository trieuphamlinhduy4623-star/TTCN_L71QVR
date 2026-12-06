import { pool } from '../config/database';
import { PoolClient } from 'pg';

// Interface cho reservation
interface CreateReservationInput {
  book_id: number;
  user_id: number;
  notes?: string;
}

interface ReservationFilters {
  user_id?: number;
  status?: string;
  book_id?: number;
}

// ============================================
// SERVICE: Tạo đặt trước sách (Reader)
// ============================================
export async function createReservation(input: CreateReservationInput) {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { book_id, user_id, notes } = input;
    
    console.log(`📖 Creating reservation - user_id: ${user_id}, book_id: ${book_id}`);
    
    // QT1: Kiểm tra thẻ độc giả (active, chưa hết hạn)
    const cardCheck = await client.query(
      `SELECT card_id, status, expiry_date, max_books
       FROM library_cards
       WHERE user_id = $1`,
      [user_id]
    );
    
    console.log(`🔍 Card check result:`, cardCheck.rows);
    
    if (cardCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return { error: 'Bạn chưa có thẻ độc giả. Vui lòng đăng ký thẻ trước.' };
    }
    
    const card = cardCheck.rows[0];
    
    if (card.status !== 'active') {
      await client.query('ROLLBACK');
      return { error: `Thẻ độc giả của bạn đang bị ${card.status === 'suspended' ? 'tạm khóa' : 'không hoạt động'}.` };
    }
    
    if (new Date(card.expiry_date) < new Date()) {
      await client.query('ROLLBACK');
      return { error: 'Thẻ độc giả của bạn đã hết hạn. Vui lòng gia hạn thẻ.' };
    }
    
    // QT9: Kiểm tra không có phạt chưa thanh toán, không có sách quá hạn
    const fineCheck = await client.query(
      `SELECT COUNT(*) as unpaid_fines
       FROM book_loans
       WHERE user_id = $1 
         AND fine_amount > 0 
         AND fine_paid = FALSE`,
      [user_id]
    );
    
    if (parseInt(fineCheck.rows[0].unpaid_fines) > 0) {
      await client.query('ROLLBACK');
      return { error: 'Bạn còn tiền phạt chưa thanh toán. Vui lòng thanh toán trước khi đặt sách.' };
    }
    
    const overdueCheck = await client.query(
      `SELECT COUNT(*) as overdue_books
       FROM book_loans
       WHERE user_id = $1 
         AND status = 'qua_han' 
         AND return_date IS NULL`,
      [user_id]
    );
    
    if (parseInt(overdueCheck.rows[0].overdue_books) > 0) {
      await client.query('ROLLBACK');
      return { error: 'Bạn còn sách quá hạn chưa trả. Vui lòng trả sách trước khi đặt mới.' };
    }
    
    // QT2: Kiểm tra số sách đang mượn/đặt trước < max_books
    const currentLoansCount = await client.query(
      `SELECT COUNT(*) as total
       FROM (
         SELECT loan_id FROM book_loans 
         WHERE user_id = $1 AND return_date IS NULL
         UNION ALL
         SELECT reservation_id FROM book_reservations 
         WHERE user_id = $1 AND status IN ('cho_duyet', 'da_duyet')
       ) AS combined`,
      [user_id]
    );
    
    const totalBooks = parseInt(currentLoansCount.rows[0].total);
    
    if (totalBooks >= card.max_books) {
      await client.query('ROLLBACK');
      return { error: `Bạn đã đạt giới hạn ${card.max_books} sách. Vui lòng trả sách hoặc hủy đặt trước để tiếp tục.` };
    }
    
    // Kiểm tra không đặt trùng sách đang mượn hoặc đã đặt
    const duplicateCheck = await client.query(
      `SELECT 'loan' as type FROM book_loans 
       WHERE user_id = $1 AND book_id = $2 AND return_date IS NULL
       UNION ALL
       SELECT 'reservation' as type FROM book_reservations 
       WHERE user_id = $1 AND book_id = $2 AND status IN ('cho_duyet', 'da_duyet')`,
      [user_id, book_id]
    );
    
    if (duplicateCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      const type = duplicateCheck.rows[0].type;
      return { error: type === 'loan' 
        ? 'Bạn đang mượn sách này rồi.' 
        : 'Bạn đã đặt trước sách này rồi.' 
      };
    }
    
    // QT3: Kiểm tra số lượng sách khả dụng (FOR UPDATE để lock)
    const bookCheck = await client.query(
      `SELECT book_id, title, available_quantity, quantity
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
      return { error: 'Sách này hiện đã hết. Vui lòng thử lại sau.' };
    }
    
    // Tạo reservation
    const reservation = await client.query(
      `INSERT INTO book_reservations 
       (book_id, user_id, status, reservation_date, notes)
       VALUES ($1, $2, 'cho_duyet', CURRENT_TIMESTAMP, $3)
       RETURNING *`,
      [book_id, user_id, notes || null]
    );
    
    // Giảm available_quantity ngay lập tức (lock stock)
    await client.query(
      `UPDATE books 
       SET available_quantity = available_quantity - 1,
           updated_at = CURRENT_TIMESTAMP
       WHERE book_id = $1`,
      [book_id]
    );
    
    await client.query('COMMIT');
    
    return {
      success: true,
      reservation: reservation.rows[0],
      message: 'Đặt trước sách thành công! Vui lòng chờ thủ thư duyệt.'
    };
    
  } catch (error: any) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

// ============================================
// SERVICE: Lấy danh sách đặt trước của độc giả
// ============================================
export async function getMyReservations(user_id: number) {
  const result = await pool.query(
    `SELECT 
      r.reservation_id,
      r.book_id,
      b.title,
      b.isbn,
      b.cover_image,
      r.status,
      r.reservation_date,
      r.approved_date,
      r.expiry_date,
      r.rejected_date,
      r.rejection_reason,
      r.notes,
      c.name as category_name,
      COALESCE(
        json_agg(
          json_build_object('author_id', a.author_id, 'name', a.name)
        ) FILTER (WHERE a.author_id IS NOT NULL),
        '[]'
      ) as authors
    FROM book_reservations r
    JOIN books b ON r.book_id = b.book_id
    LEFT JOIN categories c ON b.category_id = c.category_id
    LEFT JOIN book_authors ba ON b.book_id = ba.book_id
    LEFT JOIN authors a ON ba.author_id = a.author_id
    WHERE r.user_id = $1
    GROUP BY r.reservation_id, b.book_id, b.title, b.isbn, b.cover_image, 
             c.name, r.status, r.reservation_date, r.approved_date, 
             r.expiry_date, r.rejected_date, r.rejection_reason, r.notes
    ORDER BY r.reservation_date DESC`,
    [user_id]
  );
  
  return result.rows;
}

// ============================================
// SERVICE: Hủy đặt trước (Reader)
// ============================================
export async function cancelReservation(reservation_id: number, user_id: number) {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    // Kiểm tra reservation có tồn tại và thuộc về user này không
    const resCheck = await client.query(
      `SELECT r.*, b.title
       FROM book_reservations r
       JOIN books b ON r.book_id = b.book_id
       WHERE r.reservation_id = $1 AND r.user_id = $2
       FOR UPDATE`,
      [reservation_id, user_id]
    );
    
    if (resCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return { error: 'Không tìm thấy đặt trước này.' };
    }
    
    const reservation = resCheck.rows[0];
    
    // Chỉ được hủy khi status = 'cho_duyet' hoặc 'da_duyet'
    if (!['cho_duyet', 'da_duyet'].includes(reservation.status)) {
      await client.query('ROLLBACK');
      return { error: 'Không thể hủy đặt trước này. Trạng thái không phù hợp.' };
    }
    
    // Cập nhật status = 'da_huy'
    await client.query(
      `UPDATE book_reservations
       SET status = 'da_huy', updated_at = CURRENT_TIMESTAMP
       WHERE reservation_id = $1`,
      [reservation_id]
    );
    
    // Tăng available_quantity lại
    await client.query(
      `UPDATE books
       SET available_quantity = available_quantity + 1,
           updated_at = CURRENT_TIMESTAMP
       WHERE book_id = $1`,
      [reservation.book_id]
    );
    
    await client.query('COMMIT');
    
    return {
      success: true,
      message: `Đã hủy đặt trước sách "${reservation.title}".`
    };
    
  } catch (error: any) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

// ============================================
// SERVICE: Lấy tất cả đặt trước (Librarian)
// ============================================
export async function getAllReservations(filters: ReservationFilters = {}) {
  let query = `
    SELECT 
      r.reservation_id,
      r.book_id,
      b.title,
      b.isbn,
      r.user_id,
      u.full_name,
      u.email,
      u.phone,
      r.status,
      r.reservation_date,
      r.approved_date,
      r.approved_by,
      r.expiry_date,
      r.rejected_date,
      r.rejected_by,
      r.rejection_reason,
      r.notes,
      COALESCE(
        json_agg(
          json_build_object('author_id', a.author_id, 'name', a.name)
        ) FILTER (WHERE a.author_id IS NOT NULL),
        '[]'
      ) as authors
    FROM book_reservations r
    JOIN books b ON r.book_id = b.book_id
    JOIN users u ON r.user_id = u.user_id
    LEFT JOIN book_authors ba ON b.book_id = ba.book_id
    LEFT JOIN authors a ON ba.author_id = a.author_id
  `;
  
  const conditions: string[] = [];
  const params: any[] = [];
  let paramIndex = 1;
  
  if (filters.user_id) {
    conditions.push(`r.user_id = $${paramIndex++}`);
    params.push(filters.user_id);
  }
  
  if (filters.status) {
    conditions.push(`r.status = $${paramIndex++}`);
    params.push(filters.status);
  }
  
  if (filters.book_id) {
    conditions.push(`r.book_id = $${paramIndex++}`);
    params.push(filters.book_id);
  }
  
  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }
  
  query += `
    GROUP BY r.reservation_id, b.book_id, b.title, b.isbn,
             u.user_id, u.full_name, u.email, u.phone,
             r.status, r.reservation_date, r.approved_date, r.approved_by,
             r.expiry_date, r.rejected_date, r.rejected_by, r.rejection_reason, r.notes
    ORDER BY r.reservation_date DESC
  `;
  
  const result = await pool.query(query, params);
  return result.rows;
}

// ============================================
// SERVICE: Duyệt đặt trước (Librarian)
// ============================================
export async function approveReservation(
  reservation_id: number, 
  librarian_id: number,
  expiry_days: number = 3
) {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    // Kiểm tra reservation
    const resCheck = await client.query(
      `SELECT r.*, b.title, u.full_name
       FROM book_reservations r
       JOIN books b ON r.book_id = b.book_id
       JOIN users u ON r.user_id = u.user_id
       WHERE r.reservation_id = $1
       FOR UPDATE`,
      [reservation_id]
    );
    
    if (resCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return { error: 'Không tìm thấy đặt trước này.' };
    }
    
    const reservation = resCheck.rows[0];
    
    if (reservation.status !== 'cho_duyet') {
      await client.query('ROLLBACK');
      return { error: `Không thể duyệt. Đặt trước này đang ở trạng thái: ${reservation.status}` };
    }
    
    // Tính expiry_date = hiện tại + X ngày
    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + expiry_days);
    
    // Cập nhật status = 'da_duyet'
    await client.query(
      `UPDATE book_reservations
       SET status = 'da_duyet',
           approved_date = CURRENT_TIMESTAMP,
           approved_by = $1,
           expiry_date = $2,
           updated_at = CURRENT_TIMESTAMP
       WHERE reservation_id = $3`,
      [librarian_id, expiryDate, reservation_id]
    );
    
    await client.query('COMMIT');
    
    return {
      success: true,
      message: `Đã duyệt đặt trước sách "${reservation.title}" cho ${reservation.full_name}. Hạn nhận: ${expiry_days} ngày.`
    };
    
  } catch (error: any) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

// ============================================
// SERVICE: Từ chối đặt trước (Librarian)
// ============================================
export async function rejectReservation(
  reservation_id: number,
  librarian_id: number,
  rejection_reason: string
) {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    // Kiểm tra reservation
    const resCheck = await client.query(
      `SELECT r.*, b.title
       FROM book_reservations r
       JOIN books b ON r.book_id = b.book_id
       WHERE r.reservation_id = $1
       FOR UPDATE`,
      [reservation_id]
    );
    
    if (resCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return { error: 'Không tìm thấy đặt trước này.' };
    }
    
    const reservation = resCheck.rows[0];
    
    if (reservation.status !== 'cho_duyet') {
      await client.query('ROLLBACK');
      return { error: `Không thể từ chối. Đặt trước này đang ở trạng thái: ${reservation.status}` };
    }
    
    // Cập nhật status = 'tu_choi'
    await client.query(
      `UPDATE book_reservations
       SET status = 'tu_choi',
           rejected_date = CURRENT_TIMESTAMP,
           rejected_by = $1,
           rejection_reason = $2,
           updated_at = CURRENT_TIMESTAMP
       WHERE reservation_id = $3`,
      [librarian_id, rejection_reason, reservation_id]
    );
    
    // Tăng available_quantity lại
    await client.query(
      `UPDATE books
       SET available_quantity = available_quantity + 1,
           updated_at = CURRENT_TIMESTAMP
       WHERE book_id = $1`,
      [reservation.book_id]
    );
    
    await client.query('COMMIT');
    
    return {
      success: true,
      message: `Đã từ chối đặt trước sách "${reservation.title}".`
    };
    
  } catch (error: any) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
