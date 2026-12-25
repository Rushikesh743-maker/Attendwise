import * as React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useAttendWiseStore } from '@/store/useAttendWiseStore';
import { useAuthStore } from '@/store/useAuthStore';
import { AppLayout } from '@/components/layout/AppLayout';
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard';
import { MigrationModal } from '@/components/auth/MigrationModal';
import { Dashboard } from '@/pages/Dashboard';
import { DailyAttendance } from '@/pages/DailyAttendance';
import { Timetable } from '@/pages/Timetable';
import { SemesterCalendar } from '@/pages/SemesterCalendar';
import { Subjects } from '@/pages/Subjects';
import { Analytics } from '@/pages/Analytics';
import { DecisionPlanner } from '@/pages/DecisionPlanner';
import { BunkPlanner } from '@/pages/BunkPlanner';
import { More } from '@/pages/More';
import { RecoveryPlanner } from '@/pages/RecoveryPlanner';
import { AttendanceHeatmap } from '@/pages/AttendanceHeatmap';
import { HolidayManagement } from '@/pages/HolidayManagement';
import { SemesterManagement } from '@/pages/SemesterManagement';
import { Settings } from '@/pages/Settings';
import { LoginPage } from '@/pages/auth/LoginPage';
import { SignupPage } from '@/pages/auth/SignupPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { VerifyEmailPage } from '@/pages/auth/VerifyEmailPage';

export function App() {
  const { user, isAuthLoading, isPasswordRecovery, initializeAuth } =
    useAuthStore();
  const {
    isInitialized,
    isLoading,
    error,
    settings,
    semesters,
    currentUserId,
    pendingMigration,
    initialize,
    flushPendingSync,
    resetInMemoryState,
  } = useAttendWiseStore();

  React.useEffect(() => {
    const unsubscribe = initializeAuth();
    return unsubscribe;
  }, [initializeAuth]);

  // Sync when user logs in or logs out
  React.useEffect(() => {
    if (isAuthLoading) return;
    if (user) {
      if (currentUserId !== user.id || !isInitialized) {
        initialize(user.id);
      }
    } else if (currentUserId !== null || isInitialized) {
      resetInMemoryState();
    }
  }, [
    user,
    isAuthLoading,
    currentUserId,
    isInitialized,
    initialize,
    resetInMemoryState,
  ]);

  // Auto-flush offline queue when connection returns
  React.useEffect(() => {
    const handleOnline = () => {
      flushPendingSync();
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [flushPendingSync]);

  if (isAuthLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-secondary)] text-sm">
        Checking session...
      </div>
    );
  }

  return (
    <BrowserRouter>
      {isPasswordRecovery ? (
        <Routes>
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="*" element={<Navigate to="/reset-password" replace />} />
        </Routes>
      ) : !user ? (
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      ) : !isInitialized || isLoading ? (
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] text-[var(--text-secondary)] text-sm">
          Syncing your AttendWise data...
        </div>
      ) : error ? (
        <div className="flex min-h-screen items-center justify-center bg-[var(--bg-canvas)] p-6">
          <div className="max-w-md rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-700 dark:text-rose-200">
            <div className="font-semibold mb-1">Sync Error</div>
            <p className="text-xs">{error}</p>
          </div>
        </div>
      ) : pendingMigration?.hasLocalData ? (
        <MigrationModal />
      ) : !settings?.onboardingCompleted && semesters.length === 0 ? (
        <OnboardingWizard />
      ) : (
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/attendance" element={<DailyAttendance />} />
            <Route path="/timetable" element={<Timetable />} />
            <Route path="/calendar" element={<SemesterCalendar />} />
            <Route path="/subjects" element={<Subjects />} />
            <Route path="/analytics" element={<Analytics />} />
            <Route path="/decision" element={<DecisionPlanner />} />
            <Route path="/bunk-planner" element={<BunkPlanner />} />
            <Route path="/more" element={<More />} />
            <Route path="/recovery" element={<RecoveryPlanner />} />
            <Route path="/heatmap" element={<AttendanceHeatmap />} />
            <Route path="/holidays" element={<HolidayManagement />} />
            <Route path="/semesters" element={<SemesterManagement />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      )}
    </BrowserRouter>
  );
}

export default App;
