import * as React from 'react';
import { Check, DownloadCloud, Palmtree, Plus, Trash2, X } from 'lucide-react';
import { useAttendWiseStore } from '@/store/useAttendWiseStore';
import { useToastStore } from '@/store/useToastStore';
import { HOLIDAY_CATEGORIES } from '@/constants';
import type { Holiday, HolidayCategory, VerificationStatus } from '@/types';
import {
  defaultHolidayProvider,
  toPendingHolidayEntities,
} from '@/services/holidayService';
import { isAcademicSubject } from '@/utils/attendanceCalculations';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatDateDisplay, getTodayLocalStr } from '@/utils/dateUtils';
import { validateDateRange } from '@/utils/validators';

export function HolidayManagement() {
  const {
    activeSemester,
    subjects,
    sessions,
    holidays,
    addHoliday,
    addHolidaysBulk,
    updateHoliday,
    deleteHoliday,
  } = useAttendWiseStore();
  const { showToast } = useToastStore();

  const today = getTodayLocalStr();
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Holiday | null>(null);
  const [fetching, setFetching] = React.useState(false);
  const [fetchInfo, setFetchInfo] = React.useState<string | null>(null);

  const [title, setTitle] = React.useState('');
  const [startDate, setStartDate] = React.useState('');
  const [endDate, setEndDate] = React.useState('');
  const [category, setCategory] = React.useState<HolidayCategory>('COLLEGE_CLOSED');
  const [description, setDescription] = React.useState('');
  const [verificationStatus, setVerificationStatus] =
    React.useState<VerificationStatus>('APPROVED');
  const [confirmedExistingWarning, setConfirmedExistingWarning] =
    React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const academicIds = React.useMemo(
    () => new Set(subjects.filter(isAcademicSubject).map((s) => s.id)),
    [subjects]
  );

  const countAffectedLectures = (start: string, end: string) =>
    sessions.filter(
      (s) =>
        academicIds.has(s.subjectId) &&
        s.date >= start &&
        s.date <= end &&
        s.status !== 'CANCELLED'
    ).length;

  const countRecordedInRange = (start: string, end: string) =>
    sessions.filter(
      (s) =>
        academicIds.has(s.subjectId) &&
        s.date >= start &&
        s.date <= end &&
        (s.status === 'PRESENT' || s.status === 'ABSENT')
    ).length;

  const openAdd = () => {
    setEditing(null);
    setTitle('');
    setStartDate(today);
    setEndDate(today);
    setCategory('COLLEGE_CLOSED');
    setDescription('');
    setVerificationStatus('APPROVED');
    setConfirmedExistingWarning(false);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (h: Holiday) => {
    setEditing(h);
    setTitle(h.title);
    setStartDate(h.startDate);
    setEndDate(h.endDate);
    setCategory(h.category);
    setDescription(h.description ?? '');
    setVerificationStatus(h.verificationStatus);
    setConfirmedExistingWarning(false);
    setError(null);
    setModalOpen(true);
  };

  const recordedInSelectedRange =
    startDate && endDate && endDate >= startDate
      ? countRecordedInRange(startDate, endDate)
      : 0;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim()) {
      setError('Holiday name is required.');
      return;
    }
    const dateErr = validateDateRange(startDate, endDate);
    if (dateErr) {
      setError(dateErr);
      return;
    }

    if (
      verificationStatus === 'APPROVED' &&
      recordedInSelectedRange > 0 &&
      !confirmedExistingWarning
    ) {
      setError(
        `This date range has ${recordedInSelectedRange} recorded Present/Absent lecture(s). Please check the confirmation box below to exclude them while preserving your history.`
      );
      return;
    }

    try {
      if (editing) {
        await updateHoliday(editing.id, {
          title: title.trim(),
          startDate,
          endDate,
          category,
          description: description.trim() || undefined,
          verificationStatus,
        });
        showToast('Holiday updated.');
      } else {
        await addHoliday({
          title: title.trim(),
          startDate,
          endDate,
          category,
          description: description.trim() || undefined,
          source: 'MANUAL',
          verificationStatus,
        });
        showToast('Holiday saved.');
      }
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save holiday.');
    }
  };

  const handleFetchReferenceHolidays = async () => {
    if (!activeSemester) return;
    setFetching(true);
    setFetchInfo(null);
    try {
      const candidates = await defaultHolidayProvider.fetchHolidaysForRange(
        activeSemester.startDate,
        activeSemester.endDate
      );
      const newPending = toPendingHolidayEntities(
        activeSemester.id,
        candidates,
        holidays
      );
      if (newPending.length === 0) {
        setFetchInfo('No new reference holidays found for this semester range.');
      } else {
        await addHolidaysBulk(newPending);
        setFetchInfo(
          `Found ${newPending.length} reference holiday(s). Approve the ones your college observes.`
        );
      }
    } finally {
      setFetching(false);
    }
  };

  if (!activeSemester) {
    return (
      <EmptyState
        icon={Palmtree}
        title="No Active Semester"
        description="Select or create a semester to manage holidays."
      />
    );
  }

  const pendingReview = holidays.filter(
    (h) => h.verificationStatus === 'PENDING_REVIEW'
  );
  const upcomingHolidays = holidays
    .filter((h) => h.verificationStatus !== 'PENDING_REVIEW' && h.endDate >= today)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const pastHolidays = holidays
    .filter((h) => h.verificationStatus !== 'PENDING_REVIEW' && h.endDate < today)
    .sort((a, b) => b.startDate.localeCompare(a.startDate));

  const renderHolidayCard = (h: Holiday) => {
    const cat = HOLIDAY_CATEGORIES.find((c) => c.value === h.category);
    const affected = countAffectedLectures(h.startDate, h.endDate);
    return (
      <Card key={h.id}>
        <CardContent className="p-4 space-y-2.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-[var(--text-primary)]">
                {h.title}
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                {formatDateDisplay(h.startDate)}
                {h.endDate !== h.startDate
                  ? ` – ${formatDateDisplay(h.endDate)}`
                  : ''}
              </div>
            </div>
            <Badge
              variant={
                h.verificationStatus === 'APPROVED'
                  ? 'blue'
                  : h.verificationStatus === 'PENDING_REVIEW'
                    ? 'amber'
                    : 'slate'
              }
            >
              {h.verificationStatus === 'APPROVED'
                ? 'Active'
                : h.verificationStatus === 'REJECTED'
                  ? 'Ignored'
                  : 'Pending'}
            </Badge>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
            <Badge variant="default">{cat?.label ?? h.category}</Badge>
            <span>{affected} academic lecture(s) affected</span>
          </div>

          {h.description && (
            <p className="text-xs text-[var(--text-secondary)]">{h.description}</p>
          )}

          <div className="flex justify-end gap-1.5 border-t border-[var(--border-subtle)] pt-2.5">
            <Button size="sm" variant="ghost" onClick={() => openEdit(h)}>
              Edit
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="text-rose-600 dark:text-rose-400"
              onClick={async () => {
                await deleteHoliday(h.id);
                showToast('Holiday removed and any prior attendance restored.');
              }}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="space-y-6 animate-page-enter max-w-4xl mx-auto">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-primary)]">
            Holiday Management
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Holidays exclude scheduled lectures from attendance while preserving any prior records.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleFetchReferenceHolidays}
            disabled={fetching}
          >
            <DownloadCloud className="h-4 w-4" />
            {fetching ? 'Checking...' : 'Fetch Public Holidays'}
          </Button>
          <Button size="sm" onClick={openAdd}>
            <Plus className="h-4 w-4" />
            Add Holiday
          </Button>
        </div>
      </div>

      {fetchInfo && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
          {fetchInfo}
        </div>
      )}

      {pendingReview.length > 0 && (
        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-3">
          <div className="text-xs font-semibold text-amber-700 dark:text-amber-300">
            {pendingReview.length} Holiday(s) Awaiting Confirmation
          </div>
          <div className="space-y-2">
            {pendingReview.map((h) => (
              <div
                key={h.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2"
              >
                <div>
                  <div className="text-sm font-medium text-[var(--text-primary)]">
                    {h.title}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    {formatDateDisplay(h.startDate)}
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <Button
                    size="sm"
                    onClick={async () => {
                      await updateHoliday(h.id, { verificationStatus: 'APPROVED' });
                      showToast(`Approved "${h.title}".`);
                    }}
                  >
                    <Check className="h-3.5 w-3.5" />
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      updateHoliday(h.id, { verificationStatus: 'REJECTED' })
                    }
                  >
                    <X className="h-3.5 w-3.5" />
                    Ignore
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {holidays.length === 0 ? (
        <EmptyState
          icon={Palmtree}
          title="No Holidays Added Yet"
          description="Mark a college closure, public holiday, or vacation so those lectures don't count against your attendance."
          action={
            <Button onClick={openAdd}>
              <Plus className="h-4 w-4" />
              Add Holiday
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          {upcomingHolidays.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                Upcoming & Today ({upcomingHolidays.length})
              </h2>
              <div className="grid gap-3 md:grid-cols-2">
                {upcomingHolidays.map(renderHolidayCard)}
              </div>
            </div>
          )}

          {pastHolidays.length > 0 && (
            <div className="space-y-3">
              <h2 className="text-sm font-semibold text-[var(--text-secondary)]">
                Past Holidays ({pastHolidays.length})
              </h2>
              <div className="grid gap-3 md:grid-cols-2">
                {pastHolidays.map(renderHolidayCard)}
              </div>
            </div>
          )}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Holiday' : 'Add Holiday'}
      >
        <form onSubmit={handleSave} className="space-y-3">
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300">
              {error}
            </div>
          )}
          <div className="space-y-1">
            <label className="text-xs text-[var(--text-secondary)]">Holiday Name *</label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. College Closed / Ganesh Chaturthi"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[var(--text-secondary)]">Start Date *</label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  if (!endDate || e.target.value > endDate) {
                    setEndDate(e.target.value);
                  }
                }}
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
              <label className="text-xs text-[var(--text-secondary)]">Category</label>
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value as HolidayCategory)}
              >
                {HOLIDAY_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[var(--text-secondary)]">Status</label>
              <Select
                value={verificationStatus}
                onChange={(e) =>
                  setVerificationStatus(e.target.value as VerificationStatus)
                }
              >
                <option value="APPROVED">Active (Exclude Lectures)</option>
                <option value="PENDING_REVIEW">Pending Review</option>
                <option value="REJECTED">Ignored</option>
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[var(--text-secondary)]">
              Reason / Notes (Optional)
            </label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional notes..."
            />
          </div>

          {verificationStatus === 'APPROVED' && recordedInSelectedRange > 0 && (
            <label className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmedExistingWarning}
                onChange={(e) => setConfirmedExistingWarning(e.target.checked)}
                className="mt-0.5 rounded"
              />
              <span>
                {recordedInSelectedRange} lecture(s) in this range already have Present/Absent marks. Confirm to exclude them while preserving history (restorable if holiday is removed).
              </span>
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editing ? 'Save Changes' : 'Add Holiday'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
