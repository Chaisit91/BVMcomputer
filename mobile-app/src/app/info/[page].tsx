import { Redirect, Stack, useLocalSearchParams } from 'expo-router';
import { DocumentView, type InfoDocument } from '../../components/DocumentView';
import { helpContent, servicesContent } from '../../data/infoPagesContent';
import { privacyPolicy, termsOfService } from '../../data/legalContent';

// The storefront's text, still a draft there too: say so until the shop has filled it in.
const LEGAL = 'ฉบับร่างตัวอย่าง ข้อมูลในวงเล็บ [ ] รอร้านกรอก และเนื้อหาทั้งหมดต้องได้รับการตรวจสอบก่อนใช้งานจริง';
const INFO = 'เนื้อหาตัวอย่าง ข้อมูลในวงเล็บ [ ] รอร้านกรอก และควรตรวจสอบก่อนใช้งานจริง';
const PAGES: Record<string, { title: string; document: InfoDocument; note: string }> = {
  help: { title: 'ช่วยเหลือ', document: helpContent, note: INFO },
  services: { title: 'บริการของเรา', document: servicesContent, note: INFO },
  terms: { title: 'ข้อตกลงในการใช้บริการ', document: termsOfService, note: LEGAL },
  privacy: { title: 'นโยบายส่วนตัว', document: privacyPolicy, note: LEGAL },
};

export default function InfoScreen() {
  const { page } = useLocalSearchParams<{ page: string }>();
  const info = PAGES[page];
  if (!info) return <Redirect href="/" />;
  return (
    <>
      <Stack.Screen options={{ title: info.title }} />
      <DocumentView document={info.document} draftNote={info.note} />
    </>
  );
}
