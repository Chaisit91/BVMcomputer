import { useState } from 'react';
import { resendVerification } from '../../api/authApi';
import { getErrorMessage } from '../../api/apiError';

/** Shown where a coupon is refused because the email isn't verified yet. */
export function ResendVerification() {
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState<string | null>(null);

  const send = async () => {
    setState('sending');
    setError(null);
    try {
      await resendVerification();
      setState('sent');
    } catch (cause) {
      setState('idle');
      setError(getErrorMessage(cause));
    }
  };

  if (state === 'sent') {
    return <p role="status" className="mt-1.5 text-sm text-emerald-600">ส่งลิงก์ไปที่อีเมลแล้ว กดลิงก์แล้วกลับมาใช้โค้ดอีกครั้ง (ถ้าไม่เจอ ดูในจดหมายขยะ)</p>;
  }
  return (
    <>
      <button type="button" onClick={() => void send()} disabled={state === 'sending'} className="mt-1.5 text-sm font-semibold text-brand hover:text-brand-dark disabled:opacity-60">
        {state === 'sending' ? 'กำลังส่ง...' : 'ส่งลิงก์ยืนยันอีเมล'}
      </button>
      {error && <p role="alert" className="mt-1 text-sm text-red-600">{error}</p>}
    </>
  );
}
