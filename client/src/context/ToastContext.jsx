import { createContext, useCallback, useContext, useState } from 'react';
import { Toast, ToastContainer } from 'react-bootstrap';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((title, message, variant = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, title, message, variant }]);
  }, []);

  const notifyError = useCallback(
    (err, fallback = 'Operation failed') => {
      if (err?.status === 409) {
        pushToast('409 Conflict — Illegal State Transition', err.message, 'warning');
      } else if (err?.status === 403) {
        pushToast('403 Forbidden — Role Permission Denied', err.message, 'danger');
      } else {
        pushToast('Error', err?.message || fallback, 'danger');
      }
    },
    [pushToast]
  );

  const notifySuccess = useCallback(
    (title, message) => {
      pushToast(title, message, 'success');
    },
    [pushToast]
  );

  const renderIcon = (variant) => {
    if (variant === 'success') return <CheckCircle2 size={16} className="text-success" />;
    if (variant === 'warning') return <AlertTriangle size={16} className="text-warning" />;
    if (variant === 'danger') return <ShieldAlert size={16} className="text-danger" />;
    return <Info size={16} className="text-primary" />;
  };

  return (
    <ToastContext.Provider value={{ pushToast, notifyError, notifySuccess }}>
      {children}
      <ToastContainer className="cc-toast-stack" position="top-end">
        {toasts.map((t) => (
          <Toast
            key={t.id}
            onClose={() => dismissToast(t.id)}
            delay={6500}
            autohide
            className="shadow border-0 mb-2"
          >
            <Toast.Header className="d-flex justify-content-between align-items-center">
              <div className="d-flex align-items-center gap-2 me-auto fw-semibold">
                {renderIcon(t.variant)}
                <span>{t.title}</span>
              </div>
            </Toast.Header>
            <Toast.Body
              className={
                t.variant === 'danger'
                  ? 'bg-danger bg-opacity-10 text-dark'
                  : t.variant === 'warning'
                    ? 'bg-warning bg-opacity-10 text-dark'
                    : t.variant === 'success'
                      ? 'bg-success bg-opacity-10 text-dark'
                      : 'bg-white'
              }
            >
              {t.message}
            </Toast.Body>
          </Toast>
        ))}
      </ToastContainer>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
