import * as React from 'react';
import {
  Download,
  FileSpreadsheet,
  Info,
  KeyRound,
  LogOut,
  Save,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import { useAttendWiseStore } from '@/store/useAttendWiseStore';
import { useAuthStore } from '@/store/useAuthStore';
import {
  downloadTextFile,
  exportAllDataAsJson,
  exportAttendanceCsv,
  importDataFromBackup,
  validateBackupPayload,
} from '@/services/exportService';
import type { PersonalityMode } from '@/types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';

export function Settings() {
  const {
    profile,
    settings,
    activeSemester,
    subjects,
    sessions,
    saveProfile,
    updateSettings,
    initialize,
    resetAllData,
    resetInMemoryState,
  } = useAttendWiseStore();
  const {
    user,
    cloudProfile,
    signOut,
    updateDisplayName,
    sendPasswordReset,
    deleteAccount,
  } = useAuthStore();

  const [name, setName] = React.useState(
    cloudProfile?.fullName ?? profile?.name ?? ''
  );
  const [collegeName, setCollegeName] = React.useState(profile?.collegeName ?? '');
  const [department, setDepartment] = React.useState(profile?.department ?? '');
  const [academicYear, setAcademicYear] = React.useState(profile?.academicYear ?? '');
  const [semLabel, setSemLabel] = React.useState(profile?.currentSemesterLabel ?? '');

  const [threshold, setThreshold] = React.useState(
    settings?.defaultAttendanceThreshold ?? 75
  );
  const [safetyMargin, setSafetyMargin] = React.useState(
    settings?.safetyMarginPercent ?? 2
  );
  const [theme, setTheme] = React.useState<'dark' | 'light'>(
    settings?.theme ?? 'light'
  );
  const [personalityMode, setPersonalityMode] = React.useState<PersonalityMode>(
    settings?.personalityMode ?? 'BESTIE'
  );
  const [notifications, setNotifications] = React.useState(
    settings?.notificationsEnabled ?? true
  );

  const [statusMsg, setStatusMsg] = React.useState<string | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [clearConfirmOpen, setClearConfirmOpen] = React.useState(false);
  const [deleteAccountOpen, setDeleteAccountOpen] = React.useState(false);

  const fileInputRef = React.useRef<HTMLInputElement | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);
    if (name.trim()) {
      const res = await updateDisplayName(name.trim());
      if (res.error) {
        setErrorMsg(res.error);
      }
    }
    await saveProfile({
      name: name.trim() || undefined,
      collegeName: collegeName.trim(),
      department: department.trim(),
      academicYear: academicYear.trim(),
      currentSemesterLabel: semLabel.trim(),
    });
    await updateSettings({
      defaultAttendanceThreshold: threshold,
      safetyMarginPercent: safetyMargin,
      theme,
      personalityMode,
      notificationsEnabled: notifications,
    });
    setStatusMsg('Profile and preferences saved.');
  };

  const handleExportJson = async () => {
    const json = await exportAllDataAsJson();
    downloadTextFile(
      json,
      `attendwise-backup-${new Date().toISOString().slice(0, 10)}.json`,
      'application/json'
    );
    setStatusMsg('Full JSON backup exported.');
  };

  const handleExportCsv = () => {
    if (!activeSemester) return;
    const csv = exportAttendanceCsv(activeSemester, subjects, sessions);
    downloadTextFile(
      csv,
      `attendwise-${activeSemester.name.replace(/\s+/g, '-').toLowerCase()}.csv`,
      'text/csv'
    );
    setStatusMsg('Semester attendance CSV exported.');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg(null);
    setStatusMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const validation = validateBackupPayload(parsed);
      if (!validation.valid || !validation.payload) {
        setErrorMsg(validation.error ?? 'Invalid backup file.');
        return;
      }
      await importDataFromBackup(validation.payload);
      await initialize();
      setStatusMsg('Backup restored successfully.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to parse backup file.'
      );
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {statusMsg && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
          {errorMsg}
        </div>
      )}

      {/* Account & Cloud Profile */}
      {user && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              Account & Cloud Sync
            </CardTitle>
            <CardDescription>
              Signed in privately. Your data syncs automatically across devices.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <div className="text-[var(--text-secondary)]">Email</div>
                <div className="font-semibold text-[var(--text-primary)] mt-0.5">
                  {user.email}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                <div className="text-[var(--text-secondary)]">Username</div>
                <div className="font-semibold text-[var(--text-primary)] mt-0.5">
                  {cloudProfile?.username ? `@${cloudProfile.username}` : 'Not set'}
                </div>
              </div>
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 sm:col-span-2">
                <div className="text-[var(--text-secondary)]">Account Created</div>
                <div className="font-semibold text-[var(--text-primary)] mt-0.5">
                  {user.created_at
                    ? new Date(user.created_at).toLocaleDateString()
                    : '—'}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    if (!user.email) return;
                    const res = await sendPasswordReset(user.email);
                    if (res.error) setErrorMsg(res.error);
                    else setStatusMsg(`Password reset email sent to ${user.email}.`);
                  }}
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Send Password Reset
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={async () => {
                    await signOut();
                    resetInMemoryState();
                  }}
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Log Out
                </Button>
              </div>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => setDeleteAccountOpen(true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Account
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Profile & Preferences */}
      <form onSubmit={handleSaveProfile}>
        <Card>
          <CardHeader>
            <CardTitle>Profile & Academic Preferences</CardTitle>
            <CardDescription>
              Update your college details, attendance thresholds, and theme.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="text-xs text-[var(--text-secondary)]">Student Name</label>
                <Input value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[var(--text-secondary)]">College Name</label>
                <Input
                  value={collegeName}
                  onChange={(e) => setCollegeName(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[var(--text-secondary)]">Department</label>
                <Input
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[var(--text-secondary)]">Academic Year</label>
                <Input
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[var(--text-secondary)]">Current Semester</label>
                <Input
                  value={semLabel}
                  onChange={(e) => setSemLabel(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[var(--text-secondary)]">Theme</label>
                <Select
                  value={theme}
                  onChange={(e) => setTheme(e.target.value as 'dark' | 'light')}
                >
                  <option value="light">Warm Light (Default)</option>
                  <option value="dark">Dark Charcoal</option>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[var(--text-secondary)]">
                  Default Attendance Threshold (%)
                </label>
                <Input
                  type="number"
                  min={1}
                  max={100}
                  value={threshold}
                  onChange={(e) => setThreshold(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-[var(--text-secondary)]">
                  Decision Engine Safety Margin (%)
                </label>
                <Input
                  type="number"
                  min={0}
                  max={15}
                  value={safetyMargin}
                  onChange={(e) => setSafetyMargin(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <label className="text-xs text-[var(--text-secondary)]">
                  Companion Personality Mode
                </label>
                <Select
                  value={personalityMode}
                  onChange={(e) =>
                    setPersonalityMode(e.target.value as PersonalityMode)
                  }
                >
                  <option value="BESTIE">
                    Bestie Mode (Authentic College Hinglish — Default)
                  </option>
                  <option value="CALM">
                    Calm Mode (Friendly & Straightforward)
                  </option>
                  <option value="MUTED">
                    Muted (Alerts & Math Only)
                  </option>
                </Select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer">
              <input
                type="checkbox"
                checked={notifications}
                onChange={(e) => setNotifications(e.target.checked)}
                className="rounded border-[var(--border-subtle)]"
              />
              Enable attendance risk reminders inside the dashboard
            </label>

            <div className="flex justify-end">
              <Button type="submit">
                <Save className="h-4 w-4" />
                Save Settings
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>

      {/* Data Backup & Storage Info */}
      <Card>
        <CardHeader>
          <CardTitle>Data Backup, Export & Local Storage</CardTitle>
          <CardDescription>
            Export your complete IndexedDB database as JSON, export attendance as CSV, or restore from a backup.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-lg border border-blue-500/25 bg-blue-500/10 p-3 text-xs text-blue-200 flex items-start gap-2.5">
            <Info className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              AttendWise stores all data locally in this browser’s IndexedDB. Data is device- and browser-specific and is not automatically cloud-synced. Export JSON backups regularly before switching browsers or clearing site data.
            </span>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Button variant="secondary" onClick={handleExportJson}>
              <Download className="h-4 w-4" />
              Export All Data (JSON)
            </Button>
            <Button
              variant="secondary"
              onClick={handleExportCsv}
              disabled={!activeSemester}
            >
              <FileSpreadsheet className="h-4 w-4" />
              Export Attendance (CSV)
            </Button>
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              Restore from JSON Backup
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={handleImportJson}
            />
          </div>

          <div className="border-t border-[var(--border-subtle)] pt-4 flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-red-400">Danger Zone</div>
              <div className="text-xs text-[var(--text-secondary)]">
                Permanently erase all semesters, subjects, timetable, and attendance records.
              </div>
            </div>
            <Button
              variant="danger"
              size="sm"
              onClick={() => setClearConfirmOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear All Data
            </Button>
          </div>
        </CardContent>
      </Card>

      <Modal
        open={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        title="Clear All Application Data?"
        description="This will permanently delete all local IndexedDB records and restart onboarding. This cannot be undone."
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={() => setClearConfirmOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              await resetAllData();
              setClearConfirmOpen(false);
            }}
          >
            Yes, Erase Everything
          </Button>
        </div>
      </Modal>

      <Modal
        open={deleteAccountOpen}
        onClose={() => setDeleteAccountOpen(false)}
        title="Delete Your AttendWise Account?"
        description="This permanently deletes your account and all cloud-synced semesters, timetable, and attendance records. This cannot be undone."
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={() => setDeleteAccountOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              const res = await deleteAccount();
              if (res.error) {
                setErrorMsg(res.error);
                setDeleteAccountOpen(false);
              } else {
                resetInMemoryState();
              }
            }}
          >
            Permanently Delete Account
          </Button>
        </div>
      </Modal>
    </div>
  );
}
