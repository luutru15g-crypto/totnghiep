/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Navbar, NavTab } from './components/Navbar';
import { ExamGeneratorAI } from './components/ExamGeneratorAI';
import { ExamList } from './components/ExamList';
import { ExamTaker } from './components/ExamTaker';
import { ExamResultView } from './components/ExamResultView';
import { AuthModal } from './components/AuthModal';
import { UserManagementModal } from './components/UserManagementModal';
import { TeacherManagementView } from './components/TeacherManagementView';
import { AdminStatsView } from './components/AdminStatsView';
import { TheoryReviewView } from './components/TheoryReviewView';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { LoginPage } from './components/LoginPage';
import { StudentExamPortal } from './components/StudentExamPortal';
import { storageService } from './services/storage';
import { authService } from './services/authService';
import { logTeacherActivity } from './services/activityLogger';
import { Exam, Question, ExamSubmission } from './types/exam';
import { User } from './types/auth';
import { GraduationCap, ShieldCheck, Sparkles } from 'lucide-react';

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(() => authService.getCurrentUser());
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register'>('login');
  const [isUserManagementOpen, setIsUserManagementOpen] = useState<boolean>(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState<boolean>(false);

  // Student Portal Mode (triggered by ?examId=... link/QR or student entering exam code)
  const [studentPortalExamId, setStudentPortalExamId] = useState<string | null>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('examId') || params.get('code') || null;
  });
  const [studentPortalExam, setStudentPortalExam] = useState<Exam | null>(null);

  const isStudent =
    currentUser?.role === 'student' ||
    currentUser?.id === 'u_hocsinh' ||
    currentUser?.username?.toLowerCase() === 'hocsinh';
  const [currentTab, setCurrentTab] = useState<NavTab>(() =>
    authService.getCurrentUser()?.role === 'student' ? 'theory' : 'exams'
  );
  const [exams, setExams] = useState<Exam[]>([]);
  const [submissions, setSubmissions] = useState<ExamSubmission[]>([]);

  // System-wide data for admin stats
  const [allQuestions, setAllQuestions] = useState<Question[]>([]);
  const [allExams, setAllExams] = useState<Exam[]>([]);

  // Active testing or review mode
  const [activeExam, setActiveExam] = useState<Exam | null>(null);
  const [activeReview, setActiveReview] = useState<{
    exam: Exam;
    submission: ExamSubmission;
  } | null>(null);

  // Reload data scoped to the current user whenever currentUser changes
  const refreshData = (user: User | null = currentUser) => {
    const userExams = storageService.getExamsForUser(user);
    const userSubs = storageService.getSubmissionsForUser(user);

    setExams(userExams);
    setSubmissions(userSubs);

    // Global data for admin overview
    setAllQuestions(storageService.getQuestions());
    setAllExams(storageService.getExams());
  };

  useEffect(() => {
    refreshData(currentUser);
    // Sync user accounts and student submissions with shared backend storage
    authService.syncUsersFromServer().catch(() => {});
    storageService.syncSubmissionsFromServer().then(() => {
      refreshData(currentUser);
    });
  }, [currentUser]);

  // Keep students strictly within 'theory' and 'ai-generator' tabs, and protect admin-only tabs
  useEffect(() => {
    if (currentUser?.role === 'student' && currentTab !== 'theory' && currentTab !== 'ai-generator') {
      setCurrentTab('theory');
    } else if (
      currentUser?.role !== 'admin' &&
      (currentTab === 'teachers' || currentTab === 'stats')
    ) {
      setCurrentTab(currentUser?.role === 'student' ? 'theory' : 'exams');
    }
  }, [currentUser, currentTab]);

  // Real-time user activity heartbeat for admin statistics
  useEffect(() => {
    const userId = currentUser?.id;
    if (!userId) return;

    let lastTickMs = Date.now();
    const sendHeartbeat = (seconds: number, useBeacon = false) => {
      const payload = JSON.stringify({
        userId,
        activeSeconds: Math.max(0, Math.min(120, Math.round(seconds))),
      });
      if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        try {
          const blob = new Blob([payload], { type: 'application/json' });
          navigator.sendBeacon('/api/admin/activity/heartbeat', blob);
          return;
        } catch {
          // Fall back to fetch
        }
      }
      fetch('/api/admin/activity/heartbeat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: useBeacon,
      }).catch(() => {});
    };

    // Immediate presence ping on login / load
    sendHeartbeat(0);

    const intervalId = window.setInterval(() => {
      const now = Date.now();
      const elapsedSec = Math.round((now - lastTickMs) / 1000);
      lastTickMs = now;
      if (document.visibilityState === 'visible') {
        sendHeartbeat(elapsedSec);
      }
    }, 30000);

    const handleVisibility = () => {
      const now = Date.now();
      if (document.visibilityState === 'hidden') {
        const elapsedSec = Math.round((now - lastTickMs) / 1000);
        lastTickMs = now;
        if (elapsedSec > 0) sendHeartbeat(elapsedSec, true);
      } else {
        lastTickMs = now;
        sendHeartbeat(0);
      }
    };

    const handlePageHide = () => {
      const elapsedSec = Math.round((Date.now() - lastTickMs) / 1000);
      lastTickMs = Date.now();
      sendHeartbeat(elapsedSec, true);
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('pagehide', handlePageHide);
      const elapsedSec = Math.round((Date.now() - lastTickMs) / 1000);
      if (elapsedSec >= 2 && document.visibilityState === 'visible') {
        sendHeartbeat(elapsedSec, true);
      }
    };
  }, [currentUser?.id]);

  // Record which section a teacher visits during their session
  useEffect(() => {
    if (!currentUser || currentUser.role !== 'teacher') return;
    const tabLabels: Record<NavTab, string> = {
      exams: 'Kho Đề Thi',
      'ai-generator': 'Tạo Đề AI',
      theory: 'Ôn Lý Thuyết',
      teachers: 'Quản Lý Giáo Viên',
      stats: 'Thống Kê',
    };
    logTeacherActivity(currentUser, 'tab_visit', `Truy cập mục: ${tabLabels[currentTab] || currentTab}`);
  }, [currentUser?.id, currentUser?.role, currentTab]);

  // Handlers for switching and authentication
  const handleAuthSuccess = (user: User) => {
    setActiveExam(null);
    setActiveReview(null);
    if (user.role === 'student') {
      setCurrentTab('theory');
    } else if (user.role !== 'admin' && currentTab === 'teachers') {
      setCurrentTab('exams');
    }
    setCurrentUser(user);
    refreshData(user);
  };

  const handleSwitchUser = (userId: string) => {
    const switched = authService.switchUser(userId);
    if (switched) {
      setActiveExam(null);
      setActiveReview(null);
      if (switched.role === 'student') {
        setCurrentTab('theory');
      } else if (switched.role !== 'admin' && currentTab === 'teachers') {
        setCurrentTab('exams');
      }
      setCurrentUser(switched);
      refreshData(switched);
    }
  };

  // Handlers for Exams
  const handleExamCreated = (newExam: Exam, startImmediately: boolean = false) => {
    const examWithAuthor: Exam = {
      ...newExam,
      authorId: newExam.authorId || currentUser?.id || 'system',
      authorName: newExam.authorName || currentUser?.name || 'Giáo viên',
      isPublic: newExam.isPublic ?? false,
    };

    // Student practice exams are temporary in memory and never saved to storage
    if (currentUser?.role === 'student') {
      setActiveExam(examWithAuthor);
      setActiveReview(null);
      return;
    }

    storageService.addExam(examWithAuthor);
    logTeacherActivity(
      currentUser,
      'exam_save',
      `Lưu đề vào kho: "${examWithAuthor.title}" (${examWithAuthor.totalQuestions || examWithAuthor.questions.length} câu)`
    );
    refreshData(currentUser);

    if (startImmediately) {
      setActiveExam(examWithAuthor);
      setActiveReview(null);
    } else {
      setCurrentTab('exams');
    }
  };

  const handleRenameExam = (id: string, newTitle: string) => {
    storageService.renameExam(id, newTitle);
    logTeacherActivity(currentUser, 'exam_rename', `Đổi tên đề thành: "${newTitle}"`);
    refreshData(currentUser);
  };

  const handleDeleteExam = (id: string) => {
    const target = allExams.find((e) => e.id === id);
    storageService.deleteExam(id);
    logTeacherActivity(
      currentUser,
      'exam_delete',
      `Xoá đề khỏi kho: "${target?.title || id}"`
    );
    refreshData(currentUser);
  };

  const handleSelectExamToTake = (exam: Exam) => {
    setActiveExam(exam);
    setActiveReview(null);
  };

  // Handlers for Test Submissions
  const handleFinishExam = (submission: ExamSubmission) => {
    const subWithMeta: ExamSubmission = {
      ...submission,
      authorId: activeExam?.authorId || currentUser?.id || 'system',
      examCode: activeExam?.code || (submission as any).examCode,
    };

    // Do not persist student self-practice attempts to exam bank / shared history
    if (currentUser?.role !== 'student') {
      storageService.saveSubmission(subWithMeta);
      setSubmissions(storageService.getSubmissionsForUser(currentUser));
    }

    if (activeExam) {
      setActiveReview({
        exam: activeExam,
        submission: subWithMeta,
      });
    }
    setActiveExam(null);
  };

  const handleRetakeExam = () => {
    if (activeReview) {
      setActiveExam(activeReview.exam);
      setActiveReview(null);
    }
  };

  const handleViewPastSubmission = (sub: ExamSubmission, exam: Exam) => {
    setActiveReview({
      exam,
      submission: sub,
    });
    setActiveExam(null);
  };

  const handleLogout = () => {
    logTeacherActivity(currentUser, 'logout', 'Đăng xuất khỏi hệ thống', true);
    authService.logout();
    setCurrentUser(null);
    setActiveExam(null);
    setActiveReview(null);
  };

  const handleExitStudentPortal = () => {
    setStudentPortalExamId(null);
    setStudentPortalExam(null);
    // Clean URL query params without reloading page
    if (window.location.search) {
      window.history.replaceState({}, document.title, window.location.pathname);
    }
    refreshData(currentUser);
  };

  // Priority 1: If a student opened a shared link / QR (?examId=...) or entered an exam room code
  if (studentPortalExamId || studentPortalExam) {
    return (
      <StudentExamPortal
        examIdOrCode={studentPortalExamId || studentPortalExam?.id || ''}
        initialExam={studentPortalExam}
        onExitPortal={handleExitStudentPortal}
        onSubmissionRecorded={() => refreshData(currentUser)}
      />
    );
  }

  // Priority 2: If no user is logged in, display the Login Screen (with Student Room entry box)
  if (!currentUser) {
    return (
      <LoginPage
        onLoginSuccess={handleAuthSuccess}
        onEnterStudentRoom={(codeOrId) => setStudentPortalExamId(codeOrId)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans antialiased selection:bg-indigo-500 selection:text-white">
      {/* Navigation Bar (hidden during active exam for distraction-free test taking) */}
      {!activeExam && (
        <Navbar
          currentTab={currentTab}
          onSelectTab={(tab) => {
            setActiveReview(null);
            setCurrentTab(tab);
          }}
          examsCount={exams.length}
          teachersCount={authService.getUsers().filter((u) => u.role === 'teacher').length}
          currentUser={currentUser}
          onOpenAuthModal={(mode) => {
            setAuthModalMode(mode);
            setIsAuthModalOpen(true);
          }}
          onOpenUserManagement={() => setIsUserManagementOpen(true)}
          onSwitchUser={handleSwitchUser}
          onLogout={handleLogout}
          onOpenChangePassword={() => {
            if (!isStudent) setIsChangePasswordOpen(true);
          }}
        />
      )}

      {/* Main Content Area */}
      <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6">
        {/* Mode 1: Active Exam Taking (CBT) */}
        {activeExam ? (
          <ExamTaker
            exam={activeExam}
            onFinishExam={handleFinishExam}
            onExit={() => setActiveExam(null)}
          />
        ) : activeReview ? (
          /* Mode 2: Detailed Result & AI Tutor Review */
          <ExamResultView
            exam={activeReview.exam}
            submission={activeReview.submission}
            submissions={submissions}
            isStudent={isStudent}
            onRetake={handleRetakeExam}
            onBackToList={() => {
              setActiveReview(null);
              setCurrentTab(isStudent ? 'ai-generator' : 'exams');
            }}
          />
        ) : (
          /* Mode 3: Normal Navigation Tabs */
          <>
            {!isStudent && currentTab === 'exams' && (
              <ExamList
                exams={exams}
                submissions={submissions}
                currentUser={currentUser}
                onSelectExamToTake={handleSelectExamToTake}
                onOpenStudentPortal={(exam) => setStudentPortalExam(exam)}
                onNavigateToAI={() => setCurrentTab('ai-generator')}
                onDeleteExam={handleDeleteExam}
                onRenameExam={handleRenameExam}
                onUploadSampleExam={(exam) => handleExamCreated(exam, false)}
                onViewSubmission={handleViewPastSubmission}
              />
            )}

            {currentTab === 'ai-generator' && (
              <ExamGeneratorAI
                onExamCreated={handleExamCreated}
                submissions={submissions}
                currentUser={currentUser}
              />
            )}

            {currentTab === 'theory' && (
              <TheoryReviewView currentUser={currentUser} />
            )}

            {currentTab === 'teachers' && currentUser?.role === 'admin' && (
              <TeacherManagementView
                currentUser={currentUser}
                allExams={allExams}
                allQuestions={allQuestions}
                allSubmissions={submissions}
                onUserSwitched={handleAuthSuccess}
                onUsersUpdated={() => refreshData(currentUser)}
              />
            )}

            {currentTab === 'stats' && currentUser?.role === 'admin' && (
              <AdminStatsView currentUser={currentUser} allExams={allExams} />
            )}
          </>
        )}
      </main>

      {/* Auth Modal for Login / Registration */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        currentUser={currentUser}
        onAuthSuccess={handleAuthSuccess}
        initialMode={authModalMode}
      />

      {/* User Management Modal for Admin */}
      <UserManagementModal
        isOpen={isUserManagementOpen}
        onClose={() => setIsUserManagementOpen(false)}
        currentUser={currentUser}
        allExams={allExams}
        allQuestions={allQuestions}
        allSubmissions={submissions}
        onUserSwitched={handleAuthSuccess}
        onUsersUpdated={() => refreshData(currentUser)}
      />

      {/* Change Password Modal for admin & teacher accounts (locked for students) */}
      {!isStudent && (
        <ChangePasswordModal
          isOpen={isChangePasswordOpen}
          onClose={() => setIsChangePasswordOpen(false)}
          currentUser={currentUser}
          onPasswordChanged={() => refreshData(currentUser)}
        />
      )}

      {/* Footer */}
      {!activeExam && (
        <footer className="bg-white border-t border-slate-200 py-8 px-4 text-center text-xs text-slate-500 mt-auto">
          <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-lg bg-indigo-600 text-white flex items-center justify-center font-bold">
                <GraduationCap className="w-4 h-4" />
              </div>
              <span className="font-extrabold text-slate-800">ÔN TỐT NGHIỆP - THPT TỊNH BIÊN</span>
              <span className="text-slate-400">|</span>
              <span>Quản trị: Mai Thanh Vũ</span>
            </div>

            <div className="flex items-center gap-4 text-slate-600 font-medium">
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                Không gian giáo viên độc lập &amp; bảo mật
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                Hỗ trợ bởi Gemini AI
              </span>
            </div>
          </div>
        </footer>
      )}
    </div>
  );
}
