import React, { useState, useMemo, useEffect } from 'react';
import {
  BookOpen,
  BookMarked,
  ChevronDown,
  ChevronRight,
  Search,
  CheckCircle2,
  Circle,
  Sparkles,
  RefreshCw,
  Loader2,
  Lightbulb,
  Target,
  FlaskConical,
  AlertTriangle,
  HelpCircle,
  ChevronLeft,
  Printer,
  StickyNote,
  Layers,
  X,
  Menu,
  RotateCcw,
} from 'lucide-react';
import { SubjectId, SubQuestionItem } from '../types/exam';
import { User } from '../types/auth';
import { SUBJECTS } from '../data/subjects';
import {
  GRADE_LEVELS,
  GradeLevel,
  CurriculumTopic,
  CurriculumLesson,
  getCurriculumForSubjectAndGrade,
  getGradeBookSubtitle,
  getTotalLessonsCount,
} from '../data/knttCurriculum';
import { MathRenderer } from './MathRenderer';
import { TrueFalseExplanationList } from './TrueFalseExplanationList';
import { TheoryMindMap, TheoryMindMapData } from './TheoryMindMap';
import { safeFetchJson } from '../utils/safeFetchJson';

interface TheorySection {
  heading: string;
  content: string;
}

interface TheoryExample {
  label: string;
  content: string;
}

interface TheoryQuickCheck {
  type?: 'multiple_choice' | 'true_false' | 'short_answer';
  difficulty?: 'nhan_biet' | 'thong_hieu' | 'van_dung';
  question: string;
  options: string[];
  correctIndex: number;
  correctAnswer?: string;
  subQuestions?: SubQuestionItem[];
  explanation: string;
}

const SHORT_ANSWER_SUBJECTS = new Set<SubjectId>([
  'toan',
  'vatly',
  'hoahoc',
  'sinhhoc',
  'diali',
]);

function isShortAnswerCorrect(userInput: string, expected: string): boolean {
  const normalize = (val: string) =>
    val
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '')
      .replace(/,/g, '.')
      .replace(/−/g, '-');
  const u = normalize(userInput);
  const e = normalize(expected);
  if (!u || !e) return false;
  if (u === e) return true;
  const uNum = Number(u);
  const eNum = Number(e);
  if (Number.isFinite(uNum) && Number.isFinite(eNum)) {
    return Math.abs(uNum - eNum) < 1e-4;
  }
  return false;
}

interface LessonTheoryData {
  objectives: string[];
  keyPoints: TheorySection[];
  mindMap?: TheoryMindMapData;
  formulasOrExamples: TheoryExample[];
  tipsAndMistakes: string[];
  quickCheck: TheoryQuickCheck[];
  generatedAt?: string;
}

interface TheoryReviewViewProps {
  currentUser: User | null;
}

const STORAGE_CACHE_KEY = 'thpt_theory_cache_v3';
const STORAGE_PROGRESS_KEY = 'thpt_theory_progress_v1';
const STORAGE_NOTES_KEY = 'thpt_theory_notes_v1';
const STORAGE_PREFS_KEY = 'thpt_theory_prefs_v1';

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key: string, value: any): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors gracefully
  }
}

export const TheoryReviewView: React.FC<TheoryReviewViewProps> = ({ currentUser }) => {
  const userScope = currentUser?.id || 'default';

  const savedPrefs = useMemo(
    () => readJsonStorage<{ subjectId?: SubjectId; grade?: GradeLevel }>(STORAGE_PREFS_KEY, {}),
    []
  );

  const [subjectId, setSubjectId] = useState<SubjectId>(
    savedPrefs.subjectId && SUBJECTS.some((s) => s.id === savedPrefs.subjectId)
      ? savedPrefs.subjectId
      : 'toan'
  );
  const [grade, setGrade] = useState<GradeLevel>(
    savedPrefs.grade && GRADE_LEVELS.includes(savedPrefs.grade) ? savedPrefs.grade : 12
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [trackFilter, setTrackFilter] = useState<'all' | 'chung' | 'ict' | 'cs'>('all');
  const [expandedTopics, setExpandedTopics] = useState<Record<string, boolean>>({});
  const [selectedLessonId, setSelectedLessonId] = useState<string>('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Cached AI theory sheets, user progress, and personal notes
  const [theoryCache, setTheoryCache] = useState<Record<string, LessonTheoryData>>(() =>
    readJsonStorage(STORAGE_CACHE_KEY, {})
  );
  const [completedMap, setCompletedMap] = useState<Record<string, Record<string, boolean>>>(() =>
    readJsonStorage(STORAGE_PROGRESS_KEY, {})
  );
  const [notesMap, setNotesMap] = useState<Record<string, Record<string, string>>>(() =>
    readJsonStorage(STORAGE_NOTES_KEY, {})
  );
  const [showNotes, setShowNotes] = useState(false);

  const [isLoadingTheory, setIsLoadingTheory] = useState(false);
  const [theoryError, setTheoryError] = useState<string | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [tfAnswers, setTfAnswers] = useState<Record<number, Record<string, boolean>>>({});
  const [tfChecked, setTfChecked] = useState<Record<number, boolean>>({});
  const [saAnswers, setSaAnswers] = useState<Record<number, string>>({});
  const [saChecked, setSaChecked] = useState<Record<number, boolean>>({});

  const currentSubject = useMemo(
    () => SUBJECTS.find((s) => s.id === subjectId) || SUBJECTS[0],
    [subjectId]
  );

  const allTopics = useMemo(
    () => getCurriculumForSubjectAndGrade(subjectId, grade),
    [subjectId, grade]
  );

  const hasTracks = useMemo(
    () => allTopics.some((t) => t.track === 'ict' || t.track === 'cs'),
    [allTopics]
  );

  // Filter topics by track and search query
  const filteredTopics = useMemo<CurriculumTopic[]>(() => {
    const q = searchQuery.trim().toLowerCase();
    return allTopics
      .filter((t) => {
        if (hasTracks && trackFilter !== 'all') {
          return (t.track || 'chung') === trackFilter;
        }
        return true;
      })
      .map((t) => {
        if (!q) return t;
        const topicMatch = t.title.toLowerCase().includes(q);
        const matchingLessons = topicMatch
          ? t.lessons
          : t.lessons.filter((l) => l.title.toLowerCase().includes(q));
        return { ...t, lessons: matchingLessons };
      })
      .filter((t) => t.lessons.length > 0);
  }, [allTopics, hasTracks, trackFilter, searchQuery]);

  // Flat list of all lessons in active subject+grade for Prev/Next navigation
  const flatLessons = useMemo(() => {
    const list: Array<{ topic: CurriculumTopic; lesson: CurriculumLesson }> = [];
    for (const t of allTopics) {
      for (const l of t.lessons) {
        list.push({ topic: t, lesson: l });
      }
    }
    return list;
  }, [allTopics]);

  const userCompleted = completedMap[userScope] || {};
  const totalLessonsInGrade = getTotalLessonsCount(allTopics);
  const completedCountInGrade = useMemo(
    () => flatLessons.filter((item) => userCompleted[item.lesson.id]).length,
    [flatLessons, userCompleted]
  );
  const progressPercent =
    totalLessonsInGrade > 0 ? Math.round((completedCountInGrade / totalLessonsInGrade) * 100) : 0;

  // Persist selected subject/grade preference
  useEffect(() => {
    writeJsonStorage(STORAGE_PREFS_KEY, { subjectId, grade });
  }, [subjectId, grade]);

  // Reset track filter and auto-expand first chapter + pick first lesson when subject/grade changes
  useEffect(() => {
    setTrackFilter('all');
    setSearchQuery('');
    const nextExpanded: Record<string, boolean> = {};
    allTopics.forEach((t, idx) => {
      nextExpanded[t.id] = idx === 0 || allTopics.length <= 4;
    });
    setExpandedTopics(nextExpanded);
    if (allTopics.length > 0 && allTopics[0].lessons.length > 0) {
      setSelectedLessonId(allTopics[0].lessons[0].id);
    } else {
      setSelectedLessonId('');
    }
    setTheoryError(null);
    setQuizAnswers({});
    setTfAnswers({});
    setTfChecked({});
    setSaAnswers({});
    setSaChecked({});
  }, [subjectId, grade, allTopics]);

  // Ensure selectedLesson exists in current grade
  const activeEntry = useMemo(
    () => flatLessons.find((item) => item.lesson.id === selectedLessonId) || flatLessons[0] || null,
    [flatLessons, selectedLessonId]
  );
  const activeIndex = activeEntry
    ? flatLessons.findIndex((item) => item.lesson.id === activeEntry.lesson.id)
    : -1;

  const activeCacheKey = activeEntry ? `${subjectId}_${grade}_${activeEntry.lesson.id}` : '';
  const activeTheory = activeCacheKey ? theoryCache[activeCacheKey] || null : null;
  const isLessonCompleted = activeEntry ? Boolean(userCompleted[activeEntry.lesson.id]) : false;
  const activeNote = activeEntry ? (notesMap[userScope]?.[activeEntry.lesson.id] || '') : '';

  const toggleTopic = (topicId: string) => {
    setExpandedTopics((prev) => ({ ...prev, [topicId]: !prev[topicId] }));
  };

  const handleSelectLesson = (lessonId: string, topicId: string) => {
    setSelectedLessonId(lessonId);
    setExpandedTopics((prev) => ({ ...prev, [topicId]: true }));
    setTheoryError(null);
    setQuizAnswers({});
    setTfAnswers({});
    setTfChecked({});
    setSaAnswers({});
    setSaChecked({});
    setMobileMenuOpen(false);
  };

  const toggleLessonCompleted = (lessonId: string) => {
    setCompletedMap((prev) => {
      const current = { ...(prev[userScope] || {}) };
      if (current[lessonId]) {
        delete current[lessonId];
      } else {
        current[lessonId] = true;
      }
      const next = { ...prev, [userScope]: current };
      writeJsonStorage(STORAGE_PROGRESS_KEY, next);
      return next;
    });
  };

  const handleNoteChange = (lessonId: string, value: string) => {
    setNotesMap((prev) => {
      const current = { ...(prev[userScope] || {}), [lessonId]: value };
      const next = { ...prev, [userScope]: current };
      writeJsonStorage(STORAGE_NOTES_KEY, next);
      return next;
    });
  };

  const handleGenerateTheory = async (forceRefresh = false) => {
    if (!activeEntry) return;
    if (!forceRefresh && theoryCache[activeCacheKey]) {
      setTheoryError(null);
      return;
    }

    setIsLoadingTheory(true);
    setTheoryError(null);
    setQuizAnswers({});
    setTfAnswers({});
    setTfChecked({});
    setSaAnswers({});
    setSaChecked({});

    const res = await safeFetchJson<{ success: boolean; data?: LessonTheoryData; error?: string }>(
      '/api/ai/generate-theory',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectId,
          subjectName: currentSubject.name,
          grade,
          topicTitle: activeEntry.topic.title,
          lessonTitle: activeEntry.lesson.title,
          userId: currentUser?.id,
        }),
      }
    );

    setIsLoadingTheory(false);

    if (!res.ok || !res.data?.success || !res.data.data) {
      setTheoryError(
        res.data?.error || res.error || 'Chưa thể tạo nội dung lý thuyết lúc này. Vui lòng thử lại.'
      );
      return;
    }

    const saved: LessonTheoryData = {
      ...res.data.data,
      generatedAt: new Date().toLocaleDateString('vi-VN'),
    };
    setTheoryCache((prev) => {
      const next = { ...prev, [activeCacheKey]: saved };
      writeJsonStorage(STORAGE_CACHE_KEY, next);
      return next;
    });
  };

  const renderTrackBadge = (track?: CurriculumTopic['track']) => {
    if (track === 'ict') {
      return (
        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 border border-sky-200 shrink-0">
          ICT
        </span>
      );
    }
    if (track === 'cs') {
      return (
        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-violet-100 text-violet-800 border border-violet-200 shrink-0">
          CS
        </span>
      );
    }
    return null;
  };

  const renderCurriculumSidebar = () => (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col max-h-[calc(100vh-220px)] lg:sticky lg:top-20 overflow-hidden">
      {/* Sidebar header + grade progress */}
      <div className="p-3.5 border-b border-slate-100 bg-slate-50/70 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-xs font-extrabold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-indigo-600" />
              <span>Danh Mục Bài Học Lớp {grade}</span>
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {allTopics.length} chủ đề • {totalLessonsInGrade} bài học chuẩn SGK
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-200"
            aria-label="Đóng danh mục"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Progress Bar */}
        <div>
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600 mb-1">
            <span>Tiến độ ôn tập</span>
            <span className="text-emerald-700 font-bold">
              {completedCountInGrade}/{totalLessonsInGrade} ({progressPercent}%)
            </span>
          </div>
          <div className="h-2 w-full bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Tìm chương hoặc tên bài..."
            className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-400"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              aria-label="Xoá tìm kiếm"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Track Filter (for Tin học 11 & 12 etc.) */}
        {hasTracks && (
          <div className="flex flex-wrap gap-1">
            {(
              [
                { id: 'all', label: 'Tất cả' },
                { id: 'chung', label: 'Chung' },
                { id: 'ict', label: 'Tin ứng dụng (ICT)' },
                { id: 'cs', label: 'Khoa học MT (CS)' },
              ] as const
            ).map((tk) => (
              <button
                key={tk.id}
                type="button"
                onClick={() => setTrackFilter(tk.id)}
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors ${
                  trackFilter === tk.id
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {tk.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Scrollable Accordion List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {filteredTopics.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500">
            Không tìm thấy bài học phù hợp với từ khóa "{searchQuery}".
          </div>
        ) : (
          filteredTopics.map((topic) => {
            const isExpanded = searchQuery.trim().length > 0 || Boolean(expandedTopics[topic.id]);
            const topicDoneCount = topic.lessons.filter((l) => userCompleted[l.id]).length;
            const topicHasActive = activeEntry?.topic.id === topic.id;

            return (
              <div
                key={topic.id}
                className={`rounded-xl border transition-colors overflow-hidden ${
                  topicHasActive ? 'border-indigo-200 bg-indigo-50/20' : 'border-slate-200/80 bg-white'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleTopic(topic.id)}
                  className="w-full px-3 py-2.5 flex items-start justify-between gap-2 text-left hover:bg-slate-50 transition-colors"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    {isExpanded ? (
                      <ChevronDown className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800 leading-snug">
                        {topic.title}
                      </div>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span className="text-[10px] font-medium text-slate-500">
                          {topicDoneCount}/{topic.lessons.length} bài đã ôn
                        </span>
                        {renderTrackBadge(topic.track)}
                      </div>
                    </div>
                  </div>
                </button>

                {isExpanded && (
                  <div className="border-t border-slate-100 divide-y divide-slate-100 bg-white">
                    {topic.lessons.map((lesson) => {
                      const isActive = activeEntry?.lesson.id === lesson.id;
                      const isDone = Boolean(userCompleted[lesson.id]);
                      const hasCached = Boolean(theoryCache[`${subjectId}_${grade}_${lesson.id}`]);

                      return (
                        <button
                          key={lesson.id}
                          type="button"
                          onClick={() => handleSelectLesson(lesson.id, topic.id)}
                          className={`w-full px-3 py-2 flex items-start gap-2 text-left text-xs transition-all ${
                            isActive
                              ? 'bg-indigo-600 text-white font-semibold'
                              : 'text-slate-700 hover:bg-indigo-50/70'
                          }`}
                        >
                          {isDone ? (
                            <CheckCircle2
                              className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                                isActive ? 'text-emerald-300' : 'text-emerald-600'
                              }`}
                            />
                          ) : (
                            <Circle
                              className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                                isActive ? 'text-indigo-200' : 'text-slate-300'
                              }`}
                            />
                          )}
                          <span className="flex-1 leading-snug">{lesson.title}</span>
                          {hasCached && !isActive && (
                            <Sparkles
                              className="w-3 h-3 text-amber-500 shrink-0 mt-0.5"
                              aria-label="Đã có bản tóm tắt"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 sm:p-5 space-y-4 no-print">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 text-white flex items-center justify-center shadow-sm shrink-0">
              <BookMarked className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight">
                Ôn Lý Thuyết Theo Sách Giáo Khoa
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                Đầy đủ chủ đề &amp; danh mục bài học chuẩn bộ sách{' '}
                <strong className="text-slate-800">Kết nối tri thức với cuộc sống (GDPT 2018)</strong>{' '}
                cho cả 3 khối lớp 10, 11 và 12.
              </p>
            </div>
          </div>

          {/* 3 Grade Tabs */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl shrink-0 self-start md:self-center">
            {GRADE_LEVELS.map((g) => {
              const gTopics = getCurriculumForSubjectAndGrade(subjectId, g);
              const gLessonsCount = getTotalLessonsCount(gTopics);
              const active = grade === g;
              return (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGrade(g)}
                  className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all flex items-center gap-1.5 ${
                    active
                      ? 'bg-white text-indigo-700 shadow-xs border border-indigo-200/70'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>Khối {g}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold ${
                      active ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-200/80 text-slate-600'
                    }`}
                  >
                    {gLessonsCount} bài
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Subject Selector Chips */}
        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
          {SUBJECTS.map((sub) => {
            const active = sub.id === subjectId;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => setSubjectId(sub.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                  active
                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700'
                }`}
              >
                {sub.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile button to open curriculum list */}
      <div className="lg:hidden flex items-center justify-between gap-2 no-print">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-800 shadow-xs"
        >
          <Menu className="w-4 h-4 text-indigo-600" />
          <span>Chọn chủ đề &amp; bài học ({allTopics.length} chương / {totalLessonsInGrade} bài)</span>
        </button>
        <span className="text-xs font-bold text-emerald-700">
          {completedCountInGrade}/{totalLessonsInGrade} đã ôn
        </span>
      </div>

      {/* Mobile drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-full max-w-sm h-full p-3 bg-slate-50 shadow-2xl overflow-y-auto z-10">
            {renderCurriculumSidebar()}
          </div>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block lg:col-span-4 xl:col-span-4 no-print">
          {renderCurriculumSidebar()}
        </aside>

        {/* Right Theory Panel */}
        <section className="lg:col-span-8 xl:col-span-8 space-y-4">
          {!activeEntry ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
              <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="font-bold text-slate-800">Chưa có danh mục bài học cho lựa chọn này</h3>
              <p className="text-xs text-slate-500">Vui lòng chọn môn học hoặc khối lớp khác.</p>
            </div>
          ) : (
            <div
              id="theory-printable-area"
              className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden"
            >
              {/* Lesson Header */}
              <div className="p-5 border-b border-slate-100 bg-gradient-to-br from-slate-50 via-white to-indigo-50/40 space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-slate-600">
                  <span className={`px-2 py-0.5 rounded-md border font-bold ${currentSubject.badgeColor}`}>
                    {currentSubject.name}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 font-bold">
                    Khối {grade}
                  </span>
                  <span className="text-slate-400">•</span>
                  <span className="text-slate-600">{activeEntry.topic.title}</span>
                  {renderTrackBadge(activeEntry.topic.track)}
                </div>

                <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-snug">
                  {activeEntry.lesson.title}
                </h2>

                <p className="text-xs text-slate-500 italic">
                  {getGradeBookSubtitle(subjectId, grade)}
                </p>

                {/* Action bar */}
                <div className="flex flex-wrap items-center gap-2 pt-1 no-print">
                  <button
                    type="button"
                    onClick={() => handleGenerateTheory(Boolean(activeTheory))}
                    disabled={isLoadingTheory}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white shadow-xs transition-all disabled:opacity-60"
                  >
                    {isLoadingTheory ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Đang biên soạn lý thuyết...</span>
                      </>
                    ) : activeTheory ? (
                      <>
                        <RefreshCw className="w-4 h-4" />
                        <span>Tạo lại tóm tắt AI</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 text-amber-300" />
                        <span>Tạo Tóm Tắt Lý Thuyết (AI)</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleLessonCompleted(activeEntry.lesson.id)}
                    className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border transition-all ${
                      isLessonCompleted
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {isLessonCompleted ? (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                        <span>Đã ôn xong</span>
                      </>
                    ) : (
                      <>
                        <Circle className="w-4 h-4 text-slate-400" />
                        <span>Đánh dấu đã ôn</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowNotes((v) => !v)}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors ${
                      showNotes || activeNote.trim()
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <StickyNote className="w-4 h-4 text-amber-600" />
                    <span>Ghi chú</span>
                  </button>

                  {activeTheory && (
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 transition-colors"
                      title="In tóm tắt bài học ra giấy hoặc lưu PDF"
                    >
                      <Printer className="w-4 h-4 text-slate-600" />
                      <span>In bài</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Personal Notes Editor */}
              {(showNotes || activeNote.trim().length > 0) && (
                <div className="px-5 py-3.5 bg-amber-50/60 border-b border-amber-200/70 space-y-1.5 no-print">
                  <label className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                    <StickyNote className="w-3.5 h-3.5 text-amber-600" />
                    <span>Ghi chú cá nhân cho bài học này (tự động lưu trên máy)</span>
                  </label>
                  <textarea
                    rows={3}
                    value={activeNote}
                    onChange={(e) => handleNoteChange(activeEntry.lesson.id, e.target.value)}
                    placeholder="Nhập lưu ý trọng tâm, công thức hay quên hoặc mẹo riêng của bạn..."
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-amber-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-400/40"
                  />
                </div>
              )}

              {/* Theory Body */}
              <div className="p-5 sm:p-6 space-y-6">
                {theoryError && (
                  <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                      <span>{theoryError}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleGenerateTheory(true)}
                      className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-bold shrink-0 hover:bg-rose-700"
                    >
                      Thử lại
                    </button>
                  </div>
                )}

                {isLoadingTheory ? (
                  <div className="space-y-4 animate-pulse py-4">
                    <div className="h-5 bg-slate-200 rounded w-1/3" />
                    <div className="h-20 bg-slate-100 rounded-xl" />
                    <div className="h-5 bg-slate-200 rounded w-1/2" />
                    <div className="h-32 bg-slate-100 rounded-xl" />
                    <div className="h-24 bg-slate-100 rounded-xl" />
                  </div>
                ) : !activeTheory ? (
                  <div className="py-10 px-4 text-center space-y-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70">
                    <div className="w-14 h-14 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center mx-auto">
                      <BookOpen className="w-7 h-7" />
                    </div>
                    <div className="max-w-md mx-auto space-y-1.5">
                      <h3 className="text-base font-extrabold text-slate-900">
                        Sẵn sàng ôn tập: {activeEntry.lesson.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        Bấm nút bên dưới để hệ thống biên soạn bản tóm tắt lý thuyết chuẩn SGK{' '}
                        <strong>Kết nối tri thức với cuộc sống</strong> gồm yêu cầu cần đạt, kiến thức trọng tâm,
                        sơ đồ tư duy, công thức/ví dụ minh họa, mẹo tránh bẫy và{' '}
                        {SHORT_ANSWER_SUBJECTS.has(subjectId)
                          ? '8 câu hỏi ôn tập (3 Biết, 2 Hiểu, 2 Đúng/Sai, 1 Trả lời ngắn).'
                          : '7 câu hỏi ôn tập (3 Biết, 2 Hiểu, 2 Đúng/Sai).'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleGenerateTheory(false)}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 text-white shadow-sm transition-all"
                    >
                      <Sparkles className="w-4 h-4 text-amber-300" />
                      <span>Tạo Tóm Tắt Lý Thuyết (AI)</span>
                    </button>
                  </div>
                ) : (
                  <>
                    {/* 1. Objectives */}
                    {activeTheory.objectives.length > 0 && (
                      <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 space-y-2">
                        <h3 className="text-sm font-extrabold text-emerald-950 flex items-center gap-2 uppercase tracking-wide">
                          <Target className="w-4 h-4 text-emerald-600" />
                          <span>1. Yêu cầu cần đạt</span>
                        </h3>
                        <ul className="space-y-1.5 text-sm text-emerald-950">
                          {activeTheory.objectives.map((obj, idx) => (
                            <li key={idx} className="flex items-start gap-2 leading-relaxed">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                              <MathRenderer content={obj} inline className="flex-1" />
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* 2. Key Points */}
                    {activeTheory.keyPoints.length > 0 && (
                      <div className="space-y-3">
                        <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2 uppercase tracking-wide">
                          <BookOpen className="w-4 h-4 text-indigo-600" />
                          <span>2. Kiến thức trọng tâm</span>
                        </h3>
                        <div className="space-y-3">
                          {activeTheory.keyPoints.map((kp, idx) => (
                            <div
                              key={idx}
                              className="p-4 rounded-2xl border border-slate-200 bg-white space-y-2"
                            >
                              <h4 className="font-bold text-sm sm:text-base text-indigo-900">
                                <MathRenderer content={kp.heading} inline />
                              </h4>
                              <div className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                                <MathRenderer content={kp.content} />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 3. Mind Map (directly after Kiến thức trọng tâm) */}
                    {activeTheory.keyPoints.length > 0 || (activeTheory.mindMap?.branches?.length ?? 0) > 0 ? (
                      <TheoryMindMap
                        mindMap={activeTheory.mindMap}
                        lessonTitle={activeEntry.lesson.title}
                        keyPoints={activeTheory.keyPoints}
                      />
                    ) : null}

                    {/* 4. Formulas / Examples */}
                    {activeTheory.formulasOrExamples.length > 0 && (
                      <div className="space-y-3">
                        <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2 uppercase tracking-wide">
                          <FlaskConical className="w-4 h-4 text-teal-600" />
                          <span>4. Công thức, phương trình &amp; ví dụ minh họa</span>
                        </h3>
                        <div className="grid grid-cols-1 gap-3">
                          {activeTheory.formulasOrExamples.map((item, idx) => (
                            <div
                              key={idx}
                              className="p-4 rounded-2xl bg-indigo-50/50 border border-indigo-200/80 space-y-1.5"
                            >
                              <div className="text-xs font-extrabold uppercase tracking-wide text-indigo-700">
                                <MathRenderer content={item.label} inline />
                              </div>
                              <div className="text-sm text-slate-900 leading-relaxed whitespace-pre-line">
                                <MathRenderer content={item.content} />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 5. Tips & Common Mistakes */}
                    {activeTheory.tipsAndMistakes.length > 0 && (
                      <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 space-y-2">
                        <h3 className="text-sm font-extrabold text-amber-950 flex items-center gap-2 uppercase tracking-wide">
                          <Lightbulb className="w-4 h-4 text-amber-600" />
                          <span>5. Mẹo ghi nhớ &amp; lỗi sai thường gặp</span>
                        </h3>
                        <ul className="space-y-1.5 text-sm text-amber-950 list-disc pl-5 leading-relaxed">
                          {activeTheory.tipsAndMistakes.map((tip, idx) => (
                            <li key={idx}>
                              <MathRenderer content={tip} inline />
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* 6. Quick Check Interactive Quiz */}
                    {activeTheory.quickCheck.length > 0 && (() => {
                      const knowCount = activeTheory.quickCheck.filter(
                        (q) =>
                          q.type !== 'true_false' &&
                          q.type !== 'short_answer' &&
                          (q.difficulty || 'nhan_biet') === 'nhan_biet'
                      ).length;
                      const understandCount = activeTheory.quickCheck.filter(
                        (q) =>
                          q.type !== 'true_false' &&
                          q.type !== 'short_answer' &&
                          q.difficulty === 'thong_hieu'
                      ).length;
                      const tfCount = activeTheory.quickCheck.filter(
                        (q) => q.type === 'true_false'
                      ).length;
                      const saCount = activeTheory.quickCheck.filter(
                        (q) => q.type === 'short_answer'
                      ).length;

                      const summaryParts: string[] = [];
                      if (knowCount > 0) summaryParts.push(`${knowCount} Biết`);
                      if (understandCount > 0) summaryParts.push(`${understandCount} Hiểu`);
                      if (tfCount > 0) summaryParts.push(`${tfCount} Đúng/Sai`);
                      if (saCount > 0) summaryParts.push(`${saCount} Trả lời ngắn`);

                      return (
                        <div className="space-y-3 pt-2 no-print">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2 uppercase tracking-wide">
                              <HelpCircle className="w-4 h-4 text-rose-600" />
                              <span>6. Câu hỏi ôn tập ({activeTheory.quickCheck.length} câu)</span>
                            </h3>
                            {summaryParts.length > 0 && (
                              <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 border border-slate-200">
                                {summaryParts.join(' • ')}
                              </span>
                            )}
                          </div>
                          <div className="space-y-3">
                            {activeTheory.quickCheck.map((qc, qIdx) => {
                              const isShortAnswer = qc.type === 'short_answer';
                              if (isShortAnswer) {
                                const userInput = saAnswers[qIdx] || '';
                                const isChecked = Boolean(saChecked[qIdx]);
                                const expected = String(qc.correctAnswer ?? '').trim();
                                const isRight = isChecked && isShortAnswerCorrect(userInput, expected);

                                return (
                                  <div
                                    key={qIdx}
                                    className="p-4 rounded-2xl border border-teal-200 bg-teal-50/40 space-y-3"
                                  >
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                      <div className="text-sm font-bold text-slate-900 leading-relaxed flex-1 min-w-[200px]">
                                        Câu {qIdx + 1}. <MathRenderer content={qc.question} inline />
                                      </div>
                                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-teal-100 text-teal-800 border border-teal-200 shrink-0">
                                        Trả lời ngắn
                                      </span>
                                    </div>

                                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                                      <input
                                        type="text"
                                        value={userInput}
                                        disabled={isChecked}
                                        onChange={(e) =>
                                          setSaAnswers((prev) => ({
                                            ...prev,
                                            [qIdx]: e.target.value,
                                          }))
                                        }
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter' && !isChecked && userInput.trim()) {
                                            setSaChecked((prev) => ({ ...prev, [qIdx]: true }));
                                          }
                                        }}
                                        placeholder="Nhập đáp án của em (vd: 12,5 hoặc 42)..."
                                        className={`flex-1 px-3.5 py-2 rounded-xl border text-sm font-semibold outline-none transition-all ${
                                          isChecked
                                            ? isRight
                                              ? 'bg-emerald-50 border-emerald-400 text-emerald-900'
                                              : 'bg-rose-50 border-rose-400 text-rose-900'
                                            : 'bg-white border-slate-300 text-slate-900 focus:border-teal-500 focus:ring-2 focus:ring-teal-100'
                                        }`}
                                      />
                                      {!isChecked ? (
                                        <button
                                          type="button"
                                          disabled={!userInput.trim()}
                                          onClick={() =>
                                            setSaChecked((prev) => ({ ...prev, [qIdx]: true }))
                                          }
                                          className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold transition-colors shrink-0"
                                        >
                                          Kiểm tra đáp án
                                        </button>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setSaAnswers((prev) => {
                                              const next = { ...prev };
                                              delete next[qIdx];
                                              return next;
                                            });
                                            setSaChecked((prev) => {
                                              const next = { ...prev };
                                              delete next[qIdx];
                                              return next;
                                            });
                                          }}
                                          className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700 shrink-0"
                                        >
                                          <RotateCcw className="w-3.5 h-3.5" />
                                          <span>Làm lại</span>
                                        </button>
                                      )}
                                    </div>

                                    {isChecked && (
                                      <div className="p-3 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm space-y-1.5">
                                        <div className="flex flex-wrap items-center gap-2">
                                          <span
                                            className={`text-xs font-extrabold px-2.5 py-0.5 rounded-lg border ${
                                              isRight
                                                ? 'bg-emerald-100 border-emerald-300 text-emerald-800'
                                                : 'bg-rose-100 border-rose-300 text-rose-800'
                                            }`}
                                          >
                                            {isRight ? 'Chính xác!' : 'Chưa đúng'}
                                          </span>
                                          <span className="text-slate-700">
                                            Đáp án chuẩn:{' '}
                                            <strong className="font-mono text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                                              {expected}
                                            </strong>
                                          </span>
                                        </div>
                                        {qc.explanation && (
                                          <div className="text-slate-700 leading-relaxed pt-0.5">
                                            <strong className="text-slate-900">Giải thích đáp án: </strong>
                                            <MathRenderer content={qc.explanation} inline />
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              }

                              const isTrueFalse =
                                qc.type === 'true_false' &&
                                Array.isArray(qc.subQuestions) &&
                                qc.subQuestions.length > 0;

                              if (isTrueFalse && qc.subQuestions) {
                                const userSub = tfAnswers[qIdx] || {};
                                const answeredSubCount = qc.subQuestions.filter(
                                  (sq) => userSub[sq.id] !== undefined
                                ).length;
                                const isChecked = Boolean(tfChecked[qIdx]);
                                const correctSubCount = qc.subQuestions.filter(
                                  (sq) => userSub[sq.id] === Boolean(sq.isCorrect)
                                ).length;

                                return (
                                  <div
                                    key={qIdx}
                                    className="p-4 rounded-2xl border border-amber-200 bg-amber-50/30 space-y-3"
                                  >
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                      <div className="text-sm font-bold text-slate-900 leading-relaxed flex-1 min-w-[200px]">
                                        Câu {qIdx + 1}. <MathRenderer content={qc.question} inline />
                                      </div>
                                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-200 shrink-0">
                                        Đúng / Sai
                                      </span>
                                    </div>

                                    <div className="space-y-2">
                                      {qc.subQuestions.map((sq, sIdx) => {
                                        const lbl = (sq.label || String.fromCharCode(97 + sIdx)).toLowerCase();
                                        const chosenVal = userSub[sq.id];
                                        const isSubRight = chosenVal === Boolean(sq.isCorrect);

                                        return (
                                          <div
                                            key={sq.id || lbl}
                                            className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-colors ${
                                              isChecked
                                                ? isSubRight
                                                  ? 'bg-emerald-50/60 border-emerald-300'
                                                  : 'bg-rose-50/60 border-rose-300'
                                                : 'bg-white border-slate-200'
                                            }`}
                                          >
                                            <div className="text-xs sm:text-sm text-slate-800 flex items-start gap-2 flex-1">
                                              <span className="font-bold text-indigo-700 shrink-0">{lbl})</span>
                                              <MathRenderer content={sq.content} inline className="flex-1" />
                                            </div>
                                            <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-center">
                                              {(['Đúng', 'Sai'] as const).map((labelText) => {
                                                const val = labelText === 'Đúng';
                                                const active = chosenVal === val;
                                                let btnClass =
                                                  'bg-slate-50 border-slate-200 text-slate-700 hover:border-indigo-300 hover:bg-indigo-50/60';
                                                if (active && !isChecked) {
                                                  btnClass = val
                                                    ? 'bg-emerald-600 border-emerald-600 text-white'
                                                    : 'bg-rose-600 border-rose-600 text-white';
                                                } else if (isChecked) {
                                                  if (val === Boolean(sq.isCorrect)) {
                                                    btnClass =
                                                      'bg-emerald-100 border-emerald-400 text-emerald-900 font-extrabold';
                                                  } else if (active) {
                                                    btnClass =
                                                      'bg-rose-500 border-rose-600 text-white line-through';
                                                  } else {
                                                    btnClass =
                                                      'bg-white border-slate-200 text-slate-400 opacity-60';
                                                  }
                                                }
                                                return (
                                                  <button
                                                    key={labelText}
                                                    type="button"
                                                    disabled={isChecked}
                                                    onClick={() => {
                                                      const nextUserSub = { ...userSub, [sq.id]: val };
                                                      setTfAnswers((prev) => ({
                                                        ...prev,
                                                        [qIdx]: nextUserSub,
                                                      }));
                                                      const allDone = qc.subQuestions!.every(
                                                        (item) => nextUserSub[item.id] !== undefined
                                                      );
                                                      if (allDone) {
                                                        setTfChecked((prev) => ({ ...prev, [qIdx]: true }));
                                                      }
                                                    }}
                                                    className={`px-3 py-1.5 rounded-lg border text-xs font-bold transition-all disabled:cursor-default ${btnClass}`}
                                                  >
                                                    {labelText}
                                                  </button>
                                                );
                                              })}
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>

                                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                      {!isChecked ? (
                                        <button
                                          type="button"
                                          disabled={answeredSubCount === 0}
                                          onClick={() =>
                                            setTfChecked((prev) => ({ ...prev, [qIdx]: true }))
                                          }
                                          className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-bold transition-colors"
                                        >
                                          Kiểm tra đáp án ({answeredSubCount}/{qc.subQuestions.length} ý)
                                        </button>
                                      ) : (
                                        <div className="flex flex-wrap items-center gap-2">
                                          <span
                                            className={`text-xs font-extrabold px-2.5 py-1 rounded-lg border ${
                                              correctSubCount === qc.subQuestions.length
                                                ? 'bg-emerald-100 border-emerald-300 text-emerald-800'
                                                : 'bg-amber-100 border-amber-300 text-amber-900'
                                            }`}
                                          >
                                            Đúng {correctSubCount}/{qc.subQuestions.length} ý
                                          </span>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setTfAnswers((prev) => {
                                                const next = { ...prev };
                                                delete next[qIdx];
                                                return next;
                                              });
                                              setTfChecked((prev) => {
                                                const next = { ...prev };
                                                delete next[qIdx];
                                                return next;
                                              });
                                            }}
                                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-slate-700"
                                          >
                                            <RotateCcw className="w-3.5 h-3.5" />
                                            <span>Làm lại</span>
                                          </button>
                                        </div>
                                      )}
                                    </div>

                                    {isChecked && (
                                      <div className="p-3 rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-slate-700 space-y-1.5">
                                        {qc.explanation && (
                                          <div className="leading-relaxed">
                                            <strong className="text-slate-900">Giải thích chung: </strong>
                                            <MathRenderer content={qc.explanation} inline />
                                          </div>
                                        )}
                                        <TrueFalseExplanationList subQuestions={qc.subQuestions} compact />
                                      </div>
                                    )}
                                  </div>
                                );
                              }

                              const chosen = quizAnswers[qIdx];
                              const hasAnswered = chosen !== undefined;
                              const isUnderstand = qc.difficulty === 'thong_hieu';
                              return (
                                <div
                                  key={qIdx}
                                  className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-3"
                                >
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div className="text-sm font-bold text-slate-900 leading-relaxed flex-1 min-w-[200px]">
                                      Câu {qIdx + 1}. <MathRenderer content={qc.question} inline />
                                    </div>
                                    <span
                                      className={`text-[11px] font-bold px-2 py-0.5 rounded-md border shrink-0 ${
                                        isUnderstand
                                          ? 'bg-indigo-100 text-indigo-800 border-indigo-200'
                                          : 'bg-sky-100 text-sky-800 border-sky-200'
                                      }`}
                                    >
                                      {isUnderstand ? 'Mức Hiểu' : 'Mức Biết'}
                                    </span>
                                  </div>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    {qc.options.map((opt, oIdx) => {
                                      const letter = String.fromCharCode(65 + oIdx);
                                      const isCorrectOpt = oIdx === qc.correctIndex;
                                      const isChosen = chosen === oIdx;

                                      let styleClass =
                                        'bg-white border-slate-200 text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/50';
                                      if (hasAnswered) {
                                        if (isCorrectOpt) {
                                          styleClass =
                                            'bg-emerald-50 border-emerald-400 text-emerald-950 font-semibold';
                                        } else if (isChosen) {
                                          styleClass =
                                            'bg-rose-50 border-rose-400 text-rose-950';
                                        } else {
                                          styleClass = 'bg-white border-slate-200 text-slate-500 opacity-75';
                                        }
                                      }

                                      return (
                                        <button
                                          key={oIdx}
                                          type="button"
                                          onClick={() =>
                                            setQuizAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))
                                          }
                                          className={`px-3 py-2 rounded-xl border text-left text-xs sm:text-sm transition-all flex items-start gap-2 ${styleClass}`}
                                        >
                                          <span className="font-extrabold shrink-0">{letter}.</span>
                                          <MathRenderer content={opt} inline className="flex-1" />
                                        </button>
                                      );
                                    })}
                                  </div>
                                  {hasAnswered && qc.explanation && (
                                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-950 leading-relaxed">
                                      <strong className="text-emerald-800">Giải thích đáp án: </strong>
                                      <MathRenderer content={qc.explanation} inline />
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}

                    {activeTheory.generatedAt && (
                      <div className="text-[11px] text-slate-400 text-right italic pt-2 border-t border-slate-100">
                        Đã lưu bản tóm tắt ngày {activeTheory.generatedAt} • Tự động mở nhanh ở lần xem sau.
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Prev / Next Lesson Navigation */}
              <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between gap-3 no-print">
                <button
                  type="button"
                  disabled={activeIndex <= 0}
                  onClick={() => {
                    if (activeIndex > 0) {
                      const prev = flatLessons[activeIndex - 1];
                      handleSelectLesson(prev.lesson.id, prev.topic.id);
                    }
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed max-w-[48%]"
                >
                  <ChevronLeft className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {activeIndex > 0 ? flatLessons[activeIndex - 1].lesson.title : 'Bài trước'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={activeIndex < 0 || activeIndex >= flatLessons.length - 1}
                  onClick={() => {
                    if (activeIndex >= 0 && activeIndex < flatLessons.length - 1) {
                      const next = flatLessons[activeIndex + 1];
                      handleSelectLesson(next.lesson.id, next.topic.id);
                    }
                  }}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed max-w-[48%]"
                >
                  <span className="truncate">
                    {activeIndex >= 0 && activeIndex < flatLessons.length - 1
                      ? flatLessons[activeIndex + 1].lesson.title
                      : 'Bài tiếp theo'}
                  </span>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
