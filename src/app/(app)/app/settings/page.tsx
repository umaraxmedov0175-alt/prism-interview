'use client';

import { useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { clearAllUserData, exportAllUserData } from '@/lib/storage/local-sessions';

export default function SettingsPage() {
  const [confirming, setConfirming] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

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

  function handleDeleteAll() {
    setConfirming(false);
    clearAllUserData();
    setStatusMsg('All local sessions, reports, stories, and plans have been deleted.');
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-text">Settings</h1>
        <p className="text-sm text-text-muted">
          Manage your appearance and the practice data stored in this browser.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Appearance</CardTitle>
          <CardDescription>Switch between light and dark mode.</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center justify-between">
          <span className="text-sm text-text">Theme</span>
          <ThemeToggle />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Privacy & Data Control</CardTitle>
          <CardDescription>
            Export your sessions, reports, and stories as JSON, or delete them from this browser. This
            does not delete your account.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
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
              className="space-y-3 rounded-[8px] border border-danger/40 bg-danger/10 p-4 text-sm text-text"
            >
              <p>This deletes every interview, report, story, and plan. It cannot be undone.</p>
              <div className="flex flex-wrap gap-3">
                <Button type="button" variant="danger" size="sm" onClick={handleDeleteAll}>
                  Yes, delete everything
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => setConfirming(false)}>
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
        </CardContent>
      </Card>
    </div>
  );
}
