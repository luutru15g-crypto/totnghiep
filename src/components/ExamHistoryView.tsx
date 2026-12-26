import React from 'react';
import {
  BarChart3,
  Calendar,
  Clock,
  Award,
  ChevronRight,
  TrendingUp,
  RotateCcw,
  BookOpen,
} from 'lucide-react';
import { ExamSubmission, Exam } from '../types/exam';
import { SUBJECTS } from '../data/subjects';

interface ExamHistoryViewProps {
  submissions: ExamSubmission[];
  exams: Exam[];
  onSelectSubmissionToView: (sub: ExamSubmission, exam: Exam) => void;
  onNavigateToExams: () => void;
}

export const ExamHistoryView: React.FC<ExamHistoryViewProps> = ({
  submissions,
  exams,
  onSelectSubmissionToView,
  onNavigateToExams,
}) => {
  const totalTests = submissions.length;
  const avgScore =
    totalTests > 0
      ? (submissions.reduce((acc, s) => acc + s.score, 0) / totalTests).toFixed(2)
      : '0.00';
  const highestScore =
    totalTests > 0 ? Math.max(...submissions.map((s) => s.score)).toFixed(1) : '0.0';

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {/* Top Banner & Stats */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold">
              <BarChart3 className="w-4 h-4" />
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
              Thống Kê Quá Trình Ôn Luyện
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
            Lịch Sử Thi &amp; Tiến Độ Học Tập
          </h1>
        </div>

        {/* 3 Metrics Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200">
            <span className="text-xs font-bold text-indigo-700 uppercase">Tổng số bài thi</span>
            <div className="text-3xl font-extrabold text-indigo-900 mt-1 font-mono">
              {totalTests}
            </div>
            <span className="text-[11px] text-slate-500">Đã hoàn thành</span>
          </div>

          <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200">
            <span className="text-xs font-bold text-emerald-700 uppercase">Điểm trung bình</span>
            <div className="text-3xl font-extrabold text-emerald-900 mt-1 font-mono">
              {avgScore}
              <span className="text-sm font-normal text-slate-500">/10</span>
            </div>
            <span className="text-[11px] text-slate-500">Toàn bộ các lần thi</span>
          </div>

          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200">
            <span className="text-xs font-bold text-amber-700 uppercase">Điểm cao nhất</span>
            <div className="text-3xl font-extrabold text-amber-900 mt-1 font-mono">
              {highestScore}
              <span className="text-sm font-normal text-slate-500">/10</span>
            </div>
            <span className="text-[11px] text-slate-500">Thành tích kỷ lục</span>
          </div>
        </div>
      </div>

      {/* Submissions List */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
        <h3 className="text-base font-bold text-slate-900">
          Danh Sách Các Lần Làm Bài Thi
        </h3>

        {submissions.length === 0 ? (
          <div className="text-center py-12 text-slate-500 space-y-3">
            <Award className="w-12 h-12 text-slate-300 mx-auto" />
            <p className="text-sm font-medium">Bạn chưa thực hiện bài thi nào.</p>
            <button
              onClick={onNavigateToExams}
              className="px-5 py-2.5 rounded-xl font-bold text-xs bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              Chọn Đề Để Thi Ngay
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {submissions.map((sub) => {
              const matchedExam = exams.find((e) => e.id === sub.examId);
              const subMeta = SUBJECTS.find((s) => s.id === sub.subjectId);

              return (
                <div
                  key={sub.id}
                  className="py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 hover:bg-slate-50/60 transition-colors rounded-2xl px-3"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/60">
                        {subMeta?.name || sub.subjectId}
                      </span>
                      {sub.studentName && (
                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                          HS: {sub.studentName}
                        </span>
                      )}
                      {sub.studentClass && (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                          Lớp: {sub.studentClass}
                        </span>
                      )}
                      {sub.studentCode && (
                        <span className="text-[11px] font-mono text-slate-500">
                          SBD: {sub.studentCode}
                        </span>
                      )}
                      <span className="text-xs text-slate-400">
                        {new Date(sub.submittedAt).toLocaleTimeString('vi-VN')}{' '}
                        {new Date(sub.submittedAt).toLocaleDateString('vi-VN')}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900">{sub.examTitle}</h4>
                    <div className="flex items-center gap-3 text-xs text-slate-500">
                      <span>Thời gian: {Math.floor(sub.timeSpentSeconds / 60)} phút</span>
                      <span>•</span>
                      <span>Đúng: {sub.totalCorrect}/{sub.totalQuestions} câu</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 self-end sm:self-center">
                    <div className="text-right">
                      <div className="text-2xl font-extrabold text-indigo-600 font-mono">
                        {sub.score}
                        <span className="text-xs text-slate-400">/10</span>
                      </div>
                    </div>

                    {matchedExam && (
                      <button
                        type="button"
                        onClick={() => onSelectSubmissionToView(sub, matchedExam)}
                        className="flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-700 transition-colors"
                      >
                        <span>Xem Lại</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
