import React, { useState } from 'react';
import {
  Award,
  Clock,
  CheckCircle2,
  XCircle,
  HelpCircle,
  RotateCcw,
  BookOpen,
  Printer,
  ChevronDown,
  BarChart2,
  BarChart3,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import { Exam, ExamSubmission, Question } from '../types/exam';
import { DIFFICULTY_LABELS } from '../data/subjects';
import { MathRenderer } from './MathRenderer';
import { TrueFalseExplanationList } from './TrueFalseExplanationList';
import { ExamStatisticsModal } from './ExamStatisticsModal';

interface ExamResultViewProps {
  exam: Exam;
  submission: ExamSubmission;
  submissions?: ExamSubmission[];
  onRetake: () => void;
  onBackToList: () => void;
  isStudent?: boolean;
}

export const ExamResultView: React.FC<ExamResultViewProps> = ({
  exam,
  submission,
  submissions = [],
  onRetake,
  onBackToList,
  isStudent = false,
}) => {
  const [showStatsModal, setShowStatsModal] = useState<boolean>(false);
  const [activeFilter, setActiveFilter] = useState<'all' | 'incorrect' | 'correct'>('all');

  // Check if a question was answered 100% correctly
  const isQuestionFullyCorrect = (q: Question) => {
    const userAns = submission.answers[q.id];
    if (userAns === undefined) return false;

    if (q.type === 'multiple_choice') {
      return userAns === q.correctAnswer;
    }
    if (q.type === 'true_false' && q.subQuestions) {
      const userTF = (userAns as Record<string, boolean>) || {};
      return q.subQuestions.every((sq) => userTF[sq.id] === sq.isCorrect);
    }
    if (q.type === 'short_answer') {
      const clean = (v: any) => String(v ?? '').replace(/\s+/g, '').replace(/,/g, '.').trim();
      const u = clean(userAns);
      const c = clean(q.correctAnswer);
      if (!u || !c) return false;
      const uNum = Number(u);
      const cNum = Number(c);
      if (Number.isFinite(uNum) && Number.isFinite(cNum)) {
        return Math.abs(uNum - cNum) < 1e-9;
      }
      return u.toLowerCase() === c.toLowerCase();
    }
    return false;
  };

  const filteredQuestions = exam.questions.filter((q) => {
    if (activeFilter === 'correct') return isQuestionFullyCorrect(q);
    if (activeFilter === 'incorrect') return !isQuestionFullyCorrect(q);
    return true;
  });

  // Score badge & rating
  const getScoreRating = (score: number) => {
    if (score >= 9.0) return { label: 'Xuất Sắc', color: 'text-emerald-700 bg-emerald-100 border-emerald-300' };
    if (score >= 8.0) return { label: 'Giỏi', color: 'text-indigo-700 bg-indigo-100 border-indigo-300' };
    if (score >= 6.5) return { label: 'Khá', color: 'text-blue-700 bg-blue-100 border-blue-300' };
    if (score >= 5.0) return { label: 'Trung Bình', color: 'text-amber-700 bg-amber-100 border-amber-300' };
    return { label: 'Cần Cố Gắng Thêm', color: 'text-rose-700 bg-rose-100 border-rose-300' };
  };

  const rating = getScoreRating(submission.score);

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-16">
      {/* Score Summary Card */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="text-center md:text-left space-y-2">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
              <span className={`px-3 py-1 rounded-full text-xs font-extrabold border ${rating.color}`}>
                Xếp loại: {rating.label}
              </span>
              <span className="text-xs text-slate-500 font-medium">
                Mã đề: {exam.code} • {submission.totalQuestions} câu hỏi
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {exam.title}
            </h1>
            <p className="text-xs text-slate-500">
              Nộp lúc: {new Date(submission.submittedAt).toLocaleTimeString('vi-VN')} ngày {new Date(submission.submittedAt).toLocaleDateString('vi-VN')}
            </p>
          </div>

          {/* Big Score Circle */}
          <div className="flex flex-col items-center justify-center p-5 bg-gradient-to-tr from-indigo-50 to-blue-50 border-2 border-indigo-200 rounded-3xl shrink-0 min-w-[160px] text-center shadow-inner">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
              Điểm Đạt Được
            </span>
            <div className="text-4xl sm:text-5xl font-extrabold text-indigo-600 mt-1 font-mono tracking-tight">
              {submission.score}
              <span className="text-lg text-slate-400 font-normal">/10</span>
            </div>
            <span className="text-[11px] text-slate-500 font-medium mt-1">
              Thời gian: {Math.floor(submission.timeSpentSeconds / 60)}p {submission.timeSpentSeconds % 60}s
            </span>
          </div>
        </div>

        {/* Section Points Breakdown (Part 1, Part 2, Part 3) */}
        <div className={`grid grid-cols-1 ${submission.analysis.part3Total > 0 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-3 pt-6 border-t border-slate-100 mt-6`}>
          {/* Part 1 */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
              <span>Phần I: Trắc nghiệm 4 lựa chọn</span>
              <span className="text-indigo-600 font-mono">
                {submission.analysis.part1Score} / {submission.analysis.part1Total}đ
              </span>
            </div>
            <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
              <div
                className="bg-indigo-600 h-full rounded-full"
                style={{
                  width: `${
                    submission.analysis.part1Total > 0
                      ? (submission.analysis.part1Score / submission.analysis.part1Total) * 100
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>

          {/* Part 2 */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
            <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
              <span>Phần II: Đúng / Sai 4 ý</span>
              <span className="text-indigo-600 font-mono">
                {submission.analysis.part2Score} / {submission.analysis.part2Total}đ
              </span>
            </div>
            <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
              <div
                className="bg-emerald-600 h-full rounded-full"
                style={{
                  width: `${
                    submission.analysis.part2Total > 0
                      ? (submission.analysis.part2Score / submission.analysis.part2Total) * 100
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>

          {/* Part 3 - Only if subject has Part 3 */}
          {submission.analysis.part3Total > 0 && (
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                <span>Phần III: Trả lời ngắn</span>
                <span className="text-indigo-600 font-mono">
                  {submission.analysis.part3Score} / {submission.analysis.part3Total}đ
                </span>
              </div>
              <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden">
                <div
                  className="bg-amber-600 h-full rounded-full"
                  style={{
                    width: `${
                      submission.analysis.part3Total > 0
                        ? (submission.analysis.part3Score / submission.analysis.part3Total) * 100
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Action buttons */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-6 border-t border-slate-100 mt-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBackToList}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors flex items-center gap-1.5"
            >
              <BookOpen className="w-4 h-4" />
              <span>{isStudent ? 'Tạo Đề Khác' : 'Kho Đề Thi'}</span>
            </button>
            {!isStudent && (
              <button
                type="button"
                onClick={() => setShowStatsModal(true)}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition-colors flex items-center gap-1.5"
                title="Xem thống kê tổng thể và phổ điểm của đề thi này"
              >
                <BarChart3 className="w-4 h-4 text-amber-600" />
                <span>Thống Kê Đề Này</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors flex items-center gap-1.5"
              title="In kết quả làm bài"
            >
              <Printer className="w-4 h-4" />
              <span>In Kết Quả</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onRetake}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white shadow-md shadow-indigo-500/20 transition-all hover:scale-[1.02]"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Làm Lại Đề Này</span>
          </button>
        </div>
      </div>

      {/* Topic Competency Breakdown */}
      {submission.analysis.topicBreakdown && Object.keys(submission.analysis.topicBreakdown).length > 0 && (
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wide flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-indigo-600" />
            Phân Tích Năng Lực Theo Từng Chuyên Đề Kiến Thức
          </h3>
          <div className="space-y-3">
            {Object.entries(submission.analysis.topicBreakdown).map(([topic, stat], idx) => {
              const pct = stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : 0;
              return (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between text-xs font-semibold text-slate-700">
                    <span className="line-clamp-1">{topic}</span>
                    <span className="shrink-0 font-mono">
                      {stat.correct}/{stat.total} câu ({pct}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        pct >= 80 ? 'bg-emerald-500' : pct >= 50 ? 'bg-blue-500' : 'bg-rose-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Detailed Review Section */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <h3 className="text-base font-bold text-slate-900">
            Xem Lại Chi Tiết Từng Câu Hỏi &amp; Lời Giải
          </h3>

          {/* Filter Pills */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl text-xs font-semibold">
            <button
              onClick={() => setActiveFilter('all')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                activeFilter === 'all' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              Tất cả ({exam.questions.length})
            </button>
            <button
              onClick={() => setActiveFilter('incorrect')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                activeFilter === 'incorrect' ? 'bg-white text-rose-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              Câu chưa đúng ({exam.questions.filter((q) => !isQuestionFullyCorrect(q)).length})
            </button>
            <button
              onClick={() => setActiveFilter('correct')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                activeFilter === 'correct' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              Câu đúng ({exam.questions.filter((q) => isQuestionFullyCorrect(q)).length})
            </button>
          </div>
        </div>

        {/* Question cards review */}
        <div className="space-y-5">
          {filteredQuestions.map((q, idx) => {
            const originalIndex = exam.questions.findIndex((item) => item.id === q.id);
            const isCorrect = isQuestionFullyCorrect(q);
            const userAns = submission.answers[q.id];
            const diff = DIFFICULTY_LABELS[q.difficulty] || DIFFICULTY_LABELS.thong_hieu;

            return (
              <div
                key={q.id || idx}
                className={`p-6 rounded-3xl border-2 transition-all bg-white space-y-4 ${
                  isCorrect ? 'border-emerald-200' : 'border-rose-200'
                }`}
              >
                {/* Header */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-7 h-7 rounded-xl font-extrabold text-xs flex items-center justify-center text-white ${
                        isCorrect ? 'bg-emerald-600' : 'bg-rose-600'
                      }`}
                    >
                      {originalIndex + 1}
                    </span>
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full flex items-center gap-1 ${
                        isCorrect
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-rose-50 text-rose-800 border border-rose-200'
                      }`}
                    >
                      {isCorrect ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Chính xác</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3.5 h-3.5 text-rose-600" />
                          <span>Chưa chính xác</span>
                        </>
                      )}
                    </span>
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${diff.color}`}>
                      {diff.label}
                    </span>
                  </div>

                  <span className="text-xs text-slate-500 font-medium">{q.topic}</span>
                </div>

                {/* Content */}
                <div className="text-sm sm:text-base font-medium text-slate-900">
                  <MathRenderer content={q.content} />
                </div>

                {/* Multiple choice review */}
                {q.type === 'multiple_choice' && q.options && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {q.options.map((opt, oIdx) => {
                      const isUserChoice = userAns === oIdx;
                      const isCorrectChoice = q.correctAnswer === oIdx;

                      let style = 'bg-slate-50 border-slate-200 text-slate-700';
                      if (isCorrectChoice) {
                        style = 'bg-emerald-50 border-emerald-400 text-emerald-950 font-semibold ring-1 ring-emerald-400';
                      } else if (isUserChoice && !isCorrectChoice) {
                        style = 'bg-rose-50 border-rose-300 text-rose-950 line-through';
                      }

                      return (
                        <div
                          key={oIdx}
                          className={`p-3 rounded-xl border text-xs sm:text-sm font-medium flex items-start gap-2.5 ${style}`}
                        >
                          <span
                            className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                              isCorrectChoice
                                ? 'bg-emerald-600 text-white'
                                : isUserChoice
                                ? 'bg-rose-600 text-white'
                                : 'bg-white border border-slate-300 text-slate-600'
                            }`}
                          >
                            {String.fromCharCode(65 + oIdx)}
                          </span>
                          <div className="flex-1">
                            <MathRenderer content={opt} inline />
                            {isCorrectChoice && (
                              <span className="ml-2 text-[10px] text-emerald-700 font-bold">
                                ✓ (Đáp án đúng)
                              </span>
                            )}
                            {isUserChoice && !isCorrectChoice && (
                              <span className="ml-2 text-[10px] text-rose-600 font-bold">
                                ✗ (Bạn đã chọn)
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* True/False review */}
                {q.type === 'true_false' && q.subQuestions && (
                  <div className="space-y-1.5 pt-1">
                    {q.subQuestions.map((sq, sqIdx) => {
                      const userTF = (userAns as Record<string, boolean>) || {};
                      const userChoice = userTF[sq.id];
                      const isSubCorrect = userChoice === sq.isCorrect;

                      return (
                        <div
                          key={sqIdx}
                          className={`p-2.5 rounded-xl border flex items-center justify-between text-xs sm:text-sm ${
                            isSubCorrect
                              ? 'bg-emerald-50/50 border-emerald-200'
                              : 'bg-rose-50/50 border-rose-200'
                          }`}
                        >
                          <div className="flex items-start gap-2 pr-2">
                            <span className="font-bold text-indigo-700 uppercase">{sq.label})</span>
                            <MathRenderer content={sq.content} inline />
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="text-[11px] text-slate-500">
                              Bạn chọn:{' '}
                              <strong>
                                {userChoice === true ? 'ĐÚNG' : userChoice === false ? 'SAI' : 'Chưa chọn'}
                              </strong>
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded font-bold text-xs ${
                                sq.isCorrect ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              ĐÁP ÁN: {sq.isCorrect ? 'ĐÚNG' : 'SAI'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Short answer review */}
                {q.type === 'short_answer' && (
                  <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs sm:text-sm flex flex-wrap items-center gap-3">
                    <div>
                      <span className="text-slate-500">Bạn đã điền: </span>
                      <strong className={`font-mono text-sm ${isCorrect ? 'text-emerald-700' : 'text-rose-700'}`}>
                        {userAns || '(Trống)'}
                      </strong>
                    </div>
                    <span className="text-slate-300">|</span>
                    <div>
                      <span className="text-slate-500">Đáp án chuẩn: </span>
                      <strong className="font-mono text-sm text-indigo-700">
                        {String(q.correctAnswer)}
                      </strong>
                    </div>
                  </div>
                )}

                {/* Official Explanation */}
                {(q.explanation || (q.type === 'true_false' && q.subQuestions && q.subQuestions.length > 0)) && (
                  <div className="p-3.5 bg-slate-50/80 rounded-2xl border border-slate-200 text-xs sm:text-sm text-slate-700 space-y-1.5">
                    <span className="font-bold text-slate-900">Hướng dẫn giải chi tiết:</span>
                    {q.explanation && (
                      <div className="mt-1 leading-relaxed">
                        <MathRenderer content={q.explanation} />
                      </div>
                    )}
                    {q.type === 'true_false' && q.subQuestions && q.subQuestions.length > 0 && (
                      <TrueFalseExplanationList subQuestions={q.subQuestions} />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Modal Thống Kê Tổng Thể Cho Đề Này */}
      {showStatsModal && (
        <ExamStatisticsModal
          exam={exam}
          submissions={submissions.length > 0 ? submissions : [submission]}
          isOpen={showStatsModal}
          onClose={() => setShowStatsModal(false)}
          onTakeExam={onRetake}
        />
      )}
    </div>
  );
};
