import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const SITE = 'BVM COMPUTER';
const HOME_TITLE = `${SITE} | คอมพิวเตอร์และอุปกรณ์ไอที`;

/** Longest matching prefix wins. */
const TITLES: [string, string][] = [
  ['/category/cpu', 'ซีพียู'],
  ['/category/gpu', 'การ์ดจอ'],
  ['/category/motherboard', 'เมนบอร์ด'],
  ['/category/ram', 'แรม'],
  ['/category/storage', 'ฮาร์ดดิสก์ และ เอสเอสดี'],
  ['/category/psu', 'พาวเวอร์ซัพพลาย'],
  ['/category/case', 'เคส'],
  ['/category/air-cooler', 'ซิงค์ลม'],
  ['/category/liquid-cooler', 'ชุดน้ำ'],
  ['/category/cooling', 'พัดลม'],
  ['/category/pc-sets', 'คอมพิวเตอร์เซตโปรโมชั่น'],
  ['/build', 'จัดสเปคคอม'],
  ['/upgrade-pc', 'อัปเกรดคอม'],
  ['/search', 'ค้นหาสินค้า'],
  ['/articles', 'บทความ'],
  ['/guides', 'คำแนะนำ'],
  ['/deals', 'สินค้าลดราคา'],
  ['/popular', 'สินค้ายอดนิยม'],
  ['/new-arrivals', 'สินค้ามาใหม่'],
  ['/services', 'บริการของเรา'],
  ['/help', 'ช่วยเหลือ'],
  ['/privacy-policy', 'นโยบายความเป็นส่วนตัว'],
  ['/terms', 'ข้อตกลงการใช้บริการ'],
  ['/register', 'สมัครสมาชิก'],
  ['/forgot-password', 'ลืมรหัสผ่าน'],
  ['/reset-password', 'ตั้งรหัสผ่านใหม่'],
  ['/cart', 'ตะกร้าสินค้า'],
  ['/checkout', 'ชำระเงิน'],
  ['/account/wishlist', 'สินค้าที่ถูกใจ'],
  ['/account/orders', 'คำสั่งซื้อของฉัน'],
  ['/account', 'บัญชีของฉัน'],
];

/** Pages that name themselves once their data has arrived (a product, an article, the QR page). */
const SELF_TITLED = /^\/(product|payment)\/|^\/articles\/./;

/** Browser-tab title for the current page. */
export function useRouteTitle() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (SELF_TITLED.test(pathname)) return;
    const match = TITLES.filter(([path]) => pathname === path || pathname.startsWith(`${path}/`)).sort((a, b) => b[0].length - a[0].length)[0];
    document.title = match ? `${match[1]} | ${SITE}` : HOME_TITLE;
  }, [pathname]);
}

/** Title taken from loaded content, e.g. the product's name. */
export function useContentTitle(name: string | undefined) {
  useEffect(() => {
    if (name) document.title = `${name} | ${SITE}`;
  }, [name]);
}
