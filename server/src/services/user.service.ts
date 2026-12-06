import { pool } from '../config/database';
import bcrypt from 'bcrypt';

interface User {
  user_id: number;
  email: string;
  full_name: string;
  phone: string | null;
  address: string | null;
  role: 'reader' | 'librarian' | 'admin';
  status: 'active' | 'suspended' | 'inactive';
  created_at: string;
  updated_at: string;
}

/**
 * Lay danh sach tat ca users
 */
export async function getAllUsers(): Promise<User[]> {
  const result = await pool.query<User>(
    `SELECT user_id, email, full_name, phone, address, role, status, created_at, updated_at
     FROM users
     ORDER BY created_at DESC`
  );

  return result.rows;
}

/**
 * Lay danh sach users chua co the (chi readers)
 */
export async function getUsersWithoutCard(): Promise<User[]> {
  const result = await pool.query<User>(
    `SELECT u.user_id, u.email, u.full_name, u.phone, u.address, u.role, u.status, u.created_at, u.updated_at
     FROM users u
     LEFT JOIN library_cards lc ON u.user_id = lc.user_id
     WHERE lc.card_id IS NULL 
       AND u.status = 'active' 
       AND u.role = 'reader'
     ORDER BY u.created_at DESC`
  );

  return result.rows;
}

/**
 * Lay user theo ID
 */
export async function getUserById(id: number): Promise<User | null> {
  const result = await pool.query<User>(
    'SELECT user_id, email, full_name, phone, address, role, status, created_at, updated_at FROM users WHERE user_id = $1',
    [id]
  );
  return result.rows[0] || null;
}

/**
 * Tim user theo email (cho chuc nang cho muon truc tiep)
 */
export async function findUserByEmail(email: string): Promise<User | null> {
  const result = await pool.query<User>(
    `SELECT user_id, email, full_name, phone, address, role, status, created_at, updated_at 
     FROM users 
     WHERE LOWER(email) = LOWER($1) AND status = 'active'`,
    [email]
  );
  return result.rows[0] || null;
}

/**
 * Tao user moi (admin only)
 */
export async function createUser(data: {
  email: string;
  password: string;
  full_name: string;
  phone?: string;
  address?: string;
  role: 'reader' | 'librarian' | 'admin';
}): Promise<User> {
  // Kiem tra email da ton tai
  const existingUser = await pool.query('SELECT user_id FROM users WHERE email = $1', [data.email]);
  if (existingUser.rows.length > 0) {
    throw new Error('Email da ton tai');
  }

  // Hash password
  const hashedPassword = await bcrypt.hash(data.password, 10);

  const result = await pool.query<User>(
    `INSERT INTO users (email, password_hash, full_name, phone, address, role, status)
     VALUES ($1, $2, $3, $4, $5, $6, 'active')
     RETURNING user_id, email, full_name, phone, address, role, status, created_at, updated_at`,
    [data.email, hashedPassword, data.full_name, data.phone || null, data.address || null, data.role]
  );

  return result.rows[0];
}

/**
 * Cap nhat thong tin user
 */
export async function updateUser(id: number, data: {
  full_name?: string;
  phone?: string;
  address?: string;
  role?: 'reader' | 'librarian' | 'admin';
  status?: 'active' | 'suspended' | 'inactive';
}): Promise<User> {
  const updates: string[] = [];
  const values: any[] = [];
  let paramCount = 1;

  if (data.full_name !== undefined) {
    updates.push(`full_name = $${paramCount++}`);
    values.push(data.full_name);
  }

  if (data.phone !== undefined) {
    updates.push(`phone = $${paramCount++}`);
    values.push(data.phone);
  }

  if (data.address !== undefined) {
    updates.push(`address = $${paramCount++}`);
    values.push(data.address);
  }

  if (data.role !== undefined) {
    updates.push(`role = $${paramCount++}`);
    values.push(data.role);
  }

  if (data.status !== undefined) {
    updates.push(`status = $${paramCount++}`);
    values.push(data.status);
  }

  if (updates.length === 0) {
    throw new Error('Khong co thong tin cap nhat');
  }

  updates.push(`updated_at = CURRENT_TIMESTAMP`);
  values.push(id);

  const result = await pool.query<User>(
    `UPDATE users 
     SET ${updates.join(', ')}
     WHERE user_id = $${paramCount}
     RETURNING user_id, email, full_name, phone, address, role, status, created_at, updated_at`,
    values
  );

  if (result.rows.length === 0) {
    throw new Error('Khong tim thay user');
  }

  return result.rows[0];
}

/**
 * Reset password user
 */
export async function resetUserPassword(id: number, newPassword: string): Promise<void> {
  const hashedPassword = await bcrypt.hash(newPassword, 10);

  const result = await pool.query(
    'UPDATE users SET password_hash = $1, updated_at = CURRENT_TIMESTAMP WHERE user_id = $2',
    [hashedPassword, id]
  );

  if (result.rowCount === 0) {
    throw new Error('Khong tim thay user');
  }
}

/**
 * Xoa user (soft delete - vo hieu hoa)
 */
export async function deactivateUser(id: number): Promise<void> {
  // Kiem tra user co the doc gia hoac phieu muon khong
  const checkCard = await pool.query(
    'SELECT card_id FROM library_cards WHERE user_id = $1',
    [id]
  );

  if (checkCard.rows.length > 0) {
    throw new Error('Khong the vo hieu hoa user co the doc gia. Vui long xoa the truoc.');
  }

  // Soft delete
  const result = await pool.query(
    'UPDATE users SET status = \'inactive\', updated_at = CURRENT_TIMESTAMP WHERE user_id = $1',
    [id]
  );

  if (result.rowCount === 0) {
    throw new Error('Khong tim thay user');
  }
}
