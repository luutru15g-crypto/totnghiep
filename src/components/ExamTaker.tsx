import React, { useState, useEffect, useRef } from 'react';
import {
  Clock,
  Flag,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Send,
  ArrowLeft,
  AlertTriangle,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { Exam, ExamSubmission, Question } from '../types/exam';
import { MathRenderer } from './MathRenderer';
import { formatExamCreatedAt } from '../utils/dateFormatter';

interface ExamTakerProps {
  exam: Exam;
  onFinishExam: (submission: ExamSubmission) => void;
  onExit: () => void;
}

export const ExamTaker: React.FC<ExamTakerProps> = ({ exam, onFinishExam, onExit }) => {
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [timeLeft, setTimeLeft] = useState<number>(exam.durationMinutes * 60);
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState<boolean>(false);
  const [isExitModalOpen, setIsExitModalOpen] = useState<boolean>(false);

  const startTimeRef = useRef<number>(Date.now());
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const hasSubmittedRef = useRef<boolean>(false);
  const handleSubmitRef = useRef<() => void>(() => {});

  const currentQuestion = exam.questions?.[currentIndex];

  // Timer countdown (only active when exam has questions)
  useEffect(() => {
    if (!exam.questions || exam.questions.length === 0) return;

    timerRef.current = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          if (timerRef.current) clearInterval(timerRef.current);
          handleSubmitRef.current();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [exam.id, exam.questions]);

  // Format time mm:ss or hh:mm:ss
  const formatTime = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) {
      return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Multiple choice answer select
  const handleSelectMC = (optionIndex: number) => {
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: optionIndex,
    }));
  };

  // True/False answer select for sub-item
  const handleSelectTF = (subId: string, value: boolean) => {
    const currentTF = answers[currentQuestion.id] || {};
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: {
        ...currentTF,
        [subId]: value,
      },
    }));
  };

  // Short answer text
  const handleShortAnswerChange = (val: string) => {
    setAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: val,
    }));
  };

  // Toggle flag
  const toggleFlag = (qId: string) => {
    setFlags((prev) => ({
      ...prev,
      [qId]: !prev[qId],
    }));
  };

  // Check if question is answered
  const isQuestionAnswered = (q: Question) => {
    const ans = answers[q.id];
    if (ans === undefined || ans === null) return false;
    if (q.type === 'multiple_choice') {
      return typeof ans === 'number';
    }
    if (q.type === 'true_false') {
      // Must answer all 4 sub-items to count as answered, or at least 1
      return typeof ans === 'object' && Object.keys(ans).length > 0;
    }
    if (q.type === 'short_answer') {
      return typeof ans === 'string' && ans.trim().length > 0;
    }
    return false;
  };

  const answeredCount = (exam.questions || []).filter((q) => isQuestionAnswered(q)).length;
  const flaggedCount = Object.values(flags).filter(Boolean).length;

  // Grade Exam using Ministry of Education and Training rules
  const handleSubmitExam = () => {
    if (hasSubmittedRef.current) return;
    hasSubmittedRef.current = true;
    if (timerRef.current) clearInterval(timerRef.current);

    const timeSpent = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));

    let part1Score = 0;
    let part1Total = 0;
    let part2Score = 0;
    let part2Total = 0;
    let part3Score = 0;
    let part3Total = 0;

    let totalCorrectQuestions = 0;

    const topicBreakdown: Record<string, { correct: number; total: number; score: number }> = {};
    const difficultyBreakdown: Record<string, { correct: number; total: number }> = {
      nhan_biet: { correct: 0, total: 0 },
      thong_hieu: { correct: 0, total: 0 },
      van_dung: { correct: 0, total: 0 },
      van_dung_cao: { correct: 0, total: 0 },
    };

    exam.questions.forEach((q) => {
      // Initialize topic in breakdown
      if (!topicBreakdown[q.topic]) {
        topicBreakdown[q.topic] = { correct: 0, total: 0, score: 0 };
      }
      topicBreakdown[q.topic].total++;
      if (difficultyBreakdown[q.difficulty]) {
        difficultyBreakdown[q.difficulty].total++;
      }

      const userAns = answers[q.id];

      // PART I: Multiple Choice
      if (q.type === 'multiple_choice') {
        const mcPoint = 0.25;
        part1Total += mcPoint;

        if (userAns !== undefined && userAns === q.correctAnswer) {
          part1Score += mcPoint;
          totalCorrectQuestions++;
          topicBreakdown[q.topic].correct++;
          topicBreakdown[q.topic].score += mcPoint;
          if (difficultyBreakdown[q.difficulty]) {
            difficultyBreakdown[q.difficulty].correct++;
          }
        }
      }
      // PART II: True / False (4 statements a, b, c, d)
      else if (q.type === 'true_false') {
        part2Total += 1.0; // Max 1.0 per question

        let correctSubCount = 0;
        const userTF = (userAns as Record<string, boolean>) || {};

        if (q.subQuestions) {
          q.subQuestions.forEach((sq) => {
            if (userTF[sq.id] !== undefined && userTF[sq.id] === sq.isCorrect) {
              correctSubCount++;
            }
          });
        }

        // MoET Official Scaling:
        // 1 correct statement = 0.1đ
        // 2 correct statements = 0.25đ
        // 3 correct statements = 0.50đ
        // 4 correct statements = 1.00đ
        let questionPoints = 0;
        if (correctSubCount === 1) questionPoints = 0.1;
        else if (correctSubCount === 2) questionPoints = 0.25;
        else if (correctSubCount === 3) questionPoints = 0.5;
        else if (correctSubCount === 4) questionPoints = 1.0;

        part2Score += questionPoints;
        topicBreakdown[q.topic].score += questionPoints;

        if (correctSubCount === 4) {
          totalCorrectQuestions++;
          topicBreakdown[q.topic].correct++;
          if (difficultyBreakdown[q.difficulty]) {
            difficultyBreakdown[q.difficulty].correct++;
          }
        } else if (correctSubCount >= 2) {
          if (difficultyBreakdown[q.difficulty]) {
            difficultyBreakdown[q.difficulty].correct += 0.5;
          }
        }
      }
      // PART III: Short Answer
      else if (q.type === 'short_answer') {
        const saPoint = 0.5;
        part3Total += saPoint;

        const isShortAnswerMatch = (rawUser: any, rawCorrect: any) => {
          const clean = (v: any) => String(v ?? '').replace(/\s+/g, '').replace(/,/g, '.').trim();
          const u = clean(rawUser);
          const c = clean(rawCorrect);
          if (!u || !c) return false;
          const uNum = Number(u);
          const cNum = Number(c);
          if (Number.isFinite(uNum) && Number.isFinite(cNum)) {
            return Math.abs(uNum - cNum) < 1e-9;
          }
          return u.toLowerCase() === c.toLowerCase();
        };

        if (userAns !== undefined && isShortAnswerMatch(userAns, q.correctAnswer)) {
          part3Score += saPoint;
          totalCorrectQuestions++;
          topicBreakdown[q.topic].correct++;
          topicBreakdown[q.topic].score += saPoint;
          if (difficultyBreakdown[q.difficulty]) {
            difficultyBreakdown[q.difficulty].correct++;
          }
        }
      } else {
        // Essay / Other: placeholder score
        part1Total += 1.0;
      }
    });

    const rawTotalPossible = part1Total + part2Total + part3Total;
    const rawEarned = part1Score + part2Score + part3Score;

    // Scale final score to 10.0
    const finalScore =
      rawTotalPossible > 0 ? Number(((rawEarned / rawTotalPossible) * 10).toFixed(2)) : 0;

    const submission: ExamSubmission = {
      id: `sub_${Date.now()}`,
      examId: exam.id,
      examTitle: exam.title,
      subjectId: exam.subjectId,
      score: finalScore,
      maxScore: 10,
      timeSpentSeconds: timeSpent,
      totalQuestions: exam.questions.length,
      totalCorrect: totalCorrectQuestions,
      submittedAt: new Date().toISOString(),
      answers,
      analysis: {
        part1Score: Number(part1Score.toFixed(2)),
        part1Total: Number(part1Total.toFixed(2)),
        part2Score: Number(part2Score.toFixed(2)),
        part2Total: Number(part2Total.toFixed(2)),
        part3Score: Number(part3Score.toFixed(2)),
        part3Total: Number(part3Total.toFixed(2)),
        topicBreakdown,
        difficultyBreakdown,
      },
    };

    if (finalScore >= 8.0) {
      try {
        confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
      } catch (e) {}
    }

    onFinishExam(submission);
  };

  handleSubmitRef.current = handleSubmitExam;

  if (!exam.questions || exam.questions.length === 0 || !currentQuestion) {
    return (
      <div className="max-w-2xl mx-auto my-12 bg-white rounded-3xl p-8 border border-slate-200 shadow-sm text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto">
          <AlertCircle className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">Đề thi chưa có câu hỏi</h2>
        <p className="text-sm text-slate-600">
          Đề thi <strong>{exam.title}</strong> hiện chưa có dữ liệu câu hỏi để làm bài.
        </p>
        <button
          type="button"
          onClick={onExit}
          className="px-5 py-2.5 rounded-xl font-bold text-xs bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
        >
          Quay Lại
        </button>
      </div>
    );
  }

  const isTimeCritical = timeLeft < 300; // less than 5 mins

  return (
    <div className="max-w-7xl mx-auto space-y-4 pb-12">
      {/* Top Fixed Control Bar */}
      <div className="sticky top-16 z-40 bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200 shadow-md p-3 sm:p-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsExitModalOpen(true)}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
            title="Thoát phòng thi"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
                Mã đề: {exam.code}
              </span>
              {exam.createdAt && (
                <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                  Tạo lúc: {formatExamCreatedAt(exam.createdAt)}
                </span>
              )}
            </div>
            <h2 className="text-xs sm:text-sm font-bold text-slate-900 line-clamp-1 mt-0.5">
              {exam.title}
            </h2>
          </div>
        </div>

        {/* Center: Timer */}
        <div
          className={`flex items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl border font-mono font-bold text-sm sm:text-base ${
            isTimeCritical
              ? 'bg-rose-50 border-rose-300 text-rose-700 animate-pulse'
              : 'bg-slate-50 border-slate-200 text-slate-800'
          }`}
        >
          <Clock className={`w-4 h-4 ${isTimeCritical ? 'text-rose-600' : 'text-indigo-600'}`} />
          <span>{formatTime(timeLeft)}</span>
        </div>

        {/* Right: Submit Button */}
        <button
          onClick={() => setIsSubmitModalOpen(true)}
          className="flex items-center gap-2 px-4 sm:px-5 py-2 rounded-xl font-bold text-xs sm:text-sm bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-sm shadow-emerald-500/20 transition-all hover:scale-[1.02]"
        >
          <Send className="w-4 h-4" />
          <span>Nộp Bài</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left: Main Question Container (3 Cols) */}
        <div className="lg:col-span-3 space-y-4">
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6 min-h-[500px] flex flex-col justify-between">
            <div className="space-y-4">
              {/* Question header info */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-indigo-600 text-white font-extrabold text-sm flex items-center justify-center shadow-xs">
                    {currentIndex + 1}
                  </span>
                  <span className="text-xs font-bold text-slate-700">
                    Câu {currentIndex + 1} / {exam.questions.length}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500 px-2.5 py-0.5 rounded-full bg-slate-100">
                    {currentQuestion.topic}
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                      currentQuestion.type === 'multiple_choice'
                        ? 'bg-blue-100 text-blue-800'
                        : currentQuestion.type === 'true_false'
                        ? 'bg-purple-100 text-purple-800'
                        : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {currentQuestion.type === 'multiple_choice'
                      ? 'Phần I: Trắc nghiệm 4 lựa chọn (0.25đ)'
                      : currentQuestion.type === 'true_false'
                      ? 'Phần II: Đúng / Sai 4 ý (1.0đ)'
                      : 'Phần III: Trả lời ngắn'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleFlag(currentQuestion.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                      flags[currentQuestion.id]
                        ? 'bg-amber-50 border-amber-300 text-amber-700 font-bold'
                        : 'border-slate-200 text-slate-500 hover:bg-slate-50'
                    }`}
                  >
                    <Flag className={`w-3.5 h-3.5 ${flags[currentQuestion.id] ? 'fill-amber-500 text-amber-500' : ''}`} />
                    <span>{flags[currentQuestion.id] ? 'Đã Đặt Cờ' : 'Đánh Dấu Xem Lại'}</span>
                  </button>
                </div>
              </div>

              {/* Passage if literature */}
              {exam.passage && (
                <div className="p-4 bg-amber-50/60 border border-amber-200 rounded-2xl text-xs leading-relaxed italic max-h-48 overflow-y-auto">
                  <p className="font-serif">{exam.passage}</p>
                </div>
              )}

              {/* Question text */}
              <div className="text-base sm:text-lg font-medium text-slate-900 leading-relaxed pt-2">
                <MathRenderer content={currentQuestion.content} />
              </div>

              {/* DẠNG 1: TRẮC NGHIỆM 4 PHƯƠNG ÁN */}
              {currentQuestion.type === 'multiple_choice' && currentQuestion.options && (
                <div className="space-y-3 pt-3">
                  {currentQuestion.options.map((opt, oIdx) => {
                    const isSelected = answers[currentQuestion.id] === oIdx;
                    return (
                      <div
                        key={oIdx}
                        onClick={() => handleSelectMC(oIdx)}
                        className={`p-3.5 sm:p-4 rounded-2xl border-2 cursor-pointer transition-all flex items-start gap-3 select-none ${
                          isSelected
                            ? 'border-indigo-600 bg-indigo-50/60 ring-2 ring-indigo-500/20 text-indigo-950 font-semibold shadow-xs'
                            : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/80 text-slate-800'
                        }`}
                      >
                        <div
                          className={`w-7 h-7 rounded-full border-2 flex items-center justify-center text-xs font-bold shrink-0 transition-colors ${
                            isSelected
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-slate-300 bg-white text-slate-600'
                          }`}
                        >
                          {String.fromCharCode(65 + oIdx)}
                        </div>
                        <div className="text-sm sm:text-base pt-0.5 flex-1">
                          <MathRenderer content={opt} inline />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* DẠNG 2: ĐÚNG / SAI (4 Ý a, b, c, d) */}
              {currentQuestion.type === 'true_false' && currentQuestion.subQuestions && (
                <div className="space-y-3 pt-3">
                  <div className="p-2.5 bg-blue-50/70 border border-blue-200 rounded-xl text-xs text-blue-900 font-medium">
                    Chọn <strong>ĐÚNG</strong> hoặc <strong>SAI</strong> cho từng khẳng định a, b, c, d dưới đây theo quy chế khảo thí Bộ GD&amp;ĐT:
                  </div>

                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden">
                    {currentQuestion.subQuestions.map((sq, sqIdx) => {
                      const userTF = answers[currentQuestion.id] || {};
                      const val = userTF[sq.id];

                      return (
                        <div
                          key={sqIdx}
                          className="p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 transition-colors"
                        >
                          <div className="flex items-start gap-2.5 text-sm sm:text-base text-slate-800">
                            <span className="font-extrabold text-indigo-700 uppercase">{sq.label})</span>
                            <MathRenderer content={sq.content} inline />
                          </div>

                          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                            <button
                              type="button"
                              onClick={() => handleSelectTF(sq.id, true)}
                              className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
                                val === true
                                  ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              ĐÚNG
                            </button>

                            <button
                              type="button"
                              onClick={() => handleSelectTF(sq.id, false)}
                              className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all ${
                                val === false
                                  ? 'bg-rose-600 border-rose-600 text-white shadow-xs'
                                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              SAI
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* DẠNG 3: TRẢ LỜI NGẮN */}
              {currentQuestion.type === 'short_answer' && (
                <div className="space-y-3 pt-3">
                  <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-xs text-amber-900 font-medium">
                    Tính toán và điền kết quả vào ô bên dưới (số nguyên hoặc số thập phân, ví dụ: <strong>15</strong>, <strong>-3.5</strong>):
                  </div>

                  <div className="max-w-md">
                    <input
                      type="text"
                      value={answers[currentQuestion.id] || ''}
                      onChange={(e) => handleShortAnswerChange(e.target.value)}
                      placeholder="Nhập kết quả..."
                      className="w-full px-4 py-3 border-2 border-slate-300 rounded-2xl text-base font-bold font-mono focus:border-indigo-600 focus:ring-2 focus:ring-indigo-500/20 focus:outline-hidden"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Navigation Bottom Controls */}
            <div className="flex items-center justify-between pt-6 border-t border-slate-100 mt-6">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => setCurrentIndex((prev) => Math.max(0, prev - 1))}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-all ${
                  currentIndex === 0
                    ? 'border-slate-200 text-slate-300 cursor-not-allowed'
                    : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Câu Trước</span>
              </button>

              <div className="text-xs text-slate-500 font-medium">
                Đã làm <strong className="text-slate-800">{answeredCount}</strong> / {exam.questions.length} câu
              </div>

              <button
                type="button"
                disabled={currentIndex === exam.questions.length - 1}
                onClick={() => setCurrentIndex((prev) => Math.min(exam.questions.length - 1, prev + 1))}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-all ${
                  currentIndex === exam.questions.length - 1
                    ? 'border-slate-200 text-slate-300 cursor-not-allowed'
                    : 'border-slate-300 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span>Câu Tiếp</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Question Palette / Navigator (1 Col) */}
        <div className="space-y-4">
          <div className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-4 sticky top-36">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wide flex items-center justify-between">
              <span>Bảng Câu Hỏi</span>
              <span className="text-[11px] font-semibold text-slate-500">
                {answeredCount}/{exam.questions.length} đã chọn
              </span>
            </h3>

            {/* Legend */}
            <div className="grid grid-cols-3 gap-1.5 text-[10px] text-slate-500 pb-2 border-b border-slate-100">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                <span>Đã làm</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                <span>Có cờ</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-200" />
                <span>Chưa làm</span>
              </div>
            </div>

            {/* Question numbers grid */}
            <div className="grid grid-cols-5 gap-2 max-h-[360px] overflow-y-auto pr-1">
              {exam.questions.map((q, qIdx) => {
                const isAnswered = isQuestionAnswered(q);
                const isFlagged = flags[q.id];
                const isCurrent = currentIndex === qIdx;

                return (
                  <button
                    key={q.id || qIdx}
                    type="button"
                    onClick={() => setCurrentIndex(qIdx)}
                    className={`relative h-9 rounded-xl font-bold text-xs flex items-center justify-center transition-all ${
                      isCurrent
                        ? 'ring-2 ring-indigo-600 ring-offset-1 font-extrabold shadow-xs'
                        : ''
                    } ${
                      isAnswered
                        ? 'bg-emerald-500 text-white hover:bg-emerald-600'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    <span>{qIdx + 1}</span>
                    {isFlagged && (
                      <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-amber-400 border border-white flex items-center justify-center">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-700" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Progress Bar */}
            <div className="pt-2 border-t border-slate-100">
              <div className="flex justify-between text-xs font-semibold text-slate-600 mb-1">
                <span>Tiến độ hoàn thành</span>
                <span>{Math.round((answeredCount / exam.questions.length) * 100)}%</span>
              </div>
              <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                <div
                  className="bg-emerald-500 h-full rounded-full transition-all duration-300"
                  style={{ width: `${(answeredCount / exam.questions.length) * 100}%` }}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsSubmitModalOpen(true)}
              className="w-full py-2.5 rounded-xl font-bold text-xs bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm flex items-center justify-center gap-1.5 transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Nộp Bài Thi</span>
            </button>
          </div>
        </div>
      </div>

      {/* Confirmation Submit Modal */}
      {isSubmitModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 border border-slate-200 shadow-2xl space-y-5 text-center">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <Send className="w-7 h-7" />
            </div>

            <div>
              <h3 className="text-lg font-bold text-slate-900">Xác Nhận Nộp Bài Thi</h3>
              <p className="text-xs text-slate-500 mt-1">
                Bạn đã làm <strong className="text-slate-800">{answeredCount}</strong> / {exam.questions.length} câu hỏi.
                {flaggedCount > 0 && ` (Có ${flaggedCount} câu đang đặt cờ xem lại)`}
              </p>
            </div>

            {answeredCount < exam.questions.length && (
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-800 flex items-center gap-2 text-left">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  Vẫn còn {exam.questions.length - answeredCount} câu chưa trả lời. Bạn có chắc chắn muốn nộp bài ngay bây giờ?
                </span>
              </div>
            )}

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsSubmitModalOpen(false)}
                className="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
              >
                Tiếp Tục Làm Bài
              </button>
              <button
                type="button"
                onClick={handleSubmitExam}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-md transition-colors"
              >
                Đồng Ý Nộp Bài
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Exit Modal */}
      {isExitModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-8 border border-slate-200 shadow-2xl space-y-5 text-center">
            <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-7 h-7" />
            </div>

            <div>
              <h3 className="text-lg font-bold text-slate-900">Thoát Phòng Thi?</h3>
              <p className="text-xs text-slate-500 mt-1">
                Bạn có chắc muốn thoát phòng thi? Tiến trình bài thi này sẽ không được lưu.
              </p>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsExitModalOpen(false)}
                className="flex-1 py-2.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
              >
                Ở Lại Làm Bài
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsExitModalOpen(false);
                  onExit();
                }}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-md transition-colors"
              >
                Thoát Ngay
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
