import * as React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, ChevronDown, ChevronUp, Edit2, Plus, Target, Trash2 } from 'lucide-react';
import { useAttendWiseStore } from '@/store/useAttendWiseStore';
import { useToastStore } from '@/store/useToastStore';
import {
  calculateSubjectMetrics,
  formatPercentage,
  isAcademicSubject,
} from '@/utils/attendanceCalculations';
import { SUBJECT_COLORS, SUBJECT_TYPES } from '@/constants';
import type { Subject, SubjectType } from '@/types';
import { Card, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Input, Select } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { EmptyState } from '@/components/ui/EmptyState';
import { validateAttendanceThreshold } from '@/utils/validators';

export function Subjects() {
  const {
    activeSemester,
    subjects,
    sessions,
    holidays,
    settings,
    addSubject,
    updateSubject,
    deleteSubject,
  } = useAttendWiseStore();
  const { showToast } = useToastStore();

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<Subject | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<Subject | null>(null);
  const [expandedIds, setExpandedIds] = React.useState<Set<string>>(new Set());

  const [name, setName] = React.useState('');
  const [code, setCode] = React.useState('');
  const [type, setType] = React.useState<SubjectType>('THEORY');
  const [customThreshold, setCustomThreshold] = React.useState('');
  const [facultyName, setFacultyName] = React.useState('');
  const [color, setColor] = React.useState(SUBJECT_COLORS[0]);
  const [error, setError] = React.useState<string | null>(null);

  const academicSubjects = React.useMemo(
    () => subjects.filter(isAcademicSubject),
    [subjects]
  );
  const otherActivities = React.useMemo(
    () => subjects.filter((s) => s.type === 'OTHER'),
    [subjects]
  );

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openAdd = () => {
    setEditing(null);
    setName('');
    setCode('');
    setType('THEORY');
    setCustomThreshold('');
    setFacultyName('');
    setColor(SUBJECT_COLORS[subjects.length % SUBJECT_COLORS.length]);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (sub: Subject) => {
    setEditing(sub);
    setName(sub.name);
    setCode(sub.code);
    setType(sub.type);
    setCustomThreshold(
      sub.minAttendancePercent !== null ? String(sub.minAttendancePercent) : ''
    );
    setFacultyName(sub.facultyName ?? '');
    setColor(sub.color);
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Subject or activity name is required.');
      return;
    }
    const finalCode = code.trim()
      ? code.trim().toUpperCase()
      : name.trim().slice(0, 4).toUpperCase();

    let threshold: number | null = null;
    if (type !== 'OTHER' && customThreshold.trim()) {
      const val = Number(customThreshold);
      const err = validateAttendanceThreshold(val);
      if (err) {
        setError(err);
        return;
      }
      threshold = val;
    }

    if (editing) {
      await updateSubject(editing.id, {
        name: name.trim(),
        code: finalCode,
        type,
        minAttendancePercent: threshold,
        facultyName: facultyName.trim() || undefined,
        color,
      });
      showToast('Updated successfully.');
    } else {
      await addSubject({
        name: name.trim(),
        code: finalCode,
        type,
        minAttendancePercent: threshold,
        facultyName: facultyName.trim() || undefined,
        color,
      });
      showToast(
        type === 'OTHER'
          ? 'Non-attendance activity added.'
          : 'Subject added to your semester!'
      );
    }
    setModalOpen(false);
  };

  if (!activeSemester) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No Active Semester"
        description="Select or create a semester to manage subjects."
      />
    );
  }

  return (
    <div className="space-y-6 animate-page-enter max-w-4xl mx-auto">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-primary)]">Subjects</h1>
          <p className="text-xs text-[var(--text-secondary)]">
            Semester default target: {activeSemester.minAttendancePercent}%
          </p>
        </div>
        <Button onClick={openAdd} size="sm">
          <Plus className="h-4 w-4" />
          Add Subject / Activity
        </Button>
      </div>

      {subjects.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No Subjects Yet"
          description="Add your academic subjects or non-attendance activities like Library or Clubs."
          action={
            <Button onClick={openAdd}>
              <Plus className="h-4 w-4" />
              Add First Subject
            </Button>
          }
        />
      ) : (
        <>
          {/* Academic Subjects */}
          <div className="grid gap-4 sm:grid-cols-2">
            {academicSubjects.map((sub) => {
              const m = calculateSubjectMetrics(
                sub,
                sessions,
                activeSemester.minAttendancePercent,
                settings?.safetyMarginPercent ?? 2,
                holidays
              );
              const expanded = expandedIds.has(sub.id);

              return (
                <Card key={sub.id} className="overflow-hidden">
                  <CardContent className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="h-3 w-3 rounded-full shrink-0"
                          style={{ backgroundColor: sub.color }}
                        />
                        <div className="min-w-0">
                          <h3 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                            {sub.name}
                          </h3>
                          <div className="text-xs text-[var(--text-secondary)]">
                            Target {m.requiredPercentage}% • {m.totalAttended}/
                            {m.totalConducted} conducted
                          </div>
                        </div>
                      </div>
                      <Badge
                        variant={
                          m.status === 'AT_RISK'
                            ? 'red'
                            : m.status === 'BORDERLINE'
                              ? 'amber'
                              : m.status === 'SAFE'
                                ? 'emerald'
                                : 'slate'
                        }
                      >
                        {formatPercentage(m.currentPercentage)}
                      </Badge>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      {m.totalConducted === 0 ? (
                        <span className="text-[var(--text-secondary)]">
                          No lectures conducted yet
                        </span>
                      ) : m.requiredRecoveryLectures > 0 ? (
                        <span className="text-rose-600 dark:text-rose-400 font-medium">
                          Attend next {m.requiredRecoveryLectures} lecture(s) to recover
                        </span>
                      ) : m.requiredRecoveryLectures === -1 ? (
                        <span className="text-rose-600 dark:text-rose-400">
                          100% target unreachable
                        </span>
                      ) : (
                        <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                          Safe additional absences: {m.maxSafeConsecutiveAbsences}
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => toggleExpand(sub.id)}
                        className="inline-flex items-center gap-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        Details
                        {expanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>

                    {expanded && (
                      <div className="border-t border-[var(--border-subtle)] pt-3 space-y-2 text-xs text-[var(--text-secondary)]">
                        <div className="flex flex-wrap gap-2">
                          <Badge variant="default">{sub.code}</Badge>
                          <Badge variant="slate">{sub.type}</Badge>
                          {sub.facultyName && <span>Faculty: {sub.facultyName}</span>}
                        </div>
                        <div>
                          Remaining scheduled: {m.remainingExpected} • Projected sem-end:{' '}
                          {formatPercentage(m.projectedEndPercentage)}
                        </div>
                        <div className="flex justify-end gap-2 pt-1">
                          <Link to={`/recovery?subject=${sub.id}`}>
                            <Button variant="secondary" size="sm">
                              <Target className="h-3.5 w-3.5" />
                              Recovery Plan
                            </Button>
                          </Link>
                          <Button variant="ghost" size="sm" onClick={() => openEdit(sub)}>
                            <Edit2 className="h-3.5 w-3.5" />
                            Edit
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-rose-600 dark:text-rose-400"
                            onClick={() => setDeleteTarget(sub)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete
                          </Button>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Non-Academic OTHER Activities */}
          {otherActivities.length > 0 && (
            <div className="space-y-3 pt-2">
              <div>
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  Non-Attendance Activities
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Appear on your timetable and calendar, never counted in attendance.
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {otherActivities.map((act) => (
                  <Card key={act.id}>
                    <CardContent className="p-4 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="h-3 w-3 rounded-full shrink-0"
                          style={{ backgroundColor: act.color }}
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                            {act.name}
                          </div>
                          <Badge variant="slate" className="mt-1">
                            Non-attendance
                          </Badge>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openEdit(act)}
                          aria-label="Edit activity"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-rose-600 dark:text-rose-400"
                          onClick={() => setDeleteTarget(act)}
                          aria-label="Delete activity"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Subject / Activity' : 'Add Subject / Activity'}
      >
        <form onSubmit={handleSave} className="space-y-3">
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300">
              {error}
            </div>
          )}
          <div className="space-y-1">
            <label className="text-xs text-[var(--text-secondary)]">Name *</label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Data Structures or Library"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-xs text-[var(--text-secondary)]">Code</label>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="CS201"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-[var(--text-secondary)]">Category</label>
              <Select
                value={type}
                onChange={(e) => setType(e.target.value as SubjectType)}
              >
                {SUBJECT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.value === 'OTHER' ? 'Other (Non-attendance)' : t.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {type === 'OTHER' && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs text-[var(--text-secondary)]">
              <strong>Non-attendance:</strong> Great for Library, Self-Study, or Club activities. Appears on your timetable and calendar, never affects attendance.
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            {type !== 'OTHER' && (
              <div className="space-y-1">
                <label className="text-xs text-[var(--text-secondary)]">
                  Custom Target % (Optional)
                </label>
                <Input
                  type="number"
                  min={1}
                  max={100}
                  value={customThreshold}
                  onChange={(e) => setCustomThreshold(e.target.value)}
                  placeholder={`Default (${activeSemester.minAttendancePercent}%)`}
                />
              </div>
            )}
            <div className="space-y-1">
              <label className="text-xs text-[var(--text-secondary)]">Color</label>
              <input
                type="color"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1 cursor-pointer"
              />
            </div>
          </div>

          {type !== 'OTHER' && (
            <div className="space-y-1">
              <label className="text-xs text-[var(--text-secondary)]">
                Faculty Name (Optional)
              </label>
              <Input
                value={facultyName}
                onChange={(e) => setFacultyName(e.target.value)}
                placeholder="e.g. Prof. S. Kulkarni"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">{editing ? 'Save Changes' : 'Add'}</Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Delete Entry?"
        description={`Deleting "${deleteTarget?.name}" removes its weekly timetable slots and pending future sessions.`}
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="ghost" onClick={() => setDeleteTarget(null)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={async () => {
              if (deleteTarget) {
                await deleteSubject(deleteTarget.id);
                showToast('Removed from semester.');
              }
              setDeleteTarget(null);
            }}
          >
            Delete
          </Button>
        </div>
      </Modal>
    </div>
  );
}
