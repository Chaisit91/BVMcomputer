import { FcGoogle } from 'react-icons/fc';

interface SocialAuthButtonsProps {
  /** Text before "Google", e.g. "สมัครสมาชิกด้วย" → "สมัครสมาชิกด้วย Google". */
  labelPrefix: string;
  onSelect: () => void;
}

/** Google button, styled like the login dialog's. */
export function SocialAuthButtons({ labelPrefix, onSelect }: SocialAuthButtonsProps) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="flex h-[46px] w-full items-center justify-center gap-2.5 rounded-full border border-slate-200 bg-white text-sm font-semibold text-ink transition-colors hover:border-slate-400"
    >
      <FcGoogle size={19} aria-hidden="true" />
      {labelPrefix} Google
    </button>
  );
}
