import { useState, useEffect } from 'react';

interface ManageReservationsProps {
  token: string;
}

interface Reservation {
  reservation_id: number;
  book_id: number;
  title: string;
  isbn: string;
  user_id: number;
  full_name: string;
  email: string;
  phone: string;
  status: string;
  reservation_date: string;
  approved_date: string | null;
  expiry_date: string | null;
  rejected_date: string | null;
  rejection_reason: string | null;
  notes: string | null;
  authors: Array<{ author_id: number; name: string }>;
}

function ManageReservations({ token }: ManageReservationsProps) {
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('cho_duyet');
  const [successMessage, setSuccessMessage] = useState('');
  const [error, setError] = useState('');

  // Modal states
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [showCreateLoanModal, setShowCreateLoanModal] = useState(false);
  const [selectedReservation, setSelectedReservation] = useState<Reservation | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  useEffect(() => {
    fetchReservations();
  }, [filterStatus]);

  const fetchReservations = async () => {
    try {
      setLoading(true);
      const url = filterStatus === 'all'
        ? 'http://localhost:5000/api/reservations'
        : `http://localhost:5000/api/reservations?status=${filterStatus}`;

      const response = await fetch(url, {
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

  // Duyệt đặt trước
  const handleApprove = async () => {
    if (!selectedReservation) return;

    try {
      const response = await fetch(
        `http://localhost:5000/api/reservations/${selectedReservation.reservation_id}/approve`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ expiry_days: 3 })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Không thể duyệt');
      }

      setSuccessMessage(data.message);
      setTimeout(() => setSuccessMessage(''), 5000);
      setShowApproveModal(false);
      setSelectedReservation(null);
      fetchReservations();
    } catch (err: any) {
      alert('Lỗi: ' + err.message);
    }
  };

  // Từ chối đặt trước
  const handleReject = async () => {
    if (!selectedReservation || !rejectReason.trim()) {
      alert('Vui lòng nhập lý do từ chối');
      return;
    }

    try {
      const response = await fetch(
        `http://localhost:5000/api/reservations/${selectedReservation.reservation_id}/reject`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ rejection_reason: rejectReason })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Không thể từ chối');
      }

      setSuccessMessage(data.message);
      setTimeout(() => setSuccessMessage(''), 5000);
      setShowRejectModal(false);
      setSelectedReservation(null);
      setRejectReason('');
      fetchReservations();
    } catch (err: any) {
      alert('Lỗi: ' + err.message);
    }
  };

  // Lập phiếu mượn từ đặt trước
  const handleCreateLoan = async () => {
    if (!selectedReservation) return;

    try {
      const response = await fetch('http://localhost:5000/api/loans/from-reservation', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          reservation_id: selectedReservation.reservation_id
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Không thể lập phiếu mượn');
      }

      setSuccessMessage(data.message);
      setTimeout(() => setSuccessMessage(''), 5000);
      setShowCreateLoanModal(false);
      setSelectedReservation(null);
      fetchReservations();
    } catch (err: any) {
      alert('Lỗi: ' + err.message);
    }
  };

  // Thống kê
  const stats = {
    pending: reservations.filter(r => r.status === 'cho_duyet').length,
    approved: reservations.filter(r => r.status === 'da_duyet').length,
    received: reservations.filter(r => r.status === 'da_muon').length,
    rejected: reservations.filter(r => r.status === 'tu_choi').length,
    expired: reservations.filter(r => r.status === 'het_han').length
  };

  if (loading) {
    return <div className="loading">Đang tải...</div>;
  }

  return (
    <div className="manage-reservations-container">
      <h2>🔖 Quản Lý Đặt Trước</h2>

      {successMessage && <div className="success-message">{successMessage}</div>}
      {error && <div className="error-message">{error}</div>}

      {/* Tabs */}
      <div className="tabs">
        <button
          className={`tab ${filterStatus === 'cho_duyet' ? 'active' : ''}`}
          onClick={() => setFilterStatus('cho_duyet')}
        >
          🟡 Chờ duyệt ({stats.pending})
        </button>
        <button
          className={`tab ${filterStatus === 'da_duyet' ? 'active' : ''}`}
          onClick={() => setFilterStatus('da_duyet')}
        >
          🟢 Đã duyệt ({stats.approved})
        </button>
        <button
          className={`tab ${filterStatus === 'da_muon' ? 'active' : ''}`}
          onClick={() => setFilterStatus('da_muon')}
        >
          📖 Đã mượn ({stats.received})
        </button>
        <button
          className={`tab ${filterStatus === 'tu_choi' ? 'active' : ''}`}
          onClick={() => setFilterStatus('tu_choi')}
        >
          🔴 Từ chối ({stats.rejected})
        </button>
        <button
          className={`tab ${filterStatus === 'het_han' ? 'active' : ''}`}
          onClick={() => setFilterStatus('het_han')}
        >
          ⏰ Hết hạn ({stats.expired})
        </button>
        <button
          className={`tab ${filterStatus === 'all' ? 'active' : ''}`}
          onClick={() => setFilterStatus('all')}
        >
          📋 Tất cả
        </button>
      </div>

      {/* Table */}
      <div className="table-container">
        <table className="reservations-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Độc giả</th>
              <th>Sách</th>
              <th>Ngày đặt</th>
              <th>Trạng thái</th>
              <th>Hạn nhận</th>
              <th>Hành động</th>
            </tr>
          </thead>
          <tbody>
            {reservations.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ textAlign: 'center', padding: '20px' }}>
                  Không có yêu cầu đặt trước nào
                </td>
              </tr>
            ) : (
              reservations.map(res => (
                <tr key={res.reservation_id}>
                  <td>#{res.reservation_id}</td>
                  <td>
                    <div><strong>{res.full_name}</strong></div>
                    <div className="text-small">{res.email}</div>
                    {res.phone && <div className="text-small">{res.phone}</div>}
                  </td>
                  <td>
                    <div><strong>{res.title}</strong></div>
                    <div className="text-small">{res.authors.map(a => a.name).join(', ')}</div>
                    {res.notes && <div className="text-small text-muted">📝 {res.notes}</div>}
                  </td>
                  <td>{new Date(res.reservation_date).toLocaleDateString('vi-VN')}</td>
                  <td>
                    {res.status === 'cho_duyet' && <span className="badge badge-warning">🟡 Chờ duyệt</span>}
                    {res.status === 'da_duyet' && <span className="badge badge-success">🟢 Đã duyệt</span>}
                    {res.status === 'da_muon' && <span className="badge badge-primary">📖 Đã mượn</span>}
                    {res.status === 'tu_choi' && <span className="badge badge-danger">🔴 Từ chối</span>}
                    {res.status === 'het_han' && <span className="badge badge-secondary">⏰ Hết hạn</span>}
                    {res.status === 'da_huy' && <span className="badge badge-secondary">❌ Đã hủy</span>}
                  </td>
                  <td>
                    {res.expiry_date ? (
                      <div>
                        {new Date(res.expiry_date).toLocaleDateString('vi-VN')}
                        {new Date(res.expiry_date) < new Date() && res.status === 'da_duyet' && (
                          <div className="text-danger text-small">⚠️ Đã quá hạn</div>
                        )}
                      </div>
                    ) : '-'}
                  </td>
                  <td>
                    <div className="action-buttons">
                      {res.status === 'cho_duyet' && (
                        <>
                          <button
                            className="btn-action btn-approve"
                            onClick={() => { setSelectedReservation(res); setShowApproveModal(true); }}
                          >
                            ✓ Duyệt
                          </button>
                          <button
                            className="btn-action btn-reject"
                            onClick={() => { setSelectedReservation(res); setShowRejectModal(true); }}
                          >
                            ✕ Từ chối
                          </button>
                        </>
                      )}
                      {res.status === 'da_duyet' && (
                        <button
                          className="btn-action btn-loan"
                          onClick={() => { setSelectedReservation(res); setShowCreateLoanModal(true); }}
                        >
                          📖 Lập phiếu mượn
                        </button>
                      )}
                      {res.status === 'tu_choi' && res.rejection_reason && (
                        <div className="text-small text-muted">
                          Lý do: {res.rejection_reason}
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Modal: Duyệt */}
      {showApproveModal && selectedReservation && (
        <div className="modal-overlay" onClick={() => setShowApproveModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>✓ Duyệt yêu cầu đặt trước</h3>
              <button className="close-btn" onClick={() => setShowApproveModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              <p><strong>Độc giả:</strong> {selectedReservation.full_name}</p>
              <p><strong>Email:</strong> {selectedReservation.email}</p>
              <p><strong>Sách:</strong> {selectedReservation.title}</p>
              <p><strong>Ngày đặt:</strong> {new Date(selectedReservation.reservation_date).toLocaleDateString('vi-VN')}</p>
              
              <div className="info-box">
                ℹ️ Độc giả sẽ có 3 ngày để đến nhận sách kể từ khi duyệt
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowApproveModal(false)}>Hủy</button>
              <button className="btn btn-success" onClick={handleApprove}>Xác nhận duyệt</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Từ chối */}
      {showRejectModal && selectedReservation && (
        <div className="modal-overlay" onClick={() => setShowRejectModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>✕ Từ chối yêu cầu</h3>
              <button className="close-btn" onClick={() => setShowRejectModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              <p><strong>Độc giả:</strong> {selectedReservation.full_name}</p>
              <p><strong>Sách:</strong> {selectedReservation.title}</p>
              
              <div className="form-group">
                <label>Lý do từ chối: *</label>
                <textarea
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Nhập lý do từ chối..."
                  rows={4}
                  required
                />
              </div>

              <div className="warning-box">
                ⚠️ Sách sẽ được trả lại kho và độc giả sẽ nhận thông báo
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowRejectModal(false)}>Hủy</button>
              <button className="btn btn-danger" onClick={handleReject}>Xác nhận từ chối</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Lập phiếu mượn */}
      {showCreateLoanModal && selectedReservation && (
        <div className="modal-overlay" onClick={() => setShowCreateLoanModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>📖 Lập phiếu mượn</h3>
              <button className="close-btn" onClick={() => setShowCreateLoanModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              <p><strong>Độc giả:</strong> {selectedReservation.full_name}</p>
              <p><strong>Sách:</strong> {selectedReservation.title}</p>
              <p><strong>Hạn nhận:</strong> {selectedReservation.expiry_date ? new Date(selectedReservation.expiry_date).toLocaleDateString('vi-VN') : 'N/A'}</p>
              
              <div className="info-box">
                ℹ️ Hệ thống sẽ tự động tạo phiếu mượn với thời hạn theo cấu hình
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowCreateLoanModal(false)}>Hủy</button>
              <button className="btn btn-primary" onClick={handleCreateLoan}>Xác nhận lập phiếu</button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .manage-reservations-container {
          padding: 20px;
        }

        .manage-reservations-container h2 {
          margin-bottom: 20px;
          color: #2c3e50;
        }

        .tabs {
          display: flex;
          gap: 10px;
          margin-bottom: 20px;
          flex-wrap: wrap;
        }

        .tab {
          padding: 10px 15px;
          border: 2px solid #ddd;
          background: white;
          border-radius: 5px;
          cursor: pointer;
          font-size: 14px;
          transition: all 0.2s;
          font-weight: 500;
        }

        .tab:hover {
          background: #f8f9fa;
        }

        .tab.active {
          background: #3498db;
          color: white;
          border-color: #3498db;
        }

        .table-container {
          background: white;
          border-radius: 8px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
          overflow-x: auto;
        }

        .reservations-table {
          width: 100%;
          border-collapse: collapse;
        }

        .reservations-table th,
        .reservations-table td {
          padding: 12px;
          text-align: left;
          border-bottom: 1px solid #ddd;
        }

        .reservations-table th {
          background: #34495e;
          color: white;
          font-weight: bold;
        }

        .reservations-table tr:hover {
          background: #f8f9fa;
        }

        .text-small {
          font-size: 12px;
          color: #7f8c8d;
        }

        .text-muted {
          color: #95a5a6;
        }

        .text-danger {
          color: #e74c3c;
        }

        .badge {
          padding: 4px 8px;
          border-radius: 4px;
          font-size: 11px;
          font-weight: bold;
          display: inline-block;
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

        .action-buttons {
          display: flex;
          flex-direction: column;
          gap: 5px;
        }

        .btn-action {
          padding: 6px 12px;
          border: none;
          border-radius: 4px;
          font-size: 12px;
          cursor: pointer;
          font-weight: bold;
          transition: all 0.2s;
        }

        .btn-approve {
          background: #27ae60;
          color: white;
        }

        .btn-approve:hover {
          background: #229954;
        }

        .btn-reject {
          background: #e74c3c;
          color: white;
        }

        .btn-reject:hover {
          background: #c0392b;
        }

        .btn-loan {
          background: #3498db;
          color: white;
        }

        .btn-loan:hover {
          background: #2980b9;
        }

        .btn {
          padding: 10px 20px;
          border: none;
          border-radius: 5px;
          cursor: pointer;
          font-size: 14px;
          font-weight: bold;
          transition: all 0.2s;
        }

        .btn-success {
          background: #27ae60;
          color: white;
        }

        .btn-success:hover {
          background: #229954;
        }

        .btn-danger {
          background: #e74c3c;
          color: white;
        }

        .btn-danger:hover {
          background: #c0392b;
        }

        .btn-primary {
          background: #3498db;
          color: white;
        }

        .btn-primary:hover {
          background: #2980b9;
        }

        .btn-secondary {
          background: #95a5a6;
          color: white;
        }

        .btn-secondary:hover {
          background: #7f8c8d;
        }

        /* Modal */
        .modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          right: 0;
          bottom: 0;
          background: rgba(0,0,0,0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
        }

        .modal {
          background: white;
          border-radius: 8px;
          width: 90%;
          max-width: 500px;
          max-height: 90vh;
          overflow-y: auto;
        }

        .modal-header {
          padding: 20px;
          border-bottom: 1px solid #ddd;
          display: flex;
          justify-content: space-between;
          align-items: center;
        }

        .modal-header h3 {
          margin: 0;
        }

        .close-btn {
          background: none;
          border: none;
          font-size: 24px;
          cursor: pointer;
          color: #7f8c8d;
        }

        .close-btn:hover {
          color: #2c3e50;
        }

        .modal-body {
          padding: 20px;
        }

        .modal-body p {
          margin: 10px 0;
        }

        .info-box {
          background: #d1ecf1;
          border: 1px solid #bee5eb;
          padding: 10px;
          border-radius: 4px;
          margin-top: 15px;
          color: #0c5460;
        }

        .warning-box {
          background: #fff3cd;
          border: 1px solid #ffc107;
          padding: 10px;
          border-radius: 4px;
          margin-top: 15px;
          color: #856404;
        }

        .modal-footer {
          padding: 20px;
          border-top: 1px solid #ddd;
          display: flex;
          justify-content: flex-end;
          gap: 10px;
        }

        .form-group {
          margin-bottom: 15px;
        }

        .form-group label {
          display: block;
          margin-bottom: 5px;
          font-weight: bold;
          color: #2c3e50;
        }

        .form-group textarea {
          width: 100%;
          padding: 10px;
          border: 1px solid #ddd;
          border-radius: 5px;
          font-size: 14px;
          box-sizing: border-box;
          font-family: inherit;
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

export default ManageReservations;
