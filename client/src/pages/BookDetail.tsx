import { useState, useEffect } from 'react';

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
        <button onClick={onBack} className="btn" style={{ marginBottom: '20px' }}>
          ← Quay lại
        </button>
        <div className="message error">{message || 'Không tìm thấy sách'}</div>
      </div>
    );
  }

  return (
    <div className="management-section">
      {/* Header with back button */}
      <div style={{ marginBottom: '20px' }}>
        <button onClick={onBack} className="btn" style={{ marginBottom: '10px' }}>
          ← Quay lại danh sách
        </button>
      </div>

      {/* Book Detail */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '300px 1fr',
        gap: '30px',
        background: 'white',
        padding: '30px',
        borderRadius: '12px',
        boxShadow: '0 4px 6px rgba(0,0,0,0.1)'
      }}>
        {/* Left: Book Cover */}
        <div>
          <div style={{
            width: '100%',
            height: '400px',
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            borderRadius: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'white',
            fontSize: '120px',
            boxShadow: '0 8px 16px rgba(0,0,0,0.2)'
          }}>
            📘
          </div>

          {/* Availability Card */}
          <div style={{
            marginTop: '20px',
            padding: '20px',
            borderRadius: '12px',
            background: book.available_quantity > 0 ? '#d1fae5' : '#fee2e2',
            border: `2px solid ${book.available_quantity > 0 ? '#6ee7b7' : '#fca5a5'}`,
            textAlign: 'center'
          }}>
            <div style={{
              fontSize: '16px',
              fontWeight: '600',
              color: book.available_quantity > 0 ? '#059669' : '#dc2626',
              marginBottom: '10px'
            }}>
              📊 TÌNH TRẠNG KHO
            </div>
            
            {book.available_quantity > 0 ? (
              <>
                <div style={{
                  fontSize: '32px',
                  fontWeight: 'bold',
                  color: '#059669',
                  marginBottom: '5px'
                }}>
                  {book.available_quantity}
                </div>
                <div style={{ fontSize: '14px', color: '#047857', marginBottom: '10px' }}>
                  cuốn còn trong kho
                </div>
                <div style={{ fontSize: '13px', color: '#065f46' }}>
                  🔄 Đang mượn: {book.quantity - book.available_quantity} cuốn
                </div>
                <div style={{ fontSize: '13px', color: '#065f46' }}>
                  📦 Tổng: {book.quantity} cuốn
                </div>
              </>
            ) : (
              <>
                <div style={{
                  fontSize: '24px',
                  fontWeight: 'bold',
                  color: '#dc2626',
                  marginBottom: '5px'
                }}>
                  HẾT SÁCH
                </div>
                <div style={{ fontSize: '13px', color: '#991b1b', marginTop: '10px' }}>
                  🔄 {book.quantity} cuốn đang được mượn
                </div>
              </>
            )}
          </div>

          {/* Reserve button (if function provided) */}
          {onReserve && (
            <button
              onClick={() => onReserve(book.book_id)}
              className="btn btn-primary"
              style={{
                width: '100%',
                marginTop: '15px',
                padding: '12px',
                fontSize: '16px',
                fontWeight: '600'
              }}
            >
              🔖 Đặt mượn trước
            </button>
          )}
        </div>

        {/* Right: Book Information */}
        <div>
          {/* Title */}
          <h1 style={{
            fontSize: '32px',
            marginBottom: '15px',
            color: '#1f2937',
            fontWeight: '700',
            lineHeight: '1.3'
          }}>
            {book.title}
          </h1>

          {/* Authors */}
          <div style={{
            fontSize: '18px',
            color: '#6b7280',
            marginBottom: '20px',
            fontWeight: '500'
          }}>
            ✍️ {book.authors.map(a => a.name).join(', ') || 'Chưa có thông tin tác giả'}
          </div>

          {/* Divider */}
          <div style={{
            height: '2px',
            background: 'linear-gradient(90deg, #667eea 0%, transparent 100%)',
            marginBottom: '25px'
          }}></div>

          {/* Book Info Grid */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, 1fr)',
            gap: '20px',
            marginBottom: '30px'
          }}>
            {/* Category */}
            {book.category_name && (
              <div>
                <div style={{ fontSize: '13px', color: '#9ca3af', marginBottom: '5px' }}>
                  Thể loại
                </div>
                <div style={{
                  display: 'inline-block',
                  background: '#e0e7ff',
                  color: '#4f46e5',
                  padding: '6px 12px',
                  borderRadius: '16px',
                  fontSize: '14px',
                  fontWeight: '500'
                }}>
                  {book.category_name}
                </div>
              </div>
            )}

            {/* Year */}
            {book.publish_year && (
              <div>
                <div style={{ fontSize: '13px', color: '#9ca3af', marginBottom: '5px' }}>
                  Năm xuất bản
                </div>
                <div style={{
                  display: 'inline-block',
                  background: '#fef3c7',
                  color: '#d97706',
                  padding: '6px 12px',
                  borderRadius: '16px',
                  fontSize: '14px',
                  fontWeight: '500'
                }}>
                  {book.publish_year}
                </div>
              </div>
            )}

            {/* Publisher */}
            {book.publisher && (
              <div>
                <div style={{ fontSize: '13px', color: '#9ca3af', marginBottom: '5px' }}>
                  Nhà xuất bản
                </div>
                <div style={{ fontSize: '15px', color: '#374151', fontWeight: '500' }}>
                  {book.publisher}
                </div>
              </div>
            )}

            {/* ISBN */}
            {book.isbn && (
              <div>
                <div style={{ fontSize: '13px', color: '#9ca3af', marginBottom: '5px' }}>
                  ISBN
                </div>
                <div style={{
                  fontSize: '14px',
                  color: '#374151',
                  fontFamily: 'monospace',
                  background: '#f3f4f6',
                  padding: '4px 8px',
                  borderRadius: '4px',
                  display: 'inline-block'
                }}>
                  {book.isbn}
                </div>
              </div>
            )}
          </div>

          {/* Description */}
          {book.description && (
            <div>
              <div style={{
                fontSize: '18px',
                fontWeight: '600',
                color: '#1f2937',
                marginBottom: '15px',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                📖 Giới thiệu
              </div>
              <div style={{
                fontSize: '15px',
                lineHeight: '1.8',
                color: '#4b5563',
                padding: '20px',
                background: '#f9fafb',
                borderRadius: '8px',
                border: '1px solid #e5e7eb'
              }}>
                {book.description}
              </div>
            </div>
          )}

          {/* Info Notice */}
          <div style={{
            marginTop: '30px',
            padding: '20px',
            background: '#f0f9ff',
            border: '1px solid #bae6fd',
            borderRadius: '8px'
          }}>
            <div style={{
              fontSize: '14px',
              color: '#0369a1',
              fontWeight: '500',
              marginBottom: '8px'
            }}>
              ℹ️ Lưu ý:
            </div>
            <ul style={{
              margin: 0,
              paddingLeft: '20px',
              fontSize: '14px',
              color: '#0c4a6e',
              lineHeight: '1.8'
            }}>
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
