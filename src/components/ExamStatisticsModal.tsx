import React, { useMemo, useState, useEffect } from 'react';
import {
  BarChart3,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Award,
  Play,
  X,
  ChevronRight,
  Download,
  RefreshCw,
  Share2,
  Users,
  Filter,
  Layers,
} from 'lucide-react';
import { Exam, ExamSubmission } from '../types/exam';
import { SUBJECTS, DIFFICULTY_LABELS } from '../data/subjects';
import { MathRenderer } from './MathRenderer';
import { ExamExportButtons } from './ExamExportButtons';
import { storageService } from '../services/storage';

interface ExamStatisticsModalProps {
  exam: Exam;
  submissions: ExamSubmission[];
  isOpen: boolean;
  onClose: () => void;
  onTakeExam: (exam: Exam) => void;
  onViewSubmission?: (sub: ExamSubmission, exam: Exam) => void;
  onOpenShareModal?: (exam: Exam) => void;
}

export const ExamStatisticsModal: React.FC<ExamStatisticsModalProps> = ({
  exam,
  submissions,
  isOpen,
  onClose,
  onTakeExam,
  onViewSubmission,
  onOpenShareModal,
}) => {
  const [liveSubmissions, setLiveSubmissions] = useState<ExamSubmission[]>(submissions);
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [refreshing, setRefreshing] = useState<boolean>(false);

  useEffect(() => {
    setLiveSubmissions(submissions);
  }, [submissions]);

  useEffect(() => {
    if (isOpen) {
      handleRefreshFromServer();
    }
  }, [isOpen, exam.id]);

  const handleRefreshFromServer = async () => {
    setRefreshing(true);
    try {
      const synced = await storageService.syncSubmissionsFromServer();
      setLiveSubmissions(synced);
    } finally {
      setRefreshing(false);
    }
  };

  const subMeta = SUBJECTS.find((s) => s.id === exam.subjectId) || SUBJECTS[0];

  // All submissions belonging to this exam
  const allExamSubmissions = useMemo(() => {
    return liveSubmissions.filter(
      (s) => s.examId === exam.id || s.examTitle === exam.title
    );
  }, [liveSubmissions, exam]);

  // Distinct classes for filtering
  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    allExamSubmissions.forEach((s) => {
      if (s.studentClass && s.studentClass.trim()) {
        set.add(s.studentClass.trim().toUpperCase());
      }
    });
    return Array.from(set).sort();
  }, [allExamSubmissions]);

  // Filtered submissions by selected class
  const examSubmissions = useMemo(() => {
    if (selectedClass === 'all') return allExamSubmissions;
    return allExamSubmissions.filter(
      (s) => (s.studentClass || '').trim().toUpperCase() === selectedClass
    );
  }, [allExamSubmissions, selectedClass]);

  // Key performance statistics
  const stats = useMemo(() => {
    const total = examSubmissions.length;
    if (total === 0) {
      return {
        total: 0,
        avgScore: 0,
        maxScore: 0,
        minScore: 0,
        avgTimeSec: 0,
        passRate: 0,
        goodRate: 0,
        part1Avg: 0,
        part2Avg: 0,
        part3Avg: 0,
        scoreDistribution: {
          under5: 0,
          from5to65: 0,
          from65to8: 0,
          from8to9: 0,
          from9to10: 0,
        },
        difficultyAccuracy: [] as {
          key: string;
          label: string;
          correct: number;
          total: number;
          rate: number;
        }[],
        questionErrorRates: [] as {
          questionId: string;
          questionNumber: number;
          topic: string;
          content: string;
          errorCount: number;
          errorRate: number;
        }[],
      };
    }

    const scores = examSubmissions.map((s) => s.score);
    const avgScore = Number((scores.reduce((a, b) => a + b, 0) / total).toFixed(2));
    const maxScore = Number(Math.max(...scores).toFixed(2));
    const minScore = Number(Math.min(...scores).toFixed(2));

    const totalTime = examSubmissions.reduce((a, s) => a + (s.timeSpentSeconds || 0), 0);
    const avgTimeSec = Math.round(totalTime / total);

    const passCount = scores.filter((s) => s >= 5.0).length;
    const goodCount = scores.filter((s) => s >= 8.0).length;
    const passRate = Math.round((passCount / total) * 100);
    const goodRate = Math.round((goodCount / total) * 100);

    const part1Avg = Number(
      (
        examSubmissions.reduce((a, s) => a + (s.analysis?.part1Score || 0), 0) / total
      ).toFixed(2)
    );
    const part2Avg = Number(
      (
        examSubmissions.reduce((a, s) => a + (s.analysis?.part2Score || 0), 0) / total
      ).toFixed(2)
    );
    const part3Avg = Number(
      (
        examSubmissions.reduce((a, s) => a + (s.analysis?.part3Score || 0), 0) / total
      ).toFixed(2)
    );

    const dist = {
      under5: scores.filter((s) => s < 5.0).length,
      from5to65: scores.filter((s) => s >= 5.0 && s < 6.5).length,
      from65to8: scores.filter((s) => s >= 6.5 && s < 8.0).length,
      from8to9: scores.filter((s) => s >= 8.0 && s < 9.0).length,
      from9to10: scores.filter((s) => s >= 9.0).length,
    };

    // Question error & difficulty accuracy analysis
    const questionErrorMap: Record<string, number> = {};
    const diffTotals: Record<string, { correct: number; total: number }> = {
      nhan_biet: { correct: 0, total: 0 },
      thong_hieu: { correct: 0, total: 0 },
      van_dung: { correct: 0, total: 0 },
      van_dung_cao: { correct: 0, total: 0 },
    };

    exam.questions.forEach((q) => {
      questionErrorMap[q.id] = 0;
    });

    examSubmissions.forEach((sub) => {
      exam.questions.forEach((q) => {
        const userAns = sub.answers?.[q.id];
        let isCorrect = false;

        if (q.type === 'multiple_choice') {
          isCorrect = userAns !== undefined && userAns === q.correctAnswer;
        } else if (q.type === 'true_false' && q.subQuestions) {
          const userTF = (userAns as Record<string, boolean>) || {};
          isCorrect = q.subQuestions.every((sq) => userTF[sq.id] === sq.isCorrect);
        } else if (q.type === 'short_answer') {
          const clean = (v: any) => String(v ?? '').replace(/\s+/g, '').replace(/,/g, '.').trim();
          const u = clean(userAns);
          const c = clean(q.correctAnswer);
          if (u && c) {
            const uNum = Number(u);
            const cNum = Number(c);
            isCorrect =
              Number.isFinite(uNum) && Number.isFinite(cNum)
                ? Math.abs(uNum - cNum) < 1e-9
                : u.toLowerCase() === c.toLowerCase();
          }
        }

        const dKey = q.difficulty || 'nhan_biet';
        if (!diffTotals[dKey]) diffTotals[dKey] = { correct: 0, total: 0 };
        diffTotals[dKey].total += 1;
        if (isCorrect) {
          diffTotals[dKey].correct += 1;
        } else {
          questionErrorMap[q.id] = (questionErrorMap[q.id] || 0) + 1;
        }
      });
    });

    const difficultyAccuracy = (
      ['nhan_biet', 'thong_hieu', 'van_dung', 'van_dung_cao'] as const
    )
      .map((key) => {
        const item = diffTotals[key] || { correct: 0, total: 0 };
        return {
          key,
          label: DIFFICULTY_LABELS[key]?.label || key,
          correct: item.correct,
          total: item.total,
          rate: item.total > 0 ? Math.round((item.correct / item.total) * 100) : 0,
        };
      })
      .filter((d) => d.total > 0);

    const questionErrorRates = exam.questions
      .map((q, idx) => {
        const errCount = questionErrorMap[q.id] || 0;
        return {
          questionId: q.id,
          questionNumber: idx + 1,
          topic: q.topic,
          content: q.content,
          errorCount: errCount,
          errorRate: Math.round((errCount / total) * 100),
        };
      })
      .sort((a, b) => b.errorCount - a.errorCount)
      .slice(0, 5);

    return {
      total,
      avgScore,
      maxScore,
      minScore,
      avgTimeSec,
      passRate,
      goodRate,
      part1Avg,
      part2Avg,
      part3Avg,
      scoreDistribution: dist,
      difficultyAccuracy,
      questionErrorRates,
    };
  }, [examSubmissions, exam]);

  // Ranked submissions (sorted by score desc, then time asc)
  const rankedSubmissions = useMemo(() => {
    return [...examSubmissions].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return (a.timeSpentSeconds || 0) - (b.timeSpentSeconds || 0);
    });
  }, [examSubmissions]);

  if (!isOpen) return null;

  const formatMinutes = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (mins === 0) return `${secs} giây`;
    return `${mins} phút ${secs > 0 ? `${secs}s` : ''}`;
  };

  const getRankLabel = (score: number) => {
    if (score >= 9.0) return 'Xuất sắc';
    if (score >= 8.0) return 'Giỏi';
    if (score >= 6.5) return 'Khá';
    if (score >= 5.0) return 'Trung bình';
    return 'Chưa đạt';
  };

  // Export CSV / Excel gradebook
  const handleExportCsv = () => {
    if (rankedSubmissions.length === 0) return;

    const headers = [
      'Hạng',
      'Họ và tên học sinh',
      'Lớp',
      'Số báo danh',
      'Điểm Phần I',
      'Điểm Phần II',
      'Điểm Phần III',
      'Tổng điểm (/10)',
      'Số câu đúng',
      'Xếp loại',
      'Thời gian làm (giây)',
      'Thời điểm nộp bài',
    ];

    const rows = rankedSubmissions.map((sub, idx) => [
      idx + 1,
      `"${(sub.studentName || 'Học sinh / Giáo viên thi thử').replace(/"/g, '""')}"`,
      `"${(sub.studentClass || 'Tự do').replace(/"/g, '""')}"`,
      `"${(sub.studentCode || '').replace(/"/g, '""')}"`,
      sub.analysis?.part1Score ?? 0,
      sub.analysis?.part2Score ?? 0,
      sub.analysis?.part3Score ?? 0,
      sub.score,
      `${sub.totalCorrect}/${sub.totalQuestions}`,
      `"${getRankLabel(sub.score)}"`,
      sub.timeSpentSeconds || 0,
      `"${new Date(sub.submittedAt).toLocaleString('vi-VN')}"`,
    ]);

    const csvContent =
      '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BangDiem_${exam.subjectId}_MaDe_${exam.code}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const mcCount = (exam.questions || []).filter((q) => q.type === 'multiple_choice').length;
  const tfCount = (exam.questions || []).filter((q) => q.type === 'true_false').length;
  const saCount = (exam.questions || []).filter((q) => q.type === 'short_answer').length;

  const part1Max = Number((mcCount * 0.25).toFixed(2));
  const part2Max = Number((tfCount * 1.0).toFixed(2));
  const part3Max = Number((saCount * 0.5).toFixed(2));

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-5xl w-full border border-slate-200 shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="p-5 sm:p-6 bg-gradient-to-r from-indigo-900 via-indigo-800 to-slate-900 text-white flex items-center justify-between gap-4 shrink-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="p-1.5 rounded-lg bg-white/10 text-white">
                <BarChart3 className="w-4 h-4 text-amber-300" />
              </span>
              <span className="text-[11px] font-bold tracking-wider uppercase text-indigo-200">
                Thống Kê &amp; Phân Tích Kết Quả Học Sinh
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/20 font-mono font-bold">
                Mã đề: {exam.code}
              </span>
            </div>
            <h2 className="text-base sm:text-xl font-extrabold text-white line-clamp-1">
              {exam.title}
            </h2>
            <p className="text-xs text-indigo-200/80">
              Môn: {subMeta.name} • {exam.totalQuestions} câu hỏi • Thời gian: {exam.durationMinutes} phút
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRefreshFromServer}
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1.5 transition-colors"
              title="Đồng bộ bài làm mới nhất của học sinh"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Làm mới</span>
            </button>

            {onOpenShareModal && (
              <button
                type="button"
                onClick={() => onOpenShareModal(exam)}
                className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold flex items-center gap-1.5 transition-colors shadow-xs"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Giao Bài (Link / QR)</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors"
              title="Đóng"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Filter & Export Bar */}
        {allExamSubmissions.length > 0 && (
          <div className="px-5 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2">
              <Filter className="w-3.5 h-3.5 text-slate-500" />
              <span className="text-xs font-bold text-slate-700">Lọc theo Lớp:</span>
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              >
                <option value="all">Tất cả các lớp ({allExamSubmissions.length} bài)</option>
                {availableClasses.map((cls) => (
                  <option key={cls} value={cls}>
                    Lớp {cls}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-2xs transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Xuất Bảng Điểm Excel (.csv)</span>
            </button>
          </div>
        )}

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6 flex-1">
          {stats.total === 0 ? (
            <div className="py-12 text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center mx-auto">
                <BarChart3 className="w-8 h-8 text-indigo-500" />
              </div>
              <div className="space-y-1 max-w-md mx-auto">
                <h3 className="text-base font-bold text-slate-800">
                  Chưa Có Lượt Làm Bài Nào
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Hãy nhấn <strong>"Giao Bài (Link / Mã QR)"</strong> để gửi đường link hoặc mã QR cho học sinh vào làm bài. Kết quả của từng học sinh sẽ tự động lưu trữ và phân tích tại đây.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {onOpenShareModal && (
                  <button
                    type="button"
                    onClick={() => onOpenShareModal(exam)}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-500/20 transition-all hover:scale-[1.02]"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>Giao Bài Cho Học Sinh (Link / QR)</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onTakeExam(exam);
                  }}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-500/20 transition-all hover:scale-[1.02]"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>Làm Thử Đề Thi Ngay</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* 4 Key Metrics Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-4 rounded-2xl bg-indigo-50/80 border border-indigo-200 space-y-1">
                  <span className="text-[11px] font-bold text-indigo-700 uppercase">Lượt nộp bài</span>
                  <div className="text-2xl sm:text-3xl font-extrabold text-indigo-950 font-mono">
                    {stats.total}
                  </div>
                  <span className="text-[10px] text-slate-500">Học sinh đã hoàn thành</span>
                </div>

                <div className="p-4 rounded-2xl bg-emerald-50/80 border border-emerald-200 space-y-1">
                  <span className="text-[11px] font-bold text-emerald-700 uppercase">Điểm trung bình</span>
                  <div className="text-2xl sm:text-3xl font-extrabold text-emerald-950 font-mono">
                    {stats.avgScore}
                    <span className="text-xs text-slate-400 font-normal">/10</span>
                  </div>
                  <span className="text-[10px] text-emerald-700 font-medium">
                    Cao: {stats.maxScore}đ | Thấp: {stats.minScore}đ
                  </span>
                </div>

                <div className="p-4 rounded-2xl bg-teal-50/80 border border-teal-200 space-y-1">
                  <span className="text-[11px] font-bold text-teal-700 uppercase">Thời gian làm TB</span>
                  <div className="text-2xl sm:text-3xl font-extrabold text-teal-950 font-mono">
                    {Math.floor(stats.avgTimeSec / 60)}p {stats.avgTimeSec % 60}s
                  </div>
                  <span className="text-[10px] text-slate-500">Quy định: {exam.durationMinutes}p</span>
                </div>

                <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-1">
                  <span className="text-[11px] font-bold text-amber-700 uppercase">Tỷ lệ đạt (&ge;5.0)</span>
                  <div className="text-2xl sm:text-3xl font-extrabold text-amber-950 font-mono">
                    {stats.passRate}%
                  </div>
                  <span className="text-[10px] text-amber-800 font-medium">
                    Giỏi/X.Sắc (&ge;8.0): {stats.goodRate}%
                  </span>
                </div>
              </div>

              {/* Score Distribution & Difficulty Mastery */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Score Distribution (Phổ điểm) */}
                <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-indigo-600" />
                      <span>Phổ Điểm Học Sinh</span>
                    </h4>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {stats.total} bài thi
                    </span>
                  </div>

                  <div className="space-y-2 pt-1">
                    {[
                      { label: '9.0 - 10.0 (Xuất sắc)', count: stats.scoreDistribution.from9to10, color: 'bg-emerald-500' },
                      { label: '8.0 - 8.9 (Giỏi)', count: stats.scoreDistribution.from8to9, color: 'bg-teal-500' },
                      { label: '6.5 - 7.9 (Khá)', count: stats.scoreDistribution.from65to8, color: 'bg-blue-500' },
                      { label: '5.0 - 6.4 (Trung bình)', count: stats.scoreDistribution.from5to65, color: 'bg-amber-500' },
                      { label: '< 5.0 (Chưa đạt)', count: stats.scoreDistribution.under5, color: 'bg-rose-500' },
                    ].map((bracket, bIdx) => {
                      const pct = stats.total > 0 ? Math.round((bracket.count / stats.total) * 100) : 0;
                      return (
                        <div key={bIdx} className="space-y-1">
                          <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                            <span>{bracket.label}</span>
                            <span className="font-mono text-slate-600">
                              {bracket.count} HS ({pct}%)
                            </span>
                          </div>
                          <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                            <div
                              className={`${bracket.color} h-full rounded-full transition-all duration-500`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Difficulty Level Mastery */}
                <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-purple-600" />
                      <span>Tỷ Lệ Làm Đúng Theo Mức Độ Nhận Thức</span>
                    </h4>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    {stats.difficultyAccuracy.map((d) => (
                      <div key={d.key} className="space-y-1">
                        <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                          <span>{d.label}</span>
                          <span className="font-mono text-slate-600">
                            Đúng {d.correct}/{d.total} lượt câu ({d.rate}%)
                          </span>
                        </div>
                        <div className="w-full bg-slate-200 h-2.5 rounded-full overflow-hidden">
                          <div
                            className="bg-purple-600 h-full rounded-full transition-all duration-500"
                            style={{ width: `${d.rate}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Section Breakdown (Part 1, Part 2, Part 3) */}
              {(() => {
                const visibleParts = [part1Max > 0, part2Max > 0, part3Max > 0].filter(Boolean).length;
                const gridColsClass = visibleParts >= 3 ? 'sm:grid-cols-3' : visibleParts === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-1';
                return (
                  <div className={`grid grid-cols-1 ${gridColsClass} gap-3`}>
                    {part1Max > 0 && (
                      <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-1.5">
                        <span className="text-xs font-bold text-slate-700">
                          Điểm TB Phần I (Trắc nghiệm 4 lựa chọn):
                        </span>
                        <div className="flex items-baseline gap-2">
                          <span className="text-2xl font-extrabold text-indigo-700 font-mono">
                            {stats.part1Avg}
                          </span>
                          <span className="text-xs text-slate-400">/ {part1Max.toFixed(2)} điểm</span>
                        </div>
                        <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                          <div
                            className="bg-indigo-600 h-full rounded-full"
                            style={{ width: `${Math.min(100, (stats.part1Avg / part1Max) * 100)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {part2Max > 0 && (
                      <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-1.5">
                        <span className="text-xs font-bold text-slate-700">
                          Điểm TB Phần II (Trắc nghiệm Đúng / Sai):
                        </span>
                        <div className="flex items-baseline gap-2">
                          <span className="text-2xl font-extrabold text-teal-700 font-mono">
                            {stats.part2Avg}
                          </span>
                          <span className="text-xs text-slate-400">/ {part2Max.toFixed(2)} điểm</span>
                        </div>
                        <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                          <div
                            className="bg-teal-600 h-full rounded-full"
                            style={{ width: `${Math.min(100, (stats.part2Avg / part2Max) * 100)}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {part3Max > 0 && (
                      <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-1.5">
                        <span className="text-xs font-bold text-slate-700">
                          Điểm TB Phần III (Trả lời ngắn):
                        </span>
                        <div className="flex items-baseline gap-2">
                          <span className="text-2xl font-extrabold text-amber-700 font-mono">
                            {stats.part3Avg}
                          </span>
                          <span className="text-xs text-slate-400">/ {part3Max.toFixed(2)} điểm</span>
                        </div>
                        <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden">
                          <div
                            className="bg-amber-500 h-full rounded-full"
                            style={{ width: `${Math.min(100, (stats.part3Avg / part3Max) * 100)}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Top Missed Questions */}
              {stats.questionErrorRates.length > 0 && stats.questionErrorRates[0].errorCount > 0 && (
                <div className="p-5 rounded-2xl bg-rose-50/60 border border-rose-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-rose-900 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4 text-rose-600" />
                      <span>Top Câu Hỏi Học Sinh Hay Làm Sai Nhất (Cần chữa kỹ trên lớp)</span>
                    </h4>
                  </div>

                  <div className="divide-y divide-rose-100 border border-rose-200 rounded-xl bg-white overflow-hidden">
                    {stats.questionErrorRates.map((errItem, idx) => (
                      <div key={idx} className="p-3 text-xs flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="w-5 h-5 rounded-md bg-rose-100 text-rose-700 font-extrabold flex items-center justify-center shrink-0">
                              {errItem.questionNumber}
                            </span>
                            <span className="font-bold text-slate-800">
                              Câu {errItem.questionNumber}:
                            </span>
                            <span className="text-[10px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                              {errItem.topic}
                            </span>
                          </div>
                          <p className="text-slate-600 line-clamp-2 pl-7 font-sans">
                            <MathRenderer content={errItem.content} inline />
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-xs font-extrabold text-rose-700 font-mono">
                            {errItem.errorCount}/{stats.total} sai
                          </span>
                          <span className="block text-[10px] text-rose-500">
                            ({errItem.errorRate}%)
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Student Leaderboard & Detailed Results Table */}
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-indigo-600" />
                    <span>Bảng Điểm &amp; Xếp Hạng Học Sinh ({rankedSubmissions.length} bài nộp)</span>
                  </h4>
                </div>

                <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                          <th className="py-3 px-3 text-center w-12">Hạng</th>
                          <th className="py-3 px-3">Họ và tên học sinh</th>
                          <th className="py-3 px-3 text-center">Lớp</th>
                          {part1Max > 0 && <th className="py-3 px-3 text-center">Phần I</th>}
                          {part2Max > 0 && <th className="py-3 px-3 text-center">Phần II</th>}
                          {part3Max > 0 && <th className="py-3 px-3 text-center">Phần III</th>}
                          <th className="py-3 px-3 text-center">Tổng điểm</th>
                          <th className="py-3 px-3 text-center">Thời gian</th>
                          <th className="py-3 px-3 text-right">Chi tiết</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {rankedSubmissions.map((sub, idx) => (
                          <tr
                            key={sub.id || idx}
                            className="hover:bg-slate-50 transition-colors"
                          >
                            <td className="py-3 px-3 text-center font-mono font-bold">
                              {idx === 0 ? (
                                <span className="inline-flex w-6 h-6 rounded-full bg-amber-100 text-amber-800 items-center justify-center">
                                  1
                                </span>
                              ) : idx === 1 ? (
                                <span className="inline-flex w-6 h-6 rounded-full bg-slate-200 text-slate-800 items-center justify-center">
                                  2
                                </span>
                              ) : idx === 2 ? (
                                <span className="inline-flex w-6 h-6 rounded-full bg-orange-100 text-orange-800 items-center justify-center">
                                  3
                                </span>
                              ) : (
                                idx + 1
                              )}
                            </td>
                            <td className="py-3 px-3">
                              <div className="font-bold text-slate-900">
                                {sub.studentName || `Lượt làm bài #${examSubmissions.length - idx}`}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {sub.studentCode ? `SBD: ${sub.studentCode} • ` : ''}
                                {new Date(sub.submittedAt).toLocaleString('vi-VN')}
                              </div>
                            </td>
                            <td className="py-3 px-3 text-center">
                              <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-bold text-[11px]">
                                {sub.studentClass || 'Tự do'}
                              </span>
                            </td>
                            {part1Max > 0 && (
                              <td className="py-3 px-3 text-center font-mono text-slate-700">
                                {sub.analysis?.part1Score ?? 0}
                              </td>
                            )}
                            {part2Max > 0 && (
                              <td className="py-3 px-3 text-center font-mono text-slate-700">
                                {sub.analysis?.part2Score ?? 0}
                              </td>
                            )}
                            {part3Max > 0 && (
                              <td className="py-3 px-3 text-center font-mono text-slate-700">
                                {sub.analysis?.part3Score ?? 0}
                              </td>
                            )}
                            <td className="py-3 px-3 text-center">
                              <span className="text-sm font-extrabold text-indigo-700 font-mono">
                                {sub.score}
                              </span>
                              <span className="text-[10px] text-slate-400">/10</span>
                            </td>
                            <td className="py-3 px-3 text-center text-slate-500">
                              {formatMinutes(sub.timeSpentSeconds)}
                            </td>
                            <td className="py-3 px-3 text-right">
                              {onViewSubmission && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onViewSubmission(sub, exam);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-indigo-600 hover:bg-indigo-50 font-bold text-[11px] transition-colors"
                                >
                                  <span>Xem bài</span>
                                  <ChevronRight className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2">
            <ExamExportButtons exam={exam} subjectName={subMeta.name} variant="compact" />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Đóng
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onTakeExam(exam);
              }}
              className="flex items-center gap-1.5 px-5 py-2 rounded-xl font-bold text-xs bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition-all hover:scale-[1.02]"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Làm Bài Thi Này</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
