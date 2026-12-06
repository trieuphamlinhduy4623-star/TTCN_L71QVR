import { useState, useEffect } from 'react';

interface MyLoansProps {
  token: string;
}

interface Loan {
  loan_id: number;
  book_id: number;
  title: string;
  isbn: string;
  authors: Array<{ author_id: number; name: string }>;
  category_name: string;
  loan_date: string;
  due_date: string;
  return_date: string | null;
  renewed_count: number;
  max_renewals: number;
  status: string;
  fine_amount: number;
  fine_paid: boolean;
}

function MyLoans({ token }: MyLoansProps) {
  const [loans, setLoans] = useState<Loan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  // Fetch danh sách mượn
  useEffect(() => {
    fetchLoans();
  }, []);

  const fetchLoans = async () => {
    try {
      setLoading(true);
      const response = await fetch('http://localhost:5000/api/loans/my', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (!response.ok) {
        throw new Error('Không thể tải danh sách mượn sách');
      }

      const data = await response.json();
      setLoans(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Gia hạn sách
  const handleRenew = async (loanId: number) => {
    if (!confirm('Bạn có chắc muốn gia hạn sách này?')) return;

    try {
      const response = await fetch(`http://localhost:5000/api/loans/${loanId}/renew`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Không thể gia hạn');
      }

      setSuccessMessage(data.message);
      setTimeout(() => setSuccessMessage(''), 5000);
      fetchLoans(); // Reload
    } catch (err: any) {
      alert('Lỗi: ' + err.message);
    }
  };

  // Tính số ngày còn lại/quá hạn
  const getDaysRemaining = (dueDate: string) => {
    const now = new Date();
    const due = new Date(dueDate);
    const diffTime = due.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  // Phân loại sách
  const borrowingLoans = loans.filter(l => !l.return_date);
  const returnedLoans = loans.filter(l => l.return_date);

  if (loading) {
    return <div className="loading">Đang tải...</div>;
  }

  return (
    <div className="my-loans-container">
      <h2>📚 Sách Đang Mượn & Lịch Sử</h2>

      {error && <div className="error-message">{error}</div>}
      {successMessage && <div className="success-message">{successMessage}</div>}

      {/* ========================================== */}
      {/* SÁCH ĐANG MƯỢN */}
      {/* ========================================== */}
      <div className="section">
        <h3>🔖 Đang Mượn ({borrowingLoans.length})</h3>
        
        {borrowingLoans.length === 0 ? (
          <p className="empty-message">Bạn chưa mượn sách nào.</p>
        ) : (
          <div className="loans-grid">
            {borrowingLoans.map(loan => {
              const daysRemaining = getDaysRemaining(loan.due_date);
              const isOverdue = daysRemaining < 0;
              const isNearDue = daysRemaining <= 3 && daysRemaining >= 0;

              return (
                <div key={loan.loan_id} className={`loan-card ${isOverdue ? 'overdue' : ''}`}>
                  <div className="loan-header">
                    <h4>📘 {loan.title}</h4>
                    {isOverdue && <span className="badge badge-danger">Quá hạn</span>}
                    {isNearDue && <span className="badge badge-warning">Sắp đến hạn</span>}
                  </div>

                  <div className="loan-info">
                    <p><strong>Tác giả:</strong> {loan.authors.map(a => a.name).join(', ') || 'N/A'}</p>
                    <p><strong>Thể loại:</strong> {loan.category_name || 'N/A'}</p>
                    <p><strong>Ngày mượn:</strong> {new Date(loan.loan_date).toLocaleDateString('vi-VN')}</p>
                    <p><strong>Hạn trả:</strong> {new Date(loan.due_date).toLocaleDateString('vi-VN')}</p>
                    
                    {isOverdue ? (
                      <p className="overdue-warning">
                        ⚠️ Quá hạn {Math.abs(daysRemaining)} ngày
                        {loan.fine_amount > 0 && (
                          <span> - Phí phạt: <strong>{loan.fine_amount.toLocaleString('vi-VN')} VNĐ</strong></span>
                        )}
                      </p>
                    ) : (
                      <p className={isNearDue ? 'near-due' : ''}>
                        ⏰ Còn {daysRemaining} ngày
                      </p>
                    )}

                    <p><strong>Đã gia hạn:</strong> {loan.renewed_count}/{loan.max_renewals} lần</p>
                  </div>

                  <div className="loan-actions">
                    <button
                      className="btn btn-primary"
                      onClick={() => handleRenew(loan.loan_id)}
                      disabled={
                        isOverdue || 
                        loan.renewed_count >= loan.max_renewals
                      }
                    >
                      {loan.renewed_count >= loan.max_renewals 
                        ? '❌ Hết lượt gia hạn' 
                        : isOverdue 
                        ? '❌ Quá hạn, không thể gia hạn'
                        : '🔄 Gia hạn'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ========================================== */}
      {/* LỊCH SỬ ĐÃ TRẢ */}
      {/* ========================================== */}
      <div className="section">
        <h3>📖 Lịch Sử Đã Trả ({returnedLoans.length})</h3>
        
        {returnedLoans.length === 0 ? (
          <p className="empty-message">Chưa có lịch sử trả sách.</p>
        ) : (
          <table className="loans-table">
            <thead>
              <tr>
                <th>Sách</th>
                <th>Tác giả</th>
                <th>Ngày mượn</th>
                <th>Ngày trả</th>
                <th>Phí phạt</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {returnedLoans.map(loan => (
                <tr key={loan.loan_id}>
                  <td>{loan.title}</td>
                  <td>{loan.authors.map(a => a.name).join(', ') || 'N/A'}</td>
                  <td>{new Date(loan.loan_date).toLocaleDateString('vi-VN')}</td>
                  <td>{loan.return_date ? new Date(loan.return_date).toLocaleDateString('vi-VN') : 'N/A'}</td>
                  <td>
                    {loan.fine_amount > 0 ? (
                      <span className={loan.fine_paid ? 'fine-paid' : 'fine-unpaid'}>
                        {loan.fine_amount.toLocaleString('vi-VN')} VNĐ
                        {loan.fine_paid ? ' ✅' : ' ❌ Chưa thanh toán'}
                      </span>
                    ) : (
                      '-'
                    )}
                  </td>
                  <td>
                    <span className="badge badge-success">Đã trả</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <style>{`
        .my-loans-container {
          padding: 20px;
        }

        .my-loans-container h2 {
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
        }

        .loans-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
          gap: 20px;
        }

        .loan-card {
          background: white;
          border: 1px solid #ddd;
          border-radius: 8px;
          padding: 20px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
          transition: transform 0.2s;
        }

        .loan-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 8px rgba(0,0,0,0.15);
        }

        .loan-card.overdue {
          border-left: 4px solid #e74c3c;
          background: #fef5f5;
        }

        .loan-header {
          display: flex;
          justify-content: space-between;
          align-items: start;
          margin-bottom: 15px;
        }

        .loan-header h4 {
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

        .badge-danger {
          background: #e74c3c;
          color: white;
        }

        .badge-warning {
          background: #f39c12;
          color: white;
        }

        .badge-success {
          background: #27ae60;
          color: white;
        }

        .loan-info {
          font-size: 14px;
          margin-bottom: 15px;
        }

        .loan-info p {
          margin: 8px 0;
          color: #555;
        }

        .overdue-warning {
          color: #e74c3c;
          font-weight: bold;
          background: #fff5f5;
          padding: 8px;
          border-radius: 4px;
          margin-top: 10px !important;
        }

        .near-due {
          color: #f39c12;
          font-weight: bold;
        }

        .loan-actions {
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

        .btn-primary {
          background: #3498db;
          color: white;
        }

        .btn-primary:hover:not(:disabled) {
          background: #2980b9;
        }

        .btn:disabled {
          background: #95a5a6;
          cursor: not-allowed;
          opacity: 0.6;
        }

        .loans-table {
          width: 100%;
          border-collapse: collapse;
          background: white;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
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
        }

        .loans-table tr:hover {
          background: #f8f9fa;
        }

        .fine-paid {
          color: #27ae60;
        }

        .fine-unpaid {
          color: #e74c3c;
          font-weight: bold;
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

export default MyLoans;
