import * as React from 'react';
import { Archive, CheckCircle2, FolderKanban, Plus, RefreshCw } from 'lucide-react';
import { useAttendWiseStore } from '@/store/useAttendWiseStore';
import { DEFAULT_ATTENDANCE_THRESHOLD, DEFAULT_WORKING_DAYS, WEEKDAYS } from '@/constants';
import type { Weekday } from '@/types';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input, Select } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { validateDateRange } from '@/utils/validators';
import { formatDateDisplay } from '@/utils/dateUtils';

export function SemesterManagement() {
  const {
    semesters,
    activeSemester,
    createSemester,
    switchSemester,
    archiveSemester,
    regenerateSemesterSchedule,
  } = useAttendWiseStore();

  const [modalOpen, setModalOpen] = React.useState(false);
  const [name, setName] = React.useState('');
  const [startDate, setStartDate] = React.useState('');
  const [endDate, setEndDate] = React.useState('');
  const [minAttendance, setMinAttendance] = React.useState(DEFAULT_ATTENDANCE_THRESHOLD);
  const [workingDays, setWorkingDays] = React.useState<Weekday[]>(DEFAULT_WORKING_DAYS);
  const [copyFromId, setCopyFromId] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [syncMessage, setSyncMessage] = React.useState<string | null>(null);

  const toggleDay = (d: Weekday) => {
    setWorkingDays((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Semester name is required.');
      return;
    }
    const err = validateDateRange(startDate, endDate);
    if (err) {
      setError(err);
      return;
    }
    if (workingDays.length === 0) {
      setError('Select at least one working day.');
      return;
    }
    await createSemester(
      {
        name: name.trim(),
        startDate,
        endDate,
        minAttendancePercent: minAttendance,
        workingDays,
        dailyStartTime: '09:00',
        dailyEndTime: '17:00',
      },
      copyFromId || undefined
    );
    setModalOpen(false);
    setName('');
  };

  const handleRegenerate = async () => {
    const res = await regenerateSemesterSchedule(true);
    setSyncMessage(
      `Synced schedule: ${res.added} session(s) added, ${res.deleted} outdated pending session(s) removed (${res.total} total).`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">Semester Management</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Manage multiple semesters independently without mixing attendance records.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {activeSemester && (
            <Button variant="secondary" size="sm" onClick={handleRegenerate}>
              <RefreshCw className="h-4 w-4" />
              Sync Future Lectures
            </Button>
          )}
          <Button size="sm" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            New Semester
          </Button>
        </div>
      </div>

      {syncMessage && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          {syncMessage}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {semesters.map((sem) => {
          const isCurrent = activeSemester?.id === sem.id;
          return (
            <Card
              key={sem.id}
              className={isCurrent ? 'border-emerald-500/40' : undefined}
            >
              <CardContent className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <FolderKanban className="h-4 w-4 text-emerald-400" />
                      <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                        {sem.name}
                      </h3>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-1">
                      {formatDateDisplay(sem.startDate)} –{' '}
                      {formatDateDisplay(sem.endDate)}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    {isCurrent && <Badge variant="emerald">Active</Badge>}
                    {sem.isArchived && <Badge variant="slate">Archived</Badge>}
                  </div>
                </div>

                <div className="text-xs text-[var(--text-secondary)]">
                  Min Attendance: {sem.minAttendancePercent}% • Working Days:{' '}
                  {sem.workingDays.length} days/week
                </div>

                <div className="flex justify-end gap-2 border-t border-[var(--border-subtle)] pt-3">
                  {!isCurrent && (
                    <Button
                      size="sm"
                      onClick={() => switchSemester(sem.id)}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Switch Active
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => archiveSemester(sem.id, !sem.isArchived)}
                  >
                    <Archive className="h-3.5 w-3.5" />
                    {sem.isArchived ? 'Unarchive' : 'Archive'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create New Semester"
      >
        <form onSubmit={handleCreate} className="space-y-3">
          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </div>
          )}
          <div className="space-y-1">
            <label className="text-xs text-[var(--text-secondary)]">Semester Name *</label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Sem 5 (2027-28)"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[var(--text-secondary)]">Start Date *</label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[var(--text-secondary)]">End Date *</label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[var(--text-secondary)]">Min Attendance (%)</label>
              <Input
                type="number"
                min={1}
                max={100}
                value={minAttendance}
                onChange={(e) => setMinAttendance(Number(e.target.value))}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[var(--text-secondary)]">
                Duplicate Subjects From
              </label>
              <Select
                value={copyFromId}
                onChange={(e) => setCopyFromId(e.target.value)}
              >
                <option value="">None (Start Fresh)</option>
                {semesters.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs text-[var(--text-secondary)]">Working Days</label>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAYS.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => toggleDay(d.value)}
                  className={`rounded-md border px-2.5 py-1 text-xs cursor-pointer ${
                    workingDays.includes(d.value)
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                  }`}
                >
                  {d.short}
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Semester</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
