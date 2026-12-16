import { pool } from '../config/database';

interface Book {
  book_id: number;
  title: string;
  isbn: string | null;
  publisher: string | null;
  publish_year: number | null;
  category_id: number | null;
  description: string | null;
  quantity: number;
  available_quantity: number;
  cover_image: string | null;
  created_at: string;
  updated_at: string;
}

interface BookWithDetails extends Book {
  category_name: string | null;
  authors: Array<{ author_id: number; name: string }>;
}

/**
 * Tìm kiếm và lọc sách (cho độc giả)
 */
export async function searchBooks(filters: {
  q?: string;              // Từ khóa tìm kiếm (tên sách, tác giả)
  category_id?: number;    // Lọc theo thể loại
  year?: number;           // Lọc theo năm xuất bản
  available_only?: boolean; // Chỉ hiển thị sách còn
  page?: number;           // Trang hiện tại
  limit?: number;          // Số sách mỗi trang
}): Promise<{
  books: BookWithDetails[];
  total: number;
  page: number;
  limit: number;
  total_pages: number;
}> {
  const page = filters.page || 1;
  const limit = filters.limit || 20;
  const offset = (page - 1) * limit;

  // Build WHERE clause
  const conditions: string[] = ['1=1'];
  const params: any[] = [];
  let paramIndex = 1;

  // Tìm kiếm theo tên sách hoặc tác giả
  if (filters.q) {
    conditions.push(`(
      b.title ILIKE $${paramIndex} 
      OR EXISTS (
        SELECT 1 FROM book_authors ba
        JOIN authors a ON ba.author_id = a.author_id
        WHERE ba.book_id = b.book_id 
        AND a.name ILIKE $${paramIndex}
      )
    )`);
    params.push(`%${filters.q}%`);
    paramIndex++;
  }

  // Lọc theo thể loại
  if (filters.category_id) {
    conditions.push(`b.category_id = $${paramIndex}`);
    params.push(filters.category_id);
    paramIndex++;
  }

  // Lọc theo năm xuất bản
  if (filters.year) {
    conditions.push(`b.publish_year = $${paramIndex}`);
    params.push(filters.year);
    paramIndex++;
  }

  // Chỉ sách còn
  if (filters.available_only) {
    conditions.push('b.available_quantity > 0');
  }

  const whereClause = conditions.join(' AND ');

  // Đếm tổng số sách
  const countResult = await pool.query(
    `SELECT COUNT(DISTINCT b.book_id) as total
     FROM books b
     WHERE ${whereClause}`,
    params
  );
  const total = parseInt(countResult.rows[0].total);

  // Lấy sách với phân trang
  const booksResult = await pool.query<Book>(
    `SELECT DISTINCT
      b.book_id, b.title, b.isbn, b.publisher, b.publish_year, 
      b.category_id, b.description, b.quantity, b.available_quantity,
      b.cover_image, b.created_at, b.updated_at,
      c.name as category_name
     FROM books b
     LEFT JOIN categories c ON b.category_id = c.category_id
     WHERE ${whereClause}
     ORDER BY b.title
     LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`,
    [...params, limit, offset]
  );

  // Lấy tác giả cho từng sách
  const books: BookWithDetails[] = [];
  for (const book of booksResult.rows) {
    const authorsResult = await pool.query(
      `SELECT a.author_id, a.name
       FROM book_authors ba
       JOIN authors a ON ba.author_id = a.author_id
       WHERE ba.book_id = $1`,
      [book.book_id]
    );

    books.push({
      ...book,
      authors: authorsResult.rows
    });
  }

  return {
    books,
    total,
    page,
    limit,
    total_pages: Math.ceil(total / limit)
  };
}

/**
 * Lay tat ca sach (cho admin/librarian)
 */
export async function getAllBooks(): Promise<BookWithDetails[]> {
  const booksResult = await pool.query<Book>(
    `SELECT 
      b.book_id, b.title, b.isbn, b.publisher, b.publish_year, 
      b.category_id, b.description, b.quantity, b.available_quantity,
      b.cover_image, b.created_at, b.updated_at,
      c.name as category_name
     FROM books b
     LEFT JOIN categories c ON b.category_id = c.category_id
     ORDER BY b.book_id DESC`
  );

  // Lay tac gia cho moi cuon sach
  const books: BookWithDetails[] = [];
  for (const book of booksResult.rows) {
    const authorsResult = await pool.query(
      `SELECT a.author_id, a.name
       FROM book_authors ba
       JOIN authors a ON ba.author_id = a.author_id
       WHERE ba.book_id = $1`,
      [book.book_id]
    );

    books.push({
      ...book,
      authors: authorsResult.rows
    });
  }

  return books;
}

/**
 * Lay sach theo ID
 */
export async function getBookById(id: number): Promise<BookWithDetails | null> {
  const bookResult = await pool.query<Book>(
    `SELECT b.book_id, b.title, b.isbn, b.publisher, b.publish_year, 
            b.category_id, b.description, b.quantity, b.available_quantity, 
            b.cover_image, b.created_at, b.updated_at,
            c.name as category_name
     FROM books b
     LEFT JOIN categories c ON b.category_id = c.category_id
     WHERE b.book_id = $1`,
    [id]
  );

  if (bookResult.rows.length === 0) {
    return null;
  }

  const book = bookResult.rows[0];

  // Lay tac gia
  const authorsResult = await pool.query(
    `SELECT a.author_id, a.name
     FROM book_authors ba
     JOIN authors a ON ba.author_id = a.author_id
     WHERE ba.book_id = $1`,
    [id]
  );

  return {
    ...book,
    authors: authorsResult.rows
  };
}

/**
 * Them sach moi
 */
export async function createBook(bookData: {
  title: string;
  isbn?: string;
  publisher?: string;
  publish_year?: number;
  category_id?: number;
  description?: string;
  quantity: number;
  cover_image?: string;
  author_ids: number[];
}): Promise<BookWithDetails> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Them sach
    const bookResult = await client.query<Book>(
      `INSERT INTO books (title, isbn, publisher, publish_year, category_id, description, quantity, available_quantity, cover_image)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING *`,
      [
        bookData.title,
        bookData.isbn || null,
        bookData.publisher || null,
        bookData.publish_year || null,
        bookData.category_id || null,
        bookData.description || null,
        bookData.quantity,
        bookData.quantity, // available_quantity ban dau bang quantity
        bookData.cover_image || null
      ]
    );

    const book = bookResult.rows[0];

    // Them tac gia
    if (bookData.author_ids && bookData.author_ids.length > 0) {
      for (const authorId of bookData.author_ids) {
        await client.query(
          'INSERT INTO book_authors (book_id, author_id) VALUES ($1, $2)',
          [book.book_id, authorId]
        );
      }
    }

    await client.query('COMMIT');

    // Lay lai sach voi thong tin day du
    const fullBook = await getBookById(book.book_id);
    return fullBook!;

  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Cap nhat sach
 */
export async function updateBook(
  id: number,
  bookData: {
    title: string;
    isbn?: string;
    publisher?: string;
    publish_year?: number;
    category_id?: number;
    description?: string;
    quantity: number;
    cover_image?: string;
    author_ids: number[];
  }
): Promise<BookWithDetails> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Cap nhat thong tin sach
    const bookResult = await client.query<Book>(
      `UPDATE books 
       SET title = $1, isbn = $2, publisher = $3, publish_year = $4, 
           category_id = $5, description = $6, quantity = $7, 
           cover_image = $8, updated_at = CURRENT_TIMESTAMP
       WHERE book_id = $9
       RETURNING *`,
      [
        bookData.title,
        bookData.isbn || null,
        bookData.publisher || null,
        bookData.publish_year || null,
        bookData.category_id || null,
        bookData.description || null,
        bookData.quantity,
        bookData.cover_image || null,
        id
      ]
    );

    if (bookResult.rows.length === 0) {
      throw new Error('Khong tim thay sach');
    }

    // Xoa tac gia cu
    await client.query('DELETE FROM book_authors WHERE book_id = $1', [id]);

    // Them tac gia moi
    if (bookData.author_ids && bookData.author_ids.length > 0) {
      for (const authorId of bookData.author_ids) {
        await client.query(
          'INSERT INTO book_authors (book_id, author_id) VALUES ($1, $2)',
          [id, authorId]
        );
      }
    }

    await client.query('COMMIT');

    // Lay lai sach voi thong tin day du
    const fullBook = await getBookById(id);
    return fullBook!;

  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Xoa sach
 */
export async function deleteBook(id: number): Promise<void> {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Kiem tra xem sach co dang duoc muon khong
    const loanCheck = await client.query(
      `SELECT COUNT(*) as count 
       FROM book_loans
       WHERE book_id = $1 AND return_date IS NULL AND status IN ('dang_muon', 'qua_han')`,
      [id]
    );

    const count = parseInt(loanCheck.rows[0].count);
    if (count > 0) {
      throw new Error('Khong the xoa sach dang duoc muon');
    }

    // Xoa lien ket tac gia
    await client.query('DELETE FROM book_authors WHERE book_id = $1', [id]);

    // Xoa sach
    const result = await client.query(
      'DELETE FROM books WHERE book_id = $1 RETURNING book_id',
      [id]
    );

    if (result.rows.length === 0) {
      throw new Error('Khong tim thay sach');
    }

    await client.query('COMMIT');

  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
