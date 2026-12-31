import { useEffect } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { FiAlertCircle, FiCalendar, FiLock, FiMail, FiPhone, FiUser } from 'react-icons/fi';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { clearRegisterError, registerUser, requestLogin } from '../../features/auth/authSlice';
import { useGoogleSignIn } from '../../hooks/useGoogleSignIn';
import { AuthInputField, AuthPasswordField } from '../../components/auth/AuthInputField';
import { Container } from '../../components/ui/Container';
import { Spinner } from '../../components/ui/Spinner';
import { EMAIL_PATTERN, isValidThaiPhone, passwordPolicyError } from '../../lib/validation';

interface RegisterFormValues {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  birthDate: string;
  password: string;
  confirmPassword: string;
  acceptTerms: boolean;
}

const REQUIRED = 'กรุณากรอกข้อมูลนี้';
/** Today as `YYYY-MM-DD` in local time — the latest birth date the picker allows. */
const TODAY = new Date().toLocaleDateString('en-CA');
const linkClass = 'font-semibold text-brand transition-colors hover:text-brand-dark';

/**
 * "สร้างบัญชี BVM COMPUTER" — sign-up page. One centred card with the form, same pill-field style as the
 * login dialog. Submitting calls the existing auth flow (registerUser → POST /auth/register); on success the
 * customer is signed in exactly as after a login and sent back to where they came from.
 */
export function RegisterPage() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { isAuthenticated, registerError } = useAppSelector((state) => state.auth);
  // Back to the page the login dialog was opened on (e.g. checkout), or home.
  const from = (useLocation().state as { from?: string } | null)?.from;
  const returnTo = from && !from.startsWith('/register') ? from : '/';
  const googleButtonRef = useGoogleSignIn(() => navigate(returnTo));

  const {
    register,
    handleSubmit,
    control,
    getValues,
    trigger,
    setError,
    formState: { errors, isSubmitting, touchedFields },
  } = useForm<RegisterFormValues>({
    // Validate a field once it has been left, then re-validate on every change so a fixed value clears its error.
    mode: 'onBlur',
    reValidateMode: 'onChange',
    defaultValues: { firstName: '', lastName: '', email: '', phone: '', birthDate: '', password: '', confirmPassword: '', acceptTerms: false },
  });

  const acceptTerms = useWatch({ control, name: 'acceptTerms' });
  const birthDate = useWatch({ control, name: 'birthDate' });

  // A failed attempt from the last visit shouldn't greet the customer again.
  useEffect(() => {
    dispatch(clearRegisterError());
  }, [dispatch]);

  // The "email already in use" rejection is about one specific field — show it there (red border +
  // message under the email input) instead of only in the generic banner below.
  useEffect(() => {
    if (registerError === 'อีเมลนี้ถูกใช้งานแล้ว') setError('email', { type: 'server', message: registerError });
  }, [registerError, setError]);

  // Returning the promise keeps react-hook-form's isSubmitting true until the request settles.
  const onSubmit = handleSubmit(async (values) => {
    await dispatch(
      registerUser({
        // The backend takes a single full name.
        name: `${values.firstName} ${values.lastName}`.trim().replace(/\s+/g, ' '),
        email: values.email.trim(),
        phone: values.phone.replace(/[\s-]/g, ''),
        password: values.password,
        ...(values.birthDate ? { birthDate: values.birthDate } : {}),
      }),
    );
  });

  // Signed in (just registered, or already had a session) → nothing to do here.
  if (isAuthenticated) return <Navigate to={returnTo} replace />;

  return (
    <section className="bg-slate-50 px-4 py-6 sm:py-8 lg:py-10">
      <Container className="max-w-[760px] !px-0 sm:!px-0">
        <div className="overflow-hidden rounded-3xl border border-slate-100 bg-white shadow-card">
          <div className="px-5 py-7 sm:px-10 sm:py-8">
            <div className="mx-auto w-full max-w-[680px]">
              <h1 className="text-center text-[26px] font-extrabold leading-tight text-ink sm:text-[28px]">
                สร้างบัญชี <span className="text-brand">BVM COMPUTER</span>
              </h1>
              <p className="mt-1.5 text-center text-sm text-slate-500">สมัครสมาชิกเพื่อรับประสบการณ์ช้อปปิ้งที่ดียิ่งขึ้น</p>

              <form onSubmit={onSubmit} noValidate className="mt-6 grid gap-x-4 gap-y-3.5 sm:grid-cols-2">
                <AuthInputField
                  label="ชื่อ"
                  required
                  icon={FiUser}
                  placeholder="กรอกชื่อ"
                  autoComplete="given-name"
                  error={errors.firstName?.message}
                  valid={touchedFields.firstName && !errors.firstName}
                  {...register('firstName', {
                    validate: (v) => v.trim().length >= 1 || REQUIRED,
                    maxLength: { value: 50, message: 'ไม่เกิน 50 ตัวอักษร' },
                  })}
                />

                <AuthInputField
                  label="นามสกุล"
                  required
                  icon={FiUser}
                  placeholder="กรอกนามสกุล"
                  autoComplete="family-name"
                  error={errors.lastName?.message}
                  valid={touchedFields.lastName && !errors.lastName}
                  {...register('lastName', {
                    validate: (v) => v.trim().length >= 1 || REQUIRED,
                    maxLength: { value: 50, message: 'ไม่เกิน 50 ตัวอักษร' },
                  })}
                />

                <AuthInputField
                  label="เบอร์โทรศัพท์"
                  required
                  icon={FiPhone}
                  type="tel"
                  inputMode="tel"
                  placeholder="08X-XXX-XXXX"
                  autoComplete="tel"
                  error={errors.phone?.message}
                  valid={touchedFields.phone && !errors.phone}
                  {...register('phone', {
                    validate: (v) => (v.trim() ? isValidThaiPhone(v) || 'เบอร์โทรศัพท์ไม่ถูกต้อง' : REQUIRED),
                  })}
                />

                <AuthInputField
                  label="วันเกิด"
                  icon={FiCalendar}
                  type="date"
                  max={TODAY}
                  autoComplete="bday"
                  error={errors.birthDate?.message}
                  valid={touchedFields.birthDate && !errors.birthDate && !!birthDate}
                  {...register('birthDate', {
                    validate: (v) => !v || v <= TODAY || 'วันเกิดต้องไม่เป็นวันในอนาคต',
                  })}
                />

                <div className="sm:col-span-2">
                  <AuthInputField
                    label="อีเมล"
                    required
                    icon={FiMail}
                    type="email"
                    placeholder="example@email.com"
                    autoComplete="email"
                    error={errors.email?.message}
                    valid={touchedFields.email && !errors.email}
                    {...register('email', {
                      validate: (v) => (v.trim() ? EMAIL_PATTERN.test(v.trim()) || 'รูปแบบอีเมลไม่ถูกต้อง' : REQUIRED),
                    })}
                  />
                </div>

                <AuthPasswordField
                  label="รหัสผ่าน"
                  required
                  icon={FiLock}
                  placeholder="กรอกรหัสผ่าน"
                  autoComplete="new-password"
                  error={errors.password?.message}
                  valid={touchedFields.password && !errors.password}
                  {...register('password', {
                    validate: (v) => (v ? passwordPolicyError(v) ?? true : REQUIRED),
                    // Editing the password re-checks the confirmation too — but only once one has been typed.
                    onChange: () => {
                      if (getValues('confirmPassword')) void trigger('confirmPassword');
                    },
                  })}
                />

                <AuthPasswordField
                  label="ยืนยันรหัสผ่าน"
                  required
                  icon={FiLock}
                  placeholder="กรอกรหัสผ่านอีกครั้ง"
                  autoComplete="new-password"
                  error={errors.confirmPassword?.message}
                  valid={touchedFields.confirmPassword && !errors.confirmPassword}
                  {...register('confirmPassword', {
                    validate: (v) => (v ? v === getValues('password') || 'รหัสผ่านไม่ตรงกัน' : REQUIRED),
                  })}
                />

                <div className="sm:col-span-2">
                  <label className="flex cursor-pointer items-start gap-2.5 text-sm leading-5 text-ink">
                    <input type="checkbox" className="mt-px h-[18px] w-[18px] shrink-0 accent-brand" {...register('acceptTerms')} />
                    <span>
                      ฉันยอมรับ{' '}
                      <Link to="/terms" target="_blank" rel="noopener" className={linkClass}>
                        เงื่อนไขการใช้บริการ
                      </Link>{' '}
                      และ{' '}
                      <Link to="/privacy-policy" target="_blank" rel="noopener" className={linkClass}>
                        นโยบายความเป็นส่วนตัว
                      </Link>
                    </span>
                  </label>
                </div>

                {/* The "email already in use" case shows under the email field instead (see the useEffect above). */}
                {registerError && registerError !== 'อีเมลนี้ถูกใช้งานแล้ว' && (
                  <p role="alert" className="sm:col-span-2 flex items-start gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-sm text-red-600">
                    <FiAlertCircle size={16} className="mt-px shrink-0" aria-hidden="true" />
                    {registerError}
                  </p>
                )}

                {/* Does nothing until the terms are accepted. */}
                <button
                  type="submit"
                  disabled={!acceptTerms || isSubmitting}
                  className="flex h-[46px] w-full items-center justify-center gap-2 rounded-md bg-brand sm:col-span-2 text-base font-semibold text-white transition-colors hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-brand"
                >
                  {isSubmitting && <Spinner />}
                  {isSubmitting ? 'กำลังสมัครสมาชิก...' : 'สมัครสมาชิก'}
                </button>
              </form>

              <div className="my-4 flex items-center gap-3 text-xs text-slate-400">
                <span className="h-px flex-1 bg-slate-200" />
                หรือ
                <span className="h-px flex-1 bg-slate-200" />
              </div>

              <div ref={googleButtonRef} className="mx-auto w-full max-w-[400px]" />

              <p className="mt-5 text-center text-sm text-ink">
                มีบัญชีอยู่แล้ว?{' '}
                {/* The login form is a dialog in the header; this sends the customer home with it open. */}
                <Link to="/" onClick={() => dispatch(requestLogin())} className={linkClass}>
                  เข้าสู่ระบบ
                </Link>
              </p>
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
