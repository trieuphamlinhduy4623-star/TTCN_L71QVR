import { useState, useEffect } from 'react';
import './SearchBooks.css';

interface Author {
  author_id: number;
  name: string;
}

interface SearchBooksProps {
  token: string;
  onViewDetail: (bookId: number) => void;
}

interface Book {
  book_id: number;
  title: string;
  isbn: string | null;
  publisher: string | null;
  publish_year: number | null;
  category_id: number | null;
  category_name: string | null;
  description: string | null;
  quantity: number;
  available_quantity: number;
  cover_image: string | null;
  authors: Author[];
}

interface Category {
  category_id: number;
  name: string;
}

function SearchBooks({ token, onViewDetail }: SearchBooksProps) {
  const [books, setBooks] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<number | ''>('');
  const [selectedYear, setSelectedYear] = useState<number | ''>('');
  const [availableOnly, setAvailableOnly] = useState(false);

  // Pagination
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 20;

  // Fetch categories
  useEffect(() => {
    fetchCategories();
  }, []);

  // Fetch books when filters change
  useEffect(() => {
    fetchBooks();
  }, [page, searchQuery, selectedCategory, selectedYear, availableOnly]);

  const fetchCategories = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/categories', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      if (Array.isArray(data)) {
        setCategories(data);
      }
    } catch (error) {
      console.error('Lỗi khi tải danh mục:', error);
    }
  };

  const fetchBooks = async () => {
    setLoading(true);
    setMessage('');
    
    try {
      const params = new URLSearchParams();
      if (searchQuery) params.append('q', searchQuery);
      if (selectedCategory) params.append('category_id', String(selectedCategory));
      if (selectedYear) params.append('year', String(selectedYear));
      if (availableOnly) params.append('available_only', 'true');
      params.append('page', String(page));
      params.append('limit', String(limit));

      const response = await fetch(
        `http://localhost:5000/api/books/search?${params.toString()}`,
        {
          headers: { 'Authorization': `Bearer ${token}` }
        }
      );

      const data = await response.json();

      if (response.ok && data.books) {
        setBooks(data.books);
        setTotal(data.total);
        setTotalPages(data.total_pages);
        
        if (data.books.length === 0) {
          setMessage('Không tìm thấy sách phù hợp');
        }
      } else {
        setMessage(data.message || 'Có lỗi xảy ra');
      }
    } catch (error) {
      setMessage('Lỗi kết nối server');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1); // Reset về trang 1 khi search
    fetchBooks();
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('');
    setSelectedYear('');
    setAvailableOnly(false);
    setPage(1);
  };

  return (
    <div className="management-section">
      <div className="section-header">
        <h2>🔍 Tìm Kiếm Sách</h2>
      </div>

      {/* Search Form */}
      <form onSubmit={handleSearch} className="search-form-wrapper">
        <div className="search-input-row">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tên sách, tác giả..."
            className="search-text-input"
          />
          <button 
            type="submit" 
            className="btn btn-primary search-submit-button"
          >
            🔍 Tìm kiếm
          </button>
        </div>

        {/* Filters */}
        <div className="filters-row">
          {/* Thể loại */}
          <div className="filter-item">
            <label>Thể loại:</label>
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value ? parseInt(e.target.value) : '');
                setPage(1);
              }}
            >
              <option value="">Tất cả</option>
              {categories.map(cat => (
                <option key={cat.category_id} value={cat.category_id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {/* Năm xuất bản */}
          <div className="filter-item">
            <label>Năm xuất bản:</label>
            <input
              type="number"
              value={selectedYear}
              onChange={(e) => {
                setSelectedYear(e.target.value ? parseInt(e.target.value) : '');
                setPage(1);
              }}
              placeholder="Ví dụ: 2010"
              min="1900"
              max={new Date().getFullYear()}
            />
          </div>

          {/* Chỉ sách còn */}
          <div className="filter-checkbox-wrapper">
            <label className="filter-checkbox-label">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => {
                  setAvailableOnly(e.target.checked);
                  setPage(1);
                }}
                className="filter-checkbox-input"
              />
              <span>Chỉ hiển thị sách còn</span>
            </label>
          </div>

          {/* Reset button */}
          <div className="filter-reset-wrapper">
            <button
              type="button"
              onClick={handleResetFilters}
              className="btn filter-reset-button"
            >
              🔄 Đặt lại
            </button>
          </div>
        </div>
      </form>

      {/* Result count */}
      {!loading && books.length > 0 && (
        <div className="result-count-banner">
          <strong>📚 Tìm thấy {total} cuốn sách</strong>
          {' - '}
          <span>Trang {page}/{totalPages}</span>
        </div>
      )}

      {message && (
        <div className={`message ${books.length === 0 ? 'error' : 'success'}`}>
          {message}
        </div>
      )}

      {loading && <div className="loading">Đang tìm kiếm...</div>}

      {/* Books Grid */}
      {!loading && books.length > 0 && (
        <>
          <div className="book-grid-container">
            {books.map(book => (
              <div
                key={book.book_id}
                className="book-card-item"
                onClick={() => onViewDetail(book.book_id)}
              >
                {/* Book cover placeholder */}
                <div className="book-cover-image">
                  📘
                </div>

                {/* Book title */}
                <h3 className="book-title-text">
                  {book.title}
                </h3>

                {/* Authors */}
                <p className="book-authors-text">
                  ✍️ {book.authors.map(a => a.name).join(', ') || 'Chưa có tác giả'}
                </p>

                {/* Category & Year */}
                <div className="book-meta-row">
                  {book.category_name && (
                    <span className="book-category-badge">
                      {book.category_name}
                    </span>
                  )}
                  {book.publish_year && (
                    <span className="book-year-badge">
                      {book.publish_year}
                    </span>
                  )}
                </div>

                {/* Availability */}
                <div className={`book-availability-box ${book.available_quantity > 0 ? 'available' : 'unavailable'}`}>
                  {book.available_quantity > 0 ? (
                    <>
                      <div className="availability-main-text available-color">
                        ✅ Còn {book.available_quantity} cuốn
                      </div>
                      <div className="availability-sub-text">
                        Tổng: {book.quantity} cuốn
                      </div>
                    </>
                  ) : (
                    <div className="availability-main-text unavailable-color">
                      ❌ Hết sách
                    </div>
                  )}
                </div>

                {/* View detail button */}
                <button
                  className="btn btn-primary book-view-button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onViewDetail(book.book_id);
                  }}
                >
                  Xem chi tiết
                </button>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="pagination-controls">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="btn pagination-btn"
              >
                ← Trước
              </button>

              <span className="pagination-text">
                Trang {page} / {totalPages}
              </span>

              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="btn pagination-btn"
              >
                Sau →
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default SearchBooks;
