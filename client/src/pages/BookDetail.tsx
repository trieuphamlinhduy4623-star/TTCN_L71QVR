import { useState, useEffect } from 'react';
import './BookDetail.css';

interface Author {
  author_id: number;
  name: string;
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

interface BookDetailProps {
  token: string;
  bookId: number;
  onBack: () => void;
  onReserve?: (bookId: number) => void;
}

function BookDetail({ token, bookId, onBack, onReserve }: BookDetailProps) {
  const [book, setBook] = useState<Book | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetchBookDetail();
  }, [bookId]);

  const fetchBookDetail = async () => {
    setLoading(true);
    setMessage('');

    try {
      const response = await fetch(
        `http://localhost:5000/api/books/${bookId}`,
        {
          headers: { 'Authorization': `Bearer ${token}` }
        }
      );

      const data = await response.json();

      if (response.ok && data.book_id) {
        setBook(data);
      } else {
        setMessage(data.message || 'Không tìm thấy sách');
      }
    } catch (error) {
      setMessage('Lỗi kết nối server');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="management-section">
        <div className="loading">Đang tải thông tin sách...</div>
      </div>
    );
  }

  if (message || !book) {
    return (
      <div className="management-section">
        <button onClick={onBack} className="btn book-detail-back-button">
          ← Quay lại
        </button>
        <div className="message error">{message || 'Không tìm thấy sách'}</div>
      </div>
    );
  }

  const isAvailable = book.available_quantity > 0;

  return (
    <div className="management-section">
      {/* Header with back button */}
      <div>
        <button onClick={onBack} className="btn book-detail-back-button">
          ← Quay lại danh sách
        </button>
      </div>

      {/* Book Detail */}
      <div className="book-detail-container">
        {/* Left: Book Cover */}
        <div>
          <div className="book-detail-cover-wrapper">
            📘
          </div>

          {/* Availability Card */}
          <div className={`availability-card ${isAvailable ? 'in-stock' : 'out-stock'}`}>
            <div className={`availability-card-title ${isAvailable ? 'in-stock' : 'out-stock'}`}>
              📊 TÌNH TRẠNG KHO
            </div>
            
            {isAvailable ? (
              <>
                <div className="availability-count in-stock">
                  {book.available_quantity}
                </div>
                <div className="availability-label in-stock">
                  cuốn còn trong kho
                </div>
                <div className="availability-detail in-stock">
                  🔄 Đang mượn: {book.quantity - book.available_quantity} cuốn
                </div>
                <div className="availability-detail in-stock">
                  📦 Tổng: {book.quantity} cuốn
                </div>
              </>
            ) : (
              <>
                <div className="availability-count out-stock">
                  HẾT SÁCH
                </div>
                <div className="availability-detail out-stock">
                  🔄 {book.quantity} cuốn đang được mượn
                </div>
              </>
            )}
          </div>

          {/* Reserve button (if function provided) */}
          {onReserve && (
            <button
              onClick={() => onReserve(book.book_id)}
              className="btn btn-primary reserve-button"
            >
              🔖 Đặt mượn trước
            </button>
          )}
        </div>

        {/* Right: Book Information */}
        <div>
          {/* Title */}
          <h1 className="book-detail-title">
            {book.title}
          </h1>

          {/* Authors */}
          <div className="book-detail-authors">
            ✍️ {book.authors.map(a => a.name).join(', ') || 'Chưa có thông tin tác giả'}
          </div>

          {/* Divider */}
          <div className="book-detail-divider"></div>

          {/* Book Info Grid */}
          <div className="book-info-grid">
            {/* Category */}
            {book.category_name && (
              <div>
                <div className="book-info-item-label">
                  Thể loại
                </div>
                <div className="book-info-category-badge">
                  {book.category_name}
                </div>
              </div>
            )}

            {/* Year */}
            {book.publish_year && (
              <div>
                <div className="book-info-item-label">
                  Năm xuất bản
                </div>
                <div className="book-info-year-badge">
                  {book.publish_year}
                </div>
              </div>
            )}

            {/* Publisher */}
            {book.publisher && (
              <div>
                <div className="book-info-item-label">
                  Nhà xuất bản
                </div>
                <div className="book-info-publisher">
                  {book.publisher}
                </div>
              </div>
            )}

            {/* ISBN */}
            {book.isbn && (
              <div>
                <div className="book-info-item-label">
                  ISBN
                </div>
                <div className="book-info-isbn">
                  {book.isbn}
                </div>
              </div>
            )}
          </div>

          {/* Description */}
          {book.description && (
            <div className="book-description-section">
              <div className="book-description-title">
                📖 Giới thiệu
              </div>
              <div className="book-description-text">
                {book.description}
              </div>
            </div>
          )}

          {/* Info Notice */}
          <div className="book-info-notice">
            <div className="book-info-notice-title">
              ℹ️ Lưu ý:
            </div>
            <ul className="book-info-notice-list">
              <li>Thời gian mượn tối đa: 14 ngày</li>
              <li>Có thể gia hạn tối đa 2 lần</li>
              <li>Phí phạt trễ hạn: 5,000 VNĐ/ngày</li>
              <li>Vui lòng giữ gìn sách cẩn thận</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

export default BookDetail;
