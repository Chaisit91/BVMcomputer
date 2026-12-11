import type { IconType } from 'react-icons';
import { FiFileText, FiShield } from 'react-icons/fi';
import { InfoPageLayout } from '../components/layout/InfoPageLayout';
import { EmptyState } from '../components/ui/EmptyState';

/**
 * Pages behind the checkout's "นโยบายส่วนตัว" / "ข้อตกลงในการใช้บริการ" links.
 * TODO(content): the store's real policy text isn't in the project yet. Legal wording must come from
 * the business (not be invented here), so until it's supplied each page says so plainly.
 */
function LegalPlaceholder({ title, icon, description }: { title: string; icon: IconType; description: string }) {
  return (
    <InfoPageLayout title={title} icon={icon} description={description}>
      <EmptyState
        icon={icon}
        title="กำลังจัดทำเนื้อหา"
        description={`เนื้อหา${title}ฉบับเต็มจะแสดงที่หน้านี้ หากมีข้อสงสัยสามารถติดต่อร้านได้ที่หน้าช่วยเหลือ`}
      />
    </InfoPageLayout>
  );
}

export function PrivacyPolicyPage() {
  return (
    <LegalPlaceholder
      title="นโยบายส่วนตัว"
      icon={FiShield}
      description="การเก็บรวบรวม ใช้ และคุ้มครองข้อมูลส่วนบุคคลของลูกค้า"
    />
  );
}

export function TermsPage() {
  return (
    <LegalPlaceholder
      title="ข้อตกลงในการใช้บริการ"
      icon={FiFileText}
      description="เงื่อนไขการสั่งซื้อ การชำระเงิน และการใช้บริการเว็บไซต์"
    />
  );
}
