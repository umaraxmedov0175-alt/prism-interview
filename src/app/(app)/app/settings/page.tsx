'use client';

import { useState, useSyncExternalStore } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  deleteAccount,
  deleteAllPracticeData,
  getSyncStatus,
  retryAccountSync,
  watchSyncStatus,
} from '@/lib/storage/account-sync';
import { exportAllUserData } from '@/lib/storage/local-sessions';
import { supabaseConfigured } from '@/lib/supabase/config';

const SYNC_TEXT = {
  'browser-only': 'Your practice data is saved in this browser only.',
  saving: 'Saving your practice data to your account...',
  saved: 'Your practice data is saved to your account.',
  failed: 'Your latest changes are only in this browser. They could not be saved to your account.',
};

export default function SettingsPage() {
  const [confirming, setConfirming] = useState(false);
  const [confirmingAccount, setConfirmingAccount] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const sync = useSyncExternalStore(watchSyncStatus, getSyncStatus, () => 'browser-only' as const);

  function handleExport() {
    const json = exportAllUserData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prism-interview-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Your data export has been downloaded.');
  }

  async function run(action: () => Promise<void>, onDone: () => void) {
    setBusy(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      await action();
      onDone();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
      setConfirming(false);
      setConfirmingAccount(false);
    }
  }

  const handleDeleteAll = () =>
    run(deleteAllPracticeData, () =>
      setStatusMsg('All sessions, reports, stories, and plans have been deleted.')
    );

  const handleDeleteAccount = () =>
    run(deleteAccount, () => {
      // Full page load, so no signed-in data stays in memory.
      window.location.href = '/';
    });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="display text-[clamp(2.25rem,4.4vw,3.75rem)] text-text">Settings</h1>
        <p className="text-sm text-text-muted">Manage your appearance and your practice data.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle as="h2" className="text-base">
            Appearance
          </CardTitle>
          <CardDescription>Switch between light and dark mode.</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-between">
          <span className="text-sm text-text">Theme</span>
          <ThemeToggle />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle as="h2" className="text-base">
            Privacy & Data Control
          </CardTitle>
          <CardDescription>
            Export your sessions, reports, and stories as JSON, or delete them.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 text-sm text-text">
            <p>{SYNC_TEXT[sync]}</p>
            {sync === 'failed' && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => void retryAccountSync()}
              >
                Try again
              </Button>
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            <Button type="button" variant="outline" onClick={handleExport}>
              <Download className="h-4 w-4" />
              Export my data (JSON)
            </Button>
            {!confirming && (
              <Button type="button" variant="danger" onClick={() => setConfirming(true)}>
                <Trash2 className="h-4 w-4" />
                Delete all sessions & data
              </Button>
            )}
          </div>
          {confirming && (
            <div
              role="alert"
              className="space-y-3 border border-danger/40 bg-danger/10 p-4 text-sm text-text"
            >
              <p>This deletes every interview, report, story, and plan. It cannot be undone.</p>
              <div className="flex flex-wrap gap-3">
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  onClick={handleDeleteAll}
                  disabled={busy}
                >
                  Yes, delete everything
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirming(false)}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
          {statusMsg && (
            <p role="status" className="text-xs text-success">
              {statusMsg}
            </p>
          )}
          {errorMsg && (
            <p role="alert" className="text-xs text-danger">
              {errorMsg}
            </p>
          )}
        </CardContent>
      </Card>

      {supabaseConfigured && (
        <Card>
          <CardHeader>
            <CardTitle as="h2" className="text-base">
              Delete account
            </CardTitle>
            <CardDescription>
              Deletes your account, your setup answers, and all your practice data.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {confirmingAccount ? (
              <div className="space-y-3 border border-danger/40 bg-danger/10 p-4 text-sm text-text">
                <p>Your account and everything in it will be gone. It cannot be undone.</p>
                <div className="flex flex-wrap gap-3">
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    onClick={handleDeleteAccount}
                    disabled={busy}
                  >
                    Yes, delete my account
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setConfirmingAccount(false)}
                    disabled={busy}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <Button type="button" variant="danger" onClick={() => setConfirmingAccount(true)}>
                <Trash2 className="h-4 w-4" />
                Delete my account
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
