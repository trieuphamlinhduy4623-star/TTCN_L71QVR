import { useState, useEffect } from 'react';

interface MyReservationsProps {
  token: string;
}

interface Reservation {
  reservation_id: number;
  book_id: number;
  title: string;
  isbn: string;
  cover_image: string | null;
  authors: Array<{ author_id: number; name: string }>;
  category_name: string;
  status: string;
  reservation_date: string;
  approved_date: string | null;
  expiry_date: string | null;
  rejected_date: string | null;
  rejection_reason: string | null;
  notes: string | null;
}

function MyReservations({ token }: MyReservationsProps) {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    fetchReservations();
  }, []);

  const fetchReservations = async () => {
    try {
      setLoading(true);
      const response = await fetch('http://localhost:5000/api/reservations/my', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error('Không thể tải danh sách đặt trước');
      }

      const data = await response.json();
      setReservations(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Hủy đặt trước
  const handleCancel = async (reservationId: number) => {
    if (!confirm('Bạn có chắc muốn hủy đặt trước này?')) return;

    try {
      const response = await fetch(`http://localhost:5000/api/reservations/${reservationId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Không thể hủy');
      }

      setSuccessMessage(data.message);
      setTimeout(() => setSuccessMessage(''), 5000);
      fetchReservations();
    } catch (err: any) {
      alert('Lỗi: ' + err.message);
    }
  };

  // Phân loại
  const pendingReservations = reservations.filter(r => r.status === 'cho_duyet');
  const approvedReservations = reservations.filter(r => r.status === 'da_duyet');
  const completedReservations = reservations.filter(r => ['da_muon', 'tu_choi', 'het_han', 'da_huy'].includes(r.status));

  if (loading) {
    return <div className="loading">Đang tải...</div>;
  }

  return (
    <div className="my-reservations-container">
      <h2>🔖 Yêu Cầu Đặt Trước Của Tôi</h2>

      {error && <div className="error-message">{error}</div>}
      {successMessage && <div className="success-message">{successMessage}</div>}

      {/* ========================================== */}
      {/* CHỜ DUYỆT */}
      {/* ========================================== */}
      <div className="section">
        <h3>🟡 Chờ Duyệt ({pendingReservations.length})</h3>
        
        {pendingReservations.length === 0 ? (
          <p className="empty-message">Không có yêu cầu chờ duyệt.</p>
        ) : (
          <div className="reservations-grid">
            {pendingReservations.map(res => (
              <div key={res.reservation_id} className="reservation-card">
                <div className="card-header">
                  <h4>📘 {res.title}</h4>
                  <span className="badge badge-warning">Chờ duyệt</span>
                </div>

                <div className="card-info">
                  <p><strong>Tác giả:</strong> {res.authors.map(a => a.name).join(', ') || 'N/A'}</p>
                  <p><strong>Thể loại:</strong> {res.category_name || 'N/A'}</p>
                  <p><strong>Ngày đặt:</strong> {new Date(res.reservation_date).toLocaleDateString('vi-VN')}</p>
                  {res.notes && <p className="notes">📝 {res.notes}</p>}
                </div>

                <div className="card-actions">
                  <button
                    className="btn btn-danger"
                    onClick={() => handleCancel(res.reservation_id)}
                  >
                    ❌ Hủy đặt trước
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ========================================== */}
      {/* ĐÃ DUYỆT - CHỜ NHẬN */}
      {/* ========================================== */}
      <div className="section">
        <h3>🟢 Đã Duyệt - Chờ Nhận Sách ({approvedReservations.length})</h3>
        
        {approvedReservations.length === 0 ? (
          <p className="empty-message">Không có sách chờ nhận.</p>
        ) : (
          <div className="reservations-grid">
            {approvedReservations.map(res => {
              const expiryDate = res.expiry_date ? new Date(res.expiry_date) : null;
              const now = new Date();
              const isExpired = expiryDate && expiryDate < now;
              const daysLeft = expiryDate ? Math.ceil((expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)) : 0;

              return (
                <div key={res.reservation_id} className={`reservation-card ${isExpired ? 'expired' : ''}`}>
                  <div className="card-header">
                    <h4>📗 {res.title}</h4>
                    <span className="badge badge-success">Đã duyệt</span>
                  </div>

                  <div className="card-info">
                    <p><strong>Tác giả:</strong> {res.authors.map(a => a.name).join(', ') || 'N/A'}</p>
                    <p><strong>Thể loại:</strong> {res.category_name || 'N/A'}</p>
                    <p><strong>Ngày duyệt:</strong> {res.approved_date ? new Date(res.approved_date).toLocaleDateString('vi-VN') : 'N/A'}</p>
                    
                    {expiryDate && (
                      <p className={isExpired ? 'expired-warning' : daysLeft <= 1 ? 'urgent' : ''}>
                        <strong>Hạn nhận:</strong> {expiryDate.toLocaleDateString('vi-VN')}
                        {isExpired ? (
                          <span className="warning-text"> ⚠️ Đã quá hạn</span>
                        ) : daysLeft <= 1 ? (
                          <span className="urgent-text"> ⏰ Còn {daysLeft} ngày</span>
                        ) : (
                          <span> (Còn {daysLeft} ngày)</span>
                        )}
                      </p>
                    )}
                  </div>

                  <div className="info-box">
                    📍 Vui lòng đến thư viện nhận sách trước ngày hết hạn
                  </div>

                  <div className="card-actions">
                    <button
                      className="btn btn-secondary"
                      onClick={() => handleCancel(res.reservation_id)}
                    >
                      Hủy không nhận
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ========================================== */}
      {/* LỊCH SỬ */}
      {/* ========================================== */}
      <div className="section">
        <h3>📖 Lịch Sử ({completedReservations.length})</h3>
        
        {completedReservations.length === 0 ? (
          <p className="empty-message">Chưa có lịch sử.</p>
        ) : (
          <table className="history-table">
            <thead>
              <tr>
                <th>Sách</th>
                <th>Tác giả</th>
                <th>Ngày đặt</th>
                <th>Trạng thái</th>
                <th>Ghi chú</th>
              </tr>
            </thead>
            <tbody>
              {completedReservations.map(res => (
                <tr key={res.reservation_id}>
                  <td>{res.title}</td>
                  <td>{res.authors.map(a => a.name).join(', ') || 'N/A'}</td>
                  <td>{new Date(res.reservation_date).toLocaleDateString('vi-VN')}</td>
                  <td>
                    {res.status === 'da_muon' && <span className="badge badge-primary">📖 Đã mượn</span>}
                    {res.status === 'tu_choi' && <span className="badge badge-danger">🔴 Từ chối</span>}
                    {res.status === 'het_han' && <span className="badge badge-secondary">⏰ Hết hạn</span>}
                    {res.status === 'da_huy' && <span className="badge badge-secondary">❌ Đã hủy</span>}
                  </td>
                  <td>
                    {res.status === 'tu_choi' && res.rejection_reason && (
                      <span className="rejection-reason">{res.rejection_reason}</span>
                    )}
                    {res.status === 'da_muon' && '✓ Đã lập phiếu mượn'}
                    {res.status === 'het_han' && 'Quá 3 ngày không nhận'}
                    {res.status === 'da_huy' && 'Bạn đã hủy'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <style>{`
        .my-reservations-container {
          padding: 20px;
        }

        .my-reservations-container h2 {
          color: #2c3e50;
          margin-bottom: 20px;
        }

        .section {
          margin-bottom: 40px;
        }

        .section h3 {
          color: #34495e;
          margin-bottom: 15px;
          padding-bottom: 10px;
          border-bottom: 2px solid #3498db;
        }

        .empty-message {
          color: #7f8c8d;
          font-style: italic;
          padding: 20px;
          text-align: center;
          background: #f8f9fa;
          border-radius: 5px;
        }

        .reservations-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
          gap: 20px;
        }

        .reservation-card {
          background: white;
          border: 1px solid #ddd;
          border-radius: 8px;
          padding: 20px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
          transition: transform 0.2s;
        }

        .reservation-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 8px rgba(0,0,0,0.15);
        }

        .reservation-card.expired {
          border-left: 4px solid #e74c3c;
          background: #fff5f5;
        }

        .card-header {
          display: flex;
          justify-content: space-between;
          align-items: start;
          margin-bottom: 15px;
        }

        .card-header h4 {
          margin: 0;
          color: #2c3e50;
          font-size: 16px;
          flex: 1;
        }

        .badge {
          padding: 4px 8px;
          border-radius: 4px;
          font-size: 11px;
          font-weight: bold;
          text-transform: uppercase;
        }

        .badge-warning {
          background: #f39c12;
          color: white;
        }

        .badge-success {
          background: #27ae60;
          color: white;
        }

        .badge-primary {
          background: #3498db;
          color: white;
        }

        .badge-danger {
          background: #e74c3c;
          color: white;
        }

        .badge-secondary {
          background: #95a5a6;
          color: white;
        }

        .card-info {
          font-size: 14px;
          margin-bottom: 15px;
        }

        .card-info p {
          margin: 8px 0;
          color: #555;
        }

        .notes {
          color: #7f8c8d;
          font-style: italic;
          background: #f8f9fa;
          padding: 8px;
          border-radius: 4px;
        }

        .expired-warning {
          color: #e74c3c;
          font-weight: bold;
        }

        .urgent {
          color: #f39c12;
          font-weight: bold;
        }

        .warning-text {
          color: #e74c3c;
          font-weight: bold;
        }

        .urgent-text {
          color: #f39c12;
          font-weight: bold;
        }

        .info-box {
          background: #d1ecf1;
          border: 1px solid #bee5eb;
          padding: 10px;
          border-radius: 4px;
          margin: 15px 0;
          color: #0c5460;
          font-size: 13px;
        }

        .card-actions {
          margin-top: 15px;
        }

        .btn {
          padding: 10px 15px;
          border: none;
          border-radius: 5px;
          cursor: pointer;
          font-size: 14px;
          font-weight: bold;
          transition: all 0.2s;
          width: 100%;
        }

        .btn-danger {
          background: #e74c3c;
          color: white;
        }

        .btn-danger:hover {
          background: #c0392b;
        }

        .btn-secondary {
          background: #95a5a6;
          color: white;
        }

        .btn-secondary:hover {
          background: #7f8c8d;
        }

        .history-table {
          width: 100%;
          border-collapse: collapse;
          background: white;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }

        .history-table th,
        .history-table td {
          padding: 12px;
          text-align: left;
          border-bottom: 1px solid #ddd;
        }

        .history-table th {
          background: #34495e;
          color: white;
          font-weight: bold;
        }

        .history-table tr:hover {
          background: #f8f9fa;
        }

        .rejection-reason {
          color: #e74c3c;
          font-size: 13px;
        }

        .success-message {
          background: #d4edda;
          color: #155724;
          padding: 12px;
          border-radius: 5px;
          margin-bottom: 20px;
          border: 1px solid #c3e6cb;
        }

        .error-message {
          background: #f8d7da;
          color: #721c24;
          padding: 12px;
          border-radius: 5px;
          margin-bottom: 20px;
          border: 1px solid #f5c6cb;
        }

        .loading {
          text-align: center;
          padding: 40px;
          font-size: 18px;
          color: #7f8c8d;
        }
      `}</style>
    </div>
  );
}

export default MyReservations;
