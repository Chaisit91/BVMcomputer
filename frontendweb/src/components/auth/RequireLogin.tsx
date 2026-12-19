import { useEffect, type ReactNode } from 'react';
import { FiLock } from 'react-icons/fi';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { requestLogin } from '../../features/auth/authSlice';
import { Container } from '../ui/Container';
import { EmptyState } from '../ui/EmptyState';

/**
 * Route gate for pages that need an account (checkout). Signed out → the page isn't rendered at all (so none of
 * its actions or API calls can run), the login dialog opens, and a short notice stays in its place. Once the
 * visitor signs in, the same URL renders the page — they land back on the step they were trying to reach.
 */
export function RequireLogin({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const isAuthenticated = useAppSelector((state) => state.auth.isAuthenticated);

  // Opening the header's login dialog is a side effect of arriving here signed out.
  useEffect(() => {
    if (!isAuthenticated) dispatch(requestLogin());
  }, [isAuthenticated, dispatch]);

  if (isAuthenticated) return <>{children}</>;

  return (
    <section className="bg-slate-50 py-10">
      <Container>
        <EmptyState
          icon={FiLock}
          title="กรุณาเข้าสู่ระบบก่อนดำเนินการสั่งซื้อ"
          description="เข้าสู่ระบบหรือสมัครสมาชิก แล้วระบบจะพาคุณกลับมาที่หน้านี้"
          action={
            <button
              type="button"
              onClick={() => dispatch(requestLogin())}
              className="flex h-11 items-center justify-center rounded-full bg-brand px-6 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
            >
              เข้าสู่ระบบ
            </button>
          }
        />
      </Container>
    </section>
  );
}
