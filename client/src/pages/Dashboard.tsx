import { useState } from 'react';
import Button from '../components/Button';
import Categories from './Categories';
import Authors from './Authors';
import Books from './Books';
import Inventory from './Inventory';
import LibraryCards from './LibraryCards';
import Users from './Users';
import Settings from './Settings';
import SearchBooks from './SearchBooks';
import BookDetail from './BookDetail';
import MyLoans from './MyLoans';
import MyReservations from './MyReservations';
import ManageLoans from './ManageLoans';
import ManageReservations from './ManageReservations';
import Statistics from './Statistics';
import { useToast } from '../hooks/useToast';
import './Dashboard.css';

interface DashboardProps {
  token: string;
  userInfo: any;
  onLogout: () => void;
}

type Tab = 'search' | 'my-loans' | 'my-reservations' | 'categories' | 'authors' | 'books' | 'inventory' | 'cards' | 'users' | 'settings' | 'book-detail' | 'manage-reservations' | 'manage-loans' | 'statistics';

function Dashboard({ token, userInfo, onLogout }: DashboardProps) {
  const { showToast } = useToast();
  
  // Tab mặc định dựa theo role
  const getDefaultTab = (): Tab => {
    if (userInfo?.role === 'admin') return 'statistics';
    if (userInfo?.role === 'librarian') return 'manage-reservations';
    return 'search'; // reader
  };

  const [activeTab, setActiveTab] = useState<Tab>(getDefaultTab());
  const [selectedBookId, setSelectedBookId] = useState<number | null>(null);

  const handleViewBookDetail = (bookId: number) => {
    setSelectedBookId(bookId);
    setActiveTab('book-detail');
  };

  const handleBackToSearch = () => {
    setActiveTab('search');
    setSelectedBookId(null);
  };

  // Xử lý đặt mượn từ BookDetail
  const handleReserveBook = async (bookId: number) => {
    try {
      const response = await fetch('http://localhost:5000/api/reservations', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ book_id: bookId })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Không thể đặt trước');
      }

      showToast(data.message || 'Đặt trước thành công! Vui lòng chờ thủ thư duyệt.', 'success');
      setActiveTab('my-reservations'); // Chuyển sang trang xem đặt trước
    } catch (err: any) {
      showToast('Lỗi: ' + err.message, 'error');
    }
  };

  return (
    <div className="dashboard">
      {/* Sidebar Navigation */}
      <aside className={`dashboard-sidebar ${userInfo?.role === 'admin' ? 'dashboard-sidebar--admin' : ''}`}>
        <div className="sidebar-header">
          <h1 className="sidebar-logo">📚 Thư viện số</h1>
          <div className="sidebar-user">
            <div className="user-avatar">
              {(userInfo?.full_name || userInfo?.email || 'U').charAt(0).toUpperCase()}
            </div>
            <div className="user-info">
              <div className="user-name">{userInfo?.full_name || userInfo?.email}</div>
              <div className="user-role">
                {userInfo?.role === 'admin' ? 'Quản trị viên' : 
                 userInfo?.role === 'librarian' ? 'Thủ thư' : 'Độc giả'}
              </div>
            </div>
          </div>
        </div>

        <nav className="sidebar-nav">
          {/* Reader menu */}
          {userInfo?.role === 'reader' && (
            <>
              <button 
                className={`sidebar-nav-item ${activeTab === 'search' ? 'sidebar-nav-item--active' : ''}`}
                onClick={() => setActiveTab('search')}
              >
                <span className="nav-item-icon">🔍</span>
                <span className="nav-item-label">Tìm Sách</span>
              </button>
              <button 
                className={`sidebar-nav-item ${activeTab === 'my-loans' ? 'sidebar-nav-item--active' : ''}`}
                onClick={() => setActiveTab('my-loans')}
              >
                <span className="nav-item-icon">📚</span>
                <span className="nav-item-label">Sách Đang Mượn</span>
              </button>
              <button 
                className={`sidebar-nav-item ${activeTab === 'my-reservations' ? 'sidebar-nav-item--active' : ''}`}
                onClick={() => setActiveTab('my-reservations')}
              >
                <span className="nav-item-icon">🔖</span>
                <span className="nav-item-label">Yêu Cầu Của Tôi</span>
              </button>
            </>
          )}

          {/* Librarian menu */}
          {userInfo?.role === 'librarian' && (
            <>
              <button 
                className={`sidebar-nav-item ${activeTab === 'manage-reservations' ? 'sidebar-nav-item--active' : ''}`}
                onClick={() => setActiveTab('manage-reservations')}
              >
                <span className="nav-item-icon">🔖</span>
                <span className="nav-item-label">Duyệt Đặt Trước</span>
              </button>
              <button 
                className={`sidebar-nav-item ${activeTab === 'manage-loans' ? 'sidebar-nav-item--active' : ''}`}
                onClick={() => setActiveTab('manage-loans')}
              >
                <span className="nav-item-icon">📋</span>
                <span className="nav-item-label">Quản Lý Mượn</span>
              </button>
              
              <div className="sidebar-divider"></div>
              
              <button 
                className={`sidebar-nav-item ${activeTab === 'categories' ? 'sidebar-nav-item--active' : ''}`}
                onClick={() => setActiveTab('categories')}
              >
                <span className="nav-item-icon">📂</span>
                <span className="nav-item-label">Thể Loại</span>
              </button>
              <button 
                className={`sidebar-nav-item ${activeTab === 'authors' ? 'sidebar-nav-item--active' : ''}`}
                onClick={() => setActiveTab('authors')}
              >
                <span className="nav-item-icon">👤</span>
                <span className="nav-item-label">Tác Giả</span>
              </button>
              <button 
                className={`sidebar-nav-item ${activeTab === 'books' ? 'sidebar-nav-item--active' : ''}`}
                onClick={() => setActiveTab('books')}
              >
                <span className="nav-item-icon">📚</span>
                <span className="nav-item-label">Đầu Sách</span>
              </button>
              <button 
                className={`sidebar-nav-item ${activeTab === 'inventory' ? 'sidebar-nav-item--active' : ''}`}
                onClick={() => setActiveTab('inventory')}
              >
                <span className="nav-item-icon">📦</span>
                <span className="nav-item-label">Tồn Kho</span>
              </button>
              <button 
                className={`sidebar-nav-item ${activeTab === 'cards' ? 'sidebar-nav-item--active' : ''}`}
                onClick={() => setActiveTab('cards')}
              >
                <span className="nav-item-icon">💳</span>
                <span className="nav-item-label">Thẻ Độc Giả</span>
              </button>
            </>
          )}

          {/* Admin menu */}
          {userInfo?.role === 'admin' && (
            <>
              <button 
                className={`sidebar-nav-item ${activeTab === 'statistics' ? 'sidebar-nav-item--active' : ''}`}
                onClick={() => setActiveTab('statistics')}
              >
                <span className="nav-item-icon">📊</span>
                <span className="nav-item-label">Thống Kê</span>
              </button>
              <button 
                className={`sidebar-nav-item ${activeTab === 'cards' ? 'sidebar-nav-item--active' : ''}`}
                onClick={() => setActiveTab('cards')}
              >
                <span className="nav-item-icon">💳</span>
                <span className="nav-item-label">Thẻ Độc Giả</span>
              </button>
              <button 
                className={`sidebar-nav-item ${activeTab === 'users' ? 'sidebar-nav-item--active' : ''}`}
                onClick={() => setActiveTab('users')}
              >
                <span className="nav-item-icon">👥</span>
                <span className="nav-item-label">Tài Khoản</span>
              </button>
              <button 
                className={`sidebar-nav-item ${activeTab === 'settings' ? 'sidebar-nav-item--active' : ''}`}
                onClick={() => setActiveTab('settings')}
              >
                <span className="nav-item-icon">⚙️</span>
                <span className="nav-item-label">Cấu Hình</span>
              </button>
            </>
          )}
        </nav>

        <div className="sidebar-footer">
          <button type="button" className="sidebar-logout-btn" onClick={onLogout}>
            Đăng xuất
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="dashboard-main">
        <div className="dashboard-content">
          {activeTab === 'search' && <SearchBooks token={token} onViewDetail={handleViewBookDetail} />}
          {activeTab === 'book-detail' && selectedBookId && (
            <BookDetail 
              token={token} 
              bookId={selectedBookId} 
              onBack={handleBackToSearch}
              onReserve={userInfo?.role === 'reader' ? handleReserveBook : undefined}
            />
          )}
          {activeTab === 'my-loans' && <MyLoans token={token} />}
          {activeTab === 'my-reservations' && <MyReservations token={token} />}
          {activeTab === 'manage-reservations' && <ManageReservations token={token} />}
          {activeTab === 'manage-loans' && <ManageLoans token={token} userRole={userInfo?.role} />}
          {activeTab === 'categories' && <Categories token={token} userRole={userInfo?.role} />}
          {activeTab === 'authors' && <Authors token={token} userRole={userInfo?.role} />}
          {activeTab === 'books' && <Books token={token} userRole={userInfo?.role} />}
          {activeTab === 'inventory' && <Inventory token={token} userRole={userInfo?.role} />}
          {activeTab === 'cards' && <LibraryCards token={token} userRole={userInfo?.role} />}
          {activeTab === 'statistics' && <Statistics token={token} />}
          {activeTab === 'users' && <Users token={token} userRole={userInfo?.role} />}
          {activeTab === 'settings' && <Settings token={token} userRole={userInfo?.role} />}
        </div>
      </main>
    </div>
  );
}

export default Dashboard;