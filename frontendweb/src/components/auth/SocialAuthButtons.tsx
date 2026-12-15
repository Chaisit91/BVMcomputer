import { FaFacebookF } from 'react-icons/fa';
import { FcGoogle } from 'react-icons/fc';

interface SocialAuthButtonsProps {
  /** Text before the provider name, e.g. "สมัครสมาชิกด้วย" → "สมัครสมาชิกด้วย Google". */
  labelPrefix: string;
  /** Called with the provider's name when a button is pressed. */
  onSelect: (provider: 'Google' | 'Facebook') => void;
}

/**
 * Google / Facebook buttons, styled like the login dialog's. No social sign-in exists on the backend yet,
 * so the page decides what a press does (today: it says it isn't available) rather than the buttons
 * pretending to work.
 */
export function SocialAuthButtons({ labelPrefix, onSelect }: SocialAuthButtonsProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <button
        type="button"
        onClick={() => onSelect('Google')}
        className="flex h-[46px] w-full items-center justify-center gap-2.5 rounded-full border border-slate-200 bg-white text-sm font-semibold text-ink transition-colors hover:border-slate-400"
      >
        <FcGoogle size={19} aria-hidden="true" />
        {labelPrefix} Google
      </button>
      <button
        type="button"
        onClick={() => onSelect('Facebook')}
        className="flex h-[46px] w-full items-center justify-center gap-2.5 rounded-full border border-slate-200 bg-white text-sm font-semibold text-ink transition-colors hover:border-slate-400"
      >
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#1877F2]">
          <FaFacebookF size={11} className="text-white" aria-hidden="true" />
        </span>
        {labelPrefix} Facebook
      </button>
    </div>
  );
}
