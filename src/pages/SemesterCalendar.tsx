import * as React from 'react';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import timeGridPlugin from '@fullcalendar/timegrid';
import interactionPlugin from '@fullcalendar/interaction';
import type { EventClickArg, EventInput } from '@fullcalendar/core';
import type { DateClickArg } from '@fullcalendar/interaction';
import { CalendarDays, Plus, Trash2 } from 'lucide-react';
import { useAttendWiseStore } from '@/store/useAttendWiseStore';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input, Select, Textarea } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { HOLIDAY_CATEGORIES } from '@/constants';
import type { AttendanceStatus, HolidayCategory } from '@/types';
import { formatDateDisplay, formatTimeDisplay } from '@/utils/dateUtils';
import { isAcademicSubject } from '@/utils/attendanceCalculations';

export function SemesterCalendar() {
  const {
    activeSemester,
    subjects,
    sessions,
    holidays,
    calendarEvents,
    markSessionStatus,
    addHoliday,
    addCalendarEvent,
    deleteCalendarEvent,
  } = useAttendWiseStore();

  const [selectedEvent, setSelectedEvent] = React.useState<{
    kind: 'SESSION' | 'HOLIDAY' | 'CUSTOM';
    id: string;
    title: string;
    date: string;
    details: string;
    status?: AttendanceStatus;
    isAcademic?: boolean;
  } | null>(null);

  const [createModalOpen, setCreateModalOpen] = React.useState(false);
  const [createKind, setCreateKind] = React.useState<'HOLIDAY' | 'EVENT'>('HOLIDAY');
  const [formTitle, setFormTitle] = React.useState('');
  const [formDate, setFormDate] = React.useState('');
  const [formHolidayCat, setFormHolidayCat] =
    React.useState<HolidayCategory>('COLLEGE_SPECIFIC');
  const [formEventType, setFormEventType] = React.useState<
    'EXAM' | 'SUBMISSION' | 'EVENT'
  >('EXAM');
  const [formDesc, setFormDesc] = React.useState('');

  const subjectMap = React.useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects]
  );

  const events = React.useMemo<EventInput[]>(() => {
    const list: EventInput[] = [];

    for (const sess of sessions) {
      const sub = subjectMap.get(sess.subjectId);
      const baseColor = sub?.color ?? '#10b981';
      const isCancelled = sess.status === 'CANCELLED';
      const statusSuffix =
        sess.status === 'PRESENT'
          ? ' ✓'
          : sess.status === 'ABSENT'
            ? ' ✗'
            : sess.status === 'CANCELLED'
              ? ' (Cancelled)'
              : '';

      list.push({
        id: `sess-${sess.id}`,
        title: `${sub?.code ?? 'LEC'}${statusSuffix}`,
        start: `${sess.date}T${sess.startTime}:00`,
        end: `${sess.date}T${sess.endTime}:00`,
        backgroundColor: isCancelled ? '#374151' : baseColor,
        borderColor: isCancelled ? '#4b5563' : baseColor,
        textColor: isCancelled ? '#9ca3af' : '#ffffff',
        extendedProps: { kind: 'SESSION', rawId: sess.id },
      });
    }

    for (const h of holidays) {
      if (h.verificationStatus === 'REJECTED') continue;
      // FullCalendar all-day end is exclusive, so add 1 day if needed or use startDate
      const endObj = new Date(`${h.endDate}T00:00:00`);
      endObj.setDate(endObj.getDate() + 1);
      const endStr = `${endObj.getFullYear()}-${String(endObj.getMonth() + 1).padStart(
        2,
        '0'
      )}-${String(endObj.getDate()).padStart(2, '0')}`;

      list.push({
        id: `hol-${h.id}`,
        title: `🌴 ${h.title}${h.verificationStatus === 'PENDING_REVIEW' ? ' (Pending)' : ''}`,
        start: h.startDate,
        end: endStr,
        allDay: true,
        backgroundColor:
          h.verificationStatus === 'APPROVED' ? '#f59e0b' : '#64748b',
        borderColor: 'transparent',
        textColor: '#0f172a',
        extendedProps: { kind: 'HOLIDAY', rawId: h.id },
      });
    }

    for (const ev of calendarEvents) {
      list.push({
        id: `ev-${ev.id}`,
        title: `📌 ${ev.title}`,
        start: ev.date,
        allDay: true,
        backgroundColor: '#8b5cf6',
        borderColor: 'transparent',
        textColor: '#ffffff',
        extendedProps: { kind: 'CUSTOM', rawId: ev.id },
      });
    }

    return list;
  }, [sessions, holidays, calendarEvents, subjectMap]);

  const handleEventClick = (arg: EventClickArg) => {
    const { kind, rawId } = arg.event.extendedProps as {
      kind: 'SESSION' | 'HOLIDAY' | 'CUSTOM';
      rawId: string;
    };

    if (kind === 'SESSION') {
      const sess = sessions.find((s) => s.id === rawId);
      if (!sess) return;
      const sub = subjectMap.get(sess.subjectId);
      const academic = isAcademicSubject(sub);
      setSelectedEvent({
        kind: 'SESSION',
        id: sess.id,
        title: `${sub?.name ?? 'Lecture'}${!academic ? ' (Non-attendance)' : ''}`,
        date: sess.date,
        details: `${formatTimeDisplay(sess.startTime)} – ${formatTimeDisplay(
          sess.endTime
        )} • ${academic ? sess.lectureType : 'Non-attendance activity'}${sess.batch ? ` • Batch ${sess.batch}` : ''}`,
        status: sess.status,
        isAcademic: academic,
      });
    } else if (kind === 'HOLIDAY') {
      const h = holidays.find((item) => item.id === rawId);
      if (!h) return;
      setSelectedEvent({
        kind: 'HOLIDAY',
        id: h.id,
        title: h.title,
        date: h.startDate,
        details: `${h.category.replace('_', ' ')} • ${h.verificationStatus.replace(
          '_',
          ' '
        )}${h.description ? ` — ${h.description}` : ''}`,
      });
    } else {
      const ev = calendarEvents.find((item) => item.id === rawId);
      if (!ev) return;
      setSelectedEvent({
        kind: 'CUSTOM',
        id: ev.id,
        title: ev.title,
        date: ev.date,
        details: `${ev.type}${ev.description ? ` — ${ev.description}` : ''}`,
      });
    }
  };

  const handleDateClick = (arg: DateClickArg) => {
    setFormDate(arg.dateStr);
    setFormTitle('');
    setFormDesc('');
    setCreateModalOpen(true);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim() || !formDate) return;
    if (createKind === 'HOLIDAY') {
      await addHoliday({
        title: formTitle.trim(),
        startDate: formDate,
        endDate: formDate,
        category: formHolidayCat,
        description: formDesc.trim() || undefined,
        source: 'MANUAL',
        verificationStatus: 'APPROVED',
      });
    } else {
      await addCalendarEvent({
        title: formTitle.trim(),
        date: formDate,
        type: formEventType,
        description: formDesc.trim() || undefined,
      });
    }
    setCreateModalOpen(false);
  };

  if (!activeSemester) {
    return (
      <EmptyState
        icon={CalendarDays}
        title="No Active Semester"
        description="Select or create an active semester to view the calendar."
      />
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">Semester Calendar</h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Click any date to add a holiday or exam, or click an event to inspect/update attendance.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setFormDate(activeSemester.startDate);
            setFormTitle('');
            setFormDesc('');
            setCreateModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          Add Holiday / Exam
        </Button>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-2 text-xs">
        <Badge variant="emerald">Lectures (Subject Color)</Badge>
        <Badge variant="amber">Approved Holiday</Badge>
        <Badge variant="slate">Cancelled Lecture</Badge>
        <Badge variant="blue">Exam / Submission</Badge>
      </div>

      <Card>
        <CardContent className="p-3 sm:p-5">
          <FullCalendar
            plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin]}
            initialView="dayGridMonth"
            headerToolbar={{
              left: 'prev,next today',
              center: 'title',
              right: 'dayGridMonth,timeGridWeek,timeGridDay',
            }}
            events={events}
            eventClick={handleEventClick}
            dateClick={handleDateClick}
            height="auto"
            dayMaxEvents={3}
          />
        </CardContent>
      </Card>

      {/* Event Details Modal */}
      <Modal
        open={selectedEvent !== null}
        onClose={() => setSelectedEvent(null)}
        title={selectedEvent?.title ?? 'Event'}
        description={
          selectedEvent ? formatDateDisplay(selectedEvent.date, 'EEEE, dd MMM yyyy') : ''
        }
      >
        {selectedEvent && (
          <div className="space-y-4">
            <p className="text-xs text-[var(--text-primary)]">{selectedEvent.details}</p>

            {selectedEvent.kind === 'SESSION' && selectedEvent.isAcademic && (
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant={selectedEvent.status === 'PRESENT' ? 'primary' : 'outline'}
                  onClick={async () => {
                    await markSessionStatus(selectedEvent.id, 'PRESENT');
                    setSelectedEvent(null);
                  }}
                >
                  Mark Present
                </Button>
                <Button
                  size="sm"
                  variant={selectedEvent.status === 'ABSENT' ? 'danger' : 'outline'}
                  onClick={async () => {
                    await markSessionStatus(selectedEvent.id, 'ABSENT');
                    setSelectedEvent(null);
                  }}
                >
                  Mark Absent
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={async () => {
                    await markSessionStatus(selectedEvent.id, 'CANCELLED');
                    setSelectedEvent(null);
                  }}
                >
                  Mark Cancelled
                </Button>
              </div>
            )}

            {selectedEvent.kind === 'CUSTOM' && (
              <div className="flex justify-end">
                <Button
                  size="sm"
                  variant="danger"
                  onClick={async () => {
                    await deleteCalendarEvent(selectedEvent.id);
                    setSelectedEvent(null);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Event
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Create Holiday / Exam Modal */}
      <Modal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Add Calendar Entry"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant={createKind === 'HOLIDAY' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setCreateKind('HOLIDAY')}
            >
              Holiday
            </Button>
            <Button
              type="button"
              variant={createKind === 'EVENT' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setCreateKind('EVENT')}
            >
              Exam / Submission
            </Button>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[var(--text-secondary)]">Title *</label>
            <Input
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder={
                createKind === 'HOLIDAY' ? 'e.g. College Gathering' : 'e.g. In-Sem Exam'
              }
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[var(--text-secondary)]">Date *</label>
              <Input
                type="date"
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[var(--text-secondary)]">
                {createKind === 'HOLIDAY' ? 'Category' : 'Event Type'}
              </label>
              {createKind === 'HOLIDAY' ? (
                <Select
                  value={formHolidayCat}
                  onChange={(e) =>
                    setFormHolidayCat(e.target.value as HolidayCategory)
                  }
                >
                  {HOLIDAY_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              ) : (
                <Select
                  value={formEventType}
                  onChange={(e) =>
                    setFormEventType(
                      e.target.value as 'EXAM' | 'SUBMISSION' | 'EVENT'
                    )
                  }
                >
                  <option value="EXAM">Examination</option>
                  <option value="SUBMISSION">Submission / Practical</option>
                  <option value="EVENT">College Event</option>
                </Select>
              )}
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[var(--text-secondary)]">Notes (Optional)</label>
            <Textarea
              value={formDesc}
              onChange={(e) => setFormDesc(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
