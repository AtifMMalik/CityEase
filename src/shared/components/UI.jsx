import React, { useEffect, useRef } from 'react';
import { Phone, Loader2, AlertCircle, X } from 'lucide-react';
import { STATUS_META, SEVERITY_META } from '../constants';

export function BrandMark({ size = 32, showText = true, subtitle = '' }) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="64" height="64" rx="14" fill="#0B3D5C" />
        <path
          d="M10 38h7l4-10 5 18 5-14 3 6h5V22l5-5 5 5v16h5"
          stroke="#ffffff"
          strokeWidth="3.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M21 28l5 18 5-14"
          stroke="#0F9D8A"
          strokeWidth="3.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="49" cy="15" r="4" fill="#0F9D8A" />
      </svg>
      {showText && (
        <div className="leading-tight">
          <div className="font-semibold tracking-tight text-[#0B3D5C] text-base">
            City<span className="text-[#0F9D8A]">Ease</span>
          </div>
          {subtitle && <div className="text-[11px] font-medium text-[#52606D]">{subtitle}</div>}
        </div>
      )}
    </div>
  );
}

export function StatusBadge({ status }) {
  const meta = STATUS_META[status] || STATUS_META.submitted;
  return (
    <span
      className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-medium border whitespace-nowrap ${meta.bg} ${meta.text} ${meta.border}`}
    >
      {meta.label}
    </span>
  );
}

export function SeverityBadge({ severity }) {
  const meta = SEVERITY_META[severity] || SEVERITY_META.info;
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border uppercase tracking-wide whitespace-nowrap ${meta.bg} ${meta.text} ${meta.border}`}
    >
      {meta.label}
    </span>
  );
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  loading = false,
  className = '',
  type = 'button',
  ...props
}) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-lg transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed min-h-[44px]';
  const sizes = {
    sm: 'px-3 py-1.5 text-sm min-h-[38px]',
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-5 py-3 text-base',
  };
  const variants = {
    primary: 'bg-[#0B3D5C] text-white hover:bg-[#082F47]',
    accent: 'bg-[#0F9D8A] text-white hover:bg-[#0B8071]',
    secondary: 'bg-white text-[#17202A] border border-[#CBD5E1] hover:bg-[#F1F5F9]',
    ghost: 'bg-transparent text-[#0B3D5C] hover:bg-[#EBF2F6]',
    emergency: 'bg-[#D64045] text-white hover:bg-[#B83236]',
  };
  return (
    <button
      type={type}
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Card({ children, className = '', ...props }) {
  return (
    <div
      className={`bg-white border border-[#E2E8F0] rounded-lg ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function Call112Button({ compact = false, className = '' }) {
  return (
    <a
      href="tel:112"
      className={`inline-flex items-center justify-center gap-2 rounded-lg bg-[#D64045] hover:bg-[#B83236] text-white font-semibold transition-colors min-h-[44px] ${
        compact ? 'px-3 text-sm' : 'px-4 py-2.5 text-sm w-full sm:w-auto'
      } ${className}`}
      aria-label="Call emergency services 112"
    >
      <Phone className="w-4 h-4" aria-hidden="true" />
      Call 112
    </a>
  );
}

export function LoadingState({ label = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-[#52606D]" role="status" aria-live="polite">
      <Loader2 className="w-6 h-6 animate-spin text-[#0B3D5C] mb-2" aria-hidden="true" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-4 bg-white border border-dashed border-[#CBD5E1] rounded-lg">
      {Icon && (
        <div className="w-11 h-11 rounded-lg bg-[#EBF2F6] text-[#0B3D5C] flex items-center justify-center mb-3">
          <Icon className="w-5 h-5" aria-hidden="true" />
        </div>
      )}
      <h3 className="text-base font-semibold text-[#17202A]">{title}</h3>
      {description && <p className="text-sm text-[#52606D] mt-1 max-w-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div
      className="flex items-start gap-2.5 p-3.5 rounded-lg bg-[#FCEBEC] border border-[#F2B8BA] text-[#8E2226] text-sm"
      role="alert"
    >
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
      <div className="flex-1">{message}</div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="text-xs font-semibold underline cursor-pointer shrink-0"
        >
          Retry
        </button>
      )}
    </div>
  );
}

/**
 * Accessible native <dialog> modal following Modern Web Guidance.
 * Uses showModal() — no redundant role="dialog" or aria-modal needed.
 */
export function NativeDialog({ open, onClose, title, titleId, maxWidth = 'max-w-lg', children }) {
  const ref = useRef(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const handleClose = () => {
      dialog.returnValue = '';
      onClose?.();
    };
    dialog.addEventListener('close', handleClose);
    return () => dialog.removeEventListener('close', handleClose);
  }, [onClose]);

  const handlePointerDown = (e) => {
    const dialog = ref.current;
    if (!dialog) return;
    const r = dialog.getBoundingClientRect();
    const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    if (outside) dialog.close();
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onPointerDown={handlePointerDown}
      className={`m-auto w-[calc(100%-24px)] ${maxWidth} p-0 rounded-lg border border-[#E2E8F0] bg-white text-[#17202A] shadow-xl`}
    >
      <div className="flex items-center justify-between px-5 py-4 border-b border-[#E2E8F0]">
        <h1 id={titleId} className="text-lg font-semibold text-[#0B3D5C] m-0">
          {title}
        </h1>
        <button
          type="button"
          onClick={() => ref.current?.close()}
          aria-label="Close dialog"
          className="inline-flex items-center justify-center w-9 h-9 rounded-lg text-[#52606D] hover:bg-[#F1F5F9] cursor-pointer"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>
      <div className="p-5 max-h-[82vh] overflow-y-auto thin-scroll">{children}</div>
    </dialog>
  );
}
