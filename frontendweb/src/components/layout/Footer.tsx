import { Container } from '../ui/Container';

export function Footer() {
  return (
    <footer className="blueprint text-slate-300">
      <Container className="py-8">
        <a href="#top" className="flex w-fit items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-sm font-bold text-white">
            B
          </span>
          <span className="text-lg font-bold text-white">
            BVM <span className="text-red-400">COMPUTER</span>
          </span>
        </a>
      </Container>
    </footer>
  );
}
