import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';
import { FiAlertCircle, FiCheckCircle, FiLock } from 'react-icons/fi';
import { resetPassword } from '../../api/authApi';
import { getErrorMessage } from '../../api/apiError';
import { AuthPasswordField } from '../../components/auth/AuthInputField';
import { Container } from '../../components/ui/Container';
import { Spinner } from '../../components/ui/Spinner';
import { passwordPolicyError } from '../../lib/validation';

interface ResetPasswordFormValues {
  password: string;
  confirmPassword: string;
}

const REQUIRED = 'กรุณากรอกข้อมูลนี้';

/**
 * Landing page for the link emailed by "ลืมรหัสผ่าน?" (ForgotPasswordPage → POST /auth/forgot-password).
 * The token in the URL is one-time-use and expires in 24 hours — submitting calls
 * POST /auth/reset-password, which does not sign the customer in; they log in with the new password.
 */
export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [done, setDone] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting, touchedFields },
  } = useForm<ResetPasswordFormValues>({
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: { password: '', confirmPassword: '' },
  });

  const onSubmit = handleSubmit(async (values) => {
    setSubmitError(null);
    try {
      await resetPassword(token, values.password);
      setDone(true);
    } catch (error) {
      setSubmitError(getErrorMessage(error));
    }
  });

  return (
    <section className="bg-slate-50 px-4 py-10 sm:py-16">
      <Container className="max-w-[480px] !px-0 sm:!px-0">
        <div className="rounded-3xl border border-slate-100 bg-white px-5 py-8 shadow-card sm:px-10 sm:py-10">
          <h1 className="text-center text-[26px] font-extrabold leading-tight text-ink sm:text-[28px]">ตั้งรหัสผ่านใหม่</h1>

          {!token ? (
            <p role="alert" className="mt-6 flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-600">
              <FiAlertCircle size={16} className="mt-px shrink-0" aria-hidden="true" />
              ลิงก์ไม่ถูกต้อง กรุณาใช้ลิงก์จากอีเมลที่ได้รับ
            </p>
          ) : done ? (
            <div role="status" className="mt-6 flex flex-col items-center gap-3 text-center">
              <FiCheckCircle size={40} className="text-emerald-500" aria-hidden="true" />
              <p className="text-sm text-slate-600">ตั้งรหัสผ่านใหม่สำเร็จแล้ว ใช้รหัสผ่านใหม่นี้เข้าสู่ระบบได้เลย</p>
              <Link to="/" className="font-semibold text-brand transition-colors hover:text-brand-dark">
                กลับหน้าแรก
              </Link>
            </div>
          ) : (
            <>
              <p className="mt-1.5 text-center text-sm text-slate-500">ตั้งรหัสผ่านใหม่สำหรับบัญชีของคุณ</p>

              <form onSubmit={onSubmit} noValidate className="mt-7 flex flex-col gap-4">
                <AuthPasswordField
                  label="รหัสผ่านใหม่"
                  required
                  icon={FiLock}
                  placeholder="กรอกรหัสผ่านใหม่"
                  autoComplete="new-password"
                  error={errors.password?.message}
                  valid={touchedFields.password && !errors.password}
                  {...register('password', {
                    validate: (v) => passwordPolicyError(v) ?? true,
                  })}
                />

                <AuthPasswordField
                  label="ยืนยันรหัสผ่านใหม่"
                  required
                  icon={FiLock}
                  placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
                  autoComplete="new-password"
                  error={errors.confirmPassword?.message}
                  valid={touchedFields.confirmPassword && !errors.confirmPassword}
                  {...register('confirmPassword', {
                    validate: (v) => (v ? v === getValues('password') || 'รหัสผ่านไม่ตรงกัน' : REQUIRED),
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
                  {isSubmitting ? 'กำลังบันทึก...' : 'ตั้งรหัสผ่านใหม่'}
                </button>
              </form>
            </>
          )}
        </div>
      </Container>
    </section>
  );
}
