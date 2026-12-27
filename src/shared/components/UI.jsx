import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Phone, Loader2, AlertCircle, X, ArrowLeft } from 'lucide-react';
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
        className="shrink-0 rounded-[9px] shadow-[0_1px_2px_rgba(0,0,0,0.14)]"
      >
        <rect width="64" height="64" rx="14" fill="var(--primary)" />
        <path
          d="M10 38h7l4-10 5 18 5-14 3 6h5V22l5-5 5 5v16h5"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M21 28l5 18 5-14"
          stroke="var(--live-dot)"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="49" cy="15" r="4" fill="var(--live-dot)" />
      </svg>
      {showText && (
        <div className="leading-tight">
          <div className="font-display font-bold tracking-tight text-text text-[15.5px]">
            City<span className="text-accent-text">Ease</span>
          </div>
          {subtitle && (
            <div className="text-[11px] font-medium text-muted tracking-[0.01em]">
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function StatusBadge({ status }) {
  const meta = STATUS_META[status] || STATUS_META.submitted;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border whitespace-nowrap shrink-0 ${meta.bg} ${meta.text} ${meta.border}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dot}`} aria-hidden="true" />
      {meta.label}
    </span>
  );
}

export function SeverityBadge({ severity }) {
  const meta = SEVERITY_META[severity] || SEVERITY_META.info;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border uppercase tracking-wider whitespace-nowrap shrink-0 ${meta.bg} ${meta.text} ${meta.border}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dot}`} aria-hidden="true" />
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
    'inline-flex items-center justify-center gap-2 font-semibold rounded-xl transition-all duration-150 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed min-h-[44px] active:scale-[0.985]';
  const sizes = {
    sm: 'px-3 py-1.5 text-xs sm:text-[13px] min-h-[36px] rounded-[10px]',
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-5 py-3 text-[15px]',
  };
  const variants = {
    primary: 'bg-primary text-white hover:bg-primary-hover shadow-[0_1px_2px_rgba(0,0,0,0.2)]',
    accent: 'bg-accent text-white hover:bg-accent-hover shadow-[0_1px_2px_rgba(0,0,0,0.18)]',
    terracotta: 'bg-tile-1 text-white hover:bg-tile-1-hover shadow-[0_1px_2px_rgba(0,0,0,0.2)]',
    secondary: 'bg-surface text-text border border-border-strong/70 hover:bg-surface-subtle hover:border-border-strong shadow-[0_1px_2px_rgba(0,0,0,0.03)]',
    ghost: 'bg-transparent text-primary hover:bg-surface-muted',
    emergency: 'bg-emergency text-white hover:bg-emergency-hover shadow-[0_1px_2px_rgba(192,46,52,0.26)]',
  };
  return (
    <button
      type={type}
      className={`${base} ${sizes[size]} ${variants[variant] || variants.primary} ${className}`}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading && <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Card({ children, className = '', interactive = false, ...props }) {
  return (
    <div
      className={`${interactive ? 'surface-card-interactive' : 'surface-card'} rounded-2xl ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function PageHeader({ eyebrow, title, description, backTo, backLabel = 'Back', action }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-2.5 min-w-0">
        {backTo && (
          <Link
            to={backTo}
            aria-label={backLabel}
            className="mt-0.5 w-10 h-10 rounded-xl border border-border bg-surface hover:bg-surface-muted hover:border-border-strong inline-flex items-center justify-center text-primary shrink-0 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          </Link>
        )}
        <div className="min-w-0">
          {eyebrow && (
            <div className="text-[11px] font-mono font-semibold text-muted tracking-wider uppercase mb-0.5">
              {eyebrow}
            </div>
          )}
          <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.025em] text-text m-0 leading-tight">
            {title}
          </h1>
          {description && (
            <p className="text-xs sm:text-[13.5px] text-muted mt-0.5 m-0 leading-relaxed max-w-2xl">
              {description}
            </p>
          )}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function Call112Button({ compact = false, className = '' }) {
  return (
    <a
      href="tel:112"
      className={`inline-flex items-center justify-center gap-2 rounded-full bg-emergency hover:bg-emergency-hover text-white font-semibold transition-all duration-150 shadow-[0_1px_3px_rgba(192,46,52,0.28)] min-h-[40px] no-underline active:scale-[0.98] ${
        compact ? 'px-3.5 text-xs sm:text-[13px] min-h-[38px]' : 'px-4 py-2.5 text-sm w-full sm:w-auto min-h-[44px]'
      } ${className}`}
      aria-label="Call emergency services 112"
    >
      <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span className="whitespace-nowrap">Call 112</span>
    </a>
  );
}

export function LoadingState({ label = 'Loading...' }) {
  return (
    <div
      className="flex flex-col items-center justify-center py-14 text-muted"
      role="status"
      aria-live="polite"
    >
      <Loader2 className="w-6 h-6 animate-spin text-primary mb-2.5" aria-hidden="true" />
      <p className="text-sm font-medium m-0">{label}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-5 bg-surface border border-dashed border-border-strong/60 rounded-2xl">
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-surface-muted text-primary flex items-center justify-center mb-3.5 border border-border">
          <Icon className="w-5 h-5" aria-hidden="true" />
        </div>
      )}
      <h3 className="text-base font-bold text-text m-0">{title}</h3>
      {description && (
        <p className="text-sm text-muted mt-1.5 max-w-sm leading-relaxed m-0">
          {description}
        </p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div
      className="flex items-start gap-2.5 p-3.5 rounded-xl bg-emergency-soft border border-emergency-border text-emergency-text text-sm"
      role="alert"
    >
      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
      <div className="flex-1 leading-snug">{message}</div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="text-xs font-semibold underline cursor-pointer shrink-0 hover:opacity-80"
        >
          Retry
        </button>
      )}
    </div>
  );
}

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
      className={`cityease-dialog m-auto w-[calc(100%-24px)] ${maxWidth} p-0 rounded-2xl border border-border bg-surface text-text shadow-[0_24px_48px_-12px_rgba(0,0,0,0.2)]`}
    >
      <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-surface-subtle">
        <h1 id={titleId} className="text-[16px] font-bold tracking-tight text-text m-0">
          {title}
        </h1>
        <button
          type="button"
          onClick={() => ref.current?.close()}
          aria-label="Close dialog"
          className="inline-flex items-center justify-center w-9 h-9 rounded-xl text-muted hover:bg-surface-muted hover:text-text cursor-pointer transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
      <div className="p-5 max-h-[82vh] overflow-y-auto thin-scroll">{children}</div>
    </dialog>
  );
}
