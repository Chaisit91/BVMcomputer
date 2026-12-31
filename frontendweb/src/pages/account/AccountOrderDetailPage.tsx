import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { BsQrCode, BsTruck } from 'react-icons/bs';
import { FiArrowLeft, FiPackage } from 'react-icons/fi';
import { AccountLayout } from '../../components/account/AccountLayout';
import { OrderTrackingView } from '../../components/account/OrderTrackingView';
import { CancelButton } from '../../components/account/CancelButton';
import { awaitsPayment, canCancelOrder, formatBaht, summarizeOrderItems } from '../../components/account/orderFormat';
import { RequireLogin } from '../../components/account/RequireLogin';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Skeleton } from '../../components/ui/Skeleton';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { fetchOrderDetail } from '../../features/orderHistory/orderHistorySlice';
import type { OrderDetail } from '../../types/api';

/**
 * One order's tracking page — the same page for every status ("ติดตามพัสดุ" and "ดูรายละเอียด"
 * both land here); the content follows the order's own data: on the way, or delivered.
 * Served at `/account/orders/:orderId` (and the older `/account/orders/:orderId/tracking`).
 */
export function AccountOrderDetailPage() {
  return (
    <RequireLogin>
      <OrderDetailContent />
    </RequireLogin>
  );
}

const backLink = (
  <Link
    to="/account/orders"
    className="flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
  >
    <FiArrowLeft size={16} aria-hidden="true" />
    กลับไปคำสั่งซื้อ
  </Link>
);

function OrderDetailContent() {
  const dispatch = useAppDispatch();
  const { orderId = '' } = useParams();
  const entry = useAppSelector((state) => state.orderHistory.details[orderId]);

  useEffect(() => {
    if (orderId) void dispatch(fetchOrderDetail({ id: orderId, force: true }));
  }, [dispatch, orderId]);

  const order = entry?.order ?? null;

  const renderBody = () => {
    if (entry?.status === 'failed') {
      return entry.notFound ? (
        <EmptyState icon={FiPackage} title="ไม่พบคำสั่งซื้อนี้" description="คำสั่งซื้ออาจถูกลบไปแล้ว หรือไม่ได้อยู่ในบัญชีของคุณ" action={backLink} />
      ) : (
        <ErrorState message={entry.error} onRetry={() => void dispatch(fetchOrderDetail({ id: orderId, force: true }))} />
      );
    }
    if (!order) {
      return (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-[96px] rounded-2xl" />
          <Skeleton className="h-[280px] rounded-2xl" />
        </div>
      );
    }
    return (
      <>
        <PaymentDueBanner order={order} />
        <OrderTrackingView order={order} />
        {canCancelOrder(order) ? (
          <div className="flex justify-end">
            <CancelButton
              kind="order"
              id={order.id}
              reference={order.orderNumber}
              summary={summarizeOrderItems(order.items)}
              amount={formatBaht(order.total)}
              onCancelled={() => void dispatch(fetchOrderDetail({ id: orderId, force: true }))}
            />
          </div>
        ) : (
          (order.status === 'pending' || order.status === 'preparing') && (
            <p className="text-right text-xs text-slate-500">ต้องการยกเลิก? ชำระเงินหรือเริ่มเตรียมสินค้าแล้ว กรุณาติดต่อแอดมินผ่านแชท</p>
          )
        )}
      </>
    );
  };

  return (
    <AccountLayout title="ติดตามสถานะการจัดส่ง" icon={BsTruck} description="ตรวจสอบสถานะและรายละเอียดการจัดส่งสินค้า" actions={backLink}>
      {renderBody()}
    </AccountLayout>
  );
}

/** An order paid by QR that isn't paid yet: a way back to its QR page (opened in its own tab, like at checkout). */
function PaymentDueBanner({ order }: { order: OrderDetail }) {
  if (!awaitsPayment(order)) return null;
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4">
      <div className="text-sm text-amber-900">
        <p className="font-semibold">{order.slipSent ? 'ได้รับสลิปแล้ว รอแอดมินตรวจสอบ' : 'คำสั่งซื้อนี้ยังรอการชำระเงิน'}</p>
        <p className="text-xs text-amber-800">{order.slipSent ? 'ร้านกำลังตรวจสอบยอดเงิน หากแนบผิดเปลี่ยนสลิปได้' : 'โอนหรือสแกน QR พร้อมเพย์เพื่อชำระ แล้วแนบสลิป ร้านจะตรวจสอบและยืนยันให้'}</p>
      </div>
      {/* rel="opener" keeps a session-only sign-in (sessionStorage) in the new tab. */}
      <a
        href={`/payment/qr/${encodeURIComponent(order.id)}`}
        target="_blank"
        rel="opener"
        className="flex items-center gap-1.5 rounded-md bg-brand px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
      >
        <BsQrCode aria-hidden="true" />
        {order.slipSent ? 'ดู / เปลี่ยนสลิป' : 'ชำระเงิน / แนบสลิป'}
      </a>
    </div>
  );
}
