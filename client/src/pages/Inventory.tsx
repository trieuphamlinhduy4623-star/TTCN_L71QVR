import { useState, useEffect } from 'react';
import './Inventory.css';

interface InventoryStats {
  total_books: number;
  total_quantity: number;
  available_quantity: number;
  borrowed_quantity: number;
  low_stock_books: number;
}

interface BookInventory {
  book_id: number;
  title: string;
  category_name: string | null;
  quantity: number;
  available_quantity: number;
  borrowed_quantity: number;
  stock_status: 'available' | 'low' | 'out';
}

interface InventoryProps {
  token: string;
  userRole: string;
}

function Inventory({ token, userRole }: InventoryProps) {
  const [stats, setStats] = useState<InventoryStats | null>(null);
  const [inventory, setInventory] = useState<BookInventory[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedBook, setSelectedBook] = useState<number | null>(null);
  const [addQuantity, setAddQuantity] = useState('1');

  const canModify = userRole === 'librarian' || userRole === 'admin';

  // Lấy thống kê
  const fetchStats = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/inventory/stats', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      
      // Backend trả về object trực tiếp
      if (typeof data === 'object' && data.total_books !== undefined) {
        setStats(data);
      }
    } catch (error) {
      console.error('Lỗi khi tải thống kê:', error);
    }
  };

  // Lấy danh sách tồn kho
  const fetchInventory = async () => {
    setLoading(true);
    try {
      const response = await fetch('http://localhost:5000/api/inventory', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await response.json();
      
      // Backend trả về { books: [...] }
      if (data.books && Array.isArray(data.books)) {
        setInventory(data.books);
      } else {
        setMessage('Không thể tải danh sách tồn kho');
      }
    } catch (error) {
      setMessage('Lỗi kết nối server');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    fetchInventory();
  }, [token]);

  // Xử lý nhập thêm sách
  const handleAddStock = async () => {
    if (!selectedBook || !addQuantity || parseInt(addQuantity) <= 0) {
      setMessage('Vui lòng nhập số lượng hợp lệ');
      return;
    }

    setLoading(true);
    setMessage('');

    try {
      const response = await fetch(`http://localhost:5000/api/inventory/${selectedBook}/add`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ quantity: parseInt(addQuantity) })
      });

      const data = await response.json();

      if (data.success) {
        setMessage('Nhập kho thành công!');
        setShowAddModal(false);
        setSelectedBook(null);
        setAddQuantity('1');
        fetchStats();
        fetchInventory();
      } else {
        setMessage(data.message || 'Có lỗi xảy ra');
      }
    } catch (error) {
      setMessage('Lỗi kết nối server');
    } finally {
      setLoading(false);
    }
  };

  // Mở modal nhập thêm
  const openAddModal = (bookId: number) => {
    setSelectedBook(bookId);
    setAddQuantity('1');
    setShowAddModal(true);
    setMessage('');
  };

  // Đóng modal
  const closeAddModal = () => {
    setShowAddModal(false);
    setSelectedBook(null);
    setAddQuantity('1');
  };

  // Màu sắc theo trạng thái
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'available': return '#10b981';
      case 'low': return '#f59e0b';
      case 'out': return '#ef4444';
      default: return '#6b7280';
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case 'available': return 'Còn hàng';
      case 'low': return 'Sắp hết';
      case 'out': return 'Hết hàng';
      default: return 'N/A';
    }
  };

  return (
    <div className="management-section">
      <div className="section-header">
        <h2>📦 Quản Lý Tồn Kho</h2>
      </div>

      {message && (
        <div className={`message ${message.includes('thành công') ? 'success' : 'error'}`}>
          {message}
        </div>
      )}

      {/* Thống kê tổng quan */}
      {stats && (
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-icon books">📚</div>
            <div className="stat-content">
              <div className="stat-label">Tổng đầu sách</div>
              <div className="stat-value">{stats.total_books}</div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon total">📖</div>
            <div className="stat-content">
              <div className="stat-label">Tổng số sách</div>
              <div className="stat-value">{stats.total_quantity}</div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon available">✅</div>
            <div className="stat-content">
              <div className="stat-label">Có sẵn</div>
              <div className="stat-value available">{stats.available_quantity}</div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon borrowed">📤</div>
            <div className="stat-content">
              <div className="stat-label">Đang mượn</div>
              <div className="stat-value borrowed">{stats.borrowed_quantity}</div>
            </div>
          </div>

          <div className="stat-card">
            <div className="stat-icon warning">⚠️</div>
            <div className="stat-content">
              <div className="stat-label">Sắp hết</div>
              <div className="stat-value warning">{stats.low_stock_books}</div>
            </div>
          </div>
        </div>
      )}

      {/* Danh sách tồn kho */}
      <div className="data-table inventory-table-section">
        <h3 className="inventory-table-title">Danh Sách Tồn Kho</h3>
        
        {loading && <div className="loading">Đang tải...</div>}
        
        {!loading && inventory.length === 0 && (
          <div className="empty-state">Chưa có sách nào</div>
        )}

        {!loading && inventory.length > 0 && (
          <table className="inventory-table">
            <thead>
              <tr>
                <th className="col-id">ID</th>
                <th>Tên Sách</th>
                <th>Thể Loại</th>
                <th className="col-quantity">Tổng SL</th>
                <th className="col-quantity">Có Sẵn</th>
                <th className="col-quantity">Đang Mượn</th>
                <th className="col-status">Trạng Thái</th>
                <th className="col-actions">Thao Tác</th>
              </tr>
            </thead>
            <tbody>
              {inventory.map((item) => (
                <tr 
                  key={item.book_id} 
                  className={
                    item.stock_status === 'low' ? 'stock-low' : 
                    item.stock_status === 'out' ? 'stock-out' : ''
                  }
                >
                  <td>{item.book_id}</td>
                  <td><strong>{item.title}</strong></td>
                  <td>{item.category_name || <em className="na-text">N/A</em>}</td>
                  <td><strong>{item.quantity}</strong></td>
                  <td>
                    <strong className={`stat-value ${item.stock_status}`}>
                      {item.available_quantity}
                    </strong>
                  </td>
                  <td>{item.borrowed_quantity}</td>
                  <td>
                    <span className={`status-badge ${item.stock_status}`}>
                      {getStatusText(item.stock_status)}
                    </span>
                  </td>
                  <td className="actions">
                    {canModify && (
                      <button 
                        className="btn-action btn-add-stock"
                        onClick={() => openAddModal(item.book_id)}
                      >
                        + Nhập Kho
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal nhập thêm */}
      {showAddModal && (
        <div className="modal-overlay" onClick={closeAddModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Nhập Thêm Sách</h3>
            <div className="form-group modal-form-group">
              <label htmlFor="addQuantity">Số lượng nhập thêm:</label>
              <input
                type="number"
                id="addQuantity"
                value={addQuantity}
                onChange={(e) => setAddQuantity(e.target.value)}
                min="1"
                placeholder="Nhập số lượng"
                autoFocus
              />
            </div>
            <div className="form-actions modal-form-actions">
              <button 
                className="btn" 
                onClick={handleAddStock}
                disabled={loading}
              >
                {loading ? 'Đang xử lý...' : 'Xác Nhận'}
              </button>
              <button className="btn btn-cancel" onClick={closeAddModal}>
                Hủy
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Inventory;
