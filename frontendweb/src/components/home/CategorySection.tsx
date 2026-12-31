import { Container } from '../ui/Container';
import { SectionHeader } from '../ui/SectionHeader';
import { categoryMenuItems } from '../../data/catalog/categoryMenuItems';
import { CategoryFeatureCard, type CategoryFeatureItem } from './CategoryFeatureCard';
import {
  AirCoolerIcon,
  CaseIcon,
  CategoryGridMark,
  CpuIcon,
  FanIcon,
  GpuIcon,
  LiquidCoolerIcon,
  MotherboardIcon,
  PsuIcon,
  RamIcon,
  StorageIcon,
  type CategoryIcon,
} from './homeCategoryIcons';

// Homepage order, labels and icons. The route comes from the header's category menu, so both
// always point at the same real category pages.
const homepageCategories: { id: string; title: string; icon: CategoryIcon }[] = [
  { id: 'cpu', title: 'ซีพียู', icon: CpuIcon },
  { id: 'motherboard', title: 'เมนบอร์ด', icon: MotherboardIcon },
  { id: 'gpu', title: 'การ์ดจอ', icon: GpuIcon },
  { id: 'ram', title: 'แรม', icon: RamIcon },
  { id: 'storage', title: 'ที่เก็บข้อมูล', icon: StorageIcon },
  { id: 'psu', title: 'พาวเวอร์ซัพพลาย', icon: PsuIcon },
  { id: 'case', title: 'เคส', icon: CaseIcon },
  { id: 'air-cooler', title: 'ซิงค์ลม', icon: AirCoolerIcon },
  { id: 'liquid-cooler', title: 'ชุดน้ำ', icon: LiquidCoolerIcon },
  { id: 'cooling', title: 'พัดลม', icon: FanIcon },
];

const categories: CategoryFeatureItem[] = homepageCategories.flatMap((category) => {
  const menuItem = categoryMenuItems.find((item) => item.id === category.id);
  return menuItem?.to ? [{ ...category, to: menuItem.to }] : [];
});

export function CategorySection() {
  return (
    <section className="bg-slate-50 py-10" aria-labelledby="home-categories-title">
      <Container>
        <SectionHeader icon={CategoryGridMark} title="หมวดหมู่สินค้า" titleId="home-categories-title" />

        {/* Fixed-size cards (190×62) that wrap onto a new row when the row is full, left-aligned.
            On phones two cards share a row and split the width, so nothing overflows. */}
        <div className="flex flex-wrap gap-4">
          {categories.map((item) => (
            <CategoryFeatureCard key={item.id} item={item} />
          ))}
        </div>
      </Container>
    </section>
  );
}
