import { forwardRef, useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import type { IconType } from 'react-icons';
import { FiAlertCircle, FiEye, FiEyeOff } from 'react-icons/fi';
import { cn } from '../../lib/cn';

interface AuthInputFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  /** Leading icon; leave out for a plain field. */
  icon?: IconType;
  /** Validation message (e.g. react-hook-form's `errors.x?.message`) — also turns the border red. */
  error?: string;
  /** True once the field has been checked and passed (e.g. `touchedFields.x && !errors.x`) — turns the border green. Ignored while `error` is set. */
  valid?: boolean;
  /** Control inside the right end of the pill, e.g. the show/hide-password button. */
  trailing?: ReactNode;
}

/**
 * Label above a rounded "pill" input with a leading icon — the same look as the login dialog's fields, with a
 * visible label and an error line. Forward-ref'd so it plugs straight into react-hook-form's `register`.
 */
export const AuthInputField = forwardRef<HTMLInputElement, AuthInputFieldProps>(function AuthInputField(
  { label, icon: Icon, error, valid, trailing, required, className, id, ...input },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-[13px] font-semibold text-ink">
        {label}
        {required && <span className="text-brand"> *</span>}
      </label>

      <div
        className={cn(
          'auth-input-wrap flex h-11 w-full items-center gap-2.5 rounded-xl border bg-slate-50 px-3.5 transition-colors focus-within:bg-white',
          error ? 'border-red-500' : valid ? 'border-emerald-500' : 'border-slate-200 focus-within:border-brand',
        )}
      >
        {Icon && <Icon size={17} strokeWidth={1.8} className="shrink-0 text-[#64748B]" aria-hidden="true" />}
        <input
          id={inputId}
          ref={ref}
          aria-required={required || undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={cn(
            'auth-input h-full w-full min-w-0 appearance-none border-0 bg-transparent text-sm text-ink placeholder:text-sm placeholder:text-[#7C8DA6] focus:outline-none focus:ring-0',
            className,
          )}
          {...input}
        />
        {trailing}
      </div>

      {error && (
        <p id={errorId} role="alert" className="flex items-center gap-1.5 text-xs text-red-500">
          <FiAlertCircle size={13} className="shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
});

/** AuthInputField for passwords, with the show / hide button. */
export const AuthPasswordField = forwardRef<HTMLInputElement, Omit<AuthInputFieldProps, 'trailing' | 'type'>>(
  function AuthPasswordField(props, ref) {
    const [visible, setVisible] = useState(false);
    return (
      <AuthInputField
        {...props}
        ref={ref}
        type={visible ? 'text' : 'password'}
        trailing={
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#7C8DA6] transition-colors hover:bg-slate-100 hover:text-ink"
          >
            {visible ? <FiEyeOff size={16} aria-hidden="true" /> : <FiEye size={16} aria-hidden="true" />}
          </button>
        }
      />
    );
  },
);
