import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FiAlertCircle, FiCheckCircle } from 'react-icons/fi';
import { verifyEmail } from '../../api/authApi';
import { getErrorMessage } from '../../api/apiError';
import { Container } from '../../components/ui/Container';
import { Spinner } from '../../components/ui/Spinner';

/** Landing page for the link in the verification email. */
export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(
    token ? null : { ok: false, message: 'ลิงก์ไม่ถูกต้อง กรุณาใช้ลิงก์จากอีเมลที่ได้รับ' },
  );

  useEffect(() => {
    if (!token) return;
    verifyEmail(token).then(
      () => setResult({ ok: true, message: 'ยืนยันอีเมลสำเร็จแล้ว ใช้โค้ดส่วนลดได้เลย' }),
      (error) => setResult({ ok: false, message: getErrorMessage(error) }),
    );
  }, [token]);

  return (
    <section className="bg-slate-50 px-4 py-10 sm:py-16">
      <Container className="max-w-[480px] !px-0 sm:!px-0">
        <div className="flex flex-col items-center gap-3 rounded-3xl border border-slate-100 bg-white px-5 py-10 text-center shadow-card sm:px-10">
          <h1 className="text-[26px] font-extrabold leading-tight text-ink">ยืนยันอีเมล</h1>
          {!result ? (
            <Spinner />
          ) : (
            <>
              {result.ok ? (
                <FiCheckCircle size={40} className="text-emerald-500" aria-hidden="true" />
              ) : (
                <FiAlertCircle size={40} className="text-red-500" aria-hidden="true" />
              )}
              <p role={result.ok ? 'status' : 'alert'} className="text-sm text-slate-600">{result.message}</p>
              <Link to="/" className="font-semibold text-brand transition-colors hover:text-brand-dark">กลับหน้าแรก</Link>
            </>
          )}
        </div>
      </Container>
    </section>
  );
}
