import { useState } from 'react';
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

interface DashboardProps {
  token: string;
  userInfo: any;
  onLogout: () => void;
}

type Tab = 'search' | 'my-loans' | 'my-reservations' | 'categories' | 'authors' | 'books' | 'inventory' | 'cards' | 'users' | 'settings' | 'book-detail' | 'manage-reservations' | 'manage-loans' | 'statistics';

function Dashboard({ token, userInfo, onLogout }: DashboardProps) {
  const [activeTab, setActiveTab] = useState<Tab>('search');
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
    if (!confirm('Bạn có chắc muốn đặt mượn sách này?')) return;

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

      alert('✅ ' + (data.message || 'Đặt trước thành công! Vui lòng chờ thủ thư duyệt.'));
      setActiveTab('my-reservations'); // Chuyển sang trang xem đặt trước
    } catch (err: any) {
      alert('❌ Lỗi: ' + err.message);
    }
  };

  return (
    <div className="dashboard">
      {/* Header */}
      <div className="dashboard-header">
        <div className="header-left">
          <h1>📚 Quản Lý Thư Viện Số</h1>
          <p className="user-info">
            Xin chào, <strong>{userInfo?.full_name || userInfo?.email}</strong> 
            <span className="role-badge">{userInfo?.role}</span>
          </p>
        </div>
        <button className="btn-logout" onClick={onLogout}>
          Đăng xuất
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="tabs">
        <button 
          className={`tab ${activeTab === 'search' ? 'active' : ''}`}
          onClick={() => setActiveTab('search')}
        >
          🔍 Tìm Sách
        </button>
        
        {/* Reader tabs */}
        {userInfo?.role === 'reader' && (
          <>
            <button 
              className={`tab ${activeTab === 'my-loans' ? 'active' : ''}`}
              onClick={() => setActiveTab('my-loans')}
            >
              📚 Sách Đang Mượn
            </button>
            <button 
              className={`tab ${activeTab === 'my-reservations' ? 'active' : ''}`}
              onClick={() => setActiveTab('my-reservations')}
            >
              🔖 Yêu Cầu Của Tôi
            </button>
          </>
        )}

        {/* Librarian tabs - Quản lý nghiệp vụ */}
        {userInfo?.role === 'librarian' && (
          <>
            <button 
              className={`tab ${activeTab === 'manage-reservations' ? 'active' : ''}`}
              onClick={() => setActiveTab('manage-reservations')}
            >
              🔖 Duyệt Đặt Trước
            </button>
            <button 
              className={`tab ${activeTab === 'manage-loans' ? 'active' : ''}`}
              onClick={() => setActiveTab('manage-loans')}
            >
              📋 Quản Lý Mượn Sách
            </button>
            <button 
              className={`tab ${activeTab === 'categories' ? 'active' : ''}`}
              onClick={() => setActiveTab('categories')}
            >
              📂 Thể Loại
            </button>
            <button 
              className={`tab ${activeTab === 'authors' ? 'active' : ''}`}
              onClick={() => setActiveTab('authors')}
            >
              👤 Tác Giả
            </button>
            <button 
              className={`tab ${activeTab === 'books' ? 'active' : ''}`}
              onClick={() => setActiveTab('books')}
            >
              📚 Đầu Sách
            </button>
            <button 
              className={`tab ${activeTab === 'inventory' ? 'active' : ''}`}
              onClick={() => setActiveTab('inventory')}
            >
              📦 Tồn Kho
            </button>
            <button 
              className={`tab ${activeTab === 'cards' ? 'active' : ''}`}
              onClick={() => setActiveTab('cards')}
            >
              💳 Thẻ Độc Giả
            </button>
          </>
        )}

        {/* Admin tabs - Quản trị hệ thống */}
        {userInfo?.role === 'admin' && (
          <>
            <button 
              className={`tab ${activeTab === 'statistics' ? 'active' : ''}`}
              onClick={() => setActiveTab('statistics')}
            >
              📊 Thống Kê
            </button>
            <button 
              className={`tab ${activeTab === 'cards' ? 'active' : ''}`}
              onClick={() => setActiveTab('cards')}
            >
              💳 Thẻ Độc Giả
            </button>
            <button 
              className={`tab ${activeTab === 'users' ? 'active' : ''}`}
              onClick={() => setActiveTab('users')}
            >
              👥 Tài Khoản
            </button>
            <button 
              className={`tab ${activeTab === 'settings' ? 'active' : ''}`}
              onClick={() => setActiveTab('settings')}
            >
              ⚙️ Cấu Hình
            </button>
          </>
        )}
      </div>

      {/* Content */}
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
    </div>
  );
}

export default Dashboard;