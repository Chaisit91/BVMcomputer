import * as Dialog from '@radix-ui/react-dialog';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { FiAlertCircle, FiEye, FiEyeOff, FiLock, FiMail, FiPhone, FiUser, FiX } from 'react-icons/fi';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { clearLoginError, loginWithGoogle, registerUser } from '../../features/auth/authSlice';
import { Spinner } from '../ui/Spinner';
import { cn } from '../../lib/cn';
import { GoogleSignInButton } from './GoogleSignInButton';

interface RegisterFormValues {
  name: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  agreeToTerms: boolean;
}

// Full local@domain.tld shape — rejects "admin@gmail" (no TLD), accepts "admin@gmail.com".
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Thai mobile numbers: 10 digits starting with 0.
const PHONE_PATTERN = /^0\d{9}$/;

interface RegisterModalProps {
  /** Called right after a successful registration — used to close the dialog. */
  onRegistered: () => void;
  /** Switches the open dialog back over to the login form. */
  onSwitchToLogin: () => void;
}

/** Register dialog rendered inside the AccountMenu's Dialog.Root. */
export function RegisterModal({ onRegistered, onSwitchToLogin }: RegisterModalProps) {
  const dispatch = useAppDispatch();
  const loginError = useAppSelector((state) => state.auth.loginError);
  const [showPassword, setShowPassword] = useState(false);
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: { name: '', email: '', phone: '', password: '', confirmPassword: '', agreeToTerms: false },
  });

  const password = watch('password');

  const onSubmit = handleSubmit(async (data) => {
    dispatch(clearLoginError());
    const result = await dispatch(registerUser(data));
    if (registerUser.fulfilled.match(result)) onRegistered();
  });

  const handleGoogleCredential = async (credential: string) => {
    const result = await dispatch(loginWithGoogle(credential));
    if (loginWithGoogle.fulfilled.match(result)) onRegistered();
  };

  return (
    <Dialog.Portal>
      <div className="fixed inset-0 z-50 bg-black/60" aria-hidden="true" />
      <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[92vw] max-w-sm -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-2xl bg-white shadow-xl outline-none focus-visible:ring-2 focus-visible:ring-black/20 focus-visible:ring-offset-2">
        <div className="relative max-h-[90vh] overflow-y-auto px-6 pb-6 pt-8">
          <Dialog.Close
            aria-label="ปิด"
            className="absolute right-4 top-4 rounded-full p-1 text-slate-400 outline-none hover:bg-slate-100 hover:text-ink focus-visible:ring-2 focus-visible:ring-black/20"
          >
            <FiX size={18} aria-hidden="true" />
          </Dialog.Close>

          <Dialog.Title className="text-center text-lg font-bold text-ink">สมัครสมาชิก</Dialog.Title>

          <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-3" noValidate>
            <div
              className={cn(
                'auth-input-wrap flex h-[50px] w-full items-center gap-2 rounded-[25px] border px-4',
                errors.name ? 'border-red-500' : 'border-slate-200',
              )}
            >
              <FiUser size={18} strokeWidth={1.8} className="shrink-0 text-[#64748B]" aria-hidden="true" />
              <input
                type="text"
                placeholder="ชื่อ-นามสกุล"
                autoComplete="name"
                className="auth-input h-full w-full appearance-none rounded-[25px] border-0 bg-transparent text-[15px] font-medium text-ink placeholder:text-[15px] placeholder:font-normal placeholder:text-[#7C8DA6] focus:outline-none focus:ring-0"
                {...register('name', { required: true })}
              />
            </div>

            <div
              className={cn(
                'auth-input-wrap flex h-[50px] w-full items-center gap-2 rounded-[25px] border px-4',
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
                'auth-input-wrap flex h-[50px] w-full items-center gap-2 rounded-[25px] border px-4',
                errors.phone ? 'border-red-500' : 'border-slate-200',
              )}
            >
              <FiPhone size={18} strokeWidth={1.8} className="shrink-0 text-[#64748B]" aria-hidden="true" />
              <input
                type="tel"
                placeholder="เบอร์โทรศัพท์"
                autoComplete="tel"
                className="auth-input h-full w-full appearance-none rounded-[25px] border-0 bg-transparent text-[15px] font-medium text-ink placeholder:text-[15px] placeholder:font-normal placeholder:text-[#7C8DA6] focus:outline-none focus:ring-0"
                {...register('phone', { required: true, pattern: PHONE_PATTERN })}
              />
            </div>

            <div
              className={cn(
                'auth-input-wrap flex h-[50px] w-full items-center gap-2 rounded-[25px] border px-4',
                errors.password ? 'border-red-500' : 'border-slate-200',
              )}
            >
              <FiLock size={18} strokeWidth={1.8} className="shrink-0 text-[#64748B]" aria-hidden="true" />
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="รหัสผ่าน (อย่างน้อย 8 ตัวอักษร)"
                autoComplete="new-password"
                className="auth-input h-full w-full appearance-none rounded-[25px] border-0 bg-transparent text-[15px] font-medium text-ink placeholder:text-[15px] placeholder:font-normal placeholder:text-[#7C8DA6] focus:outline-none focus:ring-0"
                {...register('password', { required: true, minLength: 8 })}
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

            <div
              className={cn(
                'auth-input-wrap flex h-[50px] w-full items-center gap-2 rounded-[25px] border px-4',
                errors.confirmPassword ? 'border-red-500' : 'border-slate-200',
              )}
            >
              <FiLock size={18} strokeWidth={1.8} className="shrink-0 text-[#64748B]" aria-hidden="true" />
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="ยืนยันรหัสผ่าน"
                autoComplete="new-password"
                className="auth-input h-full w-full appearance-none rounded-[25px] border-0 bg-transparent text-[15px] font-medium text-ink placeholder:text-[15px] placeholder:font-normal placeholder:text-[#7C8DA6] focus:outline-none focus:ring-0"
                {...register('confirmPassword', { required: true, validate: (value) => value === password || 'รหัสผ่านไม่ตรงกัน' })}
              />
            </div>
            {errors.confirmPassword && <p className="-mt-2 text-xs text-red-500">{errors.confirmPassword.message}</p>}

            <label className="flex items-start gap-2 text-xs text-slate-500">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-brand focus:ring-brand"
                {...register('agreeToTerms', { required: true })}
              />
              ฉันยอมรับเงื่อนไขการใช้งานและนโยบายความเป็นส่วนตัว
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
              className="mt-1 flex h-[50px] w-full items-center justify-center gap-2 rounded-full bg-brand text-sm font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-wait disabled:opacity-70"
            >
              {isSubmitting && <Spinner />}
              {isSubmitting ? 'กำลังสมัครสมาชิก...' : 'สมัครสมาชิก'}
            </button>
          </form>

          <p className="mt-3 text-center text-xs text-slate-400">หรือสมัครด้วย</p>

          <div className="mt-3 flex flex-col gap-3">
            <GoogleSignInButton onCredential={handleGoogleCredential} />
          </div>

          <p className="mt-3 text-center text-xs text-slate-500">
            เป็นสมาชิกอยู่แล้ว?{' '}
            <button type="button" onClick={onSwitchToLogin} className="font-medium text-brand hover:text-brand-dark">
              เข้าสู่ระบบ
            </button>
          </p>
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  );
}
