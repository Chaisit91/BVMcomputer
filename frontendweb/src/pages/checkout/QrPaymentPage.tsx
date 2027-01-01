import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { QRCodeCanvas } from 'qrcode.react';
import { BsCheckCircleFill, BsQrCode } from 'react-icons/bs';
import { FiAlertCircle, FiClock, FiDownload, FiImage, FiPackage, FiUploadCloud, FiX } from 'react-icons/fi';
import { RequireLogin } from '../../components/auth/RequireLogin';
import { Container } from '../../components/ui/Container';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Skeleton } from '../../components/ui/Skeleton';
import { Spinner } from '../../components/ui/Spinner';
import { getOrderPayment, uploadPaymentSlip } from '../../api/paymentApi';
import { getErrorMessage, toApiError } from '../../api/apiError';
import { formatTHB } from '../../lib/format';
import type { OrderPaymentInfo } from '../../types/api';

/** How often the page re-checks whether an admin has confirmed the payment. */
const POLL_MS = 15_000;
/** Largest photo the customer may pick — it is shrunk before upload, so phone photos are fine. */
const MAX_PICK_BYTES = 25 * 1024 * 1024;
/** What the backend accepts. */
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
/** Longest side of the uploaded slip: plenty to read every line of a transfer slip. */
const SLIP_MAX_SIDE = 1600;

/**
 * Shrinks a slip photo or screenshot to at most SLIP_MAX_SIDE px and re-encodes it as JPEG, so large phone
 * photos upload quickly and stay under the backend's limit. Falls back to the original file when the browser
 * can't decode it (e.g. HEIC outside Safari) or when shrinking wouldn't make it smaller.
 */
async function shrinkSlip(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, SLIP_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext('2d');
    if (!context) return file;
    // JPEG has no transparency: a white page behind transparent screenshots instead of black.
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    if (!blob || (blob.size >= file.size && file.size <= MAX_UPLOAD_BYTES)) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file;
  }
}

/**
 * PromptPay QR payment for one order, opened in its own tab from checkout ("ชำระเงิน" with QR Payment).
 * The QR carries the shop's PromptPay account and this order's exact amount; the customer pays in their
 * banking app, then sends the slip here. An admin checks the slip and confirms — this page follows along.
 * Served at `/payment/qr/:orderId`.
 */
export function QrPaymentPage() {
  return (
    <RequireLogin>
      <QrPaymentContent />
    </RequireLogin>
  );
}

function QrPaymentContent() {
  const { orderId = '' } = useParams();
  const [info, setInfo] = useState<OrderPaymentInfo | null>(null);
  const [error, setError] = useState<{ message: string; notFound: boolean } | null>(null);

  const load = useCallback(async () => {
    try {
      setInfo(await getOrderPayment(orderId));
      setError(null);
    } catch (err) {
      const apiError = toApiError(err);
      setError({ message: apiError.message, notFound: apiError.status === 404 });
    }
  }, [orderId]);

  useEffect(() => {
    void load();
  }, [load]);

  // Until the payment is confirmed, keep checking so the page turns green on its own.
  const waiting = info !== null && info.paymentStatus !== 'paid' && !info.cancelled;
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setInterval(() => void load(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [waiting, load]);

  useEffect(() => {
    if (info) document.title = `ชำระเงิน ${info.orderNumber} | BVM Computer`;
  }, [info]);

  let body;
  if (error && !info) {
    body = error.notFound ? (
      <EmptyState
        icon={FiPackage}
        title="ไม่พบคำสั่งซื้อนี้"
        description="คำสั่งซื้ออาจไม่ได้อยู่ในบัญชีที่เข้าสู่ระบบอยู่"
        action={<OrdersLink />}
      />
    ) : (
      <ErrorState message={error.message} onRetry={() => void load()} />
    );
  } else if (!info) {
    body = (
      <div className="mx-auto flex max-w-md flex-col gap-4">
        <Skeleton className="h-[460px] rounded-3xl" />
        <Skeleton className="h-[180px] rounded-3xl" />
      </div>
    );
  } else if (info.paymentStatus === 'paid') {
    body = (
      <EmptyState
        icon={BsCheckCircleFill}
        iconClassName="bg-emerald-50 text-emerald-500"
        title="ชำระเงินเรียบร้อยแล้ว"
        description={
          <>
            คำสั่งซื้อ <span className="font-semibold text-ink">{info.orderNumber}</span> ยอด{' '}
            <span className="font-semibold text-brand">{formatTHB(info.amount)}</span>
            <br />
            ร้านได้รับเงินแล้ว และกำลังเตรียมจัดส่งสินค้า
          </>
        }
        action={<OrdersLink orderId={info.orderId} />}
      />
    );
  } else if (info.cancelled) {
    body = (
      <EmptyState
        icon={FiAlertCircle}
        iconClassName="bg-rose-50 text-rose-500"
        title="คำสั่งซื้อนี้ถูกยกเลิกแล้ว"
        description="ไม่ต้องชำระเงินสำหรับคำสั่งซื้อนี้"
        action={<OrdersLink />}
      />
    );
  } else {
    body = (
      <div className="mx-auto flex max-w-md flex-col gap-4">
        <QrCard info={info} />
        <SlipCard info={info} onUploaded={(slip) => setInfo({ ...info, slip })} />
      </div>
    );
  }

  return (
    <section className="min-h-[70vh] bg-slate-50 py-10">
      <Container>{body}</Container>
    </section>
  );
}

function QrCard({ info }: { info: OrderPaymentInfo }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const saveQr = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `promptpay-${info.orderNumber}.png`;
    link.click();
  };

  return (
    <div className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
      <div className="flex items-center justify-center gap-2 bg-[#0E3A6B] px-5 py-3.5 text-white">
        <BsQrCode size={18} aria-hidden="true" />
        <span className="text-sm font-bold tracking-wide">THAI QR PAYMENT · พร้อมเพย์</span>
      </div>

      <div className="flex flex-col items-center px-6 pb-6 pt-5 text-center">
        <p className="text-xs text-slate-500">ยอดที่ต้องชำระ</p>
        <p className="mt-0.5 text-3xl font-bold text-brand">{formatTHB(info.amount)}</p>
        <p className="mt-1 text-xs text-slate-500">
          คำสั่งซื้อ <span className="font-semibold text-ink">{info.orderNumber}</span>
        </p>

        {info.promptpay ? (
          <>
            <div className="mt-5 rounded-2xl border border-slate-200 p-3">
              <QRCodeCanvas
                ref={canvasRef}
                value={info.promptpay.payload}
                size={232}
                level="M"
                marginSize={2}
                title={`QR พร้อมเพย์ ${formatTHB(info.amount)}`}
              />
            </div>
            <p className="mt-3 text-sm font-semibold text-ink">{info.promptpay.accountName}</p>
            <p className="text-xs text-slate-500">พร้อมเพย์ {info.promptpay.accountId}</p>

            <button
              type="button"
              onClick={saveQr}
              className="mt-4 flex items-center gap-1.5 rounded-md border border-slate-200 px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-slate-50"
            >
              <FiDownload size={14} aria-hidden="true" />
              บันทึกรูป QR
            </button>

            <ol className="mt-5 w-full list-inside list-decimal space-y-1 rounded-2xl bg-slate-50 px-4 py-3 text-left text-xs leading-relaxed text-slate-600">
              <li>เปิดแอปธนาคาร แล้วเลือก "สแกน QR"</li>
              <li>สแกน QR นี้ (หรือบันทึกรูปแล้วเลือกจากอัลบั้ม) ยอดเงินจะขึ้นให้เอง</li>
              <li>ตรวจชื่อบัญชีและยอดเงิน แล้วยืนยันการโอน</li>
              <li>แนบสลิปด้านล่าง ร้านจะตรวจสอบและยืนยันการชำระเงิน</li>
              <li>ส่งสลิปภายใน 48 ชั่วโมง ไม่เช่นนั้นคำสั่งซื้อจะถูกยกเลิกอัตโนมัติ</li>
            </ol>
          </>
        ) : (
          <div className="mt-5 flex w-full items-start gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-left text-sm text-amber-800">
            <FiAlertCircle className="mt-0.5 shrink-0" aria-hidden="true" />
            ร้านยังไม่ได้ตั้งค่าบัญชีพร้อมเพย์ จึงยังสร้าง QR ไม่ได้ กรุณาติดต่อร้าน หรือลองใหม่ภายหลัง
          </div>
        )}
      </div>
    </div>
  );
}

function SlipCard({ info, onUploaded }: { info: OrderPaymentInfo; onUploaded: (slip: NonNullable<OrderPaymentInfo['slip']>) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pick = async (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0] ?? null;
    event.target.value = '';
    if (!chosen) return;
    // Some phones leave `type` empty for HEIC photos — judge by the extension too.
    if (!chosen.type.startsWith('image/') && !/\.(jpe?g|png|webp|heic|heif)$/i.test(chosen.name)) {
      setError('กรุณาเลือกไฟล์รูปภาพของสลิป');
      return;
    }
    if (chosen.size > MAX_PICK_BYTES) {
      setError('ไฟล์ใหญ่เกินไป (ไม่เกิน 25 MB)');
      return;
    }
    setError(null);
    const ready = await shrinkSlip(chosen);
    if (ready.size > MAX_UPLOAD_BYTES) {
      setError('ย่อรูปนี้ไม่ได้ และไฟล์ใหญ่เกิน 5 MB กรุณาแคปหน้าจอสลิปแล้วเลือกรูปนั้นแทน');
      return;
    }
    setFile(ready);
  };

  const send = async () => {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      onUploaded(await uploadPaymentSlip(info.orderId, file));
      setFile(null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setUploading(false);
    }
  };

  const sent = info.slip;

  return (
    <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
      <h2 className="flex items-center gap-2 text-sm font-bold text-ink">
        <FiImage className="text-brand" aria-hidden="true" />
        แนบสลิปการโอนเงิน
      </h2>

      {sent && !file && (
        <div className="mt-3 flex gap-3 rounded-2xl bg-emerald-50 p-3">
          <a href={sent.url} target="_blank" rel="noreferrer" className="shrink-0">
            <img src={sent.url} alt="สลิปที่ส่งแล้ว" className="h-20 w-16 rounded-lg object-cover ring-1 ring-emerald-200" />
          </a>
          <div className="text-xs leading-relaxed text-emerald-800">
            <p className="flex items-center gap-1.5 text-sm font-semibold">
              <FiClock aria-hidden="true" />
              ส่งสลิปแล้ว รอร้านตรวจสอบ
            </p>
            <p className="mt-0.5">หน้านี้จะเปลี่ยนเป็น "ชำระเงินเรียบร้อย" เองเมื่อร้านยืนยัน ปิดหน้านี้ได้เลย ดูสถานะต่อได้ที่ "คำสั่งซื้อของฉัน"</p>
          </div>
        </div>
      )}

      {file && preview ? (
        <div className="mt-3 flex items-start gap-3">
          <img src={preview} alt="สลิปที่เลือก" className="h-28 w-20 rounded-lg object-cover ring-1 ring-slate-200" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-slate-600">{file.name}</p>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => void send()}
                disabled={uploading}
                className="flex items-center gap-1.5 rounded-md bg-brand px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-brand-dark disabled:opacity-60"
              >
                {uploading ? <Spinner size={14} /> : <FiUploadCloud size={14} aria-hidden="true" />}
                {uploading ? 'กำลังส่ง…' : 'ส่งสลิป'}
              </button>
              <button
                type="button"
                onClick={() => setFile(null)}
                disabled={uploading}
                className="flex items-center gap-1 rounded-md border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
              >
                <FiX size={14} aria-hidden="true" />
                ยกเลิก
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="mt-3 flex w-full flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-slate-200 px-4 py-5 text-slate-500 transition-colors hover:border-brand hover:text-brand"
        >
          <FiUploadCloud size={22} aria-hidden="true" />
          <span className="text-sm font-semibold">{sent ? 'ส่งสลิปใหม่' : 'เลือกรูปสลิป'}</span>
          <span className="text-xs">รูปถ่ายหรือภาพแคปหน้าจอ ระบบย่อขนาดให้เอง</span>
        </button>
      )}

      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={(event) => void pick(event)} />
      {error && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-rose-600" role="alert">
          <FiAlertCircle aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}

function OrdersLink({ orderId }: { orderId?: string }) {
  return (
    <Link
      to={orderId ? `/account/orders/${orderId}` : '/account/orders'}
      className="rounded-md bg-brand px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
    >
      {orderId ? 'ดูคำสั่งซื้อ' : 'ไปที่คำสั่งซื้อของฉัน'}
    </Link>
  );
}
