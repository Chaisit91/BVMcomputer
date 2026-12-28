import type { IconType } from 'react-icons';
import { FiArrowRight, FiTrendingUp } from 'react-icons/fi';
import { PiComputerTowerFill } from 'react-icons/pi';
import { Link } from 'react-router-dom';
import { Container } from '../ui/Container';
import { SectionHeader } from '../ui/SectionHeader';
import { WrenchScrewdriverIcon } from '../ui/SectionIcons';
import { categoryIcons } from './categoryIcons';
import { cn } from '../../lib/cn';
import type { CategoryIconKey } from '../../types';

interface PathCardConfig {
  id: string;
  badge: string;
  heading: string;
  description: string;
  ctaLabel: string;
  to: string;
  accent: string;
  /** CTA button fill (white text on it). */
  button: string;
  parts: CategoryIconKey[];
  backdropIcon: IconType;
}

const pathCards: PathCardConfig[] = [
  {
    id: 'build',
    badge: 'BUILD YOUR PC',
    heading: 'จัดสเปคคอมใหม่',
    description: 'เลือกสเปคได้ตามงบและการใช้งาน ประกอบคอมในแบบของคุณได้ง่ายๆ',
    ctaLabel: 'เริ่มจัดสเปคเลย',
    to: '/build',
    accent: 'rgb(var(--red-300))',
    button: 'rgb(var(--brand))',
    parts: ['case', 'gpu', 'cpu', 'motherboard', 'ram', 'psu'],
    backdropIcon: PiComputerTowerFill,
  },
  {
    id: 'upgrade',
    badge: 'UPGRADE YOUR PC',
    heading: 'อัปเกรดคอมเก่า',
    description: 'มีคอมอยู่แล้ว แต่อยากแรงขึ้น? ตรวจสอบและแนะนำชิ้นส่วนที่ควรอัปเกรด',
    ctaLabel: 'เริ่มอัปเกรดเลย',
    // TODO(backend): no upgrade-advisor system yet — this mock route just gets the
    // CTA somewhere real (a page, not a dead link) until that feature is built.
    to: '/upgrade-pc',
    accent: 'rgb(var(--sky-ink))',
    button: 'rgb(var(--sky-button))',
    parts: ['gpu', 'cpu', 'ram', 'storage', 'psu', 'motherboard'],
    backdropIcon: FiTrendingUp,
  },
];

/** Homepage entry section — two routes into the site's two "get a PC" flows. */
export function ChoosePathSection() {
  return (
    <section className="bg-slate-50 pb-10">
      <Container>
        <SectionHeader
          icon={WrenchScrewdriverIcon}
          title="บริการจัดสเปคและอัปเกรด"
          action={
            <p className="flex shrink-0 items-center gap-1 whitespace-nowrap text-xs text-slate-500">
              ไม่แน่ใจว่าจะเลือกแบบไหน?
              {/* TODO(build-page): no buying-advice page yet — inert for now, matching other unbuilt nav links. */}
              <a href="#guide" className="font-semibold text-brand hover:underline">
                ดูคำแนะนำ →
              </a>
            </p>
          }
        />

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {pathCards.map((card) => (
            <Link
              key={card.id}
              to={card.to}
              className="blueprint group relative flex min-h-[220px] items-center overflow-hidden rounded-2xl p-5 transition-shadow duration-300 hover:shadow-card sm:min-h-[240px] sm:p-6"
            >
              <div className="relative flex w-full items-center justify-between gap-4">
                <div className="max-w-[230px] sm:max-w-[260px]">
                  <span
                    className="inline-block rounded-md bg-white/10 px-3 py-1 text-[10px] font-bold"
                    style={{ color: card.accent }}
                  >
                    {card.badge}
                  </span>
                  <h3 className="mt-2.5 text-xl font-extrabold leading-tight text-white sm:text-2xl">{card.heading}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-300 sm:text-sm">{card.description}</p>
                  <span
                    className="mt-4 inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-xs font-semibold text-white transition-colors sm:text-sm"
                    style={{ background: card.button }}
                  >
                    {card.ctaLabel}
                    <FiArrowRight aria-hidden="true" />
                  </span>
                </div>

                <ComponentShowcase parts={card.parts} accent={card.accent} BackdropIcon={card.backdropIcon} />
              </div>
            </Link>
          ))}
        </div>
      </Container>
    </section>
  );
}

function ComponentShowcase({
  parts,
  accent,
  BackdropIcon,
}: {
  parts: CategoryIconKey[];
  accent: string;
  BackdropIcon: IconType;
}) {
  return (
    <div className="relative hidden h-[150px] w-[190px] shrink-0 items-center justify-center sm:flex">
      <BackdropIcon size={110} className="absolute text-white/[0.06]" aria-hidden="true" />
      <div className="relative grid grid-cols-3 gap-2.5">
        {parts.map((key, index) => {
          const Icon = categoryIcons[key];
          return (
            <span
              key={key}
              className={cn(
                'flex h-11 w-11 items-center justify-center rounded-xl border bg-chrome transition-transform duration-300 group-hover:-translate-y-0.5',
                index % 2 === 1 && 'translate-y-2.5',
              )}
              style={{ borderColor: accent }}
            >
              <Icon size={19} style={{ color: accent }} aria-hidden="true" />
            </span>
          );
        })}
      </div>
    </div>
  );
}
