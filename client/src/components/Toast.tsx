/**
 * Toast Notification Component
 * Replaces browser alert() with accessible, dismissible toasts
 * Following Web Design Guidelines
 */

import { useEffect } from 'react';
import './Toast.css';

export interface ToastProps {
  id: string;
  message: string;
  type: 'success' | 'error' | 'warning' | 'info';
  duration?: number;
  onClose: (id: string) => void;
}

export default function Toast({ 
  id, 
  message, 
  type, 
  duration = 5000, 
  onClose 
}: ToastProps) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onClose(id);
    }, duration);

    return () => clearTimeout(timer);
  }, [id, duration, onClose]);

  const icons = {
    success: '✓',
    error: '✕',
    warning: '⚠',
    info: 'ℹ'
  };

  const ariaRole = type === 'error' ? 'alert' : 'status';

  return (
    <div 
      className={`toast toast--${type}`}
      role={ariaRole}
      aria-live="polite"
      aria-atomic="true"
    >
      <span className="toast__icon" aria-hidden="true">
        {icons[type]}
      </span>
      <span className="toast__message">{message}</span>
      <button
        className="toast__close"
        onClick={() => onClose(id)}
        aria-label="Đóng thông báo"
      >
        ✕
      </button>
    </div>
  );
}

// Container component
interface ToastContainerProps {
  toasts: ToastProps[];
  onClose: (id: string) => void;
}

export function ToastContainer({ toasts, onClose }: ToastContainerProps) {
  return (
    <div className="toast-container" aria-live="polite" aria-atomic="false">
      {toasts.map(toast => (
        <Toast key={toast.id} {...toast} onClose={onClose} />
      ))}
    </div>
  );
}
