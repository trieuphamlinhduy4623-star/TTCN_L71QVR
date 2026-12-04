-- Migration: Create book_reservations and book_loans tables
-- Date: 2026-12-04
-- Description: Tables for Week 4 - Loans & Reservations system

-- ============================================
-- Table: book_reservations
-- ============================================
CREATE TABLE IF NOT EXISTS book_reservations (
  reservation_id SERIAL PRIMARY KEY,
  book_id INTEGER NOT NULL REFERENCES books(book_id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'cho_duyet',
  -- Các trạng thái:
  -- 'cho_duyet': Chờ thủ thư duyệt
  -- 'da_duyet': Đã duyệt, chờ độc giả nhận (có 3 ngày)
  -- 'tu_choi': Thủ thư từ chối
  -- 'da_muon': Đã tạo phiếu mượn thành công
  -- 'da_huy': Độc giả tự hủy
  -- 'het_han': Hết hạn 3 ngày không nhận sách
  
  reservation_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  approved_date TIMESTAMP,
  approved_by INTEGER REFERENCES users(user_id),
  expiry_date TIMESTAMP, -- Ngày hết hạn nhận sách (3 ngày sau khi duyệt)
  rejected_date TIMESTAMP,
  rejected_by INTEGER REFERENCES users(user_id),
  rejection_reason TEXT,
  notes TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for book_reservations
CREATE INDEX IF NOT EXISTS idx_reservations_user ON book_reservations(user_id);
CREATE INDEX IF NOT EXISTS idx_reservations_book ON book_reservations(book_id);
CREATE INDEX IF NOT EXISTS idx_reservations_status ON book_reservations(status);
CREATE INDEX IF NOT EXISTS idx_reservations_expiry ON book_reservations(expiry_date);

-- Comments
COMMENT ON TABLE book_reservations IS 'Bảng quản lý đặt trước sách của độc giả';
COMMENT ON COLUMN book_reservations.status IS 'Trạng thái: cho_duyet, da_duyet, tu_choi, da_muon, da_huy, het_han';
COMMENT ON COLUMN book_reservations.expiry_date IS 'Hạn nhận sách: 3 ngày sau khi duyệt';

-- ============================================
-- Table: book_loans
-- ============================================
CREATE TABLE IF NOT EXISTS book_loans (
  loan_id SERIAL PRIMARY KEY,
  book_id INTEGER NOT NULL REFERENCES books(book_id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  reservation_id INTEGER REFERENCES book_reservations(reservation_id), -- NULL nếu cho mượn trực tiếp
  
  loan_date TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  due_date TIMESTAMP NOT NULL, -- Ngày hẹn trả (mặc định: loan_date + loan_period_days từ settings)
  return_date TIMESTAMP, -- NULL nếu chưa trả
  
  renewed_count INTEGER NOT NULL DEFAULT 0, -- Số lần đã gia hạn
  max_renewals INTEGER NOT NULL DEFAULT 2, -- Tối đa được gia hạn bao nhiêu lần (lấy từ settings)
  
  status VARCHAR(20) NOT NULL DEFAULT 'dang_muon',
  -- Các trạng thái:
  -- 'dang_muon': Đang mượn, chưa quá hạn
  -- 'qua_han': Quá hạn chưa trả
  -- 'da_tra': Đã trả sách
  
  fine_amount DECIMAL(10, 2) NOT NULL DEFAULT 0, -- Tiền phạt (nếu trả trễ)
  fine_paid BOOLEAN NOT NULL DEFAULT FALSE, -- Đã thanh toán phạt chưa
  
  notes TEXT,
  created_by INTEGER NOT NULL REFERENCES users(user_id), -- Thủ thư tạo phiếu mượn
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for book_loans
CREATE INDEX IF NOT EXISTS idx_loans_user ON book_loans(user_id);
CREATE INDEX IF NOT EXISTS idx_loans_book ON book_loans(book_id);
CREATE INDEX IF NOT EXISTS idx_loans_status ON book_loans(status);
CREATE INDEX IF NOT EXISTS idx_loans_due_date ON book_loans(due_date);
CREATE INDEX IF NOT EXISTS idx_loans_reservation ON book_loans(reservation_id);

-- Comments
COMMENT ON TABLE book_loans IS 'Bảng quản lý phiếu mượn sách';
COMMENT ON COLUMN book_loans.reservation_id IS 'Liên kết với đặt trước (NULL nếu cho mượn trực tiếp tại quầy)';
COMMENT ON COLUMN book_loans.status IS 'Trạng thái: dang_muon, qua_han, da_tra';
COMMENT ON COLUMN book_loans.renewed_count IS 'Số lần đã gia hạn';
COMMENT ON COLUMN book_loans.fine_amount IS 'Tiền phạt trả trễ (VNĐ)';

-- ============================================
-- Trigger: Update updated_at timestamp
-- ============================================

-- Trigger function (reuse existing or create new)
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply trigger to book_reservations
DROP TRIGGER IF EXISTS update_book_reservations_updated_at ON book_reservations;
CREATE TRIGGER update_book_reservations_updated_at
    BEFORE UPDATE ON book_reservations
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Apply trigger to book_loans
DROP TRIGGER IF EXISTS update_book_loans_updated_at ON book_loans;
CREATE TRIGGER update_book_loans_updated_at
    BEFORE UPDATE ON book_loans
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- Success message
-- ============================================
DO $$
BEGIN
    RAISE NOTICE 'Migration completed successfully!';
    RAISE NOTICE 'Created tables: book_reservations, book_loans';
    RAISE NOTICE 'Created indexes and triggers';
END $$;
