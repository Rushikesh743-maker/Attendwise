import * as React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, BarChart3 } from 'lucide-react';
import { useAttendWiseStore } from '@/store/useAttendWiseStore';
import {
  calculateOverallMetrics,
  calculateSubjectMetrics,
  formatPercentage,
  isAcademicSubject,
} from '@/utils/attendanceCalculations';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Input, Select } from '@/components/ui/Input';
import { EmptyState } from '@/components/ui/EmptyState';

export function Analytics() {
  const { activeSemester, subjects, sessions, holidays, settings } = useAttendWiseStore();

  const [subjectFilter, setSubjectFilter] = React.useState('ALL');
  const [monthFilter, setMonthFilter] = React.useState('ALL');
  const [fromDate, setFromDate] = React.useState('');
  const [toDate, setToDate] = React.useState('');

  const academicSubjects = React.useMemo(
    () => subjects.filter(isAcademicSubject),
    [subjects]
  );
  const academicSubjectIds = React.useMemo(
    () => new Set(academicSubjects.map((s) => s.id)),
    [academicSubjects]
  );

  const availableMonths = React.useMemo(() => {
    const set = new Set<string>();
    for (const s of sessions) {
      if (academicSubjectIds.has(s.subjectId)) {
        set.add(s.date.slice(0, 7));
      }
    }
    return Array.from(set).sort();
  }, [sessions, academicSubjectIds]);

  const filteredSessions = React.useMemo(() => {
    return sessions.filter((s) => {
      if (!academicSubjectIds.has(s.subjectId)) return false;
      if (subjectFilter !== 'ALL' && s.subjectId !== subjectFilter) return false;
      if (monthFilter !== 'ALL' && !s.date.startsWith(monthFilter)) return false;
      if (fromDate && s.date < fromDate) return false;
      if (toDate && s.date > toDate) return false;
      return true;
    });
  }, [sessions, academicSubjectIds, subjectFilter, monthFilter, fromDate, toDate]);

  const filteredSubjects = React.useMemo(
    () =>
      subjectFilter === 'ALL'
        ? academicSubjects
        : academicSubjects.filter((s) => s.id === subjectFilter),
    [academicSubjects, subjectFilter]
  );

  const overall = React.useMemo(() => {
    if (!activeSemester) return null;
    return calculateOverallMetrics(
      filteredSubjects,
      filteredSessions,
      activeSemester.minAttendancePercent,
      settings?.safetyMarginPercent ?? 2,
      holidays
    );
  }, [activeSemester, filteredSubjects, filteredSessions, holidays, settings?.safetyMarginPercent]);

  const subjectMetrics = React.useMemo(() => {
    if (!activeSemester) return [];
    return filteredSubjects.map((sub) =>
      calculateSubjectMetrics(
        sub,
        filteredSessions,
        activeSemester.minAttendancePercent,
        settings?.safetyMarginPercent ?? 2,
        holidays
      )
    );
  }, [activeSemester, filteredSubjects, filteredSessions, holidays, settings?.safetyMarginPercent]);

  // Cumulative Trend Data
  const trendData = React.useMemo(() => {
    const conducted = filteredSessions
      .filter((s) => s.status === 'PRESENT' || s.status === 'ABSENT')
      .sort((a, b) => a.date.localeCompare(b.date));

    const byDate = new Map<string, { present: number; total: number }>();
    for (const s of conducted) {
      const entry = byDate.get(s.date) ?? { present: 0, total: 0 };
      entry.total += 1;
      if (s.status === 'PRESENT') entry.present += 1;
      byDate.set(s.date, entry);
    }

    let cumPresent = 0;
    let cumTotal = 0;
    const points: { date: string; percentage: number }[] = [];
    for (const [date, val] of byDate.entries()) {
      cumPresent += val.present;
      cumTotal += val.total;
      points.push({
        date: date.slice(5), // MM-DD
        percentage: Number(((cumPresent / cumTotal) * 100).toFixed(1)),
      });
    }
    return points;
  }, [filteredSessions]);

  // Monthly Bar Data
  const monthlyData = React.useMemo(() => {
    const byMonth = new Map<string, { month: string; Present: number; Absent: number }>();
    for (const s of filteredSessions) {
      if (s.status !== 'PRESENT' && s.status !== 'ABSENT') continue;
      const m = s.date.slice(0, 7);
      const entry = byMonth.get(m) ?? { month: m, Present: 0, Absent: 0 };
      if (s.status === 'PRESENT') entry.Present += 1;
      else entry.Absent += 1;
      byMonth.set(m, entry);
    }
    return Array.from(byMonth.values()).sort((a, b) =>
      a.month.localeCompare(b.month)
    );
  }, [filteredSessions]);

  if (!activeSemester || !overall) {
    return (
      <EmptyState
        icon={BarChart3}
        title="No Active Semester"
        description="Select or create an active semester to view attendance analytics."
      />
    );
  }

  const distributionData = [
    { name: 'Present', value: overall.totalAttended, color: '#10b981' },
    { name: 'Absent', value: overall.totalAbsent, color: '#ef4444' },
  ].filter((d) => d.value > 0);

  return (
    <div className="space-y-6">
      {/* Filters */}
      <Card>
        <CardContent className="p-4 grid gap-3 sm:grid-cols-4">
          <div className="space-y-1">
            <label className="text-xs text-[var(--text-secondary)]">Subject</label>
            <Select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
            >
              <option value="ALL">All Academic Subjects</option>
              {academicSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[var(--text-secondary)]">Month</label>
            <Select
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
            >
              <option value="ALL">All Months</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[var(--text-secondary)]">From Date</label>
            <Input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-[var(--text-secondary)]">To Date</label>
            <Input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="text-xs text-[var(--text-secondary)]">Filtered Attendance</div>
          <div className="text-2xl font-bold text-[var(--text-primary)] mt-1">
            {formatPercentage(overall.currentPercentage)}
          </div>
          <div className="text-xs text-[var(--text-secondary)] mt-1">
            {overall.totalAttended} / {overall.totalConducted} conducted
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[var(--text-secondary)]">Expected Semester-End</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">
            {formatPercentage(overall.projectedEndPercentage)}
          </div>
          <div className="text-xs text-[var(--text-secondary)] mt-1">
            If all {overall.remainingExpected} remaining attended
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[var(--text-secondary)]">Semester Completion</div>
          <div className="text-2xl font-bold text-[var(--text-primary)] mt-1">
            {overall.semesterCompletionPercent.toFixed(1)}%
          </div>
          <div className="text-xs text-[var(--text-secondary)] mt-1">
            {overall.totalCancelled} cancelled excluded
          </div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-[var(--text-secondary)]">Subjects Below Target</div>
          <div
            className={`text-2xl font-bold mt-1 ${
              overall.subjectsAtRisk > 0 ? 'text-red-400' : 'text-emerald-400'
            }`}
          >
            {overall.subjectsAtRisk}
          </div>
          <div className="text-xs text-[var(--text-secondary)] mt-1">
            Target {activeSemester.minAttendancePercent}%
          </div>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm">Attendance Trend (%)</CardTitle>
            <CardDescription>Cumulative attendance over conducted dates</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {trendData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-gray-500">
                Record attendance to view trend chart.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#262b33" />
                  <XAxis dataKey="date" stroke="#9ca3af" fontSize={11} />
                  <YAxis domain={[0, 100]} stroke="#9ca3af" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#14171a',
                      borderColor: '#2d333d',
                      fontSize: '12px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="percentage"
                    stroke="#10b981"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Present vs Absent</CardTitle>
            <CardDescription>Conducted lecture distribution</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {distributionData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-gray-500">
                No conducted lectures yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={distributionData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={4}
                  >
                    {distributionData.map((d) => (
                      <Cell key={d.name} fill={d.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#14171a',
                      borderColor: '#2d333d',
                      fontSize: '12px',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Monthly Attendance Breakdown</CardTitle>
        </CardHeader>
        <CardContent className="h-64">
          {monthlyData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-gray-500">
              No monthly attendance data yet.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#262b33" />
                <XAxis dataKey="month" stroke="#9ca3af" fontSize={11} />
                <YAxis stroke="#9ca3af" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#14171a',
                    borderColor: '#2d333d',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="Present" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Absent" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* Subject-wise recovery cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {subjectMetrics.map((m) => (
          <Card key={m.subjectId}>
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-[var(--text-primary)]">
                  {m.subjectCode} — {m.subjectName}
                </span>
                {m.status === 'AT_RISK' && (
                  <AlertTriangle className="h-4 w-4 text-red-400" />
                )}
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[var(--text-secondary)]">
                  Current: <strong className="text-[var(--text-primary)]">{formatPercentage(m.currentPercentage)}</strong>
                </span>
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
                  Target {m.requiredPercentage}%
                </Badge>
              </div>
              <div className="text-xs text-[var(--text-secondary)]">
                Attended {m.totalAttended} / {m.totalConducted} • Remaining{' '}
                {m.remainingExpected}
              </div>
              <div className="text-xs">
                {m.requiredRecoveryLectures > 0 ? (
                  <span className="text-red-400">
                    Recovery needed: Attend next {m.requiredRecoveryLectures} lecture(s)
                  </span>
                ) : (
                  <span className="text-emerald-400">
                    Safe consecutive absences: {m.maxSafeConsecutiveAbsences}
                  </span>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
