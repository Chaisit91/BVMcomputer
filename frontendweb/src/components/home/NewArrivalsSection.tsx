import { PackageSolidIcon } from '../ui/SectionIcons';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';

/**
 * Homepage "สินค้ามาใหม่" section. Heading only for now; the product cards go
 * below the heading once their design (and the backend list) is ready.
 * "ดูทั้งหมด" points at this section until a new-arrivals page exists.
 */
export function NewArrivalsSection() {
  return (
    <section id="new-arrivals" aria-labelledby="new-arrivals-title" className="bg-slate-50 pb-10">
      <Container>
        <SectionHeading
          icon={PackageSolidIcon}
          title="สินค้ามาใหม่"
          titleId="new-arrivals-title"
          viewAllHref="#new-arrivals"
        />
      </Container>
    </section>
  );
}
