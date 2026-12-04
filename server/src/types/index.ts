import type { Request } from 'express';

// Interface cho User trong database
export interface User {
  user_id: number;
  email: string;
  password_hash: string;
  full_name: string;
  phone: string | null;
  address: string | null;
  role: 'reader' | 'librarian' | 'admin';
  status: 'active' | 'suspended' | 'inactive';
  created_at: Date;
  updated_at: Date;
}

// User không bao gồm password (dùng khi trả về client)
export interface UserWithoutPassword {
  user_id: number;
  email: string;
  full_name: string;
  phone: string | null;
  address: string | null;
  role: 'reader' | 'librarian' | 'admin';
  status: 'active' | 'suspended' | 'inactive';
  created_at: Date;
  updated_at: Date;
}

// Payload để tạo JWT token
export interface JwtPayload {
  userId: number;
  email: string;
  role: 'reader' | 'librarian' | 'admin';
}

// Request có thêm thông tin user sau khi authenticate
export interface AuthRequest extends Request {
  user?: JwtPayload;
}

// Response chuẩn của API
export interface ApiResponse<T = any> {
  success: boolean;
  message: string;
  data?: T;
}
