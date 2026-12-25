import * as React from 'react';
import { AlertTriangle, CheckCircle2, CloudUpload, Loader2 } from 'lucide-react';
import { useAttendWiseStore } from '@/store/useAttendWiseStore';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';

export function MigrationModal() {
  const {
    pendingMigration,
    migrationProgress,
    migrationReport,
    confirmLocalMigration,
    finishMigrationAndContinue,
    skipLocalMigration,
  } = useAttendWiseStore();
  const [busy, setBusy] = React.useState(false);

  if (!pendingMigration?.hasLocalData) return null;

  const handleImport = async () => {
    setBusy(true);
    await confirmLocalMigration();
    setBusy(false);
  };

  const handleSkip = async () => {
    setBusy(true);
    await skipLocalMigration();
    setBusy(false);
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex items-center justify-center p-4">
      <Card className="w-full max-w-lg animate-page-enter">
        <CardHeader>
          <div className="mb-2 flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400">
            <CloudUpload className="h-5 w-5" />
          </div>
          <CardTitle>Import Previous Local Data</CardTitle>
          <CardDescription>
            We found existing AttendWise data in this browser’s IndexedDB (`AttendWiseDB`). Review what will be migrated into your cloud account.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Pre-import summary */}
          {!migrationReport && !migrationProgress && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 text-xs space-y-2">
              <div className="font-semibold text-[var(--text-primary)]">
                Found {pendingMigration.totalRecords} local record(s) ready to migrate:
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[var(--text-secondary)]">
                <span>• Profiles: {pendingMigration.profilesCount}</span>
                <span>• Semesters: {pendingMigration.semestersCount}</span>
                <span>• Subjects: {pendingMigration.subjectsCount}</span>
                <span>• Timetable slots: {pendingMigration.slotsCount}</span>
                <span>• Holidays: {pendingMigration.holidaysCount}</span>
                <span>• Lectures: {pendingMigration.sessionsCount}</span>
                <span>• History logs: {pendingMigration.historyCount}</span>
                <span>• Exceptions/Events: {pendingMigration.exceptionsCount + pendingMigration.eventsCount}</span>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] pt-1">
                Your original local data will not be deleted. Existing cloud records will be checked to avoid overwriting newer data.
              </p>
            </div>
          )}

          {/* Live progress */}
          {migrationProgress && (
            <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-medium flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-500" />
                  Migrating <strong>{migrationProgress.currentTable}</strong>...
                </span>
                <span className="text-[var(--text-secondary)]">
                  Step {migrationProgress.stepIndex} / {migrationProgress.totalSteps}
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-[var(--bg-elevated)] overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all"
                  style={{
                    width: `${Math.round(
                      (migrationProgress.stepIndex / migrationProgress.totalSteps) * 100
                    )}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* Verification Report */}
          {migrationReport && (
            <div className="space-y-3">
              <div
                className={`rounded-2xl border p-3.5 text-xs flex items-start gap-2.5 ${
                  migrationReport.success
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                    : 'border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                }`}
              >
                {migrationReport.success ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1">
                  <div className="font-semibold">
                    {migrationReport.success
                      ? 'Migration Verified & Complete!'
                      : 'Migration Incomplete — Action Required'}
                  </div>
                  <div>
                    Imported: <strong>{migrationReport.totalImported}</strong> •
                    Skipped (already in cloud):{' '}
                    <strong>{migrationReport.totalSkipped}</strong> • Failed:{' '}
                    <strong>{migrationReport.totalFailed}</strong>
                  </div>
                  {migrationReport.error && (
                    <div className="text-[11px]">{migrationReport.error}</div>
                  )}
                  {migrationReport.diagnostics && !migrationReport.success && (
                    <div className="text-[11px] opacity-90 pt-1">
                      Session active:{' '}
                      {migrationReport.diagnostics.hasActiveSession ? 'Yes' : 'No'} •
                      User match:{' '}
                      {migrationReport.diagnostics.sessionUserIdMatch ? 'Yes' : 'No'}
                      {migrationReport.diagnostics.failedTable
                        ? ` • Table: ${migrationReport.diagnostics.failedTable}`
                        : ''}
                    </div>
                  )}
                </div>
              </div>

              <div className="max-h-48 overflow-y-auto space-y-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                {migrationReport.tables.map((t) => (
                  <div
                    key={t.table}
                    className="flex items-center justify-between text-[11px] py-1 border-b last:border-b-0 border-[var(--border-subtle)]"
                  >
                    <span className="font-medium">{t.table}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[var(--text-secondary)]">
                        {t.importedCount}/{t.localCount}
                      </span>
                      {t.failedCount > 0 ? (
                        <Badge variant="red">{t.failedCount} failed</Badge>
                      ) : (
                        <Badge variant="emerald">
                          Cloud: {t.cloudCountAfter ?? 0}
                        </Badge>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col gap-2">
            {migrationReport?.success ? (
              <Button onClick={finishMigrationAndContinue} className="w-full">
                Continue to AttendWise
              </Button>
            ) : (
              <>
                <Button onClick={handleImport} disabled={busy} className="w-full">
                  {busy
                    ? 'Migrating & Verifying...'
                    : migrationReport
                      ? 'Retry Failed Migration'
                      : 'Import Previous Data to Cloud'}
                </Button>
                <Button
                  variant="outline"
                  onClick={handleSkip}
                  disabled={busy}
                  className="w-full"
                >
                  Skip Import (Keep Local Data Untouched)
                </Button>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
