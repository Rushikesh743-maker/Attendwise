import * as React from 'react';
import { Clock, Copy, Edit2, Plus, Trash2 } from 'lucide-react';
import { useAttendWiseStore } from '@/store/useAttendWiseStore';
import { useToastStore } from '@/store/useToastStore';
import { SUBJECT_TYPES, WEEKDAYS } from '@/constants';
import type { SubjectType, TimetableSlot, Weekday } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input, Select } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatTimeDisplay } from '@/utils/dateUtils';
import { findOverlappingSlots, validateTimeRange } from '@/utils/validators';
import { isAcademicSubject } from '@/utils/attendanceCalculations';

export function Timetable() {
  const {
    activeSemester,
    subjects,
    timetableSlots,
    addTimetableSlot,
    updateTimetableSlot,
    deleteTimetableSlot,
    duplicateTimetableSlot,
  } = useAttendWiseStore();
  const { showToast } = useToastStore();

  const [selectedDay, setSelectedDay] = React.useState<Weekday>(1);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingSlot, setEditingSlot] = React.useState<TimetableSlot | null>(null);
  const [dupSlot, setDupSlot] = React.useState<TimetableSlot | null>(null);
  const [dupTargetDay, setDupTargetDay] = React.useState<Weekday>(2);

  const [weekday, setWeekday] = React.useState<Weekday>(1);
  const [subjectId, setSubjectId] = React.useState('');
  const [startTime, setStartTime] = React.useState('09:00');
  const [endTime, setEndTime] = React.useState('10:00');
  const [lectureType, setLectureType] = React.useState<SubjectType>('THEORY');
  const [batch, setBatch] = React.useState('');
  const [room, setRoom] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);

  const subjectMap = React.useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects]
  );

  const openAdd = (day: Weekday = selectedDay) => {
    setEditingSlot(null);
    setWeekday(day);
    const firstSub = subjects[0];
    setSubjectId(firstSub?.id ?? '');
    setStartTime('09:00');
    setEndTime('10:00');
    setLectureType(firstSub?.type ?? 'THEORY');
    setBatch('');
    setRoom('');
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (slot: TimetableSlot) => {
    setEditingSlot(slot);
    setWeekday(slot.weekday);
    setSubjectId(slot.subjectId);
    setStartTime(slot.startTime);
    setEndTime(slot.endTime);
    setLectureType(slot.lectureType);
    setBatch(slot.batch ?? '');
    setRoom(slot.room ?? '');
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!subjectId) {
      setError('Select a subject or activity.');
      return;
    }
    const timeErr = validateTimeRange(startTime, endTime);
    if (timeErr) {
      setError(timeErr);
      return;
    }
    const overlaps = findOverlappingSlots(
      {
        id: editingSlot?.id,
        weekday,
        startTime,
        endTime,
        batch: batch.trim() || undefined,
      },
      timetableSlots
    );
    if (overlaps.length > 0) {
      setError(
        `Overlaps with ${subjectMap.get(overlaps[0].subjectId)?.name ?? 'another slot'} (${formatTimeDisplay(
          overlaps[0].startTime
        )} – ${formatTimeDisplay(overlaps[0].endTime)}).`
      );
      return;
    }

    if (editingSlot) {
      await updateTimetableSlot(editingSlot.id, {
        weekday,
        subjectId,
        startTime,
        endTime,
        lectureType,
        batch: batch.trim() || undefined,
        room: room.trim() || undefined,
      });
      showToast('Timetable slot updated.');
    } else {
      await addTimetableSlot({
        weekday,
        subjectId,
        startTime,
        endTime,
        lectureType,
        batch: batch.trim() || undefined,
        room: room.trim() || undefined,
      });
      showToast('Lecture added to timetable.');
    }
    setModalOpen(false);
  };

  if (!activeSemester) {
    return (
      <EmptyState
        icon={Clock}
        title="No Active Semester"
        description="Select or create an active semester first."
      />
    );
  }

  if (subjects.length === 0) {
    return (
      <EmptyState
        icon={Clock}
        title="Add Subjects First"
        description="Head to More → Subjects to add your subjects or activities before building your timetable."
      />
    );
  }

  const slotsForDay = (day: Weekday) =>
    timetableSlots
      .filter((s) => s.weekday === day)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));

  return (
    <div className="space-y-5 animate-page-enter">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-primary)]">
            Weekly Timetable
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Updates future sessions cleanly while preserving your past attendance.
          </p>
        </div>
        <Button size="sm" onClick={() => openAdd(selectedDay)}>
          <Plus className="h-4 w-4" />
          Add Slot
        </Button>
      </div>

      {/* Mobile Day Switcher */}
      <div className="flex md:hidden gap-1.5 overflow-x-auto pb-1">
        {WEEKDAYS.map((d) => {
          const isWorking = activeSemester.workingDays.includes(d.value);
          const count = slotsForDay(d.value).length;
          return (
            <button
              key={d.value}
              type="button"
              onClick={() => setSelectedDay(d.value)}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                selectedDay === d.value
                  ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              {d.short} ({count}){!isWorking ? ' • Off' : ''}
            </button>
          );
        })}
      </div>

      {/* Mobile Single-Day Vertical Stack */}
      <div className="md:hidden space-y-3">
        {slotsForDay(selectedDay).length === 0 ? (
          <EmptyState
            icon={Clock}
            title="Free Day"
            description={`No slots on ${WEEKDAYS.find((d) => d.value === selectedDay)?.label}.`}
            action={
              <Button size="sm" onClick={() => openAdd(selectedDay)}>
                <Plus className="h-4 w-4" />
                Add Slot
              </Button>
            }
          />
        ) : (
          slotsForDay(selectedDay).map((slot) => {
            const sub = subjectMap.get(slot.subjectId);
            const academic = isAcademicSubject(sub);
            return (
              <Card key={slot.id}>
                <CardContent className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span
                      className="mt-1.5 h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: sub?.color ?? '#10b981' }}
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          {sub?.name ?? 'Unknown'}
                        </span>
                        {!academic && (
                          <Badge variant="slate">Non-attendance</Badge>
                        )}
                      </div>
                      <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                        {formatTimeDisplay(slot.startTime)} –{' '}
                        {formatTimeDisplay(slot.endTime)}
                        {slot.batch ? ` • Batch ${slot.batch}` : ''}
                        {slot.room ? ` • ${slot.room}` : ''}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button size="icon" variant="ghost" onClick={() => openEdit(slot)}>
                      <Edit2 className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="text-rose-600 dark:text-rose-400"
                      onClick={async () => {
                        await deleteTimetableSlot(slot.id);
                        showToast('Slot removed.');
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Desktop Complete Week View */}
      <div className="hidden md:grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {WEEKDAYS.map((day) => {
          const isWorking = activeSemester.workingDays.includes(day.value);
          const daySlots = slotsForDay(day.value);
          return (
            <Card key={day.value} className={!isWorking ? 'opacity-65' : undefined}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div className="flex items-center gap-2">
                  <CardTitle className="text-sm">{day.label}</CardTitle>
                  {!isWorking && <Badge variant="slate">Off</Badge>}
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8"
                  onClick={() => openAdd(day.value)}
                  aria-label={`Add slot on ${day.label}`}
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {daySlots.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-[var(--border-subtle)] py-6 text-center text-xs text-[var(--text-secondary)]">
                    Free day
                  </div>
                ) : (
                  daySlots.map((slot) => {
                    const sub = subjectMap.get(slot.subjectId);
                    const academic = isAcademicSubject(sub);
                    return (
                      <div
                        key={slot.id}
                        className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 space-y-1.5"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: sub?.color ?? '#10b981' }}
                          />
                          <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                            {sub?.name}
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)]">
                          {formatTimeDisplay(slot.startTime)} –{' '}
                          {formatTimeDisplay(slot.endTime)}
                          {slot.room ? ` • ${slot.room}` : ''}
                        </div>
                        <div className="flex items-center justify-between gap-1 pt-0.5">
                          <div className="flex flex-wrap gap-1">
                            {!academic ? (
                              <Badge variant="slate" className="text-[10px]">
                                Non-attendance
                              </Badge>
                            ) : (
                              <Badge variant="default" className="text-[10px]">
                                {slot.lectureType}
                              </Badge>
                            )}
                            {slot.batch && (
                              <Badge variant="blue" className="text-[10px]">
                                {slot.batch}
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => openEdit(slot)}
                              className="p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                              title="Edit"
                            >
                              <Edit2 className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDupSlot(slot);
                                setDupTargetDay(
                                  slot.weekday === 6 ? 1 : ((slot.weekday + 1) as Weekday)
                                );
                              }}
                              className="p-1 text-[var(--text-secondary)] hover:text-emerald-600 cursor-pointer"
                              title="Duplicate"
                            >
                              <Copy className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteTimetableSlot(slot.id);
                                showToast('Slot removed.');
                              }}
                              className="p-1 text-[var(--text-secondary)] hover:text-rose-500 cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Add / Edit Slot Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingSlot ? 'Edit Timetable Slot' : 'Add Timetable Slot'}
      >
        <form onSubmit={handleSave} className="space-y-3">
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300">
              {error}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[var(--text-secondary)]">Weekday</label>
              <Select
                value={weekday}
                onChange={(e) => setWeekday(Number(e.target.value) as Weekday)}
              >
                {WEEKDAYS.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[var(--text-secondary)]">Type</label>
              <Select
                value={lectureType}
                onChange={(e) => setLectureType(e.target.value as SubjectType)}
              >
                {SUBJECT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[var(--text-secondary)]">Subject / Activity</label>
            <Select
              value={subjectId}
              onChange={(e) => {
                setSubjectId(e.target.value);
                const sub = subjectMap.get(e.target.value);
                if (sub) setLectureType(sub.type);
              }}
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} ({s.type === 'OTHER' ? 'Non-attendance' : s.code})
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[var(--text-secondary)]">Start Time</label>
              <Input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[var(--text-secondary)]">End Time</label>
              <Input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[var(--text-secondary)]">Batch (Optional)</label>
              <Input
                value={batch}
                onChange={(e) => setBatch(e.target.value)}
                placeholder="e.g. B1"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[var(--text-secondary)]">Room (Optional)</label>
              <Input
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="e.g. 204"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingSlot ? 'Save Slot' : 'Add Slot'}</Button>
          </div>
        </form>
      </Modal>

      {/* Duplicate Slot Modal */}
      <Modal
        open={dupSlot !== null}
        onClose={() => setDupSlot(null)}
        title="Duplicate Slot"
        description="Copy this slot to another weekday."
      >
        <div className="space-y-3">
          <div className="space-y-1">
            <label className="text-xs text-[var(--text-secondary)]">Target Weekday</label>
            <Select
              value={dupTargetDay}
              onChange={(e) => setDupTargetDay(Number(e.target.value) as Weekday)}
            >
              {WEEKDAYS.map((d) => (
                <option key={d.value} value={d.value}>
                  {d.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setDupSlot(null)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (dupSlot) {
                  await duplicateTimetableSlot(dupSlot.id, dupTargetDay);
                  showToast('Slot duplicated!');
                }
                setDupSlot(null);
              }}
            >
              Duplicate
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
