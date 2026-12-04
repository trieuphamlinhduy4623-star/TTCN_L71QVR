import { pool } from '../config/database';

interface Loan {
  loan_id: number;
  card_id: number;
  book_id: number;
  loan_date: string;
  due_date: string;
  return_date: string | null;
  renewal_count: number;
  status: 'borrowed' | 'returned' | 'overdue';
  fine_amount: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

interface LoanWithDetails extends Loan {
  book_title: string;
  book_isbn: string | null;
  card_number: string;
  user_full_name: string;
  user_email: string;
}

/**
 * Mượn sách mới
 */
export async function borrowBook(
  cardId: number,
  bookId: number,
  loanDurationDays: number = 14
): Promise<LoanWithDetails> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Kiểm tra thẻ độc giả còn hiệu lực không
    const cardCheck = await client.query(
      'SELECT status, expiry_date FROM library_cards WHERE card_id = $1',
      [cardId]
    );

    if (cardCheck.rows.length === 0) {
      throw new Error('Không tìm thấy thẻ độc giả');
    }

    const card = cardCheck.rows[0];
    if (card.status !== 'active') {
      throw new Error('Thẻ độc giả không còn hoạt động');
    }

    if (new Date(card.expiry_date) < new Date()) {
      throw new Error('Thẻ độc giả đã hết hạn');
    }

    // 2. Kiểm tra sách còn không
    const bookCheck = await client.query(
      'SELECT available_quantity, title FROM books WHERE book_id = $1',
      [bookId]
    );

    if (bookCheck.rows.length === 0) {
      throw new Error('Không tìm thấy sách');
    }

    if (bookCheck.rows[0].available_quantity <= 0) {
      throw new Error('Sách đã hết');
    }

    // 3. Lấy settings
    const settingsResult = await client.query(
      'SELECT key, value FROM settings WHERE key IN ($1, $2)',
      ['max_loans_per_user', 'loan_duration_days']
    );

    const settings: { [key: string]: string } = {};
    settingsResult.rows.forEach(row => {
      settings[row.key] = row.value;
    });

    const maxLoans = parseInt(settings.max_loans_per_user || '5');
    const durationDays = parseInt(settings.loan_duration_days || '14');

    // 4. Kiểm tra số sách đang mượn
    const currentLoansResult = await client.query(
      `SELECT COUNT(*) as count 
       FROM book_loans 
       WHERE card_id = $1 AND status = 'borrowed'`,
      [cardId]
    );

    const currentLoans = parseInt(currentLoansResult.rows[0].count);
    if (currentLoans >= maxLoans) {
      throw new Error(`Đã đạt giới hạn ${maxLoans} sách mượn`);
    }

    // 5. Tạo phiếu mượn
    const loanDate = new Date();
    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + (loanDurationDays || durationDays));

    const loanResult = await client.query<Loan>(
      `INSERT INTO book_loans (card_id, book_id, loan_date, due_date, status)
       VALUES ($1, $2, $3, $4, 'borrowed')
       RETURNING *`,
      [cardId, bookId, loanDate, dueDate]
    );

    const loan = loanResult.rows[0];

    // 6. Giảm available_quantity
    await client.query(
      'UPDATE books SET available_quantity = available_quantity - 1 WHERE book_id = $1',
      [bookId]
    );

    await client.query('COMMIT');

    // 7. Lấy thông tin chi tiết
    const detailResult = await client.query<LoanWithDetails>(
      `SELECT 
        bl.*,
        b.title as book_title,
        b.isbn as book_isbn,
        lc.card_number,
        u.full_name as user_full_name,
        u.email as user_email
       FROM book_loans bl
       JOIN books b ON bl.book_id = b.book_id
       JOIN library_cards lc ON bl.card_id = lc.card_id
       JOIN users u ON lc.user_id = u.id
       WHERE bl.loan_id = $1`,
      [loan.loan_id]
    );

    return detailResult.rows[0];

  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Trả sách
 */
export async function returnBook(loanId: number): Promise<LoanWithDetails> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Lấy thông tin phiếu mượn
    const loanCheck = await client.query<Loan>(
      'SELECT * FROM book_loans WHERE loan_id = $1',
      [loanId]
    );

    if (loanCheck.rows.length === 0) {
      throw new Error('Không tìm thấy phiếu mượn');
    }

    const loan = loanCheck.rows[0];

    if (loan.status === 'returned') {
      throw new Error('Sách đã được trả');
    }

    // 2. Tính phí phạt nếu quá hạn
    const returnDate = new Date();
    const dueDate = new Date(loan.due_date);
    let fineAmount = 0;

    if (returnDate > dueDate) {
      // Lấy fine_per_day từ settings
      const settingsResult = await client.query(
        'SELECT value FROM settings WHERE key = $1',
        ['fine_per_day']
      );

      const finePerDay = parseInt(settingsResult.rows[0]?.value || '5000');
      const overdueDays = Math.ceil((returnDate.getTime() - dueDate.getTime()) / (1000 * 60 * 60 * 24));
      fineAmount = overdueDays * finePerDay;
    }

    // 3. Cập nhật phiếu mượn
    await client.query(
      `UPDATE book_loans 
       SET return_date = $1, status = 'returned', fine_amount = $2, updated_at = CURRENT_TIMESTAMP
       WHERE loan_id = $3`,
      [returnDate, fineAmount, loanId]
    );

    // 4. Tăng available_quantity
    await client.query(
      'UPDATE books SET available_quantity = available_quantity + 1 WHERE book_id = $1',
      [loan.book_id]
    );

    await client.query('COMMIT');

    // 5. Lấy thông tin chi tiết
    const detailResult = await client.query<LoanWithDetails>(
      `SELECT 
        bl.*,
        b.title as book_title,
        b.isbn as book_isbn,
        lc.card_number,
        u.full_name as user_full_name,
        u.email as user_email
       FROM book_loans bl
       JOIN books b ON bl.book_id = b.book_id
       JOIN library_cards lc ON bl.card_id = lc.card_id
       JOIN users u ON lc.user_id = u.id
       WHERE bl.loan_id = $1`,
      [loanId]
    );

    return detailResult.rows[0];

  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Gia hạn sách
 */
export async function renewLoan(loanId: number): Promise<LoanWithDetails> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // 1. Lấy thông tin phiếu mượn
    const loanCheck = await client.query<Loan>(
      'SELECT * FROM book_loans WHERE loan_id = $1',
      [loanId]
    );

    if (loanCheck.rows.length === 0) {
      throw new Error('Không tìm thấy phiếu mượn');
    }

    const loan = loanCheck.rows[0];

    if (loan.status !== 'borrowed') {
      throw new Error('Chỉ có thể gia hạn sách đang mượn');
    }

    // 2. Kiểm tra quá hạn
    if (new Date() > new Date(loan.due_date)) {
      throw new Error('Không thể gia hạn sách quá hạn');
    }

    // 3. Lấy max_renewals từ settings
    const settingsResult = await client.query(
      'SELECT value FROM settings WHERE key = $1',
      ['max_renewals']
    );

    const maxRenewals = parseInt(settingsResult.rows[0]?.value || '2');

    if (loan.renewal_count >= maxRenewals) {
      throw new Error(`Đã đạt giới hạn ${maxRenewals} lần gia hạn`);
    }

    // 4. Lấy loan_duration_days
    const durationResult = await client.query(
      'SELECT value FROM settings WHERE key = $1',
      ['loan_duration_days']
    );

    const durationDays = parseInt(durationResult.rows[0]?.value || '14');

    // 5. Tính due_date mới
    const newDueDate = new Date(loan.due_date);
    newDueDate.setDate(newDueDate.getDate() + durationDays);

    // 6. Cập nhật
    await client.query(
      `UPDATE book_loans 
       SET due_date = $1, renewal_count = renewal_count + 1, updated_at = CURRENT_TIMESTAMP
       WHERE loan_id = $2`,
      [newDueDate, loanId]
    );

    await client.query('COMMIT');

    // 7. Lấy thông tin chi tiết
    const detailResult = await client.query<LoanWithDetails>(
      `SELECT 
        bl.*,
        b.title as book_title,
        b.isbn as book_isbn,
        lc.card_number,
        u.full_name as user_full_name,
        u.email as user_email
       FROM book_loans bl
       JOIN books b ON bl.book_id = b.book_id
       JOIN library_cards lc ON bl.card_id = lc.card_id
       JOIN users u ON lc.user_id = u.id
       WHERE bl.loan_id = $1`,
      [loanId]
    );

    return detailResult.rows[0];

  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Lấy tất cả phiếu mượn
 */
export async function getAllLoans(filters?: {
  status?: string;
  cardId?: number;
  bookId?: number;
}): Promise<LoanWithDetails[]> {
  let query = `
    SELECT 
      bl.*,
      b.title as book_title,
      b.isbn as book_isbn,
      lc.card_number,
      u.full_name as user_full_name,
      u.email as user_email
    FROM book_loans bl
    JOIN books b ON bl.book_id = b.book_id
    JOIN library_cards lc ON bl.card_id = lc.card_id
    JOIN users u ON lc.user_id = u.id
    WHERE 1=1
  `;

  const params: any[] = [];
  let paramCount = 1;

  if (filters?.status) {
    query += ` AND bl.status = $${paramCount}`;
    params.push(filters.status);
    paramCount++;
  }

  if (filters?.cardId) {
    query += ` AND bl.card_id = $${paramCount}`;
    params.push(filters.cardId);
    paramCount++;
  }

  if (filters?.bookId) {
    query += ` AND bl.book_id = $${paramCount}`;
    params.push(filters.bookId);
    paramCount++;
  }

  query += ' ORDER BY bl.loan_date DESC';

  const result = await pool.query<LoanWithDetails>(query, params);
  return result.rows;
}

/**
 * Lấy phiếu mượn theo ID
 */
export async function getLoanById(loanId: number): Promise<LoanWithDetails | null> {
  const result = await pool.query<LoanWithDetails>(
    `SELECT 
      bl.*,
      b.title as book_title,
      b.isbn as book_isbn,
      lc.card_number,
      u.full_name as user_full_name,
      u.email as user_email
     FROM book_loans bl
     JOIN books b ON bl.book_id = b.book_id
     JOIN library_cards lc ON bl.card_id = lc.card_id
     JOIN users u ON lc.user_id = u.id
     WHERE bl.loan_id = $1`,
    [loanId]
  );

  return result.rows[0] || null;
}

/**
 * Lấy phiếu quá hạn
 */
export async function getOverdueLoans(): Promise<LoanWithDetails[]> {
  const result = await pool.query<LoanWithDetails>(
    `SELECT 
      bl.*,
      b.title as book_title,
      b.isbn as book_isbn,
      lc.card_number,
      u.full_name as user_full_name,
      u.email as user_email
     FROM book_loans bl
     JOIN books b ON bl.book_id = b.book_id
     JOIN library_cards lc ON bl.card_id = lc.card_id
     JOIN users u ON lc.user_id = u.id
     WHERE bl.status = 'borrowed' AND bl.due_date < CURRENT_DATE
     ORDER BY bl.due_date ASC`
  );

  return result.rows;
}

/**
 * Cập nhật trạng thái quá hạn (chạy định kỳ)
 */
export async function updateOverdueStatus(): Promise<number> {
  const result = await pool.query(
    `UPDATE book_loans 
     SET status = 'overdue', updated_at = CURRENT_TIMESTAMP
     WHERE status = 'borrowed' AND due_date < CURRENT_DATE
     RETURNING loan_id`
  );

  return result.rows.length;
}

/**
 * Xóa phiếu mượn (admin only, cẩn thận)
 */
export async function deleteLoan(loanId: number): Promise<void> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Lấy thông tin trước khi xóa
    const loanCheck = await client.query<Loan>(
      'SELECT * FROM book_loans WHERE loan_id = $1',
      [loanId]
    );

    if (loanCheck.rows.length === 0) {
      throw new Error('Không tìm thấy phiếu mượn');
    }

    const loan = loanCheck.rows[0];

    // Nếu chưa trả, cần tăng lại available_quantity
    if (loan.status === 'borrowed' || loan.status === 'overdue') {
      await client.query(
        'UPDATE books SET available_quantity = available_quantity + 1 WHERE book_id = $1',
        [loan.book_id]
      );
    }

    // Xóa
    await client.query('DELETE FROM book_loans WHERE loan_id = $1', [loanId]);

    await client.query('COMMIT');

  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
