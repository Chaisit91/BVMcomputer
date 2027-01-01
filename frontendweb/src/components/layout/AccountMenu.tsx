import * as Dialog from '@radix-ui/react-dialog';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { useState } from 'react';
import { FiLogOut, FiPackage, FiUser } from 'react-icons/fi';
import { Link, useNavigate } from 'react-router-dom';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { clearLoginRequest, logoutUser, requestLogin } from '../../features/auth/authSlice';
import { getInitials } from '../../lib/format';
import { LoginModal } from './LoginModal';

const triggerClassName =
  'flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-ink transition-colors hover:bg-slate-200';
const itemClassName =
  'flex h-11 items-center gap-3 rounded-lg px-4 text-sm font-medium text-slate-800 outline-none hover:bg-slate-50 focus:bg-slate-50';

interface AccountMenuProps {
  /**
   * Open the login dialog when a page asks for it (`requestLogin`, e.g. "เข้าสู่ระบบ" on the sign-up page). Only one
   * AccountMenu on the page should answer — the sticky header's passes false.
   */
  answersSignInRequests?: boolean;
}

export function AccountMenu({ answersSignInRequests = true }: AccountMenuProps) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [openedByClick, setOpenedByClick] = useState(false);
  const [confirmingLogout, setConfirmingLogout] = useState(false);
  const { isAuthenticated, email, user, loginRequested } = useAppSelector((state) => state.auth);

  // Open when the customer clicked the icon, or when a page asked for the dialog — derived while rendering.
  const open = openedByClick || (answersSignInRequests && loginRequested);
  const handleOpenChange = (next: boolean) => {
    setOpenedByClick(next);
    if (!next) dispatch(clearLoginRequest());
  };

  const handleLogout = () => {
    setConfirmingLogout(false);
    void dispatch(logoutUser());
    navigate('/');
    dispatch(requestLogin());
  };

  if (isAuthenticated) {
    return (
      <>
      <DropdownMenu.Root modal={false}>
        <DropdownMenu.Trigger asChild>
          <button type="button" aria-label={email ?? 'บัญชีของฉัน'} className={`${triggerClassName} overflow-hidden`}>
            {user?.avatarUrl ? (
              <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="text-lg font-semibold leading-none text-slate-800">{getInitials(email ?? '')}</span>
            )}
          </button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={8}
            className="z-50 w-64 rounded-xl border border-slate-100 bg-white p-1.5 shadow-card"
          >
            <div className="px-4 pb-2 pt-1.5">
              {user?.name && <p className="truncate text-sm font-semibold text-ink">{user.name}</p>}
              <p className="truncate text-xs text-slate-400">{email}</p>
            </div>
            <DropdownMenu.Separator className="mb-1.5 border-t border-slate-100" />
            <DropdownMenu.Item asChild>
              <Link to="/account/profile" className={itemClassName}>
                <FiUser size={19} strokeWidth={1.8} className="shrink-0 text-slate-800" aria-hidden="true" />
                บัญชีของฉัน
              </Link>
            </DropdownMenu.Item>
            <DropdownMenu.Item asChild>
              <Link to="/account/orders" className={itemClassName}>
                <FiPackage size={19} strokeWidth={1.8} className="shrink-0 text-slate-800" aria-hidden="true" />
                คำสั่งซื้อของฉัน
              </Link>
            </DropdownMenu.Item>
            <DropdownMenu.Separator className="my-1.5 border-t border-slate-100" />
            <DropdownMenu.Item asChild>
              <button
                type="button"
                onClick={() => setConfirmingLogout(true)}
                className={`${itemClassName} w-full text-brand hover:bg-red-50 focus:bg-red-50`}
              >
                <FiLogOut size={19} strokeWidth={1.8} className="shrink-0 text-brand" aria-hidden="true" />
                ออกจากระบบ
              </button>
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <Dialog.Root open={confirmingLogout} onOpenChange={setConfirmingLogout}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-[1px]" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 text-center shadow-xl outline-none">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-brand">
              <FiLogOut size={24} aria-hidden="true" />
            </span>
            <Dialog.Title className="mt-4 text-lg font-bold text-ink">ต้องการออกจากระบบใช่ไหม?</Dialog.Title>
            <Dialog.Description className="mt-2 text-sm text-slate-500">{email}</Dialog.Description>
            <div className="mt-6 grid grid-cols-2 gap-2">
              <Dialog.Close className="flex h-11 items-center justify-center rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50">
                ยกเลิก
              </Dialog.Close>
              <button
                type="button"
                onClick={handleLogout}
                className="flex h-11 items-center justify-center rounded-xl bg-brand text-sm font-semibold text-white transition-colors hover:bg-brand-dark"
              >
                ออกจากระบบ
              </button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      </>
    );
  }

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange} modal={false}>
      <Dialog.Trigger asChild>
        <button type="button" aria-label="เข้าสู่ระบบ" className={triggerClassName}>
          <FiUser size={20} aria-hidden="true" />
        </button>
      </Dialog.Trigger>
      {/* Mounted only while open, so it's a fresh component (fresh react-hook-form
          state) every time — closing and reopening never carries over stale
          validation errors from the last attempt. */}
      {open && <LoginModal onLoggedIn={() => handleOpenChange(false)} onClose={() => handleOpenChange(false)} />}
    </Dialog.Root>
  );
}
