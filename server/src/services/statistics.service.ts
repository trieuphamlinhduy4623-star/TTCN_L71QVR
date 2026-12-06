import { pool } from '../config/database';

interface OverviewStatistics {
  totalBooks: number;
  totalUsers: number;
  totalLoans: number;
  activeLoans: number;
  overdueLoans: number;
  totalFines: number;
  activeCards: number;
  pendingReservations: number;
  onTimeRate: number;
}

interface LoanTrendData {
  date: string;
  loans: number;
  returns: number;
}

interface TopBookData {
  book_id: number;
  title: string;
  loan_count: number;
}

interface CategoryDistribution {
  category_name: string;
  book_count: number;
}

interface StatisticsWithCharts extends OverviewStatistics {
  loanTrend: LoanTrendData[];
  topBooks: TopBookData[];
  categoryDistribution: CategoryDistribution[];
}

/**
 * Lay thong ke tong quan he thong voi bo loc thoi gian
 */
export async function getOverviewStatistics(
  startDate?: Date,
  endDate?: Date
): Promise<StatisticsWithCharts> {
  const start = startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000); // Default 30 days ago
  const end = endDate || new Date();

  // 1. Tổng số sách
  const booksResult = await pool.query('SELECT COUNT(*) as count FROM books');
  const totalBooks = parseInt(booksResult.rows[0].count);

  // 2. Tổng người dùng (chỉ đếm readers)
  const usersResult = await pool.query(
    "SELECT COUNT(*) as count FROM users WHERE role = 'reader' AND status = 'active'"
  );
  const totalUsers = parseInt(usersResult.rows[0].count);

  // 3. Tổng số phiếu mượn trong khoảng thời gian
  const loansResult = await pool.query(
    'SELECT COUNT(*) as count FROM book_loans WHERE loan_date >= $1 AND loan_date <= $2',
    [start, end]
  );
  const totalLoans = parseInt(loansResult.rows[0].count);

  // 4. Phiếu mượn đang hoạt động
  const activeLoansResult = await pool.query(
    "SELECT COUNT(*) as count FROM book_loans WHERE return_date IS NULL"
  );
  const activeLoans = parseInt(activeLoansResult.rows[0].count);

  // 5. Phiếu mượn quá hạn
  const overdueLoansResult = await pool.query(
    `SELECT COUNT(*) as count 
     FROM book_loans 
     WHERE return_date IS NULL 
       AND due_date < NOW()`
  );
  const overdueLoans = parseInt(overdueLoansResult.rows[0].count);

  // 6. Tổng phí phạt chưa thanh toán
  const finesResult = await pool.query(
    `SELECT COALESCE(SUM(fine_amount), 0) as total 
     FROM book_loans 
     WHERE fine_paid = FALSE AND fine_amount > 0`
  );
  const totalFines = parseFloat(finesResult.rows[0].total);

  // 7. Số thẻ đang hoạt động
  const cardsResult = await pool.query(
    "SELECT COUNT(*) as count FROM library_cards WHERE status = 'active'"
  );
  const activeCards = parseInt(cardsResult.rows[0].count);

  // 8. Yêu cầu đặt trước chờ duyệt
  const reservationsResult = await pool.query(
    "SELECT COUNT(*) as count FROM book_reservations WHERE status = 'cho_duyet'"
  );
  const pendingReservations = parseInt(reservationsResult.rows[0].count);

  // 9. Tỷ lệ trả đúng hạn
  const onTimeResult = await pool.query(
    `SELECT 
       COUNT(*) FILTER (WHERE return_date IS NOT NULL AND return_date <= due_date) as on_time,
       COUNT(*) FILTER (WHERE return_date IS NOT NULL) as total_returned
     FROM book_loans 
     WHERE loan_date >= $1 AND loan_date <= $2`,
    [start, end]
  );
  const onTimeCount = parseInt(onTimeResult.rows[0].on_time || 0);
  const totalReturned = parseInt(onTimeResult.rows[0].total_returned || 0);
  const onTimeRate = totalReturned > 0 ? Math.round((onTimeCount / totalReturned) * 100) : 0;

  // 10. Xu hướng mượn/trả theo ngày
  const trendResult = await pool.query(
    `SELECT 
       DATE(loan_date) as date,
       COUNT(*) as loans,
       COUNT(return_date) as returns
     FROM book_loans
     WHERE loan_date >= $1 AND loan_date <= $2
     GROUP BY DATE(loan_date)
     ORDER BY date ASC`,
    [start, end]
  );
  const loanTrend: LoanTrendData[] = trendResult.rows.map(row => ({
    date: row.date,
    loans: parseInt(row.loans),
    returns: parseInt(row.returns)
  }));

  // 11. Top 10 sách được mượn nhiều nhất
  const topBooksResult = await pool.query(
    `SELECT 
       bl.book_id,
       b.title,
       COUNT(*) as loan_count
     FROM book_loans bl
     JOIN books b ON bl.book_id = b.book_id
     WHERE bl.loan_date >= $1 AND bl.loan_date <= $2
     GROUP BY bl.book_id, b.title
     ORDER BY loan_count DESC
     LIMIT 10`,
    [start, end]
  );
  const topBooks: TopBookData[] = topBooksResult.rows.map(row => ({
    book_id: row.book_id,
    title: row.title,
    loan_count: parseInt(row.loan_count)
  }));

  // 12. Phân bố theo thể loại
  const categoryResult = await pool.query(
    `SELECT 
       c.name as category_name,
       COUNT(DISTINCT bl.book_id) as book_count
     FROM book_loans bl
     JOIN books b ON bl.book_id = b.book_id
     JOIN categories c ON b.category_id = c.category_id
     WHERE bl.loan_date >= $1 AND bl.loan_date <= $2
     GROUP BY c.name
     ORDER BY book_count DESC
     LIMIT 8`,
    [start, end]
  );
  const categoryDistribution: CategoryDistribution[] = categoryResult.rows.map(row => ({
    category_name: row.category_name,
    book_count: parseInt(row.book_count)
  }));

  return {
    totalBooks,
    totalUsers,
    totalLoans,
    activeLoans,
    overdueLoans,
    totalFines,
    activeCards,
    pendingReservations,
    onTimeRate,
    loanTrend,
    topBooks,
    categoryDistribution
  };
}
