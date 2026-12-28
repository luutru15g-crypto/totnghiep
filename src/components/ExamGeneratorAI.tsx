import React, { useState } from 'react';
import {
  Sparkles,
  BookOpen,
  Sliders,
  CheckCircle2,
  AlertCircle,
  FileText,
  Play,
  Save,
  Printer,
  ChevronDown,
  Layers,
  HelpCircle,
  Clock,
  ArrowRight,
  RefreshCw,
  BarChart3,
  QrCode,
  X,
  Pencil,
  Check,
  Calendar,
} from 'lucide-react';
import { SubjectId, Exam, Question, ExamSubmission } from '../types/exam';
import { SUBJECTS, DIFFICULTY_LABELS, QUESTION_TYPE_LABELS } from '../data/subjects';
import {
  GRADE_LEVELS,
  GradeLevel,
  KNTT_CURRICULUM,
  getCurriculumForSubjectAndGrade,
} from '../data/knttCurriculum';
import { CurriculumTopicSelector } from './CurriculumTopicSelector';
import { MathRenderer } from './MathRenderer';
import { TrueFalseExplanationList } from './TrueFalseExplanationList';
import { MoETExamHeader, MoETAnswerKeyTable } from './MoETExamHeader';
import { MoETExamMatrixTable } from './MoETExamMatrixTable';
import { ExamExportButtons } from './ExamExportButtons';
import { ExamStatisticsModal } from './ExamStatisticsModal';
import { ShareExamModal } from './ShareExamModal';
import { storageService } from '../services/storage';
import { logTeacherActivity } from '../services/activityLogger';
import { User } from '../types/auth';
import { safeFetchJson, buildClientFallbackExam } from '../utils/safeFetchJson';
import { formatExamCreatedAt } from '../utils/dateFormatter';

interface ExamGeneratorAIProps {
  onExamCreated: (exam: Exam, startImmediately?: boolean) => void;
  submissions?: ExamSubmission[];
  currentUser?: User | null;
}

export const ExamGeneratorAI: React.FC<ExamGeneratorAIProps> = ({ onExamCreated, submissions = [], currentUser }) => {
  const isStudent = currentUser?.role === 'student';
  const [showStatsModal, setShowStatsModal] = useState<boolean>(false);
  const [showShareModal, setShowShareModal] = useState<boolean>(false);
  const [selectedSubjectId, setSelectedSubjectId] = useState<SubjectId>('toan');
  const [selectedGrade, setSelectedGrade] = useState<GradeLevel>(12);
  const [selectedLessonIds, setSelectedLessonIds] = useState<string[]>([]);
  const [examType, setExamType] = useState<'standard' | 'mini'>('standard');
  const [customNotes, setCustomNotes] = useState<string>('');
  const [examTitle, setExamTitle] = useState<string>('');
  const [code, setCode] = useState<string>('101');
  const [durationMinutes, setDurationMinutes] = useState<number>(90);
  const [isEditingPreviewTitle, setIsEditingPreviewTitle] = useState<boolean>(false);
  const [previewTitleDraft, setPreviewTitleDraft] = useState<string>('');

  // Difficulty sliders (% total = 100)
  const [difficultyDist, setDifficultyDist] = useState({
    nhan_biet: 40,
    thong_hieu: 30,
    van_dung: 20,
    van_dung_cao: 10,
  });

  const [loading, setLoading] = useState<boolean>(false);
  const [loadingStep, setLoadingStep] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [generatedExam, setGeneratedExam] = useState<Exam | null>(null);

  const currentSubject = SUBJECTS.find((s) => s.id === selectedSubjectId) || SUBJECTS[0];
  const is22QuestionSubject = ['toan', 'vatly', 'hoahoc', 'sinhhoc', 'diali'].includes(selectedSubjectId);

  // When subject changes, reset selected lessons and duration
  const handleSubjectChange = (newSubjectId: SubjectId) => {
    setSelectedSubjectId(newSubjectId);
    const sub = SUBJECTS.find((s) => s.id === newSubjectId);
    if (sub) {
      setDurationMinutes(sub.defaultDuration);
      setSelectedLessonIds([]);
    }
  };

  // Build formatted topic + lesson descriptions from selectedLessonIds (across grades if combined)
  const buildSelectedTopicsPayload = (): string[] => {
    const selectedSet = new Set(selectedLessonIds);
    const result: string[] = [];

    for (const g of GRADE_LEVELS) {
      const gTopics = getCurriculumForSubjectAndGrade(selectedSubjectId, g);
      for (const topic of gTopics) {
        const pickedLessons = topic.lessons.filter((l) => selectedSet.has(l.id));
        if (pickedLessons.length > 0) {
          const lessonNames = pickedLessons.map((l) => l.title).join('; ');
          result.push(`Lớp ${g} – ${topic.title} (${lessonNames})`);
        }
      }
    }

    if (result.length > 0) return result;

    // Fallback: include all topics of the currently selected grade
    return getCurriculumForSubjectAndGrade(selectedSubjectId, selectedGrade).map(
      (topic) => `Lớp ${selectedGrade} – ${topic.title}`
    );
  };

  const applyTinHocPreset = (preset: 'grad' | 'g12' | 'python' | 'sql' | 'web') => {
    const pickIds = (grade: GradeLevel, topicIds: string[]) =>
      (KNTT_CURRICULUM.tinhoc?.[grade] || [])
        .filter((t) => topicIds.includes(t.id))
        .flatMap((t) => t.lessons.map((l) => l.id));

    if (preset === 'grad') {
      setSelectedGrade(12);
      setSelectedLessonIds([
        ...pickIds(12, ['tin12_cd1', 'tin12_cd2', 'tin12_cd3', 'tin12_cd4', 'tin12_cd5']),
        ...pickIds(11, ['tin11_cd4']),
        ...pickIds(10, ['tin10_cd5']),
      ]);
    } else if (preset === 'g12') {
      setSelectedGrade(12);
      setSelectedLessonIds(
        pickIds(12, ['tin12_cd1', 'tin12_cd2', 'tin12_cd3', 'tin12_cd4', 'tin12_cd5', 'tin12_cd7_ict'])
      );
    } else if (preset === 'python') {
      setSelectedGrade(10);
      setSelectedLessonIds(pickIds(10, ['tin10_cd5']));
    } else if (preset === 'sql') {
      setSelectedGrade(11);
      setSelectedLessonIds(pickIds(11, ['tin11_cd4']));
    } else if (preset === 'web') {
      setSelectedGrade(12);
      setSelectedLessonIds(pickIds(12, ['tin12_cd4']));
    }
  };

  // Generate Exam via AI server endpoint with automatic client-side fallback if proxy times out
  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    setSaveNotice(null);
    const isTinHoc = selectedSubjectId === 'tinhoc';
    setLoadingStep(
      isTinHoc
        ? 'Đang đối chiếu Yêu cầu cần đạt (YCCĐ) và nội dung SGK Tin học 10, 11, 12 (Kết nối tri thức)...'
        : `Đang đối chiếu Yêu cầu cần đạt (YCCĐ) và SGK ${currentSubject.name} – ${currentSubject.textbookSeries || 'Kết nối tri thức với cuộc sống'}...`
    );

    let isFinished = false;
    const step1Timer = window.setTimeout(() => {
      if (isFinished) return;
      setLoadingStep(
        isTinHoc
          ? 'AI đang biên soạn câu hỏi: Trí tuệ nhân tạo, Mạng TCP/IP, HTML/CSS, CSDL & SQL, Python...'
          : `AI đang biên soạn câu hỏi môn ${currentSubject.name} bám sát từng chương/bài SGK Kết nối tri thức...`
      );
    }, 1500);

    const step2Timer = window.setTimeout(() => {
      if (isFinished) return;
      setLoadingStep(
        isTinHoc
          ? 'Đang kiểm tra tính chính xác của các thuật ngữ theo SGK Kết nối tri thức và hoàn thiện lời giải...'
          : 'Đang thẩm định danh pháp, thuật ngữ chuẩn SGK Kết nối tri thức với cuộc sống và lời giải chi tiết...'
      );
    }, 3500);

    try {
      const topicsPayload = buildSelectedTopicsPayload();
      const res = await safeFetchJson('/api/ai/generate-exam', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectId: currentSubject.id,
          subjectName: currentSubject.name,
          grade: selectedGrade,
          examType,
          selectedTopics: topicsPayload,
          difficultyDistribution: difficultyDist,
          customNotes,
          examTitle: examTitle.trim(),
          userId: currentUser?.id,
        }),
      });

      const preferredTitle = examTitle.trim();

      if (!res.ok || !res.data || !res.data.success || !res.data.data) {
        // Seamlessly construct the complete exam from the curated Ket Noi Tri Thuc bank if proxy/AI timed out
        const fallbackExam = buildClientFallbackExam({
          subjectId: currentSubject.id,
          subjectName: currentSubject.name,
          grade: selectedGrade,
          examType,
          selectedTopics: topicsPayload,
          code: code || '101',
          durationMinutes,
          customTitle: preferredTitle,
        });
        setGeneratedExam(fallbackExam);
        return;
      }

      const examData = res.data.data;

      // Construct a standardized Exam object
      const formattedExam: Exam = {
        id: `exam_ai_${Date.now()}`,
        title: preferredTitle || examData.title || `Đề Thi Tốt Nghiệp THPT Môn ${currentSubject.name}`,
        subjectId: currentSubject.id,
        code: code || '101',
        durationMinutes: Number(examData.durationMinutes) || durationMinutes,
        totalQuestions: (examData.questions || []).length,
        questions: (examData.questions || []).map((q: any, idx: number) => ({
          ...q,
          id: q.id || `q_ai_${idx + 1}`,
          subjectId: currentSubject.id,
          grade: q.grade || selectedGrade,
          source: 'ai',
        })),
        createdAt: new Date().toISOString(),
        createdBy: 'ai',
        description: examData.description || 'Đề thi được tạo tự động bởi AI theo chuẩn cấu trúc mới của Bộ GD&ĐT.',
        passage: examData.passage,
      };

      setGeneratedExam(formattedExam);
    } catch (err: any) {
      console.warn('Fallback to client exam builder due to error:', err);
      const fallbackExam = buildClientFallbackExam({
        subjectId: currentSubject.id,
        subjectName: currentSubject.name,
        grade: selectedGrade,
        examType,
        selectedTopics: buildSelectedTopicsPayload(),
        code: code || '101',
        durationMinutes,
        customTitle: examTitle.trim(),
      });
      setGeneratedExam(fallbackExam);
    } finally {
      isFinished = true;
      window.clearTimeout(step1Timer);
      window.clearTimeout(step2Timer);
      setLoading(false);
      setLoadingStep('');
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8 pb-12">
      {/* Hero Banner */}
      <div className="bg-gradient-to-r from-indigo-900 via-indigo-800 to-blue-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl shadow-indigo-950/20 relative overflow-hidden">
        <div className="absolute -right-10 -bottom-10 w-64 h-64 bg-indigo-500/20 rounded-full blur-3xl pointer-events-none" />
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/30 border border-indigo-400/30 text-amber-300 text-xs font-bold uppercase tracking-wider mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Tính Năng 1: Tạo Đề Thi Bằng Trí Tuệ Nhân Tạo</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Tạo Đề Thi Tốt Nghiệp THPT Chuẩn Ma Trận Bộ GD&amp;ĐT
          </h1>
          <p className="mt-2 text-indigo-100 text-sm sm:text-base leading-relaxed">
            {isStudent
              ? 'Hệ thống AI tự động biên soạn đề thi theo cấu trúc 3 phần mới nhất: Trắc nghiệm 4 lựa chọn, Trắc nghiệm Đúng/Sai 4 ý, và Trắc nghiệm Trả lời ngắn. Hoàn thành và nộp bài để xem kết quả, đáp án và lời giải chi tiết.'
              : 'Hệ thống AI tự động biên soạn đề thi theo cấu trúc 3 phần mới nhất: Trắc nghiệm 4 lựa chọn, Trắc nghiệm Đúng/Sai 4 ý, và Trắc nghiệm Trả lời ngắn. Kèm đáp án và lời giải chi tiết từng bước.'}
          </p>
        </div>
      </div>

      {!generatedExam ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Controls - 2 Cols */}
          <div className="lg:col-span-2 space-y-6">
            {/* 1. Subject Selection */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <label className="text-sm font-bold text-slate-800 uppercase tracking-wide flex items-center gap-2">
                  <span className="w-6 h-6 rounded-md bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs">
                    1
                  </span>
                  Chọn Môn Thi Tốt Nghiệp
                </label>
                <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-800">
                  Chuẩn SGK &amp; YCCĐ: Kết Nối Tri Thức Với Cuộc Sống
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {SUBJECTS.map((sub) => {
                  const isSelected = sub.id === selectedSubjectId;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => handleSubjectChange(sub.id)}
                      className={`p-3 rounded-xl border text-left transition-all relative ${
                        isSelected
                          ? 'border-indigo-600 bg-indigo-50/80 ring-2 ring-indigo-500/20 shadow-xs'
                          : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`font-bold text-sm ${isSelected ? 'text-indigo-900' : 'text-slate-800'}`}>
                          {sub.name}
                        </span>
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-indigo-600" />}
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">{sub.topics[0]}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Format & Exam Scope */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-5">
              <label className="text-sm font-bold text-slate-800 uppercase tracking-wide flex items-center gap-2">
                <span className="w-6 h-6 rounded-md bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs">
                  2
                </span>
                Cấu Trúc Đề &amp; Thời Gian
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div
                  onClick={() => setExamType('standard')}
                  className={`p-4 rounded-xl border cursor-pointer transition-all ${
                    examType === 'standard'
                      ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-500/20'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-slate-900">
                      {is22QuestionSubject
                        ? 'Đề Chuẩn BGD: 12 TN + 4 Đúng/Sai + 6 Trả lời ngắn'
                        : selectedSubjectId === 'tinhoc' || currentSubject.standardStructure?.part3Count === 0
                        ? 'Đề Chuẩn BGD: 24 TN + 4 Đúng/Sai'
                        : 'Đề Thi Chuẩn Bộ GD&ĐT'}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                      {is22QuestionSubject ? '22 Câu' : selectedSubjectId === 'tinhoc' || currentSubject.standardStructure?.part3Count === 0 ? '28 Câu' : 'Khuyên Dùng'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {is22QuestionSubject
                      ? 'Gồm 12 câu trắc nghiệm 4 lựa chọn (Phần I - 3.0đ), 4 câu đúng sai (Phần II - 4.0đ) và 6 câu trả lời ngắn (Phần III - 3.0đ, 0.5đ/câu). Tổng 22 câu (10.0 điểm).'
                      : selectedSubjectId === 'tinhoc' || currentSubject.standardStructure?.part3Count === 0
                      ? 'Gồm 24 câu hỏi trắc nghiệm 4 lựa chọn (Phần I - 6.0 điểm) và 4 câu hỏi đúng sai (Phần II - 4.0 điểm). Thời gian: 50 phút.'
                      : 'Đầy đủ 3 phần: Phần I (Trắc nghiệm), Phần II (Đúng/Sai), Phần III (Trả lời ngắn).'}
                  </p>
                </div>

                <div
                  onClick={() => setExamType('mini')}
                  className={`p-4 rounded-xl border cursor-pointer transition-all ${
                    examType === 'mini'
                      ? 'border-indigo-600 bg-indigo-50/50 ring-2 ring-indigo-500/20'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-slate-900">Đề Rút Gọn / Ôn Chuyên Đề</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800">
                      Nhanh
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    Số lượng câu tinh gọn (10 câu), phù hợp ôn tập nhanh từng phần trong 20-30 phút.
                  </p>
                </div>
              </div>

              {/* Exam Title */}
              <div className="pt-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Tên đề thi (Tùy chọn – để trống hệ thống sẽ tự đặt tên chuẩn)
                </label>
                <input
                  type="text"
                  value={examTitle}
                  onChange={(e) => setExamTitle(e.target.value)}
                  placeholder={`VD: Đề kiểm tra giữa kì I – ${currentSubject.name} ${selectedGrade} (Lần 1)`}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm font-semibold text-slate-900 placeholder:text-slate-400 placeholder:font-normal focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>

              {/* Time & Code */}
              <div className="grid grid-cols-2 gap-4 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Thời gian làm bài (Phút)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min={10}
                      max={180}
                      value={durationMinutes}
                      onChange={(e) => setDurationMinutes(Number(e.target.value) || 50)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                    />
                    <Clock className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Mã đề thi
                  </label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="101"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                  />
                </div>
              </div>
            </div>

            {/* Specialized Banner for Tin học when selected */}
            {selectedSubjectId === 'tinhoc' && (
              <div className="bg-gradient-to-r from-violet-50 via-purple-50 to-indigo-50 rounded-2xl p-5 border-2 border-violet-200 shadow-xs space-y-3">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-violet-600 text-white flex items-center justify-center font-bold text-xs">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-extrabold uppercase tracking-wider text-violet-800">
                      Bám Sát 100% Yêu Cầu Cần Đạt (YCCĐ) &amp; Sách Giáo Khoa Đính Kèm
                    </span>
                    <h4 className="text-sm font-bold text-slate-900">
                      Tin học 10 - 11 - 12 (Bộ sách Kết nối tri thức với cuộc sống)
                    </h4>
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">
                  Đề thi do AI sinh sẽ lấy chuẩn xác ngữ liệu, định nghĩa và bài tập từ 3 cuốn SGK: <strong>Trí tuệ nhân tạo (AI)</strong>, <strong>Thiết bị mạng &amp; Giao thức TCP/IP</strong>, <strong>HTML/CSS thiết kế Web</strong>, <strong>CSDL &amp; SQL (HeidiSQL)</strong>, <strong>Lập trình Python</strong>, và <strong>Quy tắc ứng xử mạng (QĐ 874/QĐ-BTTTT)</strong>.
                </p>

                {/* Quick Topic Presets for Tin học */}
                <div className="pt-2 border-t border-violet-200/60 space-y-2">
                  <div className="text-[11px] font-bold text-violet-900 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>Chọn nhanh ma trận theo yêu cầu đề thi tốt nghiệp:</span>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => applyTinHocPreset('grad')}
                      className="px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white font-bold shadow-xs transition-all hover:scale-[1.02]"
                    >
                      Đề Chuẩn Tốt Nghiệp (Tin 12 + Python Tin 10 + CSDL/SQL Tin 11)
                    </button>
                    <button
                      type="button"
                      onClick={() => applyTinHocPreset('g12')}
                      className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-violet-100 text-violet-800 font-semibold border border-violet-300 transition-colors"
                    >
                      Chỉ Tin học 12
                    </button>
                    <button
                      type="button"
                      onClick={() => applyTinHocPreset('python')}
                      className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-violet-100 text-violet-800 font-semibold border border-violet-300 transition-colors"
                    >
                      Chủ đề 5 Tin 10: Python
                    </button>
                    <button
                      type="button"
                      onClick={() => applyTinHocPreset('sql')}
                      className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-violet-100 text-violet-800 font-semibold border border-violet-300 transition-colors"
                    >
                      Chủ đề 4 Tin 11: CSDL &amp; SQL
                    </button>
                    <button
                      type="button"
                      onClick={() => applyTinHocPreset('web')}
                      className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-violet-100 text-violet-800 font-semibold border border-violet-300 transition-colors"
                    >
                      Chủ đề 4 Tin 12: HTML &amp; CSS
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 3. Grade, Topic & Exact Lesson Selection (KNTT) */}
            <CurriculumTopicSelector
              subjectId={selectedSubjectId}
              subjectName={currentSubject.name}
              selectedGrade={selectedGrade}
              onChangeGrade={setSelectedGrade}
              selectedLessonIds={selectedLessonIds}
              onChangeSelectedLessonIds={setSelectedLessonIds}
            />
          </div>

          {/* Right Sidebar - Cognitive Levels & Action */}
          <div className="space-y-6">
            {/* Cognitive Matrix Distribution */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wide flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-indigo-600" />
                  Ma Trận Mức Độ Nhận Thức
                </h3>
              </div>

              <p className="text-xs text-slate-500">
                Tỷ lệ phân bổ độ khó theo định hướng chuẩn khảo thí quốc gia:
              </p>

              <div className="space-y-4">
                {/* Nhận biết */}
                <div>
                  <div className="flex justify-between text-xs font-semibold mb-1">
                    <span className="text-emerald-700">1. Nhận biết</span>
                    <span className="text-slate-700">{difficultyDist.nhan_biet}%</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-emerald-500 h-full rounded-full transition-all"
                      style={{ width: `${difficultyDist.nhan_biet}%` }}
                    />
                  </div>
                </div>

                {/* Thông hiểu */}
                <div>
                  <div className="flex justify-between text-xs font-semibold mb-1">
                    <span className="text-blue-700">2. Thông hiểu</span>
                    <span className="text-slate-700">{difficultyDist.thong_hieu}%</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-blue-500 h-full rounded-full transition-all"
                      style={{ width: `${difficultyDist.thong_hieu}%` }}
                    />
                  </div>
                </div>

                {/* Vận dụng */}
                <div>
                  <div className="flex justify-between text-xs font-semibold mb-1">
                    <span className="text-amber-700">3. Vận dụng</span>
                    <span className="text-slate-700">{difficultyDist.van_dung}%</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-amber-500 h-full rounded-full transition-all"
                      style={{ width: `${difficultyDist.van_dung}%` }}
                    />
                  </div>
                </div>

                {/* Vận dụng cao */}
                <div>
                  <div className="flex justify-between text-xs font-semibold mb-1">
                    <span className="text-rose-700">4. Vận dụng cao (Phân hóa)</span>
                    <span className="text-slate-700">{difficultyDist.van_dung_cao}%</span>
                  </div>
                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-rose-500 h-full rounded-full transition-all"
                      style={{ width: `${difficultyDist.van_dung_cao}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Presets */}
              <div className="pt-2 border-t border-slate-100 flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setDifficultyDist({ nhan_biet: 40, thong_hieu: 30, van_dung: 20, van_dung_cao: 10 })
                  }
                  className="flex-1 py-1.5 px-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors"
                >
                  Chuẩn Bộ (4-3-2-1)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDifficultyDist({ nhan_biet: 20, thong_hieu: 30, van_dung: 30, van_dung_cao: 20 })
                  }
                  className="flex-1 py-1.5 px-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors"
                >
                  Nâng Cao 8+
                </button>
              </div>
            </div>

            {/* Custom AI Prompt Notes */}
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-3">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                Ghi chú thêm cho AI (Tùy chọn)
              </label>
              <textarea
                value={customNotes}
                onChange={(e) => setCustomNotes(e.target.value)}
                placeholder="VD: Cho nhiều bài toán thực tế về kinh tế, tối ưu hóa hoặc các câu hỏi mô phỏng thí nghiệm thực hành..."
                rows={3}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs text-slate-800 placeholder:text-slate-400 focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
            </div>

            {/* Informatics MoET Distribution Note */}
            {selectedSubjectId === 'tinhoc' && (
              <div className="p-4 rounded-xl bg-violet-50 border border-violet-200 text-xs text-violet-950 space-y-2">
                <div className="font-extrabold flex items-center gap-1.5 text-violet-900">
                  <CheckCircle2 className="w-4 h-4 text-violet-600 shrink-0" />
                  <span>Quy Tắc Ra Đề Chuẩn Bộ GD&amp;ĐT (Tin Học):</span>
                </div>
                <div className="space-y-1 text-[11px] text-violet-900 font-medium bg-white/70 p-2.5 rounded-lg border border-violet-100">
                  <p>• <strong>Tin học 10:</strong> 3 câu trắc nghiệm (0,75 điểm)</p>
                  <p>• <strong>Tin học 11:</strong> 3 câu trắc nghiệm (0,75 điểm) + 1 câu đúng sai (1,0 điểm)</p>
                  <p>• <strong>Tin học 12:</strong> 18 câu trắc nghiệm (4,5 điểm) + 3 câu đúng sai (3,0 điểm)</p>
                  <p className="pt-1 border-t border-violet-200 text-violet-950 font-bold">
                    ➔ Tổng: 24 câu TN (6,0đ) + 4 câu Đ/S (4,0đ) = 28 câu (10,0đ - 50 phút).
                  </p>
                </div>
              </div>
            )}

            {/* 22-Question Subjects MoET Distribution Note */}
            {is22QuestionSubject && (
              <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 text-xs text-indigo-950 space-y-2">
                <div className="font-extrabold flex items-center gap-1.5 text-indigo-900">
                  <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span>Quy Tắc Ra Đề Chuẩn Bộ GD&amp;ĐT ({currentSubject.name} - SGK Kết Nối Tri Thức):</span>
                </div>
                <div className="space-y-1 text-[11px] text-indigo-900 font-medium bg-white/70 p-2.5 rounded-lg border border-indigo-100">
                  <p>• <strong>Phần I:</strong> 12 câu trắc nghiệm 4 lựa chọn (3,0 điểm - 0,25đ/câu)</p>
                  <p>• <strong>Phần II:</strong> 4 câu đúng sai 4 ý (4,0 điểm - 1 ý = 0.1đ, 2 ý = 0.25đ, 3 ý = 0.5đ, 4 ý = 1.0đ)</p>
                  <p>• <strong>Phần III:</strong> 6 câu trả lời ngắn điền kết quả (3,0 điểm - 0,5đ/câu)</p>
                  <p>• <strong>Nội dung:</strong> Bám sát 100% YCCĐ bộ sách <strong>Kết Nối Tri Thức Với Cuộc Sống</strong></p>
                  <p className="pt-1 border-t border-indigo-200 text-indigo-950 font-bold">
                    ➔ Tổng: Đúng 22 câu hỏi (10,0 điểm - {durationMinutes} phút).
                  </p>
                </div>
              </div>
            )}

            {/* 28-Question Subjects MoET Distribution Note (Công nghệ CN, Công nghệ NN, Lịch sử, GDKT&PL) */}
            {['congnghe_cn', 'congnghe_nn', 'lichsu', 'gdktpl'].includes(selectedSubjectId) && (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 space-y-2">
                <div className="font-extrabold flex items-center gap-1.5 text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Quy Tắc Ra Đề Chuẩn Bộ GD&amp;ĐT ({currentSubject.name} - SGK Kết Nối Tri Thức):</span>
                </div>
                <div className="space-y-1 text-[11px] text-emerald-900 font-medium bg-white/70 p-2.5 rounded-lg border border-emerald-100">
                  <p>• <strong>Phần I:</strong> 24 câu trắc nghiệm 4 lựa chọn (6,0 điểm - 0,25đ/câu)</p>
                  <p>• <strong>Phần II:</strong> 4 câu đúng sai 4 ý (4,0 điểm - 1 ý = 0.1đ, 2 ý = 0.25đ, 3 ý = 0.5đ, 4 ý = 1.0đ)</p>
                  <p>• <strong>Nội dung:</strong> Bám sát 100% YCCĐ bộ sách <strong>Kết Nối Tri Thức Với Cuộc Sống</strong></p>
                  <p className="pt-1 border-t border-emerald-200 text-emerald-950 font-bold">
                    ➔ Tổng: Đúng 28 câu hỏi (10,0 điểm - {durationMinutes} phút).
                  </p>
                </div>
              </div>
            )}

            {/* English 40-Question Distribution Note (Global Success - Kết nối tri thức) */}
            {selectedSubjectId === 'tienganh' && (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-950 space-y-2">
                <div className="font-extrabold flex items-center gap-1.5 text-rose-900">
                  <CheckCircle2 className="w-4 h-4 text-rose-600 shrink-0" />
                  <span>Quy Tắc Ra Đề Chuẩn Bộ GD&amp;ĐT (Tiếng Anh 12 – Global Success / Kết Nối Tri Thức):</span>
                </div>
                <div className="space-y-1 text-[11px] text-rose-900 font-medium bg-white/70 p-2.5 rounded-lg border border-rose-100">
                  <p>• <strong>Phần I:</strong> 40 câu trắc nghiệm 4 lựa chọn (10,0 điểm - 0,25đ/câu)</p>
                  <p>• <strong>Nội dung:</strong> Bám sát 10 Units SGK <strong>Tiếng Anh 12 – Global Success (Kết nối tri thức với cuộc sống)</strong></p>
                  <p className="pt-1 border-t border-rose-200 text-rose-950 font-bold">
                    ➔ Tổng: Đúng 40 câu hỏi (10,0 điểm - {durationMinutes} phút).
                  </p>
                </div>
              </div>
            )}

            {/* Error Message */}
            {error && (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="button"
              disabled={loading}
              onClick={handleGenerate}
              className={`w-full py-4 px-6 rounded-2xl font-bold text-base flex items-center justify-center gap-3 transition-all shadow-lg ${
                loading
                  ? 'bg-slate-300 text-slate-500 cursor-not-allowed shadow-none'
                  : 'bg-gradient-to-r from-indigo-600 via-indigo-700 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white shadow-indigo-500/25 hover:shadow-indigo-500/40 hover:-translate-y-0.5 active:translate-y-0'
              }`}
            >
              {loading ? (
                <>
                  <RefreshCw className="w-5 h-5 animate-spin" />
                  <span>Đang sinh đề thi...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5 text-amber-300" />
                  <span>
                    {is22QuestionSubject
                      ? 'Ra Đề (Chuẩn 12 TN + 4 Đ/S + 6 Ngắn)'
                      : ['tinhoc', 'congnghe_cn', 'congnghe_nn', 'lichsu', 'gdktpl'].includes(selectedSubjectId)
                      ? 'Ra Đề (Chuẩn 24 TN + 4 Đúng Sai)'
                      : 'Ra Đề Bằng AI'}
                  </span>
                </>
              )}
            </button>

            {loading && (
              <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-900 text-xs space-y-2 animate-pulse">
                <div className="flex items-center gap-2 font-semibold">
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  <span>AI đang làm việc...</span>
                </div>
                <p className="text-indigo-700">{loadingStep}</p>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Preview Generated Exam */
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden space-y-6 p-6 sm:p-8">
          {/* Header of preview */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800">
                  Mã đề: {generatedExam.code}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                  {generatedExam.totalQuestions} câu hỏi
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                  {generatedExam.durationMinutes} phút
                </span>
                {generatedExam.createdAt && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                    <Calendar className="w-3 h-3 text-amber-600" />
                    <span>Tạo lúc: {formatExamCreatedAt(generatedExam.createdAt)}</span>
                  </span>
                )}
              </div>
              {isEditingPreviewTitle ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = previewTitleDraft.trim();
                    if (trimmed) {
                      setGeneratedExam((prev) => (prev ? { ...prev, title: trimmed } : prev));
                      setExamTitle(trimmed);
                    }
                    setIsEditingPreviewTitle(false);
                  }}
                  className="mt-2 flex flex-wrap items-center gap-2"
                >
                  <input
                    type="text"
                    value={previewTitleDraft}
                    onChange={(e) => setPreviewTitleDraft(e.target.value)}
                    placeholder="Nhập tên đề thi mới..."
                    autoFocus
                    className="flex-1 min-w-[240px] px-3 py-1.5 border-2 border-indigo-400 rounded-xl text-base font-bold text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Lưu tên</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingPreviewTitle(false)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Hủy</span>
                  </button>
                </form>
              ) : (
                <div className="flex items-start gap-2 mt-2">
                  <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
                    {generatedExam.title}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewTitleDraft(generatedExam.title);
                      setIsEditingPreviewTitle(true);
                    }}
                    className="mt-0.5 shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 transition-colors"
                    title="Đổi tên đề thi trước khi lưu hoặc xuất file"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Đổi tên</span>
                  </button>
                </div>
              )}
              <p className="text-xs text-slate-500 mt-1">{generatedExam.description}</p>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  const examWithAuthor: Exam = {
                    ...generatedExam,
                    authorId: currentUser?.id || 'system',
                    authorName: currentUser?.name || (isStudent ? 'Học sinh' : 'Giáo viên'),
                    isPublic: false,
                  };
                  onExamCreated(examWithAuthor, true);
                }}
                className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-md shadow-emerald-500/20 transition-all hover:scale-[1.02]"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>{isStudent ? 'Làm Bài Ôn Tập' : 'Thi Ngay'}</span>
              </button>

              {!isStudent && (
                <button
                  type="button"
                  onClick={() => {
                    const examWithAuthor: Exam = {
                      ...generatedExam,
                      authorId: currentUser?.id || 'system',
                      authorName: currentUser?.name || 'Giáo viên',
                      isPublic: false,
                    };
                    onExamCreated(examWithAuthor, false);
                    setSaveNotice('Đề thi đã được lưu thành công vào Kho Đề của bạn!');
                  }}
                  className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition-colors"
                >
                  <Save className="w-4 h-4" />
                  <span>Lưu Vào Kho Đề</span>
                </button>
              )}

              <ExamExportButtons
                exam={generatedExam}
                subjectName={currentSubject.name}
                targetElementId="ai-exam-printable-area"
                hideAnswers={isStudent}
              />

              {!isStudent && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const examWithAuthor: Exam = {
                        ...generatedExam,
                        authorId: currentUser?.id || 'system',
                        authorName: currentUser?.name || 'Giáo viên',
                        isPublic: false,
                      };
                      storageService.addExam(examWithAuthor);
                      logTeacherActivity(
                        currentUser,
                        'exam_share',
                        `Mở giao bài (Link/QR): "${examWithAuthor.title}"`
                      );
                      setShowShareModal(true);
                    }}
                    className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 transition-colors"
                    title="Gửi đề thi này cho học sinh làm bài bằng Link hoặc Mã QR"
                  >
                    <QrCode className="w-4 h-4 text-emerald-600" />
                    <span>Giao Bài (Link / QR)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowStatsModal(true)}
                    className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 transition-colors"
                    title="Xem thống kê kết quả của đề thi này"
                  >
                    <BarChart3 className="w-4 h-4 text-amber-600" />
                    <span>Thống Kê Kết Quả</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  setSaveNotice(null);
                  setGeneratedExam(null);
                }}
                className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-sm font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
              >
                Tạo Đề Khác
              </button>
            </div>
          </div>

          {isStudent && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Chế độ ôn tập học sinh: Đề tạo ra chỉ hiển thị câu hỏi (chưa hiện đáp án). Bấm <strong>Làm Bài Ôn Tập</strong> và nộp bài để xem kết quả, đáp án kèm giải thích chi tiết; đề không cần lưu vào hệ thống.
              </span>
            </div>
          )}

          {saveNotice && (
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs sm:text-sm font-semibold">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{saveNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setSaveNotice(null)}
                className="p-1 rounded-lg text-emerald-700 hover:bg-emerald-100"
                aria-label="Đóng thông báo"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Printable Exam Paper Container for PDF / Print Capture */}
          <div id="ai-exam-printable-area" className="space-y-6 bg-white p-2 sm:p-4 rounded-2xl">
            {/* Passage for Literature / Reading Comprehension if present */}
            {generatedExam.passage && (
              <div className="p-5 bg-amber-50/70 border border-amber-200 rounded-2xl">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-900 mb-2">
                  Ngữ Liệu Đọc Hiểu
                </h4>
                <p className="text-xs sm:text-sm text-slate-800 leading-relaxed italic whitespace-pre-line font-serif">
                  {generatedExam.passage}
                </p>
              </div>
            )}

            {/* Official MoET Exam Header */}
            <MoETExamHeader exam={generatedExam} subjectName={currentSubject.name} />

          {/* List of Questions in the Generated Exam with Official MoET Section Banners */}
          {(() => {
            const mcCount = generatedExam.questions.filter((item) => item.type === 'multiple_choice').length;
            const tfCount = generatedExam.questions.filter((item) => item.type === 'true_false').length;
            const saCount = generatedExam.questions.filter((item) => item.type === 'short_answer').length;
            const formatScore = (val: number) =>
              val.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 2 });

            return (
          <div className="space-y-6">
            {/* Section I Banner */}
            {mcCount > 0 && (
              <div className="p-3.5 bg-emerald-50/80 border-l-4 border-emerald-600 rounded-r-xl">
                <p className="font-extrabold text-xs sm:text-sm text-emerald-950 uppercase">
                  PHẦN I. Thí sinh trả lời từ câu 1 đến câu {mcCount}. Mỗi câu hỏi thí sinh chỉ chọn một phương án.
                </p>
                <p className="text-[11px] text-emerald-800 italic mt-0.5">
                  (Mỗi câu trả lời đúng thí sinh được 0,25 điểm - Tổng {formatScore(mcCount * 0.25)} điểm)
                </p>
              </div>
            )}

            {generatedExam.questions.map((q, idx) => {
              const diff = DIFFICULTY_LABELS[q.difficulty] || DIFFICULTY_LABELS.thong_hieu;
              const typeInfo = QUESTION_TYPE_LABELS[q.type] || QUESTION_TYPE_LABELS.multiple_choice;
              const isFirstTF = q.type === 'true_false' && (idx === 0 || generatedExam.questions[idx - 1].type !== 'true_false');
              const tfIndex = q.type === 'true_false'
                ? generatedExam.questions.slice(0, idx + 1).filter(item => item.type === 'true_false').length
                : 0;
              const isFirstSA = q.type === 'short_answer' && (idx === 0 || generatedExam.questions[idx - 1].type !== 'short_answer');
              const saIndex = q.type === 'short_answer'
                ? generatedExam.questions.slice(0, idx + 1).filter(item => item.type === 'short_answer').length
                : 0;

              return (
                <React.Fragment key={q.id || idx}>
                  {/* Section II Banner when entering Part II */}
                  {isFirstTF && (
                    <div className="p-3.5 bg-teal-50/80 border-l-4 border-teal-600 rounded-r-xl mt-8">
                      <p className="font-extrabold text-xs sm:text-sm text-teal-950 uppercase">
                        PHẦN II. Thí sinh trả lời từ câu 1 đến câu {tfCount}. Trong mỗi ý a), b), c), d) ở mỗi câu, thí sinh chọn đúng hoặc sai.
                      </p>
                      <div className="text-[11px] text-teal-800 space-y-0.5 mt-1 font-medium">
                        <p>- Thí sinh chỉ lựa chọn chính xác 01 ý trong 01 câu hỏi được 0,10 điểm.</p>
                        <p>- Thí sinh chỉ lựa chọn chính xác 02 ý trong 01 câu hỏi được 0,25 điểm.</p>
                        <p>- Thí sinh chỉ lựa chọn chính xác 03 ý trong 01 câu hỏi được 0,50 điểm.</p>
                        <p>- Thí sinh lựa chọn chính xác cả 04 ý trong 01 câu hỏi được 1,00 điểm. (Tổng {formatScore(tfCount * 1.0)} điểm)</p>
                      </div>
                    </div>
                  )}

                  {/* Section III Banner when entering Part III */}
                  {isFirstSA && (
                    <div className="p-3.5 bg-indigo-50/80 border-l-4 border-indigo-600 rounded-r-xl mt-8">
                      <p className="font-extrabold text-xs sm:text-sm text-indigo-950 uppercase">
                        PHẦN III. Thí sinh trả lời từ câu 1 đến câu {saCount}.
                      </p>
                      <p className="text-[11px] text-indigo-800 italic mt-0.5 font-medium">
                        (Mỗi câu trả lời đúng thí sinh được 0,50 điểm - Tổng {formatScore(saCount * 0.5)} điểm)
                      </p>
                    </div>
                  )}

                  <div className="p-5 rounded-2xl border border-slate-200 hover:border-slate-300 transition-all bg-white space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-7 h-7 rounded-lg bg-indigo-600 text-white font-extrabold text-xs flex items-center justify-center">
                          {q.type === 'true_false' ? `Câu ${tfIndex}` : q.type === 'short_answer' ? `Câu ${saIndex}` : idx + 1}
                        </span>
                        {(q.type === 'true_false' || q.type === 'short_answer') && (
                          <span className="text-[11px] font-semibold text-slate-500">
                            (Câu {idx + 1} trong đề)
                          </span>
                        )}
                        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full border bg-slate-50 text-slate-700">
                          {typeInfo.label}
                        </span>
                        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${diff.color}`}>
                          {diff.label}
                        </span>
                        {q.grade && (
                          <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            Lớp {q.grade}
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-slate-500 font-medium">{q.topic}</span>
                    </div>

                    {/* Question Content */}
                    <div className="text-sm sm:text-base font-medium text-slate-900">
                      <MathRenderer content={q.content} />
                    </div>

                    {/* Multiple Choice Options */}
                    {q.type === 'multiple_choice' && q.options && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        {q.options.map((opt, oIdx) => {
                          const isCorrect = !isStudent && q.correctAnswer === oIdx;
                          return (
                            <div
                              key={oIdx}
                              className={`p-2.5 rounded-xl border text-xs sm:text-sm font-medium flex items-start gap-2 ${
                                isCorrect
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold'
                                  : 'bg-slate-50 border-slate-200 text-slate-800'
                              }`}
                            >
                              <span className="w-5 h-5 rounded-full bg-white border border-slate-300 text-slate-700 flex items-center justify-center text-xs shrink-0 font-bold">
                                {String.fromCharCode(65 + oIdx)}
                              </span>
                              <div className="flex-1">
                                <MathRenderer content={opt} inline />
                                {isCorrect && (
                                  <span className="ml-2 text-[10px] text-emerald-700 font-bold">
                                    ✓ (Đáp án đúng)
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* True/False Statements (Part II) */}
                    {q.type === 'true_false' && q.subQuestions && (
                      <div className="space-y-1.5 pt-1">
                        {q.subQuestions.map((sq, sqIdx) => (
                          <div
                            key={sqIdx}
                            className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm"
                          >
                            <div className="flex items-start gap-2 pr-2">
                              <span className="font-bold text-indigo-700 uppercase">
                                {sq.label})
                              </span>
                              <MathRenderer content={sq.content} inline />
                            </div>
                            {!isStudent && (
                              <span
                                className={`px-2.5 py-1 rounded-md font-bold text-xs shrink-0 ${
                                  sq.isCorrect
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-rose-100 text-rose-800'
                                }`}
                              >
                                {sq.isCorrect ? 'ĐÚNG' : 'SAI'}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Short Answer (Part III) */}
                    {q.type === 'short_answer' && (
                      isStudent ? (
                        <div className="p-3 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-xs sm:text-sm font-medium text-slate-500">
                          Đáp án: ........................................
                        </div>
                      ) : (
                        <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs sm:text-sm font-medium text-amber-950 flex items-center gap-2">
                          <span className="font-bold">Đáp án điền:</span>
                          <span className="font-mono bg-white px-2.5 py-0.5 rounded border border-amber-300 font-bold text-indigo-700">
                            {String(q.correctAnswer)}
                          </span>
                        </div>
                      )
                    )}

                    {/* Explanation Collapsible / Visible (hidden for students before submission) */}
                    {!isStudent && (q.explanation || (q.type === 'true_false' && q.subQuestions && q.subQuestions.length > 0)) && (
                      <div className="pt-2 border-t border-slate-100">
                        <details className="text-xs group">
                          <summary className="font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer flex items-center gap-1.5 select-none">
                            <HelpCircle className="w-3.5 h-3.5" />
                            <span>Xem Lời Giải Chi Tiết</span>
                          </summary>
                          <div className="mt-2 p-3 bg-slate-50 rounded-xl border border-slate-200 text-slate-700 leading-relaxed font-sans space-y-1.5">
                            {q.explanation && <MathRenderer content={q.explanation} />}
                            {q.type === 'true_false' && q.subQuestions && q.subQuestions.length > 0 && (
                              <TrueFalseExplanationList subQuestions={q.subQuestions} compact />
                            )}
                          </div>
                        </details>
                      </div>
                    )}
                  </div>
                </React.Fragment>
              );
            })}
          </div>
            );
          })()}

          {/* Official MoET Answer Key & Grading Scale Table (hidden for students before submission) */}
          {!isStudent && <MoETAnswerKeyTable exam={generatedExam} />}

          {/* Official MoET Exam Matrix and Specification Table (CV 7991/BGDĐT-GDTrH) */}
          {!isStudent && <MoETExamMatrixTable exam={generatedExam} />}
        </div>

        {showStatsModal && (
          <ExamStatisticsModal
            exam={generatedExam}
            submissions={submissions}
            isOpen={showStatsModal}
            onClose={() => setShowStatsModal(false)}
            onTakeExam={(ex) => onExamCreated(ex, true)}
            onOpenShareModal={() => {
              setShowStatsModal(false);
              setShowShareModal(true);
            }}
          />
        )}

        {showShareModal && (
          <ShareExamModal
            exam={generatedExam}
            isOpen={showShareModal}
            onClose={() => setShowShareModal(false)}
          />
        )}
      </div>
      )}
    </div>
  );
};
