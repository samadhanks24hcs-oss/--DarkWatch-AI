import React, { useEffect } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Info,
  ShieldAlert,
  X,
} from 'lucide-react';
import { InvestigationStatus, ThreatSeverity } from '../types';
import { useApp } from '../context/AppContext';

const SEVERITY_TEXT_COLORS: Record<ThreatSeverity, string> = {
  Critical: 'text-[#EF4444]',
  High: 'text-[#F59E0B]',
  Medium: 'text-[#06B6D4]',
  Low: 'text-[#22C55E]',
};

/**
 * Clean severity indicator combining explicit icon + text label (no static pill capsules).
 */
export const SeverityLabel: React.FC<{ severity: ThreatSeverity }> = ({ severity }) => {
  const Icon =
    severity === 'Critical'
      ? ShieldAlert
      : severity === 'High'
        ? AlertTriangle
        : severity === 'Medium'
          ? AlertCircle
          : CheckCircle2;
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${SEVERITY_TEXT_COLORS[severity]}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {severity}
    </span>
  );
};

export const StatusText: React.FC<{ status: InvestigationStatus }> = ({ status }) => {
  const color =
    status === 'Resolved'
      ? 'text-[#22C55E]'
      : status === 'In Progress'
        ? 'text-[#3B82F6]'
        : status === 'Under Review'
          ? 'text-[#8B5CF6]'
          : 'text-[#F59E0B]';
  return <span className={`text-xs font-medium whitespace-nowrap ${color}`}>{status}</span>;
};

export const PageHeader: React.FC<{
  title: string;
  description: string;
  actions?: React.ReactNode;
}> = ({ title, description, actions }) => (
  <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b dw-divider pb-5 mb-6">
    <div className="min-w-0">
      <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-tight dw-text-primary">
        {title}
      </h1>
      <p className="mt-1 text-sm dw-text-secondary max-w-3xl">{description}</p>
    </div>
    {actions && (
      <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>
    )}
  </div>
);

export const EmptyState: React.FC<{
  icon: React.ElementType;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon: Icon, title, description, action }) => (
  <div className="dw-surface rounded-xl px-6 py-12 text-center flex flex-col items-center justify-center">
    <div className="dw-surface-subtle h-12 w-12 rounded-xl flex items-center justify-center mb-4">
      <Icon className="h-6 w-6 dw-text-secondary" aria-hidden="true" />
    </div>
    <h3 className="font-display text-base font-semibold dw-text-primary">{title}</h3>
    <p className="mt-1.5 text-sm dw-text-secondary max-w-md">{description}</p>
    {action && <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">{action}</div>}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'md' | 'lg' | 'xl';
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, size = 'md', children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const widthClass =
    size === 'xl' ? 'max-w-3xl' : size === 'lg' ? 'max-w-2xl' : 'max-w-lg';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className={`dw-surface w-full ${widthClass} rounded-xl shadow-2xl max-h-[90vh] flex flex-col`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b dw-divider px-6 py-4">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold dw-text-primary truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs dw-text-secondary">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg dw-text-secondary hover:dw-text-primary hover:bg-white/5 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({
  open,
  title,
  description,
  confirmLabel,
  destructive = true,
  onConfirm,
  onCancel,
}) => (
  <Modal open={open} onClose={onCancel} title={title} size="md">
    <p className="text-sm dw-text-secondary leading-relaxed">{description}</p>
    <div className="mt-6 flex items-center justify-end gap-2.5">
      <button
        type="button"
        onClick={onCancel}
        className="px-4 py-2 text-sm font-medium rounded-lg dw-surface-subtle dw-text-primary hover:opacity-90 transition-opacity whitespace-nowrap"
      >
        Cancel
      </button>
      <button
        type="button"
        onClick={() => {
          onConfirm();
          onCancel();
        }}
        className={`px-4 py-2 text-sm font-medium text-white rounded-lg transition-opacity hover:opacity-90 whitespace-nowrap ${
          destructive ? 'bg-[#EF4444]' : 'bg-[#3B82F6]'
        }`}
      >
        {confirmLabel}
      </button>
    </div>
  </Modal>
);

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useApp();
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2 max-w-sm w-full pointer-events-none no-print"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'error'
            ? AlertCircle
            : toast.type === 'info'
              ? Info
              : CheckCircle2;
        const iconColor =
          toast.type === 'error'
            ? 'text-[#EF4444]'
            : toast.type === 'info'
              ? 'text-[#06B6D4]'
              : 'text-[#22C55E]';
        return (
          <div
            key={toast.id}
            className="pointer-events-auto dw-surface rounded-xl px-4 py-3 shadow-xl flex items-start gap-3"
          >
            <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${iconColor}`} />
            <p className="text-sm dw-text-primary flex-1 leading-snug">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="dw-text-muted hover:dw-text-primary"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

export const SimulatedNotice: React.FC<{ text: string }> = ({ text }) => (
  <div className="dw-surface-subtle rounded-lg px-4 py-2.5 text-xs dw-text-secondary flex items-start gap-2.5 mb-5">
    <Info className="h-4 w-4 text-[#06B6D4] shrink-0 mt-0.5" aria-hidden="true" />
    <span>{text}</span>
  </div>
);
