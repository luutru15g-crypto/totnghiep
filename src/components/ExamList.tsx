import React, { useState } from 'react';
import {
  BookOpen,
  Sparkles,
  Layers,
  Clock,
  CheckCircle2,
  Play,
  Printer,
  Trash2,
  Search,
  Filter,
  Award,
  Plus,
  BarChart3,
  TrendingUp,
  QrCode,
  Share2,
  Pencil,
  X,
  Calendar,
  FileUp,
} from 'lucide-react';
import { Exam, SubjectId, ExamSubmission } from '../types/exam';
import { User } from '../types/auth';
import { SUBJECTS } from '../data/subjects';
import { ExamExportButtons } from './ExamExportButtons';
import { ExamStatisticsModal } from './ExamStatisticsModal';
import { ShareExamModal } from './ShareExamModal';
import { SampleExamUploadModal } from './SampleExamUploadModal';
import { formatExamCreatedAt } from '../utils/dateFormatter';

interface ExamListProps {
  exams: Exam[];
  submissions?: ExamSubmission[];
  currentUser?: User | null;
  onSelectExamToTake: (exam: Exam) => void;
  onOpenStudentPortal?: (exam: Exam) => void;
  onNavigateToAI: () => void;
  onDeleteExam: (id: string) => void;
  onRenameExam?: (id: string, newTitle: string) => void;
  onUploadSampleExam?: (exam: Exam) => void;
  onViewSubmission?: (sub: ExamSubmission, exam: Exam) => void;
}

export const ExamList: React.FC<ExamListProps> = ({
  exams,
  submissions = [],
  currentUser,
  onSelectExamToTake,
  onOpenStudentPortal,
  onNavigateToAI,
  onDeleteExam,
  onRenameExam,
  onUploadSampleExam,
  onViewSubmission,
}) => {
  const [selectedSubject, setSelectedSubject] = useState<SubjectId | 'all'>('all');
  const [selectedSource, setSelectedSource] = useState<'all' | 'mine' | 'system' | 'sample' | 'teachers'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedExamForStats, setSelectedExamForStats] = useState<Exam | null>(null);
  const [selectedExamForShare, setSelectedExamForShare] = useState<Exam | null>(null);
  const [examPendingDelete, setExamPendingDelete] = useState<Exam | null>(null);
  const [examPendingRename, setExamPendingRename] = useState<Exam | null>(null);
  const [renameTitleInput, setRenameTitleInput] = useState<string>('');
  const [renameError, setRenameError] = useState<string | null>(null);
  const [isUploadSampleModalOpen, setIsUploadSampleModalOpen] = useState<boolean>(false);
  const [uploadSuccessNotice, setUploadSuccessNotice] = useState<string | null>(null);

  const isAdmin = currentUser?.role === 'admin';

  const filteredExams = exams.filter((e) => {
    if (selectedSubject !== 'all' && e.subjectId !== selectedSubject) return false;
    
    // Author filter
    if (selectedSource === 'mine') {
      if (e.authorId !== currentUser?.id) return false;
    } else if (selectedSource === 'system') {
      if (!e.isPublic && e.authorId !== 'system' && e.createdBy !== 'system') return false;
    } else if (selectedSource === 'sample') {
      if (e.createdBy !== 'sample') return false;
    } else if (selectedSource === 'teachers') {
      if (e.authorId === 'system' || e.isPublic) return false;
    }

    if (searchQuery.trim()) {
      const qLower = searchQuery.toLowerCase();
      if (!e.title.toLowerCase().includes(qLower) && !e.code.toLowerCase().includes(qLower)) {
        return false;
      }
    }
    return true;
  });

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-12">
      {/* Hero Action Header */}
      <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-blue-950 rounded-3xl p-6 sm:p-10 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 max-w-3xl space-y-3">
          <span className="text-[11px] font-extrabold uppercase tracking-wider px-3 py-1 rounded-full bg-indigo-500/30 text-amber-300 border border-indigo-400/30 inline-block">
            ÔN TỐT NGHIỆP - THPT TỊNH BIÊN
          </span>
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
            Kho Đề Thi Chuẩn Định Dạng Bộ GD&amp;ĐT
          </h1>
          <p className="text-sm sm:text-base text-indigo-100 leading-relaxed max-w-2xl">
            Luyện tập đề thi bấm giờ thực tế với công thức tính điểm chuẩn xác của kỳ thi tốt nghiệp THPT mới (Phần I trắc nghiệm, Phần II đúng/sai 4 ý, Phần III trả lời ngắn).
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-3">
            <button
              onClick={onNavigateToAI}
              className="flex items-center gap-2 px-5 py-3 rounded-2xl font-bold text-sm bg-gradient-to-r from-indigo-500 to-blue-600 hover:from-indigo-600 hover:to-blue-700 text-white shadow-lg shadow-indigo-500/25 transition-all hover:scale-[1.02]"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              <span>1/ Tạo Đề AI Thông Minh</span>
            </button>

            {onUploadSampleExam && (
              <button
                type="button"
                onClick={() => setIsUploadSampleModalOpen(true)}
                className="flex items-center gap-2 px-5 py-3 rounded-2xl font-bold text-sm bg-teal-600 hover:bg-teal-700 text-white shadow-lg shadow-teal-500/25 border border-teal-400/30 transition-all hover:scale-[1.02]"
              >
                <FileUp className="w-4 h-4 text-teal-100" />
                <span>2/ Tải Đề Mẫu (.docx / .pdf)</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {uploadSuccessNotice && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm font-semibold flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{uploadSuccessNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => setUploadSuccessNotice(null)}
            className="p-1 rounded-lg text-emerald-600 hover:bg-emerald-100"
            aria-label="Đóng thông báo"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 w-full md:w-auto flex-1">
          {/* Filter Subject */}
          <div>
            <select
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value as any)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            >
              <option value="all">Tất cả môn học</option>
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          {/* Filter Source */}
          <div>
            <select
              value={selectedSource}
              onChange={(e) => setSelectedSource(e.target.value as any)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            >
              <option value="all">Tất cả nguồn đề</option>
              <option value="mine">Đề của tôi</option>
              <option value="sample">Đề mẫu tải lên (.docx / .pdf)</option>
              <option value="system">Đề chuẩn Bộ GD&ĐT</option>
              {isAdmin && <option value="teachers">Đề giáo viên khác tạo</option>}
            </select>
          </div>

          {/* Search */}
          <div className="relative">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo tên hoặc mã đề..."
              className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          </div>
        </div>

        <div className="text-xs text-slate-500 font-medium shrink-0">
          Có <strong>{filteredExams.length}</strong> đề thi
        </div>
      </div>

      {/* Grid of Exams */}
      {filteredExams.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-dashed border-slate-300 space-y-3">
          <BookOpen className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-700">Chưa có đề thi nào phù hợp</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Hãy bắt đầu bằng cách tạo đề bằng AI hoặc thiết lập ma trận từ ngân hàng câu hỏi.
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-2">
            <button
              onClick={onNavigateToAI}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              Tạo Đề AI Ngay
            </button>
            {onUploadSampleExam && (
              <button
                type="button"
                onClick={() => setIsUploadSampleModalOpen(true)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white flex items-center gap-1.5"
              >
                <FileUp className="w-3.5 h-3.5" />
                <span>Tải Đề Mẫu (.docx / .pdf)</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredExams.map((exam) => {
            const sub = SUBJECTS.find((s) => s.id === exam.subjectId) || SUBJECTS[0];

            return (
              <div
                key={exam.id}
                className="bg-white rounded-3xl p-6 border border-slate-200 hover:border-slate-300 hover:shadow-lg transition-all flex flex-col justify-between group space-y-4"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/60">
                      {sub.name}
                    </span>

                    {/* Source & Author Badges */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {exam.isPublic || exam.authorId === 'system' ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                          Bộ GD&ĐT
                        </span>
                      ) : exam.authorId === currentUser?.id ? (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                          Đề của tôi
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200">
                          {exam.authorName ? `GV: ${exam.authorName.split(' (')[0]}` : 'Giáo viên'}
                        </span>
                      )}

                      {exam.createdBy === 'ai' && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-900 flex items-center gap-0.5">
                          <Sparkles className="w-2.5 h-2.5 text-amber-600" />
                          <span>AI</span>
                        </span>
                      )}
                      {exam.createdBy === 'bank' && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-900 flex items-center gap-0.5">
                          <Layers className="w-2.5 h-2.5 text-emerald-600" />
                          <span>Bank</span>
                        </span>
                      )}
                      {exam.createdBy === 'sample' && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-teal-100 text-teal-900 flex items-center gap-0.5">
                          <FileUp className="w-2.5 h-2.5 text-teal-700" />
                          <span>Đề mẫu</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <span className="text-[11px] font-mono font-bold text-slate-500">
                      Mã đề: {exam.code}
                    </span>
                    <h3 className="text-base font-bold text-slate-900 line-clamp-2 mt-0.5 group-hover:text-indigo-600 transition-colors">
                      {exam.title}
                    </h3>
                  </div>

                  <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">
                    {exam.description || 'Đề thi theo chuẩn cấu trúc mới của Bộ GD&ĐT.'}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-semibold text-slate-600 pt-1">
                    <div className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>{exam.durationMinutes} phút</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-slate-400" />
                      <span>{exam.totalQuestions} câu hỏi</span>
                    </div>
                    {exam.createdAt && (
                      <div className="flex items-center gap-1 text-[11px] font-medium text-slate-500 w-full">
                        <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>Tạo lúc: {formatExamCreatedAt(exam.createdAt)}</span>
                      </div>
                    )}
                  </div>

                  {/* Mini Statistics Badge */}
                  {(() => {
                    const examSubs = submissions.filter(
                      (s) => s.examId === exam.id || s.examTitle === exam.title
                    );
                    const subCount = examSubs.length;
                    const avgScore =
                      subCount > 0
                        ? (examSubs.reduce((a, b) => a + b.score, 0) / subCount).toFixed(1)
                        : null;

                    return subCount > 0 ? (
                      <div className="flex items-center justify-between text-[11px] font-semibold text-indigo-700 bg-indigo-50/70 px-2.5 py-1.5 rounded-xl border border-indigo-100">
                        <span className="flex items-center gap-1.5">
                          <BarChart3 className="w-3.5 h-3.5 text-indigo-600" />
                          <span>{subCount} lượt thi</span>
                        </span>
                        <span className="font-bold font-mono">ĐTB: {avgScore} / 10</span>
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-400 italic px-1 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
                        <span>Chưa có lượt làm bài</span>
                      </div>
                    );
                  })()}
                </div>

                {/* Footer Buttons */}
                <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSelectExamToTake(exam)}
                    className="flex-1 min-w-[80px] flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl font-bold text-xs bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Làm Bài</span>
                  </button>

                  {/* Nút Giao Bài Cho Học Sinh (Link / Mã QR) */}
                  <button
                    type="button"
                    onClick={() => setSelectedExamForShare(exam)}
                    className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl font-bold text-xs bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition-colors"
                    title="Gửi bài thi cho học sinh bằng đường dẫn (Link) hoặc Mã QR"
                  >
                    <QrCode className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Giao Bài / QR</span>
                  </button>

                  {/* Nút Thống Kê Kết Quả Của Đề Thi */}
                  <button
                    type="button"
                    onClick={() => setSelectedExamForStats(exam)}
                    className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl font-bold text-xs bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition-colors"
                    title="Xem thống kê kết quả, phổ điểm và câu hỏi hay sai của đề này"
                  >
                    <BarChart3 className="w-3.5 h-3.5 text-amber-600" />
                    <span>Thống Kê</span>
                  </button>

                  {/* Quick Export to Word / PDF */}
                  <ExamExportButtons
                    exam={exam}
                    subjectName={sub.name}
                    variant="compact"
                  />

                  {/* Rename & Delete buttons: Only Admin or Owner */}
                  {(isAdmin || (exam.authorId && exam.authorId === currentUser?.id)) && (
                    <>
                      {onRenameExam && (
                        <button
                          type="button"
                          onClick={() => {
                            setExamPendingRename(exam);
                            setRenameTitleInput(exam.title);
                            setRenameError(null);
                          }}
                          className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-colors"
                          title="Đặt / đổi tên đề thi"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setExamPendingDelete(exam)}
                        className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
                        title="Xóa đề thi"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Thống Kê Kết Quả Chi Tiết Cho Đề Thi Được Chọn */}
      {selectedExamForStats && (
        <ExamStatisticsModal
          exam={selectedExamForStats}
          submissions={submissions}
          isOpen={Boolean(selectedExamForStats)}
          onClose={() => setSelectedExamForStats(null)}
          onTakeExam={onSelectExamToTake}
          onViewSubmission={onViewSubmission}
          onOpenShareModal={(ex) => {
            setSelectedExamForStats(null);
            setSelectedExamForShare(ex);
          }}
        />
      )}

      {/* Modal Giao Bài Thi Cho Học Sinh (Link / Mã QR) */}
      {selectedExamForShare && (
        <ShareExamModal
          exam={selectedExamForShare}
          isOpen={Boolean(selectedExamForShare)}
          onClose={() => setSelectedExamForShare(null)}
          onOpenStudentPortalPreview={(ex) => {
            setSelectedExamForShare(null);
            if (onOpenStudentPortal) {
              onOpenStudentPortal(ex);
            } else {
              onSelectExamToTake(ex);
            }
          }}
        />
      )}
      {/* Modal Xác Nhận Xóa Đề Thi */}
      {examPendingDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 border border-slate-200 shadow-2xl space-y-5 text-center">
            <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <Trash2 className="w-7 h-7" />
            </div>

            <div>
              <h3 className="text-lg font-bold text-slate-900">Xác Nhận Xóa Đề Thi</h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                Bạn có chắc chắn muốn xóa đề thi{' '}
                <strong className="text-slate-800">"{examPendingDelete.title}"</strong>? Hành động này không thể hoàn tác.
              </p>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setExamPendingDelete(null)}
                className="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
              >
                Hủy Bỏ
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteExam(examPendingDelete.id);
                  setExamPendingDelete(null);
                }}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-md transition-colors"
              >
                Xóa Đề Thi
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Modal Đặt / Đổi Tên Đề Thi */}
      {examPendingRename && onRenameExam && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 border border-slate-200 shadow-2xl space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
                  <Pencil className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Đặt / Đổi Tên Đề Thi</h3>
                  <p className="text-[11px] text-slate-500">
                    Mã đề: <strong className="font-mono text-slate-700">{examPendingRename.code}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setExamPendingRename(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                aria-label="Đóng"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const trimmed = renameTitleInput.trim();
                if (!trimmed) {
                  setRenameError('Vui lòng nhập tên đề thi không để trống.');
                  return;
                }
                onRenameExam(examPendingRename.id, trimmed);
                setExamPendingRename(null);
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Tên đề thi mới
                </label>
                <input
                  type="text"
                  value={renameTitleInput}
                  onChange={(e) => {
                    setRenameTitleInput(e.target.value);
                    if (renameError) setRenameError(null);
                  }}
                  placeholder="VD: Đề kiểm tra học kì I – Tin học 12 (Mã 501)"
                  autoFocus
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
                {renameError && (
                  <p className="mt-1.5 text-xs font-semibold text-rose-600">{renameError}</p>
                )}
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setExamPendingRename(null)}
                  className="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md transition-colors"
                >
                  Lưu Tên Đề Thi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Tải Đề Mẫu Lên Bằng File .docx / .pdf */}
      {onUploadSampleExam && (
        <SampleExamUploadModal
          isOpen={isUploadSampleModalOpen}
          onClose={() => setIsUploadSampleModalOpen(false)}
          currentUser={currentUser}
          onExamUploaded={(exam) => {
            onUploadSampleExam(exam);
            setUploadSuccessNotice(
              `Đã lưu đề mẫu "${exam.title}" (${exam.totalQuestions} câu hỏi) vào Kho Đề Thi.`
            );
          }}
        />
      )}
    </div>
  );
};
