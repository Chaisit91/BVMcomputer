import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { FiChevronDown, FiGrid } from 'react-icons/fi';
import { Container } from '../ui/Container';
import { SearchBar } from './SearchBar';
import { WishlistButton } from './WishlistButton';
import { CartButton } from './CartButton';
import { AccountMenu } from './AccountMenu';
import { CategoryMenuDropdown } from './CategoryMenuDropdown';
import { cn } from '../../lib/cn';

// How far past the top the page needs to scroll before the compact bar slides in.
const SCROLL_THRESHOLD = 96;

/**
 * A second, compact header bar — always mounted, `position: fixed` so it never
 * reflows the page (no layout shift). Hidden above the viewport by default and
 * slid into view once the user scrolls past the normal Header + CategoryNav.
 */
export function StickyHeader() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > SCROLL_THRESHOLD);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div
      inert={!visible}
      aria-hidden={!visible}
      className={cn(
        'fixed inset-x-0 top-0 z-40 border-b border-slate-200 bg-white shadow-card transition-transform duration-300 ease-out',
        visible ? 'translate-y-0' : '-translate-y-full',
        // Hidden above the viewport its shadow would still spill a grey band onto the top of the page.
        !visible && 'pointer-events-none shadow-none',
      )}
    >
      {/* pb-5 (vs pt-2.5): an extra 10px of breathing room between the row and the bottom divider/shadow. */}
      <Container className="flex items-center gap-3 pb-5 pt-2.5">
        <Link to="/" className="flex shrink-0 items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand text-lg font-bold text-white">
            B
          </span>
          <span className="hidden text-xl font-bold tracking-tight text-ink sm:block">
            BVM <span className="text-brand">COMPUTER</span>
          </span>
        </Link>

        <CategoryMenuDropdown
          trigger={
            <button
              type="button"
              aria-label="หมวดหมู่สินค้า"
              tabIndex={visible ? 0 : -1}
              className="flex shrink-0 items-center gap-0.5 rounded-lg bg-slate-100 px-2.5 py-2 text-ink transition-colors hover:bg-slate-200"
            >
              <FiGrid size={18} aria-hidden="true" />
              <FiChevronDown size={14} className="text-slate-400" aria-hidden="true" />
            </button>
          }
        />

        <div className="flex min-w-0 flex-1 justify-center">
          <SearchBar className="w-full md:max-w-xl" />
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <WishlistButton />
          <CartButton />
          {/* The main header's menu answers "open the login dialog" requests; answering here too would open it twice. */}
          <AccountMenu answersSignInRequests={false} />
        </div>
      </Container>
    </div>
  );
}
