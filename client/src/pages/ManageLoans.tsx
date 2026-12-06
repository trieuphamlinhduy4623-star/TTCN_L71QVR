import { useState, useEffect } from 'react';

interface ManageLoansProps {
  token: string;
  userRole: string;
}

interface Loan {
  loan_id: number;
  book_id: number;
  title: string;
  user_id: number;
  full_name: string;
  email: string;
  phone: string;
  loan_date: string;
  due_date: string;
  return_date: string | null;
  renewed_count: number;
  max_renewals: number;
  status: string;
  fine_amount: number;
  fine_paid: boolean;
  librarian_name: string;
  authors: Array<{ author_id: number; name: string }>;
}

function ManageLoans({ token, userRole }: ManageLoansProps) {
  const [loans, setLoans] = useState<Loan[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [error, setError] = useState('');

  // Modal states
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [showDirectLoanModal, setShowDirectLoanModal] = useState(false);
  const [selectedLoan, setSelectedLoan] = useState<Loan | null>(null);

  // Direct loan form
  const [directLoanForm, setDirectLoanForm] = useState({
    user_email: '',
    book_id: '',
    notes: ''
  });

  useEffect(() => {
    fetchLoans();
  }, []);

  const fetchLoans = async () => {
    try {
      setLoading(true);
      const url = filterStatus === 'all' 
        ? 'http://localhost:5000/api/loans'
        : `http://localhost:5000/api/loans?status=${filterStatus}`;

      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error('Không thể tải danh sách phiếu mượn');
      }

      const data = await response.json();
      setLoans(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Trả sách
  const handleReturnBook = async () => {
    if (!selectedLoan) return;

    try {
      const response = await fetch(`http://localhost:5000/api/loans/${selectedLoan.loan_id}/return`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Không thể trả sách');
      }

      setSuccessMessage(data.message);
      setTimeout(() => setSuccessMessage(''), 5000);
      setShowReturnModal(false);
      setSelectedLoan(null);
      fetchLoans();
    } catch (err: any) {
      alert('Lỗi: ' + err.message);
    }
  };

  // Thanh toán phí phạt
  const handlePayFine = async (loanId: number) => {
    if (!confirm('Xác nhận đã thu phí phạt?')) return;

    try {
      const response = await fetch(`http://localhost:5000/api/loans/${loanId}/pay-fine`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Không thể cập nhật');
      }

      setSuccessMessage(data.message);
      setTimeout(() => setSuccessMessage(''), 5000);
      fetchLoans();
    } catch (err: any) {
      alert('Lỗi: ' + err.message);
    }
  };

  // Cho mượn trực tiếp
  const handleDirectLoan = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      // Tìm user theo email
      const userResponse = await fetch(`http://localhost:5000/api/users/find-by-email?email=${encodeURIComponent(directLoanForm.user_email)}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (!userResponse.ok) {
        const errorData = await userResponse.json();
        throw new Error(errorData.message || 'Không tìm thấy độc giả với email này');
      }

      const userData = await userResponse.json();
      
      if (!userData.success || !userData.data) {
        throw new Error('Không tìm thấy độc giả với email này');
      }

      const userId = userData.data.user_id;

      // Tạo phiếu mượn
      const response = await fetch('http://localhost:5000/api/loans/direct', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          user_id: userId,
          book_id: parseInt(directLoanForm.book_id),
          notes: directLoanForm.notes
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Không thể cho mượn');
      }

      setSuccessMessage(data.message);
      setTimeout(() => setSuccessMessage(''), 5000);
      setShowDirectLoanModal(false);
      setDirectLoanForm({ user_email: '', book_id: '', notes: '' });
      fetchLoans();
    } catch (err: any) {
      alert('Lỗi: ' + err.message);
    }
  };

  // Filter & Search
  const filteredLoans = loans.filter(loan => {
    const matchSearch = searchTerm === '' || 
      loan.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      loan.full_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      loan.email.toLowerCase().includes(searchTerm.toLowerCase());

    return matchSearch;
  });

  // Thống kê
  const stats = {
    total: loans.length,
    borrowing: loans.filter(l => !l.return_date).length,
    overdue: loans.filter(l => !l.return_date && new Date(l.due_date) < new Date()).length,
    returned: loans.filter(l => l.return_date).length,
    totalFines: loans.reduce((sum, l) => sum + (l.fine_amount || 0), 0),
    unpaidFines: loans.filter(l => l.fine_amount > 0 && !l.fine_paid).length
  };

  if (loading) {
    return <div className="loading">Đang tải...</div>;
  }

  return (
    <div className="manage-loans-container">
      <div className="header">
        <h2>📋 Quản Lý Mượn Sách</h2>
        <button className="btn btn-success" onClick={() => setShowDirectLoanModal(true)}>
          + Cho mượn trực tiếp tại quầy
        </button>
      </div>

      {successMessage && <div className="success-message">{successMessage}</div>}
      {error && <div className="error-message">{error}</div>}

      {/* Thống kê */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{stats.total}</div>
          <div className="stat-label">Tổng phiếu mượn</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.borrowing}</div>
          <div className="stat-label">Đang mượn</div>
        </div>
        <div className="stat-card overdue">
          <div className="stat-value">{stats.overdue}</div>
          <div className="stat-label">Quá hạn</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.returned}</div>
          <div className="stat-label">Đã trả</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{stats.totalFines.toLocaleString('vi-VN')} ₫</div>
          <div className="stat-label">Tổng phí phạt</div>
        </div>
        <div className="stat-card warning">
          <div className="stat-value">{stats.unpaidFines}</div>
          <div className="stat-label">Chưa thanh toán</div>
        </div>
      </div>

      {/* Filters */}
      <div className="filters">
        <input
          type="text"
          placeholder="🔍 Tìm theo tên sách, tên độc giả, email..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="search-input"
        />

        <select value={filterStatus} onChange={(e) => { setFilterStatus(e.target.value); fetchLoans(); }} className="filter-select">
          <option value="all">Tất cả</option>
          <option value="dang_muon">Đang mượn</option>
          <option value="qua_han">Quá hạn</option>
          <option value="da_tra">Đã trả</option>
        </select>

        <button className="btn btn-secondary" onClick={fetchLoans}>🔄 Làm mới</button>
      </div>

      {/* Table */}
      <div className="table-container">
        <table className="loans-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Độc giả</th>
              <th>Sách</th>
              <th>Ngày mượn</th>
              <th>Hạn trả</th>
              <th>Ngày trả</th>
              <th>Trạng thái</th>
              <th>Phí phạt</th>
              <th>Hành động</th>
            </tr>
          </thead>
          <tbody>
            {filteredLoans.length === 0 ? (
              <tr>
                <td colSpan={9} style={{ textAlign: 'center', padding: '20px' }}>
                  Không có phiếu mượn nào
                </td>
              </tr>
            ) : (
              filteredLoans.map(loan => {
                const isOverdue = !loan.return_date && new Date(loan.due_date) < new Date();

                return (
                  <tr key={loan.loan_id} className={isOverdue ? 'overdue-row' : ''}>
                    <td>#{loan.loan_id}</td>
                    <td>
                      <div><strong>{loan.full_name}</strong></div>
                      <div className="text-small">{loan.email}</div>
                      {loan.phone && <div className="text-small">{loan.phone}</div>}
                    </td>
                    <td>
                      <div><strong>{loan.title}</strong></div>
                      <div className="text-small">{loan.authors.map(a => a.name).join(', ')}</div>
                    </td>
                    <td>{new Date(loan.loan_date).toLocaleDateString('vi-VN')}</td>
                    <td>{new Date(loan.due_date).toLocaleDateString('vi-VN')}</td>
                    <td>{loan.return_date ? new Date(loan.return_date).toLocaleDateString('vi-VN') : '-'}</td>
                    <td>
                      {isOverdue ? (
                        <span className="badge badge-danger">⚠️ Quá hạn</span>
                      ) : loan.return_date ? (
                        <span className="badge badge-success">✅ Đã trả</span>
                      ) : (
                        <span className="badge badge-primary">📖 Đang mượn</span>
                      )}
                      <div className="text-small">Gia hạn: {loan.renewed_count}/{loan.max_renewals}</div>
                    </td>
                    <td>
                      {loan.fine_amount > 0 ? (
                        <div>
                          <div className="fine-amount">{loan.fine_amount.toLocaleString('vi-VN')} ₫</div>
                          {loan.fine_paid ? (
                            <span className="badge badge-success-small">Đã thu</span>
                          ) : (
                            <span className="badge badge-danger-small">Chưa thu</span>
                          )}
                        </div>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td>
                      <div className="action-buttons">
                        {!loan.return_date && (
                          <button
                            className="btn-action btn-return"
                            onClick={() => { setSelectedLoan(loan); setShowReturnModal(true); }}
                          >
                            Trả sách
                          </button>
                        )}
                        {loan.fine_amount > 0 && !loan.fine_paid && (
                          <button
                            className="btn-action btn-pay"
                            onClick={() => handlePayFine(loan.loan_id)}
                          >
                            Thu phí
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Modal: Trả sách */}
      {showReturnModal && selectedLoan && (
        <div className="modal-overlay" onClick={() => setShowReturnModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>📥 Xác nhận trả sách</h3>
              <button className="close-btn" onClick={() => setShowReturnModal(false)}>✕</button>
            </div>
            <div className="modal-body">
              <p><strong>Độc giả:</strong> {selectedLoan.full_name}</p>
              <p><strong>Sách:</strong> {selectedLoan.title}</p>
              <p><strong>Ngày mượn:</strong> {new Date(selectedLoan.loan_date).toLocaleDateString('vi-VN')}</p>
              <p><strong>Hạn trả:</strong> {new Date(selectedLoan.due_date).toLocaleDateString('vi-VN')}</p>
              <p><strong>Trạng thái:</strong> {new Date(selectedLoan.due_date) < new Date() ? '⚠️ Quá hạn' : '✅ Đúng hạn'}</p>
              
              <div className="warning-box">
                ⚠️ Hệ thống sẽ tự động tính phí phạt nếu trả trễ
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setShowReturnModal(false)}>Hủy</button>
              <button className="btn btn-primary" onClick={handleReturnBook}>Xác nhận trả sách</button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Cho mượn trực tiếp */}
      {showDirectLoanModal && (
        <div className="modal-overlay" onClick={() => setShowDirectLoanModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <form onSubmit={handleDirectLoan}>
              <div className="modal-header">
                <h3>📚 Cho mượn trực tiếp tại quầy</h3>
                <button type="button" className="close-btn" onClick={() => setShowDirectLoanModal(false)}>✕</button>
              </div>
              <div className="modal-body">
                <div className="form-group">
                  <label>Email độc giả: *</label>
                  <input
                    type="email"
                    value={directLoanForm.user_email}
                    onChange={(e) => setDirectLoanForm({ ...directLoanForm, user_email: e.target.value })}
                    placeholder="reader@example.com"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>ID Sách: *</label>
                  <input
                    type="number"
                    value={directLoanForm.book_id}
                    onChange={(e) => setDirectLoanForm({ ...directLoanForm, book_id: e.target.value })}
                    placeholder="1"
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Ghi chú:</label>
                  <textarea
                    value={directLoanForm.notes}
                    onChange={(e) => setDirectLoanForm({ ...directLoanForm, notes: e.target.value })}
                    placeholder="Ghi chú thêm..."
                    rows={3}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowDirectLoanModal(false)}>Hủy</button>
                <button type="submit" className="btn btn-success">Cho mượn</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style>{`
        .manage-loans-container {
          padding: 20px;
        }

        .header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 20px;
        }

        .header h2 {
          margin: 0;
          color: #2c3e50;
        }

        .stats-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
          gap: 15px;
          margin-bottom: 20px;
        }

        .stat-card {
          background: white;
          padding: 20px;
          border-radius: 8px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
          text-align: center;
        }

        .stat-card.overdue {
          border-left: 4px solid #e74c3c;
        }

        .stat-card.warning {
          border-left: 4px solid #f39c12;
        }

        .stat-value {
          font-size: 28px;
          font-weight: bold;
          color: #2c3e50;
          margin-bottom: 5px;
        }

        .stat-label {
          font-size: 13px;
          color: #7f8c8d;
        }

        .filters {
          display: flex;
          gap: 10px;
          margin-bottom: 20px;
        }

        .search-input {
          flex: 1;
          padding: 10px 15px;
          border: 1px solid #ddd;
          border-radius: 5px;
          font-size: 14px;
        }

        .filter-select {
          padding: 10px 15px;
          border: 1px solid #ddd;
          border-radius: 5px;
          font-size: 14px;
          min-width: 150px;
        }

        .table-container {
          background: white;
          border-radius: 8px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
          overflow-x: auto;
        }

        .loans-table {
          width: 100%;
          border-collapse: collapse;
        }

        .loans-table th,
        .loans-table td {
          padding: 12px;
          text-align: left;
          border-bottom: 1px solid #ddd;
        }

        .loans-table th {
          background: #34495e;
          color: white;
          font-weight: bold;
          position: sticky;
          top: 0;
        }

        .loans-table tr:hover {
          background: #f8f9fa;
        }

        .overdue-row {
          background: #fff5f5;
        }

        .text-small {
          font-size: 12px;
          color: #7f8c8d;
        }

        .badge {
          padding: 4px 8px;
          border-radius: 4px;
          font-size: 11px;
          font-weight: bold;
          display: inline-block;
        }

        .badge-primary {
          background: #3498db;
          color: white;
        }

        .badge-success {
          background: #27ae60;
          color: white;
        }

        .badge-danger {
          background: #e74c3c;
          color: white;
        }

        .badge-success-small,
        .badge-danger-small {
          padding: 2px 6px;
          font-size: 10px;
        }

        .badge-success-small {
          background: #27ae60;
          color: white;
        }

        .badge-danger-small {
          background: #e74c3c;
          color: white;
        }

        .fine-amount {
          font-weight: bold;
          color: #e74c3c;
          margin-bottom: 4px;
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

        .btn-return {
          background: #3498db;
          color: white;
        }

        .btn-return:hover {
          background: #2980b9;
        }

        .btn-pay {
          background: #27ae60;
          color: white;
        }

        .btn-pay:hover {
          background: #229954;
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

        .form-group input,
        .form-group textarea {
          width: 100%;
          padding: 10px;
          border: 1px solid #ddd;
          border-radius: 5px;
          font-size: 14px;
          box-sizing: border-box;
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

export default ManageLoans;
