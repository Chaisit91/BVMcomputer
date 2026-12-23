import { TowerCaseSolidIcon } from '../ui/SectionIcons';
import { Container } from '../ui/Container';
import { SectionHeading } from '../ui/SectionHeading';

/**
 * Homepage "คอมเซ็ตแนะนำ" section. Heading only for now; the PC set cards go
 * below the heading once their design (and the backend list) is ready.
 */
export function RecommendedPcSetsSection() {
  return (
    <section id="recommended-pc-sets" aria-labelledby="recommended-pc-sets-title" className="bg-slate-50 pb-10">
      <Container>
        <SectionHeading
          icon={TowerCaseSolidIcon}
          title="คอมเซ็ตแนะนำ"
          titleId="recommended-pc-sets-title"
          viewAllTo="/category/pc-sets"
        />
      </Container>
    </section>
  );
}
