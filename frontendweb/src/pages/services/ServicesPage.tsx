import { BsTools } from 'react-icons/bs';
import { DocumentPage } from '../../components/layout/DocumentPage';
import { servicesContent } from '../../data/content/infoPagesContent';

/** "บริการของเรา" — every service the site offers, with how to start each one (text in data/content/infoPagesContent.ts). */
export function ServicesPage() {
  return (
    <DocumentPage
      title="บริการของเรา"
      icon={BsTools}
      description="บริการด้านคอมพิวเตอร์ครบวงจรจาก BVM COMPUTER"
      document={servicesContent}
      draftNote="เนื้อหาตัวอย่าง — ข้อมูลในวงเล็บ [ ] รอร้านกรอก และควรตรวจสอบรายละเอียดบริการก่อนใช้งานจริง"
    />
  );
}
