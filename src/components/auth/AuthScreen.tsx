import React from 'react';
import { Lock, ShieldCheck, LogOut } from 'lucide-react';
import { AuthGateState } from '../../hooks/useWorkspaceData';

interface AuthScreenProps {
  authState: AuthGateState;
  userEmail?: string | null;
  errorBanner: string | null;
  onSignIn: () => void;
  onLogout: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  authState,
  userEmail,
  errorBanner,
  onSignIn,
  onLogout,
}) => {
  if (authState === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
        <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-slate-900 dark:border-slate-700 dark:border-t-slate-100" />
          <p className="mt-4 text-sm font-medium text-slate-700 dark:text-slate-300">Verifying workspace access</p>
        </div>
      </div>
    );
  }

  if (authState === 'unauthorized') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-400">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="mt-5 text-xl font-semibold text-slate-900 dark:text-white">Private Workspace Access Restricted</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            The signed-in account <span className="font-mono text-slate-900 dark:text-slate-100">{userEmail}</span> is not one of the two authorized accounts for this workspace.
          </p>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Ask the Workspace Admin to authorize your email address under Settings, or switch to an authorized account.
          </p>
          {errorBanner && (
            <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {errorBanner}
            </p>
          )}
          <div className="mt-6 flex items-center gap-3">
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
            >
              <LogOut className="h-4 w-4" />
              Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-white">CounselDesk</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">WhatsApp Records &amp; Task Operations</p>
          </div>
        </div>

        <p className="mt-6 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Private cloud workspace for client registries, WhatsApp evidence archives, NTN/SECP filings, IPO Pakistan trademark workflows, and supervisor reviews.
        </p>

        <div className="mt-5 border-t border-slate-100 pt-5 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400 space-y-1.5">
          <p>Authorized Access: Restricted to Admin / Operator and Reviewer / Supervisor accounts.</p>
        </div>

        {errorBanner && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            {errorBanner}
          </div>
        )}

        <button
          type="button"
          onClick={onSignIn}
          className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 transition-colors"
        >
          Sign in with Google
        </button>
      </div>
    </div>
  );
};
