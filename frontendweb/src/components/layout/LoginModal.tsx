import * as Dialog from '@radix-ui/react-dialog';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { FaFacebookF } from 'react-icons/fa';
import { FcGoogle } from 'react-icons/fc';
import { FiAlertCircle, FiEye, FiEyeOff, FiLock, FiMail, FiX } from 'react-icons/fi';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { clearLoginError, loginUser } from '../../features/auth/authSlice';
import { Spinner } from '../ui/Spinner';
import { cn } from '../../lib/cn';

interface LoginFormValues {
  email: string;
  password: string;
  remember: boolean;
}

// Full local@domain.tld shape — rejects "admin@gmail" (no TLD), accepts "admin@gmail.com".
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface LoginModalProps {
  /** Called right after a successful login — used to close the dialog. */
  onLoggedIn: () => void;
  /** Close the dialog without logging in (used when leaving for the sign-up page). */
  onClose: () => void;
}

/** Login dialog rendered inside the AccountMenu's Dialog.Root. */
export function LoginModal({ onLoggedIn, onClose }: LoginModalProps) {
  const dispatch = useAppDispatch();
  const loginError = useAppSelector((state) => state.auth.loginError);
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    // Validate on blur first (no error until the field has been touched and
    // left), then re-validate on every change so a fixed value clears the
    // error immediately — refocusing alone never clears it, only a valid value does.
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: { email: '', password: '', remember: false },
  });

  // A failed attempt from the last time the dialog was open shouldn't greet the user again.
  useEffect(() => {
    dispatch(clearLoginError());
  }, [dispatch]);

  // Returning the promise keeps react-hook-form's isSubmitting true until the request settles.
  const onSubmit = handleSubmit(async (data) => {
    const result = await dispatch(loginUser(data));
    if (loginUser.fulfilled.match(result)) onLoggedIn();
  });

  return (
    <Dialog.Portal>
      {/* A plain div, not Dialog.Overlay: Radix only renders its own Overlay when
          modal={true}, which would also relock page scroll — we want the dark
          backdrop without losing the ability to scroll the page behind it. */}
      <div className="fixed inset-0 z-50 bg-black/60" aria-hidden="true" />
      <Dialog.Content
        // Stays open until the customer presses X or signs in: no closing by clicking/right-clicking outside,
        // on the backdrop, or with Esc. (X, a successful login and the in-dialog links close it explicitly.)
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => event.preventDefault()}
        className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-[500px] max-h-[94vh] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl bg-white shadow-xl outline-none focus-visible:ring-2 focus-visible:ring-black/20 focus-visible:ring-offset-2">
        <div className="relative px-5 pb-7 pt-9 sm:px-10 sm:pb-8 sm:pt-10">
          <Dialog.Close
            aria-label="ปิด"
            className="absolute right-4 top-4 rounded-full p-1 sm:right-5 sm:top-5 text-slate-400 outline-none hover:bg-slate-100 hover:text-ink focus-visible:ring-2 focus-visible:ring-black/20"
          >
            <FiX size={18} aria-hidden="true" />
          </Dialog.Close>

          <Dialog.Title className="text-center text-xl font-bold text-ink">เข้าสู่ระบบ</Dialog.Title>

          <form onSubmit={onSubmit} className="mt-7 flex flex-col gap-3.5" noValidate>
            <div
              className={cn(
                'auth-input-wrap flex h-[46px] w-full items-center gap-2 rounded-[25px] border px-4',
                errors.email ? 'border-red-500' : 'border-slate-200',
              )}
            >
              <FiMail size={18} strokeWidth={1.8} className="shrink-0 text-[#64748B]" aria-hidden="true" />
              <input
                type="email"
                placeholder="อีเมล"
                autoComplete="email"
                className="auth-input h-full w-full appearance-none rounded-[25px] border-0 bg-transparent text-[15px] font-medium text-ink placeholder:text-[15px] placeholder:font-normal placeholder:text-[#7C8DA6] focus:outline-none focus:ring-0"
                {...register('email', { required: true, pattern: EMAIL_PATTERN })}
              />
            </div>

            <div
              className={cn(
                'auth-input-wrap flex h-[46px] w-full items-center gap-2 rounded-[25px] border px-4',
                errors.password ? 'border-red-500' : 'border-slate-200',
              )}
            >
              <FiLock size={18} strokeWidth={1.8} className="shrink-0 text-[#64748B]" aria-hidden="true" />
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="รหัสผ่าน"
                autoComplete="current-password"
                className="auth-input h-full w-full appearance-none rounded-[25px] border-0 bg-transparent text-[15px] font-medium text-ink placeholder:text-[15px] placeholder:font-normal placeholder:text-[#7C8DA6] focus:outline-none focus:ring-0"
                {...register('password', { required: true })}
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'ซ่อนรหัสผ่าน' : 'แสดงรหัสผ่าน'}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#7C8DA6] transition-colors hover:bg-slate-100"
              >
                {showPassword ? <FiEyeOff size={16} aria-hidden="true" /> : <FiEye size={16} aria-hidden="true" />}
              </button>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-sm leading-5 text-slate-600">
              <input
                type="checkbox"
                className="h-[18px] w-[18px] shrink-0 cursor-pointer rounded-[5px] border-slate-300 text-brand focus:ring-brand"
                {...register('remember')}
              />
              จำฉันเข้าระบบ
            </label>

            {loginError && (
              <p role="alert" className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-xs text-red-600">
                <FiAlertCircle size={14} className="mt-px shrink-0" aria-hidden="true" />
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-1 flex h-[46px] w-full items-center justify-center gap-2 rounded-full bg-brand text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-wait disabled:opacity-70"
            >
              {isSubmitting && <Spinner />}
              {isSubmitting ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ'}
            </button>
          </form>

          <p className="mt-4 text-center text-sm text-slate-400">หรือเข้าสู่ระบบด้วย</p>

          <div className="mt-3.5 flex flex-col gap-3">
            <button
              type="button"
              className="flex h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#3B5998] text-sm font-semibold text-white transition-opacity hover:opacity-90"
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-white">
                <FaFacebookF size={11} className="text-[#1877F2]" aria-hidden="true" />
              </span>
              เข้าสู่ระบบด้วย Facebook
            </button>
            <button
              type="button"
              className="flex h-[46px] w-full items-center justify-center gap-2 rounded-full border border-slate-200 bg-white text-sm font-semibold text-ink transition-colors hover:border-slate-400"
            >
              <FcGoogle size={20} aria-hidden="true" />
              เข้าสู่ระบบด้วย Google
            </button>
          </div>

          <p className="mt-4 text-center text-sm text-slate-500">
            ไม่ใช่สมาชิก?{' '}
            <Link to="/register" onClick={onClose} className="font-medium text-brand hover:text-brand-dark">
              สมัครสมาชิก
            </Link>
          </p>
        </div>

        <div className="border-t border-slate-100 bg-slate-50 py-3.5 text-center">
          <Link to="/forgot-password" onClick={onClose} className="text-sm text-slate-500 hover:text-ink">
            ลืมรหัสผ่าน ?
          </Link>
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  );
}
