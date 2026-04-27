'use client';

import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from './auth-context';

export default function LoginPage() {
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [showChangePassword, setShowChangePassword] = useState(false);
  const { login, changePassword, isAuthenticated, user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.must_change_password) {
        setShowChangePassword(true);
      } else {
        router.push('/dashboard'); // Redirect to dashboard or home
      }
    }
  }, [isAuthenticated, user, router]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await login(userId, password);
      setError('');
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    try {
      await changePassword(oldPassword, newPassword);
      setShowChangePassword(false);
      setError('');
      router.push('/dashboard');
    } catch (err: any) {
      setError(err.message);
    }
  };

  const cardTitle = showChangePassword
    ? 'First Login Security Update'
    : 'Warehouse Management System';
  const cardDescription = showChangePassword
    ? 'Set a new password before entering CoreWMS.'
    : 'Use your assigned user ID and password to access the warehouse portal.';

  if (showChangePassword) {
    return (
      <AuthScene>
        <AuthCard
          title={cardTitle}
          description={cardDescription}
          footer="CoreWMS Security Policy"
        >
          <form className="space-y-3" onSubmit={handleChangePassword}>
            <AuthInput
              id="old-password"
              name="oldPassword"
              type="password"
              placeholder="Current password"
              autoComplete="current-password"
              value={oldPassword}
              onChange={setOldPassword}
            />
            <AuthInput
              id="new-password"
              name="newPassword"
              type="password"
              placeholder="New password"
              autoComplete="new-password"
              value={newPassword}
              onChange={setNewPassword}
            />
            <AuthInput
              id="confirm-password"
              name="confirmPassword"
              type="password"
              placeholder="Confirm new password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={setConfirmPassword}
            />
            {error ? <p className="rounded-sm bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p> : null}
            <button
              type="submit"
              className="mt-2 w-full rounded-sm bg-cyan-500 px-4 py-3 text-sm font-semibold tracking-[0.2em] text-white uppercase transition hover:bg-cyan-600"
            >
              Update Password
            </button>
          </form>
        </AuthCard>
      </AuthScene>
    );
  }

  return (
    <AuthScene>
      <AuthCard
        title={cardTitle}
        description={cardDescription}
        footer="CoreWMS 2026"
      >
        <form className="space-y-3" onSubmit={handleLogin}>
          <AuthInput
            id="user-id"
            name="userId"
            type="text"
            placeholder="Username"
            autoComplete="username"
            value={userId}
            onChange={setUserId}
          />
          <AuthInput
            id="password"
            name="password"
            type="password"
            placeholder="Password"
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
          />
          {error ? <p className="rounded-sm bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p> : null}
          <button
            type="submit"
            className="mt-2 w-full rounded-sm bg-cyan-500 px-4 py-3 text-sm font-semibold tracking-[0.2em] text-white uppercase transition hover:bg-cyan-600"
          >
            Login
          </button>
        </form>
      </AuthCard>
    </AuthScene>
  );
}

type AuthSceneProps = {
  children: React.ReactNode;
};

function AuthScene({ children }: AuthSceneProps) {
  return (
    <main className="relative min-h-screen overflow-hidden bg-slate-200 p-2 sm:p-4">
      <WarehouseBackdrop />
      <div className="relative flex min-h-[calc(100vh-1rem)] items-center justify-center rounded-[1.5rem] border border-white/70 bg-white/8 shadow-[inset_0_0_0_1px_rgba(15,23,42,0.08)] backdrop-blur-[1px] sm:min-h-[calc(100vh-2rem)]">
        <div className="relative z-10 w-full max-w-[28rem] px-5 py-10 sm:px-8">{children}</div>
      </div>
    </main>
  );
}

type AuthCardProps = {
  title: string;
  description: string;
  footer: string;
  children: React.ReactNode;
};

function AuthCard({ title, description, footer, children }: AuthCardProps) {
  return (
    <section className="mx-auto w-full max-w-[24rem] border border-slate-200 bg-white px-7 py-8 text-slate-800 shadow-[0_30px_70px_rgba(15,23,42,0.22)] sm:px-8">
      <div className="flex flex-col items-center text-center">
        <WarehouseMark />
        <p className="mt-4 text-[0.7rem] font-semibold uppercase tracking-[0.32em] text-cyan-600">
          CoreWMS
        </p>
        <h1 className="mt-3 text-[1.55rem] leading-tight font-semibold tracking-[0.04em] text-slate-900">
          {title}
        </h1>
        <p className="mt-3 max-w-[18rem] text-sm leading-6 text-slate-500">{description}</p>
      </div>
      <div className="mt-8">{children}</div>
      <p className="mt-8 text-center text-[0.68rem] tracking-[0.2em] text-slate-400 uppercase">
        {footer}
      </p>
    </section>
  );
}

type AuthInputProps = {
  id: string;
  name: string;
  type: 'text' | 'password';
  placeholder: string;
  autoComplete: string;
  value: string;
  onChange: (value: string) => void;
};

function AuthInput({ id, name, type, placeholder, autoComplete, value, onChange }: AuthInputProps) {
  return (
    <div>
      <label htmlFor={id} className="sr-only">
        {placeholder}
      </label>
      <input
        id={id}
        name={name}
        type={type}
        required
        autoComplete={autoComplete}
        className="h-12 w-full border border-cyan-200 bg-white px-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

function WarehouseMark() {
  return (
    <div className="flex h-16 w-16 items-center justify-center rounded-full border border-cyan-100 bg-cyan-50 shadow-inner">
      <svg viewBox="0 0 64 64" className="h-9 w-9" aria-hidden="true">
        <path d="M10 24 32 10l22 14v26H10Z" fill="#123b4b" />
        <path d="M16 28h32v18H16Z" fill="#f2f5f7" />
        <path d="M28 34h8v12h-8Z" fill="#d19b3f" />
        <path d="M20 34h6v6h-6Zm18 0h6v6h-6Z" fill="#8bc7dd" />
        <path d="M13 24h38" stroke="#8bc7dd" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function WarehouseBackdrop() {
  return (
    <div className="absolute inset-0 overflow-hidden rounded-[1.5rem]">
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(239,242,245,0.18)_0%,rgba(15,23,42,0.08)_100%),linear-gradient(90deg,#758696_0%,#a3b2bf_18%,#eff5f8_33%,#dae6ef_50%,#8d9daa_68%,#526474_100%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.82)_0,rgba(255,255,255,0.18)_34%,transparent_56%)]" />
      <div className="absolute inset-x-0 top-0 h-[34%] bg-[repeating-linear-gradient(90deg,rgba(255,255,255,0.95)_0,rgba(255,255,255,0.95)_7%,rgba(188,205,216,0.35)_7%,rgba(188,205,216,0.35)_12%)] opacity-75" />
      <div className="absolute inset-x-0 top-[11%] h-px bg-slate-700/25" />
      <div className="absolute inset-x-0 top-[28%] h-px bg-slate-700/25" />
      <div className="absolute inset-y-0 left-[13%] w-[2.7%] bg-slate-200/70 shadow-[0_0_0_1px_rgba(15,23,42,0.08)]" />
      <div className="absolute inset-y-0 left-[47%] w-[2.9%] bg-slate-200/65 shadow-[0_0_0_1px_rgba(15,23,42,0.08)]" />
      <div className="absolute inset-y-0 right-[16%] w-[2.6%] bg-slate-200/65 shadow-[0_0_0_1px_rgba(15,23,42,0.08)]" />
      <RackSide side="left" />
      <RackSide side="right" />
      <div className="absolute inset-x-0 bottom-0 h-[30%] bg-[linear-gradient(180deg,rgba(152,166,179,0.12)_0%,rgba(207,217,225,0.88)_44%,rgba(234,239,243,0.98)_100%)]" />
      <div className="absolute bottom-[13%] left-[6%] h-20 w-28 bg-amber-700/60 shadow-[0_8px_18px_rgba(62,39,12,0.28)]" />
      <div className="absolute bottom-[11%] left-[18%] h-14 w-12 bg-amber-600/65 shadow-[0_8px_18px_rgba(62,39,12,0.22)]" />
      <div className="absolute bottom-[14%] right-[8%] h-16 w-24 bg-amber-700/58 shadow-[0_8px_18px_rgba(62,39,12,0.28)]" />
      <div className="absolute bottom-[16%] right-[22%] h-12 w-10 bg-amber-600/62 shadow-[0_8px_18px_rgba(62,39,12,0.22)]" />
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(15,23,42,0.22)_0%,transparent_14%,transparent_82%,rgba(15,23,42,0.22)_100%)]" />
      <div className="absolute inset-0 bg-black/12" />
    </div>
  );
}

type RackSideProps = {
  side: 'left' | 'right';
};

function RackSide({ side }: RackSideProps) {
  const position = side === 'left'
    ? 'left-[4%] w-[38%] sm:left-[7%] sm:w-[34%]'
    : 'right-[2%] w-[33%] sm:right-[6%] sm:w-[30%]';

  return (
    <div className={`absolute bottom-[18%] top-[18%] ${position}`}>
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(8,47,73,0.9)_0,rgba(8,47,73,0.9)_6%,transparent_6%,transparent_28%,rgba(8,47,73,0.9)_28%,rgba(8,47,73,0.9)_34%,transparent_34%,transparent_56%,rgba(8,47,73,0.9)_56%,rgba(8,47,73,0.9)_62%,transparent_62%,transparent_84%,rgba(8,47,73,0.9)_84%,rgba(8,47,73,0.9)_90%,transparent_90%,transparent_100%)] opacity-95" />
      <div className="absolute inset-0 bg-[repeating-linear-gradient(180deg,transparent_0,transparent_16%,rgba(193,104,39,0.95)_16%,rgba(193,104,39,0.95)_20%,transparent_20%,transparent_34%)] opacity-95" />
      <div className="absolute inset-[8%] bg-[radial-gradient(circle_at_center,rgba(250,204,21,0.3),transparent_56%)]" />
      <div className="absolute inset-[10%] bg-[repeating-linear-gradient(90deg,transparent_0,transparent_8%,rgba(250,204,21,0.55)_8%,rgba(250,204,21,0.55)_12%,transparent_12%,transparent_24%)] opacity-35" />
    </div>
  );
}
