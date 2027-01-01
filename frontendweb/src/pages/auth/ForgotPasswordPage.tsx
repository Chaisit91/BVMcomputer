import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate } from 'react-router-dom';
import { FiAlertCircle, FiCheckCircle } from 'react-icons/fi';
import { requestPasswordReset } from '../../api/authApi';
import { getErrorMessage } from '../../api/apiError';
import { useAppSelector } from '../../app/hooks';
import { AuthInputField } from '../../components/auth/AuthInputField';
import { Container } from '../../components/ui/Container';
import { Spinner } from '../../components/ui/Spinner';
import { EMAIL_PATTERN } from '../../lib/validation';

interface ForgotPasswordFormValues {
  email: string;
}

const REQUIRED = 'กรุณากรอกอีเมล';

/**
 * "ลืมรหัสผ่าน?" — one email field. Submitting asks the backend to email a reset link (api/authApi →
 * POST /auth/forgot-password). The "sent" message appears only after the backend really answers OK; with no
 * backend (or no endpoint yet) the customer sees an error instead of a pretend success.
 */
export function ForgotPasswordPage() {
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);
  const [sentTo, setSentTo] = useState<{ email: string; message: string } | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: { email: '' },
  });

  // Returning the promise keeps react-hook-form's isSubmitting true until the request settles.
  const onSubmit = handleSubmit(async ({ email }) => {
    const address = email.trim();
    setSubmitError(null);
    try {
      const { message } = await requestPasswordReset(address);
      setSentTo({ email: address, message: message ?? 'ส่งลิงก์สำหรับตั้งรหัสผ่านใหม่ไปยังอีเมลนี้แล้ว กรุณาตรวจสอบกล่องข้อความ' });
    } catch (error) {
      setSubmitError(getErrorMessage(error));
    }
  });

  // A signed-in customer has no use for this page.
  if (isAuthenticated) return <Navigate to="/" replace />;

  return (
    <section className="bg-slate-50 px-4 py-10 sm:py-16">
      <Container className="max-w-[480px] !px-0 sm:!px-0">
        <div className="rounded-3xl border border-slate-100 bg-white px-5 py-8 shadow-card sm:px-10 sm:py-10">
          <h1 className="text-center text-[26px] font-extrabold leading-tight text-ink sm:text-[28px]">ลืมรหัสผ่าน?</h1>

          {sentTo ? (
            <div role="status" className="mt-6 flex flex-col items-center gap-3 text-center">
              <FiCheckCircle size={40} className="text-emerald-500" aria-hidden="true" />
              <p className="text-sm text-slate-600">{sentTo.message}</p>
              <p className="break-all text-sm font-semibold text-ink">{sentTo.email}</p>
            </div>
          ) : (
            <>
              <p className="mt-1.5 text-center text-sm text-slate-500">กรอกอีเมลเพื่อรีเซ็ตรหัสผ่าน</p>

              <form onSubmit={onSubmit} noValidate className="mt-7 flex flex-col gap-4">
                <AuthInputField
                  label="Email"
                  type="email"
                  placeholder="example@email.com"
                  autoComplete="email"
                  error={errors.email?.message}
                  {...register('email', {
                    validate: (v) => (v.trim() ? EMAIL_PATTERN.test(v.trim()) || 'รูปแบบอีเมลไม่ถูกต้อง' : REQUIRED),
                  })}
                />

                {submitError && (
                  <p role="alert" className="flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-600">
                    <FiAlertCircle size={16} className="mt-px shrink-0" aria-hidden="true" />
                    {submitError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-brand text-base font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:bg-brand"
                >
                  {isSubmitting && <Spinner />}
                  {isSubmitting ? 'กำลังส่ง...' : 'รีเซ็ตรหัสผ่าน'}
                </button>
              </form>
            </>
          )}
        </div>
      </Container>
    </section>
  );
}
