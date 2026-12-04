import { useState, useEffect } from 'react';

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

interface SearchBooksProps {
  token: string;
  onViewDetail: (bookId: number) => void;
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
      <form onSubmit={handleSearch} style={{ marginBottom: '20px' }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '10px', marginBottom: '15px' }}>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm theo tên sách, tác giả..."
            style={{
              padding: '12px',
              fontSize: '15px',
              border: '2px solid #e5e7eb',
              borderRadius: '8px'
            }}
          />
          <button 
            type="submit" 
            className="btn btn-primary"
            style={{ padding: '0 30px' }}
          >
            🔍 Tìm kiếm
          </button>
        </div>

        {/* Filters */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '10px',
          marginBottom: '15px'
        }}>
          {/* Thể loại */}
          <div>
            <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px', fontWeight: '500' }}>
              Thể loại:
            </label>
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value ? parseInt(e.target.value) : '');
                setPage(1);
              }}
              style={{ width: '100%', padding: '8px', borderRadius: '5px', border: '1px solid #ddd' }}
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
          <div>
            <label style={{ display: 'block', marginBottom: '5px', fontSize: '14px', fontWeight: '500' }}>
              Năm xuất bản:
            </label>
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
              style={{ width: '100%', padding: '8px', borderRadius: '5px', border: '1px solid #ddd' }}
            />
          </div>

          {/* Chỉ sách còn */}
          <div style={{ display: 'flex', alignItems: 'center', paddingTop: '28px' }}>
            <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => {
                  setAvailableOnly(e.target.checked);
                  setPage(1);
                }}
                style={{ marginRight: '8px', width: '18px', height: '18px', cursor: 'pointer' }}
              />
              <span>Chỉ hiển thị sách còn</span>
            </label>
          </div>

          {/* Reset button */}
          <div style={{ display: 'flex', alignItems: 'flex-end' }}>
            <button
              type="button"
              onClick={handleResetFilters}
              className="btn"
              style={{ width: '100%', background: '#6b7280' }}
            >
              🔄 Đặt lại
            </button>
          </div>
        </div>
      </form>

      {/* Result count */}
      {!loading && books.length > 0 && (
        <div style={{ 
          marginBottom: '15px', 
          padding: '12px', 
          background: '#f0f9ff', 
          borderRadius: '8px',
          border: '1px solid #bae6fd'
        }}>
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
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: '20px',
            marginBottom: '20px'
          }}>
            {books.map(book => (
              <div
                key={book.book_id}
                style={{
                  border: '1px solid #e5e7eb',
                  borderRadius: '12px',
                  padding: '20px',
                  background: 'white',
                  transition: 'all 0.3s',
                  cursor: 'pointer',
                  boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
                }}
                onMouseOver={(e) => {
                  e.currentTarget.style.boxShadow = '0 8px 16px rgba(0,0,0,0.1)';
                  e.currentTarget.style.transform = 'translateY(-4px)';
                }}
                onMouseOut={(e) => {
                  e.currentTarget.style.boxShadow = '0 2px 4px rgba(0,0,0,0.05)';
                  e.currentTarget.style.transform = 'translateY(0)';
                }}
                onClick={() => onViewDetail(book.book_id)}
              >
                {/* Book cover placeholder */}
                <div style={{
                  width: '100%',
                  height: '200px',
                  background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                  borderRadius: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '15px',
                  color: 'white',
                  fontSize: '48px'
                }}>
                  📘
                </div>

                {/* Book title */}
                <h3 style={{
                  fontSize: '18px',
                  marginBottom: '10px',
                  color: '#1f2937',
                  fontWeight: '600',
                  minHeight: '50px',
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden'
                }}>
                  {book.title}
                </h3>

                {/* Authors */}
                <p style={{ 
                  fontSize: '14px', 
                  color: '#6b7280', 
                  marginBottom: '8px',
                  minHeight: '20px'
                }}>
                  ✍️ {book.authors.map(a => a.name).join(', ') || 'Chưa có tác giả'}
                </p>

                {/* Category & Year */}
                <div style={{ 
                  fontSize: '13px', 
                  color: '#9ca3af', 
                  marginBottom: '12px',
                  display: 'flex',
                  gap: '10px',
                  flexWrap: 'wrap'
                }}>
                  {book.category_name && (
                    <span style={{
                      background: '#e0e7ff',
                      color: '#4f46e5',
                      padding: '2px 8px',
                      borderRadius: '12px',
                      fontSize: '12px'
                    }}>
                      {book.category_name}
                    </span>
                  )}
                  {book.publish_year && (
                    <span style={{
                      background: '#fef3c7',
                      color: '#d97706',
                      padding: '2px 8px',
                      borderRadius: '12px',
                      fontSize: '12px'
                    }}>
                      {book.publish_year}
                    </span>
                  )}
                </div>

                {/* Availability */}
                <div style={{
                  padding: '10px',
                  borderRadius: '8px',
                  background: book.available_quantity > 0 ? '#d1fae5' : '#fee2e2',
                  border: `1px solid ${book.available_quantity > 0 ? '#6ee7b7' : '#fca5a5'}`,
                  textAlign: 'center'
                }}>
                  {book.available_quantity > 0 ? (
                    <>
                      <div style={{ fontSize: '14px', fontWeight: '600', color: '#059669' }}>
                        ✅ Còn {book.available_quantity} cuốn
                      </div>
                      <div style={{ fontSize: '12px', color: '#047857' }}>
                        Tổng: {book.quantity} cuốn
                      </div>
                    </>
                  ) : (
                    <div style={{ fontSize: '14px', fontWeight: '600', color: '#dc2626' }}>
                      ❌ Hết sách
                    </div>
                  )}
                </div>

                {/* View detail button */}
                <button
                  className="btn btn-primary"
                  style={{ 
                    width: '100%', 
                    marginTop: '15px',
                    padding: '10px'
                  }}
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
            <div style={{
              display: 'flex',
              justifyContent: 'center',
              gap: '10px',
              alignItems: 'center',
              marginTop: '20px'
            }}>
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="btn"
                style={{ padding: '8px 16px' }}
              >
                ← Trước
              </button>

              <span style={{ padding: '0 15px', fontSize: '15px', fontWeight: '500' }}>
                Trang {page} / {totalPages}
              </span>

              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="btn"
                style={{ padding: '8px 16px' }}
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
