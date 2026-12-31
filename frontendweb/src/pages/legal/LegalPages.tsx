import { FiFileText, FiShield } from 'react-icons/fi';
import { DocumentPage } from '../../components/layout/DocumentPage';
import { privacyPolicy, termsOfService } from '../../data/content/legalContent';

/**
 * Pages behind the checkout's "นโยบายส่วนตัว" / "ข้อตกลงในการใช้บริการ" links.
 * TODO(content/legal): the text in data/content/legalContent.ts is a MOCK draft — the page says so on top until
 * the business has filled in its details and approved the wording (then remove `draftNote`).
 */
const legalDraftNote = 'ฉบับร่างตัวอย่าง — ข้อมูลในวงเล็บ [ ] รอร้านกรอก และเนื้อหาทั้งหมดต้องได้รับการตรวจสอบก่อนใช้งานจริง';

export function PrivacyPolicyPage() {
  return (
    <DocumentPage
      title="นโยบายส่วนตัว"
      icon={FiShield}
      description="การเก็บรวบรวม ใช้ และคุ้มครองข้อมูลส่วนบุคคลของลูกค้า"
      document={privacyPolicy}
      draftNote={legalDraftNote}
    />
  );
}

export function TermsPage() {
  return (
    <DocumentPage
      title="ข้อตกลงในการใช้บริการ"
      icon={FiFileText}
      description="เงื่อนไขการสั่งซื้อ การชำระเงิน และการใช้บริการเว็บไซต์"
      document={termsOfService}
      draftNote={legalDraftNote}
    />
  );
}
