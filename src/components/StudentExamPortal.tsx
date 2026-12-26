import React, { useState, useEffect } from 'react';
import {
  GraduationCap,
  User as UserIcon,
  School,
  Hash,
  Play,
  Clock,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  ArrowLeft,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Exam, ExamSubmission } from '../types/exam';
import { SUBJECTS } from '../data/subjects';
import { storageService } from '../services/storage';
import { ExamTaker } from './ExamTaker';
import { ExamResultView } from './ExamResultView';

interface StudentExamPortalProps {
  examIdOrCode?: string;
  initialExam?: Exam | null;
  onExitPortal: () => void;
  onSubmissionRecorded?: (submission: ExamSubmission) => void;
}

export const StudentExamPortal: React.FC<StudentExamPortalProps> = ({
  examIdOrCode,
  initialExam = null,
  onExitPortal,
  onSubmissionRecorded,
}) => {
  const [exam, setExam] = useState<Exam | null>(initialExam);
  const [loading, setLoading] = useState<boolean>(!initialExam && Boolean(examIdOrCode));
  const [loadError, setLoadError] = useState<string | null>(null);

  // Student identity inputs
  const [studentName, setStudentName] = useState<string>('');
  const [studentClass, setStudentClass] = useState<string>('');
  const [studentCode, setStudentCode] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);

  // Stages: 'register' -> 'taking' -> 'result'
  const [stage, setStage] = useState<'register' | 'taking' | 'result'>('register');
  const [completedSubmission, setCompletedSubmission] = useState<ExamSubmission | null>(null);
  const [savingResult, setSavingResult] = useState<boolean>(false);

  useEffect(() => {
    if (initialExam) {
      setExam(initialExam);
      setLoading(false);
      return;
    }
    if (!examIdOrCode) return;

    let cancelled = false;
    setLoading(true);
    setLoadError(null);

    storageService
      .fetchSharedExamById(examIdOrCode)
      .then((found) => {
        if (cancelled) return;
        if (found) {
          setExam(found);
        } else {
          setLoadError(
            `Không tìm thấy đề thi với mã "${examIdOrCode}". Vui lòng kiểm tra lại đường link hoặc hỏi giáo viên mã đề chính xác.`
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError('Lỗi kết nối khi tải đề thi. Vui lòng thử lại.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [examIdOrCode, initialExam]);

  const handleStartExam = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!studentName.trim()) {
      setFormError('Vui lòng nhập đầy đủ Họ và tên học sinh trước khi vào làm bài.');
      return;
    }
    if (!studentClass.trim()) {
      setFormError('Vui lòng nhập tên Lớp (ví dụ: 12A1).');
      return;
    }

    setStage('taking');
  };

  const handleFinishStudentExam = async (rawSubmission: ExamSubmission) => {
    const enrichedSubmission: ExamSubmission = {
      ...rawSubmission,
      studentName: studentName.trim(),
      studentClass: studentClass.trim().toUpperCase(),
      studentCode: studentCode.trim() || undefined,
      authorId: exam?.authorId || 'system',
      examCode: exam?.code,
    };

    setSavingResult(true);
    try {
      storageService.saveSubmission(enrichedSubmission);
      await storageService.publishSharedSubmission(enrichedSubmission);
      onSubmissionRecorded?.(enrichedSubmission);
    } finally {
      setSavingResult(false);
      setCompletedSubmission(enrichedSubmission);
      setStage('result');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center justify-center p-6">
        <div className="w-12 h-12 rounded-2xl bg-indigo-600 flex items-center justify-center animate-pulse mb-4">
          <GraduationCap className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-extrabold">Đang tải đề thi từ phòng khảo thí...</h2>
        <p className="text-xs text-indigo-200 mt-1">Vui lòng đợi trong giây lát</p>
      </div>
    );
  }

  if (loadError || !exam) {
    return (
      <div className="min-h-screen bg-slate-900 text-white flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full bg-white text-slate-900 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-4 text-center">
          <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-extrabold text-slate-900">Không Tìm Thấy Phòng Thi</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            {loadError || 'Đề thi không tồn tại hoặc đã bị đóng.'}
          </p>
          <button
            type="button"
            onClick={onExitPortal}
            className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quay Lại Màn Hình Chính</span>
          </button>
        </div>
      </div>
    );
  }

  const subMeta = SUBJECTS.find((s) => s.id === exam.subjectId) || SUBJECTS[0];
  const mcCount = exam.questions.filter((q) => q.type === 'multiple_choice').length;
  const tfCount = exam.questions.filter((q) => q.type === 'true_false').length;
  const saCount = exam.questions.filter((q) => q.type === 'short_answer').length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      {/* Top Student Header */}
      <header className="bg-slate-950 text-white border-b border-indigo-900/60 px-4 sm:px-8 py-3.5 sticky top-0 z-40">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-500 to-blue-500 flex items-center justify-center text-white shadow-md">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm sm:text-base tracking-tight text-white">
                  CỔNG HỌC SINH LÀM BÀI THI TRỰC TUYẾN
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/20 text-indigo-200 border border-indigo-400/30 hidden sm:inline-block">
                  Quản trị: Mai Thanh Vũ
                </span>
              </div>
              <p className="text-[11px] text-indigo-200/80 line-clamp-1">
                {subMeta.name} • Mã đề: {exam.code}
                {studentName ? ` • Thí sinh: ${studentName} (${studentClass})` : ''}
              </p>
            </div>
          </div>

          {stage !== 'taking' && (
            <button
              type="button"
              onClick={onExitPortal}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Thoát phòng thi</span>
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6">
        {stage === 'register' && (
          <div className="max-w-xl mx-auto my-4 sm:my-8 bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden">
            {/* Exam Summary Header */}
            <div className="p-6 sm:p-7 bg-gradient-to-r from-indigo-900 via-indigo-800 to-slate-900 text-white space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="px-2.5 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[11px] font-bold flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Môn thi: {subMeta.name}</span>
                </span>
                <span className="px-2.5 py-1 rounded-full bg-white/15 text-white font-mono text-xs font-bold">
                  Mã đề: {exam.code}
                </span>
              </div>

              <h1 className="text-lg sm:text-xl font-extrabold leading-snug">{exam.title}</h1>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-white/15 text-xs">
                <div className="bg-white/10 rounded-xl p-2.5 text-center">
                  <span className="text-[10px] text-indigo-200 block">Thời gian</span>
                  <strong className="text-sm font-extrabold text-white">
                    {exam.durationMinutes} phút
                  </strong>
                </div>
                <div className="bg-white/10 rounded-xl p-2.5 text-center">
                  <span className="text-[10px] text-indigo-200 block">Tổng số câu</span>
                  <strong className="text-sm font-extrabold text-white">
                    {exam.totalQuestions} câu
                  </strong>
                </div>
                <div className="bg-white/10 rounded-xl p-2.5 text-center">
                  <span className="text-[10px] text-indigo-200 block">Thang điểm</span>
                  <strong className="text-sm font-extrabold text-emerald-300">10,0 điểm</strong>
                </div>
              </div>
            </div>

            {/* Student Registration Form */}
            <form onSubmit={handleStartExam} className="p-6 sm:p-7 space-y-5">
              <div className="space-y-1">
                <h2 className="text-base font-extrabold text-slate-900">
                  Thông Tin Học Sinh Dự Thi
                </h2>
                <p className="text-xs text-slate-500">
                  Điền chính xác thông tin để hệ thống ghi nhận điểm vào bảng thống kê của giáo viên.
                </p>
              </div>

              {formError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{formError}</span>
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Họ và tên học sinh <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={studentName}
                      onChange={(e) => setStudentName(e.target.value)}
                      placeholder="Ví dụ: Nguyễn Minh Khôi"
                      className="w-full pl-10 pr-3 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-semibold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Lớp <span className="text-rose-500">*</span>
                    </label>
                    <div className="relative">
                      <School className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={studentClass}
                        onChange={(e) => setStudentClass(e.target.value)}
                        placeholder="Ví dụ: 12A1"
                        className="w-full pl-10 pr-3 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 font-semibold uppercase"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Số báo danh / Mã HS (nếu có)
                    </label>
                    <div className="relative">
                      <Hash className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={studentCode}
                        onChange={(e) => setStudentCode(e.target.value)}
                        placeholder="Ví dụ: SBD 015"
                        className="w-full pl-10 pr-3 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Exam Structure Breakdown Notice */}
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
                <div className="font-bold text-slate-800 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Cấu trúc đề thi:</span>
                </div>
                <p>
                  • Phần I (Trắc nghiệm 4 lựa chọn): <strong>{mcCount} câu</strong>
                  {tfCount > 0 && (
                    <>
                      {' '}
                      • Phần II (Đúng/Sai): <strong>{tfCount} câu</strong>
                    </>
                  )}
                  {saCount > 0 && (
                    <>
                      {' '}
                      • Phần III (Trả lời ngắn): <strong>{saCount} câu</strong>
                    </>
                  )}
                </p>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white font-extrabold text-sm shadow-lg shadow-indigo-200 flex items-center justify-center gap-2 transition-all hover:scale-[1.01]"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>BẮT ĐẦU LÀM BÀI THI</span>
              </button>
            </form>
          </div>
        )}

        {stage === 'taking' && (
          <ExamTaker
            exam={exam}
            onFinishExam={handleFinishStudentExam}
            onExit={() => setStage('register')}
          />
        )}

        {stage === 'result' && completedSubmission && (
          <div className="space-y-6">
            {/* Student Result Recorded Banner */}
            <div className="max-w-5xl mx-auto p-4 sm:p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-emerald-950">
                    Đã Nộp Bài &amp; Lưu Kết Quả Thành Công!
                  </h3>
                  <p className="text-xs text-emerald-800">
                    Học sinh: <strong>{completedSubmission.studentName}</strong> • Lớp:{' '}
                    <strong>{completedSubmission.studentClass}</strong>
                    {completedSubmission.studentCode
                      ? ` • SBD: ${completedSubmission.studentCode}`
                      : ''}{' '}
                    — Điểm số đã được gửi về bảng thống kê của giáo viên.
                  </p>
                </div>
              </div>

              <span className="px-3 py-1 rounded-full bg-white border border-emerald-300 text-emerald-800 text-xs font-bold shrink-0">
                {savingResult ? 'Đang đồng bộ...' : 'Đã lưu vào Thống kê'}
              </span>
            </div>

            <ExamResultView
              exam={exam}
              submission={completedSubmission}
              submissions={[completedSubmission]}
              onRetake={() => setStage('taking')}
              onBackToList={onExitPortal}
            />
          </div>
        )}
      </main>
    </div>
  );
};
