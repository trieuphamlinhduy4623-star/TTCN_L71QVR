import { useState, useEffect } from 'react';
import Button from '../components/Button';
import Modal from '../components/Modal';
import { useToast } from '../hooks/useToast';
import './ManageLoans.css';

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
  const { showToast } = useToast();

  // Modal states
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [showDirectLoanModal, setShowDirectLoanModal] = useState(false);
  const [showDamageModal, setShowDamageModal] = useState(false);
  const [showPayFineModal, setShowPayFineModal] = useState(false);
  const [selectedLoan, setSelectedLoan] = useState<Loan | null>(null);

  // Direct loan form
  const [directLoanForm, setDirectLoanForm] = useState({
    user_email: '',
    book_id: '',
    notes: ''
  });

  // Damage report form
  const [damageForm, setDamageForm] = useState({
    condition: 'damaged' as 'damaged' | 'lost',
    damage_note: ''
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
      showToast(err.message || 'Không thể tải danh sách phiếu mượn', 'error');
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

      showToast(data.message || 'Trả sách thành công', 'success');
      setShowReturnModal(false);
      setSelectedLoan(null);
      fetchLoans();
    } catch (err: any) {
      showToast('Lỗi: ' + err.message, 'error');
    }
  };

  // Thanh toán phí phạt
  const handlePayFine = async (loanId: number) => {
    setSelectedLoan(loans.find(l => l.loan_id === loanId) || null);
    setShowPayFineModal(true);
  };

  const confirmPayFine = async () => {
    if (!selectedLoan) return;

    try {
      const response = await fetch(`http://localhost:5000/api/loans/${selectedLoan.loan_id}/pay-fine`, {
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

      showToast(data.message || 'Thu phí thành công', 'success');
      setShowPayFineModal(false);
      setSelectedLoan(null);
      fetchLoans();
    } catch (err: any) {
      showToast('Lỗi: ' + err.message, 'error');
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

      showToast(data.message || 'Cho mượn thành công', 'success');
      setShowDirectLoanModal(false);
      setDirectLoanForm({ user_email: '', book_id: '', notes: '' });
      fetchLoans();
    } catch (err: any) {
      showToast('Lỗi: ' + err.message, 'error');
    }
  };

  // Báo cáo sách hỏng/mất
  const handleReportDamage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLoan) return;

    try {
      const response = await fetch(`http://localhost:5000/api/loans/${selectedLoan.loan_id}/report-damage`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(damageForm)
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Không thể báo cáo');
      }

      showToast(data.message || 'Báo cáo thành công', 'success');
      setShowDamageModal(false);
      setDamageForm({ condition: 'damaged', damage_note: '' });
      setSelectedLoan(null);
      fetchLoans();
    } catch (err: any) {
      showToast('Lỗi: ' + err.message, 'error');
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
      {/* Header */}
      <div className="header">
        <h2>📋 Quản Lý Mượn Sách</h2>
        <Button variant="primary" onClick={() => setShowDirectLoanModal(true)}>
          + Cho mượn trực tiếp tại quầy
        </Button>
      </div>

      {/* Stats + Filters Card */}
      <div className="content-card">
        {/* Thống kê */}
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-value">{stats.total}</div>
            <div className="stat-label">Tổng phiếu</div>
          </div>
          <div className="stat-card primary">
            <div className="stat-value">{stats.borrowing}</div>
            <div className="stat-label">📖 Đang mượn</div>
          </div>
          <div className="stat-card danger">
            <div className="stat-value">{stats.overdue}</div>
            <div className="stat-label">⚠️ Quá hạn</div>
          </div>
          <div className="stat-card success">
            <div className="stat-value">{stats.returned}</div>
            <div className="stat-label">✅ Đã trả</div>
          </div>
          <div className="stat-card warning">
            <div className="stat-value">{stats.unpaidFines}</div>
            <div className="stat-label">💰 Chưa thanh toán</div>
          </div>
        </div>

        {/* Filters */}
        <div className="filters">
        <div className="status-tabs">
          <button 
            className={`status-tab ${filterStatus === 'all' ? 'active' : ''}`}
            onClick={() => { setFilterStatus('all'); fetchLoans(); }}
          >
            <span className="tab-icon">📋</span>
            <span className="tab-text">Tất cả ({stats.total})</span>
          </button>
          <button 
            className={`status-tab primary ${filterStatus === 'dang_muon' ? 'active' : ''}`}
            onClick={() => { setFilterStatus('dang_muon'); fetchLoans(); }}
          >
            <span className="tab-icon">📖</span>
            <span className="tab-text">Đang mượn ({stats.borrowing})</span>
          </button>
          <button 
            className={`status-tab danger ${filterStatus === 'qua_han' ? 'active' : ''}`}
            onClick={() => { setFilterStatus('qua_han'); fetchLoans(); }}
          >
            <span className="tab-icon">⚠️</span>
            <span className="tab-text">Quá hạn ({stats.overdue})</span>
          </button>
          <button 
            className={`status-tab success ${filterStatus === 'da_tra' ? 'active' : ''}`}
            onClick={() => { setFilterStatus('da_tra'); fetchLoans(); }}
          >
            <span className="tab-icon">✅</span>
            <span className="tab-text">Đã trả ({stats.returned})</span>
          </button>
        </div>

        <input
          type="text"
          placeholder="🔍 Tìm theo tên sách, tên độc giả..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="search-input"
        />

        <Button variant="secondary" onClick={fetchLoans}>
          🔄 Làm mới
        </Button>
      </div>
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
                          <>
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={() => { setSelectedLoan(loan); setShowReturnModal(true); }}
                            >
                              Trả sách
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => { 
                                setSelectedLoan(loan); 
                                setDamageForm({ condition: 'damaged', damage_note: '' });
                                setShowDamageModal(true); 
                              }}
                            >
                              Báo cáo hỏng/mất
                            </Button>
                          </>
                        )}
                        {loan.fine_amount > 0 && !loan.fine_paid && (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => handlePayFine(loan.loan_id)}
                          >
                            Thu phí
                          </Button>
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
      <Modal
        isOpen={showReturnModal}
        onClose={() => setShowReturnModal(false)}
        title="📥 Xác nhận trả sách"
      >
        {selectedLoan && (
          <>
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
              <Button variant="secondary" onClick={() => setShowReturnModal(false)}>
                Hủy
              </Button>
              <Button variant="primary" onClick={handleReturnBook}>
                Xác nhận trả sách
              </Button>
            </div>
          </>
        )}
      </Modal>

      {/* Modal: Cho mượn trực tiếp */}
      <Modal
        isOpen={showDirectLoanModal}
        onClose={() => setShowDirectLoanModal(false)}
        title="📚 Cho mượn trực tiếp tại quầy"
      >
        <form onSubmit={handleDirectLoan}>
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
            <Button type="button" variant="secondary" onClick={() => setShowDirectLoanModal(false)}>
              Hủy
            </Button>
            <Button type="submit" variant="primary">
              Cho mượn
            </Button>
          </div>
        </form>
      </Modal>

      {/* Modal: Báo cáo sách hỏng/mất */}
      <Modal
        isOpen={showDamageModal}
        onClose={() => setShowDamageModal(false)}
        title="⚠️ Báo cáo sách hỏng/mất"
      >
        {selectedLoan && (
          <form onSubmit={handleReportDamage}>
            <div className="modal-body">
              <div className="info-box">
                <p><strong>Độc giả:</strong> {selectedLoan.full_name}</p>
                <p><strong>Sách:</strong> {selectedLoan.title}</p>
                <p><strong>Ngày mượn:</strong> {new Date(selectedLoan.loan_date).toLocaleDateString('vi-VN')}</p>
              </div>

              <div className="form-group">
                <label>Tình trạng: *</label>
                <select
                  value={damageForm.condition}
                  onChange={(e) => setDamageForm({ ...damageForm, condition: e.target.value as 'damaged' | 'lost' })}
                  className="select-condition"
                  required
                >
                  <option value="damaged">🔧 Sách hỏng (phạt 50% giá sách)</option>
                  <option value="lost">❌ Sách mất (phạt 100% giá sách)</option>
                </select>
              </div>

              <div className="form-group">
                <label>Mô tả chi tiết: *</label>
                <textarea
                  value={damageForm.damage_note}
                  onChange={(e) => setDamageForm({ ...damageForm, damage_note: e.target.value })}
                  placeholder={damageForm.condition === 'damaged' 
                    ? "Ví dụ: Rách bìa, ướt trang 15-20, bẩn nhiều trang..." 
                    : "Ví dụ: Độc giả báo mất sách khi về nhà, không tìm thấy..."}
                  rows={4}
                  required
                />
              </div>

              <div className="damage-warning-box">
                {damageForm.condition === 'damaged' ? (
                  <>
                    <strong>🔧 Sách hỏng:</strong>
                    <ul>
                      <li>Phạt 50% giá sách (mặc định)</li>
                      <li>Sách được trả lại kho (cần kiểm tra/sửa chữa)</li>
                      <li>Độc giả cần thanh toán phí phạt</li>
                    </ul>
                  </>
                ) : (
                  <>
                    <strong>❌ Sách mất:</strong>
                    <ul>
                      <li>Phạt 100% giá sách (bồi thường)</li>
                      <li>Giảm tổng số sách trong hệ thống</li>
                      <li>Độc giả phải thanh toán đầy đủ trước khi mượn tiếp</li>
                    </ul>
                  </>
                )}
              </div>
            </div>
            <div className="modal-footer">
              <Button type="button" variant="secondary" onClick={() => setShowDamageModal(false)}>
                Hủy
              </Button>
              <Button type="submit" variant="danger">
                Xác nhận báo cáo
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal: Xác nhận thu phí */}
      <Modal
        isOpen={showPayFineModal}
        onClose={() => setShowPayFineModal(false)}
        title="💰 Xác nhận thu phí phạt"
      >
        {selectedLoan && (
          <>
            <div className="modal-body">
              <p><strong>Độc giả:</strong> {selectedLoan.full_name}</p>
              <p><strong>Sách:</strong> {selectedLoan.title}</p>
              <p><strong>Số tiền phạt:</strong> <span className="fine-amount">{selectedLoan.fine_amount.toLocaleString('vi-VN')} ₫</span></p>
              
              <div className="warning-box">
                ⚠️ Sau khi xác nhận, hệ thống sẽ đánh dấu đã thu phí và tự động đóng phiếu mượn.
              </div>
            </div>
            <div className="modal-footer">
              <Button variant="secondary" onClick={() => setShowPayFineModal(false)}>
                Hủy
              </Button>
              <Button variant="primary" onClick={confirmPayFine}>
                Xác nhận đã thu
              </Button>
            </div>
          </>
        )}
      </Modal>

      
    </div>
  );
}

export default ManageLoans;

