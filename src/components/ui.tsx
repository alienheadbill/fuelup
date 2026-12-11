import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');
export { cx };

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'amber';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-on-accent hover:brightness-105 active:brightness-95',
  secondary: 'bg-raised text-ink hover:brightness-[0.98] dark:hover:brightness-110',
  ghost: 'text-accent-ink hover:bg-accent-soft',
  danger: 'bg-caution-soft text-caution hover:brightness-[0.98]',
  amber: 'bg-amber-soft text-amber hover:brightness-[0.98]',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  block,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' | 'lg'; icon?: IconName; block?: boolean }) {
  const sizes = { sm: 'min-h-9 px-3 text-sm gap-1.5', md: 'min-h-11 px-4 text-[15px] gap-2', lg: 'min-h-13 px-5 text-base gap-2' };
  return (
    <button
      type="button"
      className={cx(
        'inline-flex items-center justify-center rounded-full font-semibold transition select-none disabled:opacity-45 disabled:pointer-events-none',
        VARIANTS[variant],
        sizes[size],
        block && 'w-full',
        className,
      )}
      {...rest}
    >
      {icon && <Icon name={icon} size={size === 'sm' ? 17 : 19} />}
      {children}
    </button>
  );
}

export function IconButton({ icon, label, className, size = 22, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string; size?: number }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx('inline-flex h-11 w-11 items-center justify-center rounded-full text-muted transition hover:bg-raised hover:text-ink disabled:opacity-40', className)}
      {...rest}
    >
      <Icon name={icon} size={size} />
    </button>
  );
}

export function Card({ children, className, as: As = 'section', ...rest }: { children: ReactNode; className?: string; as?: 'section' | 'div' | 'article' | 'li' } & Record<string, unknown>) {
  return (
    <As className={cx('rounded-[var(--radius-card)] bg-surface p-4 shadow-[0_1px_0_rgba(0,0,0,0.03)] ring-1 ring-line/60', className)} {...rest}>
      {children}
    </As>
  );
}

export function SectionTitle({ children, action, id }: { children: ReactNode; action?: ReactNode; id?: string }) {
  return (
    <div className="mb-2 mt-6 flex items-center justify-between px-1 first:mt-0">
      <h2 id={id} className="text-[13px] font-semibold uppercase tracking-wide text-muted">
        {children}
      </h2>
      {action}
    </div>
  );
}

export function ScreenHeader({ title, subtitle, actions, onBack }: { title: string; subtitle?: ReactNode; actions?: ReactNode; onBack?: () => void }) {
  return (
    <header className="pt-safe sticky top-0 z-20 -mx-4 mb-3 bg-bg/90 px-4 backdrop-blur-md md:static md:mx-0 md:bg-transparent md:px-0 md:backdrop-blur-none">
      <div className="flex min-h-14 items-center gap-2 pt-2">
        {onBack && <IconButton icon="left" label="Back" onClick={onBack} className="-ml-3" />}
        <div className="min-w-0 flex-1">
          <h1 className="truncate font-display text-[28px] font-bold leading-tight tracking-tight">{title}</h1>
          {subtitle && <div className="text-sm text-muted">{subtitle}</div>}
        </div>
        {actions && <div className="flex items-center gap-1">{actions}</div>}
      </div>
    </header>
  );
}

/** Modal bottom sheet (centered dialog on wide screens). */
export function Sheet({ open, onClose, title, children, footer, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && ref.current) {
        const f = ref.current.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => ref.current?.focus());
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center" role="presentation">
      <div className="animate-fade absolute inset-0 bg-black/45" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cx(
          'animate-sheet relative flex max-h-[92dvh] w-full flex-col rounded-t-[1.75rem] bg-surface shadow-2xl outline-none md:rounded-[1.75rem]',
          wide ? 'md:max-w-2xl' : 'md:max-w-lg',
        )}
      >
        <div className="flex items-center gap-2 border-b border-line/70 px-5 pb-3 pt-3">
          <div className="absolute left-1/2 top-1.5 h-1 w-10 -translate-x-1/2 rounded-full bg-line md:hidden" aria-hidden="true" />
          <h2 id={titleId} className="flex-1 pt-2 text-lg font-semibold">
            {title}
          </h2>
          <IconButton icon="x" label="Close" onClick={onClose} className="-mr-2 mt-1" />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-5 py-4">{children}</div>
        {footer && <div className="border-t border-line/70 px-5 pt-3" style={{ paddingBottom: "max(env(safe-area-inset-bottom), 0.75rem)" }}>{footer}</div>}
        {!footer && <div className="pb-safe" />}
      </div>
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label, size = 'md' }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; label: string; size?: 'sm' | 'md' }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded-full bg-raised p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'flex-1 rounded-full px-3 font-semibold transition',
            size === 'sm' ? 'min-h-8 text-[13px]' : 'min-h-10 text-sm',
            value === o.value ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: ReactNode }) {
  const id = useId();
  return (
    <div className="flex min-h-12 items-center gap-3 py-1.5">
      <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer">
        <div className="text-[15px] font-medium">{label}</div>
        {description && <div className="text-[13px] text-muted">{description}</div>}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cx('relative h-8 w-13 shrink-0 rounded-full transition', checked ? 'bg-accent' : 'bg-line')}
      >
        <span className={cx('absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all', checked ? 'left-6' : 'left-1')} />
      </button>
    </div>
  );
}

export function Field({ label, hint, children }: { label: ReactNode; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-[13px] font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-faint">{hint}</span>}
    </label>
  );
}

export const inputClass =
  'w-full min-w-0 min-h-11 rounded-xl bg-raised px-3 text-ink placeholder:text-faint outline-none ring-1 ring-transparent focus:ring-accent transition';

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(inputClass, props.className)} />;
}

/** Numeric input that allows an empty value (null). */
export function NumberInput({ value, onChange, min, max, step, placeholder, suffix, id, ariaLabel }: { value: number | null; onChange: (v: number | null) => void; min?: number; max?: number; step?: number; placeholder?: string; suffix?: string; id?: string; ariaLabel?: string }) {
  const [text, setText] = useState(value === null ? '' : String(value));
  useEffect(() => {
    setText((t) => (Number(t) === value && t !== '' ? t : value === null ? '' : String(value)));
  }, [value]);
  return (
    <div className="relative">
      <input
        id={id}
        aria-label={ariaLabel}
        inputMode="decimal"
        type="text"
        value={text}
        placeholder={placeholder}
        className={cx(inputClass, suffix && 'pr-14', 'tabular')}
        onChange={(e) => {
          const t = e.target.value.replace(/[^0-9.]/g, '');
          setText(t);
          if (t === '') return onChange(null);
          const n = Number(t);
          if (!Number.isNaN(n)) onChange(n);
        }}
        onBlur={() => {
          if (text === '') return;
          let n = Number(text);
          if (Number.isNaN(n)) n = 0;
          if (min !== undefined) n = Math.max(min, n);
          if (max !== undefined) n = Math.min(max, n);
          if (step) n = Math.round(n / step) * step;
          n = Math.round(n * 100) / 100;
          setText(String(n));
          onChange(n);
        }}
      />
      {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-faint">{suffix}</span>}
    </div>
  );
}

export function Chip({ children, tone = 'neutral', className }: { children: ReactNode; tone?: 'neutral' | 'accent' | 'amber' | 'caution'; className?: string }) {
  const tones = {
    neutral: 'bg-raised text-muted',
    accent: 'bg-accent-soft text-accent-ink',
    amber: 'bg-amber-soft text-amber',
    caution: 'bg-caution-soft text-caution',
  };
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold', tones[tone], className)}>{children}</span>;
}

export function EmptyState({ icon, title, children, action }: { icon: IconName; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-accent-soft text-accent-ink">
        <Icon name={icon} size={26} />
      </div>
      <div className="font-semibold">{title}</div>
      {children && <div className="mt-1 max-w-sm text-sm text-muted">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Stepper({ value, onChange, min = 1, max = 10, step = 1, label, format }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; label: string; format?: (v: number) => string }) {
  const round = (n: number) => Math.round(n * 100) / 100;
  return (
    <div className="flex items-center gap-1 rounded-full bg-raised p-1" role="group" aria-label={label}>
      <button type="button" aria-label={`Decrease ${label}`} className="flex h-9 w-9 items-center justify-center rounded-full text-lg font-semibold text-ink hover:bg-surface disabled:opacity-40" disabled={value <= min} onClick={() => onChange(round(Math.max(min, value - step)))}>
        −
      </button>
      <span className="tabular min-w-12 text-center text-sm font-semibold" aria-live="polite">
        {format ? format(value) : value}
      </span>
      <button type="button" aria-label={`Increase ${label}`} className="flex h-9 w-9 items-center justify-center rounded-full text-lg font-semibold text-ink hover:bg-surface disabled:opacity-40" disabled={value >= max} onClick={() => onChange(round(Math.min(max, value + step)))}>
        +
      </button>
    </div>
  );
}

// ───── Toasts ─────
interface Toast {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
}
const ToastCtx = createContext<(text: string, action?: Toast['action']) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const show = useCallback((text: string, action?: Toast['action']) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text, action }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), action ? 6000 : 3200);
  }, []);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+0.75rem)] z-[60] flex flex-col items-center gap-2 px-4" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="animate-sheet pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-sm font-medium text-bg shadow-xl">
            <span>{t.text}</span>
            {t.action && (
              <button
                type="button"
                className="font-semibold text-accent underline-offset-2 hover:underline"
                style={{ color: 'var(--c-accent-soft)' }}
                onClick={() => {
                  t.action!.run();
                  setToasts((x) => x.filter((y) => y.id !== t.id));
                }}
              >
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  return useContext(ToastCtx);
}

export function ListRow({ children, onClick, className }: { children: ReactNode; onClick?: () => void; className?: string }) {
  const C = onClick ? 'button' : 'div';
  return (
    <C type={onClick ? 'button' : undefined} onClick={onClick} className={cx('flex min-h-12 w-full items-center gap-3 py-2 text-left', onClick && 'rounded-xl transition hover:bg-raised/60 -mx-2 px-2', className)}>
      {children}
    </C>
  );
}
