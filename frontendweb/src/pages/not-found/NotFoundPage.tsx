import { Link } from 'react-router-dom';
import { FiCompass } from 'react-icons/fi';
import { Container } from '../../components/ui/Container';
import { EmptyState } from '../../components/ui/EmptyState';

/** Any address the shop doesn't have. */
export function NotFoundPage() {
  return (
    <section className="bg-slate-50 py-20">
      <Container>
        <EmptyState
          icon={FiCompass}
          title="ไม่พบหน้าที่คุณต้องการ"
          description="ลิงก์อาจพิมพ์ผิด หรือหน้านี้ถูกย้ายไปแล้ว"
          action={
            <Link to="/" className="rounded-md bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark">
              กลับหน้าแรก
            </Link>
          }
        />
      </Container>
    </section>
  );
}
