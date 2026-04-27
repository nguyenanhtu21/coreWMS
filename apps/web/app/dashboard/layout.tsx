'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { ChevronRight, Users } from 'lucide-react';
import { PasswordExpiryResult, useAuth } from '../auth-context';

type NoticeState = {
  title: string;
  message: string;
  tone: 'default' | 'success' | 'warning';
} | null;

type PasswordFormState = {
  oldPassword: string;
  newPassword: string;
  confirmPassword: string;
};

const initialPasswordForm: PasswordFormState = {
  oldPassword: '',
  newPassword: '',
  confirmPassword: '',
};

type DashboardLayoutProps = {
  children: React.ReactNode;
};

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const { user, logout, changePassword, checkPasswordExpiry, isAuthenticated, isAuthReady } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const [systemMenuOpen, setSystemMenuOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [passwordForm, setPasswordForm] = useState<PasswordFormState>(initialPasswordForm);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);
  const [notice, setNotice] = useState<NoticeState>(null);

  const isUserManagementPage = pathname === '/dashboard/user-management';
  const pageTitle = isUserManagementPage ? 'User Management' : 'Dashboard';
  const canAccessSystem = Boolean(user?.permissions?.includes('system.access'));

  useEffect(() => {
    if (!isAuthReady) {
      return;
    }

    if (!isAuthenticated) {
      router.replace('/');
    }
  }, [isAuthReady, isAuthenticated, router]);

  useEffect(() => {
    if (isUserManagementPage) {
      setSystemMenuOpen(true);
    }
  }, [isUserManagementPage]);

  useEffect(() => {
    if (isAuthReady && !canAccessSystem) {
      setSystemMenuOpen(false);
      if (isUserManagementPage) {
        router.replace('/dashboard');
      }
    }
  }, [canAccessSystem, isAuthReady, isUserManagementPage, router]);

  const initials = useMemo(() => {
    if (!user?.full_name) {
      return 'WM';
    }

    return user.full_name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase())
      .join('');
  }, [user?.full_name]);

  const handleLogout = async () => {
    setMenuOpen(false);
    await logout();
    router.replace('/');
  };

  const handleToggleSystemMenu = () => {
    if (sidebarCollapsed) {
      setSidebarCollapsed(false);
      setSystemMenuOpen(true);
      return;
    }

    setSystemMenuOpen((open) => !open);
  };

  const handleOpenChangePassword = () => {
    setMenuOpen(false);
    setPasswordError('');
    setPasswordForm(initialPasswordForm);
    setPasswordModalOpen(true);
  };

  const handleCloseChangePassword = () => {
    setPasswordModalOpen(false);
    setPasswordError('');
    setPasswordForm(initialPasswordForm);
  };

  const handleCheckExpiry = async () => {
    try {
      setMenuOpen(false);
      const result = await checkPasswordExpiry();
      setNotice(buildExpiryNotice(result));
    } catch (error: any) {
      setNotice({
        title: 'Password Expiry',
        message: error.message || 'Unable to check password expiry.',
        tone: 'warning',
      });
    }
  };

  const handleChangePassword = async (event: FormEvent) => {
    event.preventDefault();

    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }

    try {
      setPasswordSubmitting(true);
      setPasswordError('');
      await changePassword(passwordForm.oldPassword, passwordForm.newPassword);
      handleCloseChangePassword();
      setNotice({
        title: 'Password Updated',
        message: 'Your password has been changed successfully.',
        tone: 'success',
      });
    } catch (error: any) {
      setPasswordError(error.message || 'Unable to change password.');
    } finally {
      setPasswordSubmitting(false);
    }
  };

  if (!isAuthReady || !isAuthenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#eef1f4] text-sm text-slate-500">
        Checking session...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#e9edf2] text-slate-900">
      <div className="flex min-h-screen overflow-hidden">
        <aside
          className={`fixed inset-y-0 left-0 z-30 flex shrink-0 flex-col bg-[#222a31] text-white shadow-[6px_0_30px_rgba(0,0,0,0.14)] transition-all duration-200 ${
            sidebarMobileOpen ? 'translate-x-0' : '-translate-x-full'
          } ${sidebarCollapsed ? 'w-[250px] lg:w-[88px]' : 'w-[250px]'} lg:static lg:translate-x-0`}
        >
          <div className={`border-b border-white/10 py-6 transition-all duration-200 ${sidebarCollapsed ? 'px-8 lg:px-5' : 'px-8'}`}>
            <div className={`flex items-center gap-4 ${sidebarCollapsed ? 'lg:justify-center' : ''}`}>
              <div className="grid h-8 w-8 grid-cols-2 gap-[3px] rounded-md bg-white/10 p-[3px]">
                <span className="rounded-[1px] bg-[#49a5e6]" />
                <span className="rounded-[1px] bg-[#ffb64d]" />
                <span className="rounded-[1px] bg-[#2bb673]" />
                <span className="rounded-[1px] bg-white" />
              </div>
              <div className={sidebarCollapsed ? 'block lg:hidden' : 'block'}>
                <p className="text-sm font-semibold tracking-[0.32em] text-white/60 uppercase">CoreWMS</p>
              </div>
            </div>
          </div>
          <nav className="flex-1 bg-[#222a31] py-6">
            {canAccessSystem ? (
              <>
                <button
                  type="button"
                  onClick={handleToggleSystemMenu}
                  className={`flex h-[50px] w-full items-center bg-[#222a31] text-left text-[1rem] font-medium tracking-[-0.01em] text-white/60 transition duration-200 hover:bg-[#222a31] hover:text-white/85 ${
                    sidebarCollapsed ? 'justify-between pr-7 pl-8 lg:justify-center lg:px-4' : 'justify-between pr-7 pl-8'
                  }`}
                  aria-expanded={systemMenuOpen}
                  aria-label="Toggle System menu"
                >
                  <span className="flex items-center gap-4">
                    <SystemIcon />
                    <span className={`whitespace-nowrap ${sidebarCollapsed ? 'block lg:hidden' : 'block'}`}>System</span>
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className={`h-4 w-4 transition-transform duration-200 ${
                      systemMenuOpen ? 'rotate-90' : 'rotate-0'
                    } ${sidebarCollapsed ? 'block lg:hidden' : 'block'}`}
                    strokeWidth={1.9}
                  />
                </button>
                <div
                  className={`overflow-hidden transition-all duration-200 ${systemMenuOpen ? 'max-h-16 opacity-100' : 'max-h-0 opacity-0'} ${
                    sidebarCollapsed ? 'lg:max-h-0 lg:opacity-0' : ''
                  }`}
                >
                  <Link
                    href="/dashboard/user-management"
                    onClick={() => setSidebarMobileOpen(false)}
                    aria-current={isUserManagementPage ? 'page' : undefined}
                    className={`flex h-12 items-center gap-3 bg-[#222a31] text-[0.9rem] transition duration-200 ${
                      isUserManagementPage
                        ? 'border-l-2 border-[#39b2e8] pl-[3.35rem] text-white'
                        : 'text-white/60 hover:text-white/85'
                    } ${sidebarCollapsed ? 'px-8 lg:hidden' : isUserManagementPage ? '' : 'px-14'}`}
                  >
                    <Users className="h-[17px] w-[17px] shrink-0" strokeWidth={1.9} />
                    <span className="whitespace-nowrap">User Management</span>
                  </Link>
                </div>
              </>
            ) : null}
          </nav>
        </aside>

        <div className="flex min-h-screen flex-1 flex-col">
          <header className="flex h-16 items-center justify-between bg-[#0f141a] px-6 text-white shadow-[0_10px_28px_rgba(15,23,42,0.14)]">
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setSidebarMobileOpen((open) => !open)}
                className="flex h-11 w-11 items-center justify-center bg-[#0f141a] transition duration-200 hover:bg-white/15 lg:hidden"
                aria-label="Toggle sidebar"
              >
                <MenuIcon />
              </button>
              <div className="hidden items-center gap-4 lg:flex">
                <button
                  type="button"
                  onClick={() =>
                    setSidebarCollapsed((collapsed) => {
                      if (!collapsed) {
                        setSystemMenuOpen(false);
                      }

                      return !collapsed;
                    })
                  }
                  className="flex h-11 w-11 items-center justify-center bg-[#0f141a] transition duration-200 hover:bg-white/15"
                  aria-label="Collapse sidebar"
                >
                  <MenuIcon />
                </button>
              </div>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((open) => !open)}
                className="flex items-center gap-3 border border-white/10 shadow-[0_10px_28px_rgba(15,23,42,0.14)] py-1.5 pr-3 pl-1.5 transition hover:bg-white/10"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[linear-gradient(135deg,#ffb567,#ff8e43)] text-sm font-bold text-white">
                  {initials || 'WM'}
                </div>
                <div className="hidden text-left sm:block">
                  <p className="text-sm font-semibold text-white">{user?.full_name}</p>
                  <p className="text-xs text-white/55">{user?.user_id}</p>
                </div>
              </button>

              {menuOpen ? (
                <>
                  <button
                    type="button"
                    className="fixed inset-0 z-10 cursor-default"
                    onClick={() => setMenuOpen(false)}
                    aria-label="Close menu"
                  />
                  <div className="absolute top-[calc(100%+12px)] right-0 z-20 w-80 overflow-hidden rounded-sm bg-white text-slate-700 shadow-[0_20px_45px_rgba(15,23,42,0.18)]">
                    <div className="border-b border-slate-100 px-6 py-5">
                      <p className="text-lg font-semibold text-slate-900">{user?.full_name}</p>
                      <p className="mt-1 text-sm text-slate-500">{user?.email || user?.user_id}</p>
                    </div>
                    <div className="py-2">
                      <MenuAction label="Change Password" onClick={handleOpenChangePassword} icon={<KeyIcon />} />
                      <MenuAction label="Check Password Expiry" onClick={handleCheckExpiry} icon={<CalendarIcon />} />
                      <MenuAction label="Log Out" onClick={handleLogout} icon={<LogoutIcon />} danger />
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          </header>

          <main className="flex-1 p-6 sm:p-8">
            <div className="mb-5 flex items-center justify-between gap-4">
              <h3 className="text-2xl font-semibold text-slate-700">{pageTitle}</h3>
              <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm whitespace-nowrap text-slate-400">
                {isUserManagementPage ? (
                  <>
                    <Link href="/dashboard" className="transition hover:text-slate-600">
                      Dashboard
                    </Link>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0" strokeWidth={2} />
                    <span className="font-medium text-slate-500">User Management</span>
                  </>
                ) : (
                  <span className="font-medium text-slate-500">Dashboard</span>
                )}
              </nav>
            </div>
            {children}
          </main>
        </div>
      </div>

      {passwordModalOpen ? (
        <ModalShell title="Change Password" onClose={handleCloseChangePassword}>
          <form className="space-y-4" onSubmit={handleChangePassword}>
            <ModalInput
              label="Current Password"
              type="password"
              value={passwordForm.oldPassword}
              onChange={(value) => setPasswordForm((prev) => ({ ...prev, oldPassword: value }))}
            />
            <ModalInput
              label="New Password"
              type="password"
              value={passwordForm.newPassword}
              onChange={(value) => setPasswordForm((prev) => ({ ...prev, newPassword: value }))}
            />
            <ModalInput
              label="Confirm New Password"
              type="password"
              value={passwordForm.confirmPassword}
              onChange={(value) => setPasswordForm((prev) => ({ ...prev, confirmPassword: value }))}
            />
            {passwordError ? (
              <div className="rounded-sm bg-red-50 px-4 py-3 text-sm text-red-700">{passwordError}</div>
            ) : null}
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={handleCloseChangePassword}
                className="rounded-sm border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={passwordSubmitting}
                className="rounded-sm bg-[#2bb673] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#23a666] disabled:cursor-not-allowed disabled:bg-[#8ad4b4]"
              >
                {passwordSubmitting ? 'Saving...' : 'Save'}
              </button>
            </div>
          </form>
        </ModalShell>
      ) : null}

      {notice ? (
        <ModalShell title={notice.title} onClose={() => setNotice(null)} compact>
          <div className="space-y-4">
            <div
              className={
                notice.tone === 'warning'
                  ? 'rounded-sm bg-amber-50 px-4 py-4 text-sm text-amber-800'
                  : notice.tone === 'success'
                    ? 'rounded-sm bg-emerald-50 px-4 py-4 text-sm text-emerald-800'
                    : 'rounded-sm bg-slate-50 px-4 py-4 text-sm text-slate-700'
              }
            >
              {notice.message}
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="rounded-sm bg-[#2d5ea8] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#244f90]"
              >
                Close
              </button>
            </div>
          </div>
        </ModalShell>
      ) : null}
    </div>
  );
}

function buildExpiryNotice(result: PasswordExpiryResult): NoticeState {
  if (!result.expires_at) {
    return {
      title: 'Password Expiry',
      message: result.message,
      tone: 'warning',
    };
  }

  const formattedDate = new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(result.expires_at));

  const remainingText =
    result.days_remaining === null
      ? ''
      : result.days_remaining === 0
        ? 'Remaining time: less than 1 day.'
        : `Remaining time: ${result.days_remaining} day(s).`;

  return {
    title: 'Password Expiry',
    message: `${result.message}. Expiry date: ${formattedDate}. ${remainingText}`.trim(),
    tone: result.expired || result.warning ? 'warning' : 'default',
  };
}

type MenuActionProps = {
  label: string;
  icon: React.ReactNode;
  onClick: () => void;
  danger?: boolean;
};

function MenuAction({ label, icon, onClick, danger = false }: MenuActionProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3 px-6 py-4 text-left text-[15px] transition ${
        danger ? 'text-red-600 hover:bg-red-50' : 'text-slate-700 hover:bg-slate-50'
      }`}
    >
      <span className="flex h-5 w-5 items-center justify-center">{icon}</span>
      <span>{label}</span>
    </button>
  );
}

type ModalShellProps = {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  compact?: boolean;
};

function ModalShell({ title, children, onClose, compact = false }: ModalShellProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/45 p-4">
      <button type="button" className="absolute inset-0 cursor-default" onClick={onClose} aria-label="Close dialog" />
      <div className={`relative z-10 w-full rounded-sm bg-white shadow-[0_24px_60px_rgba(15,23,42,0.26)] ${compact ? 'max-w-md' : 'max-w-lg'}`}>
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-5">
          <h3 className="text-xl font-semibold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <CloseIcon />
          </button>
        </div>
        <div className="px-6 py-6">{children}</div>
      </div>
    </div>
  );
}

type ModalInputProps = {
  label: string;
  type: 'password' | 'text';
  value: string;
  onChange: (value: string) => void;
};

function ModalInput({ label, type, value, onChange }: ModalInputProps) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-medium text-slate-700">{label}</span>
      <input
        type={type}
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 w-full rounded-sm border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none transition focus:border-[#2d5ea8] focus:ring-2 focus:ring-[#d7e4f8]"
      />
    </label>
  );
}

function MenuIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current stroke-2">
      <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
    </svg>
  );
}

function SystemIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[22px] w-[22px] fill-current">
      <path d="M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z" />
    </svg>
  );
}

function KeyIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current stroke-[1.8]">
      <path d="M14 8a4 4 0 1 1-7.75 1.5A4 4 0 0 1 14 8ZM14 8l6 6m-2-4 2-2m-5 5-2 2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current stroke-[1.8]">
      <path d="M7 3v3m10-3v3M4 9h16M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M9 13h2m4 0h-2m-4 4h6" strokeLinecap="round" />
    </svg>
  );
}

function LogoutIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current stroke-[1.8]">
      <path d="M10 17 15 12 10 7m5 5H4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current stroke-2">
      <path d="m6 6 12 12M18 6 6 18" strokeLinecap="round" />
    </svg>
  );
}
