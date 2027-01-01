import { FiHelpCircle } from 'react-icons/fi';
import { DocumentPage } from '../../components/layout/DocumentPage';
import { helpContent } from '../../data/content/infoPagesContent';

/** "ช่วยเหลือ" — ordering, payment, shipping, returns, FAQ and contact (text in data/content/infoPagesContent.ts). */
export function HelpPage() {
  return (
    <DocumentPage
      title="ช่วยเหลือ"
      icon={FiHelpCircle}
      description="วิธีสั่งซื้อ การชำระเงิน การจัดส่ง การคืนสินค้า และช่องทางติดต่อทีมงาน"
      document={helpContent}
      draftNote="เนื้อหาตัวอย่าง — ข้อมูลในวงเล็บ [ ] รอร้านกรอก และควรตรวจสอบเงื่อนไขก่อนใช้งานจริง"
    />
  );
}
