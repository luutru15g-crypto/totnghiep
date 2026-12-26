import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, BookOpen, CheckSquare, Square } from 'lucide-react';
import { SubjectId } from '../types/exam';
import {
  GRADE_LEVELS,
  GradeLevel,
  KNTT_CURRICULUM,
  getCurriculumForSubjectAndGrade,
  getGradeBookSubtitle,
  getTotalLessonsCount,
} from '../data/knttCurriculum';

interface IndeterminateCheckboxProps {
  checked: boolean;
  indeterminate: boolean;
  onChange: () => void;
  ariaLabel: string;
}

const IndeterminateCheckbox: React.FC<IndeterminateCheckboxProps> = ({
  checked,
  indeterminate,
  onChange,
  ariaLabel,
}) => {
  const ref = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (ref.current) {
      ref.current.indeterminate = indeterminate;
    }
  }, [indeterminate]);

  return (
    <input
      ref={ref}
      type="checkbox"
      checked={checked}
      onChange={onChange}
      aria-label={ariaLabel}
      className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4 shrink-0 cursor-pointer"
    />
  );
};

interface CurriculumTopicSelectorProps {
  subjectId: SubjectId;
  subjectName: string;
  selectedGrade: GradeLevel;
  onChangeGrade: (grade: GradeLevel) => void;
  selectedLessonIds: string[];
  onChangeSelectedLessonIds: (lessonIds: string[]) => void;
}

const TRACK_LABELS: Record<'chung' | 'ict' | 'cs', { label: string; className: string }> = {
  chung: {
    label: 'Phần chung',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  ict: {
    label: 'Tin học ứng dụng',
    className: 'bg-teal-50 text-teal-800 border-teal-200',
  },
  cs: {
    label: 'Khoa học máy tính',
    className: 'bg-violet-50 text-violet-800 border-violet-200',
  },
};

export const CurriculumTopicSelector: React.FC<CurriculumTopicSelectorProps> = ({
  subjectId,
  subjectName,
  selectedGrade,
  onChangeGrade,
  selectedLessonIds,
  onChangeSelectedLessonIds,
}) => {
  const topics = getCurriculumForSubjectAndGrade(subjectId, selectedGrade);
  const [expandedTopicIds, setExpandedTopicIds] = useState<string[]>(() =>
    topics[0] ? [topics[0].id] : []
  );

  // Reset expanded state whenever subject or grade changes so the first chapter/topic is open immediately
  useEffect(() => {
    const nextTopics = getCurriculumForSubjectAndGrade(subjectId, selectedGrade);
    setExpandedTopicIds(nextTopics[0] ? [nextTopics[0].id] : []);
  }, [subjectId, selectedGrade]);

  const selectedSet = new Set(selectedLessonIds);

  const countSelectedInGrade = (grade: GradeLevel): number => {
    const gradeTopics = KNTT_CURRICULUM[subjectId]?.[grade] || [];
    let count = 0;
    for (const topic of gradeTopics) {
      for (const lesson of topic.lessons) {
        if (selectedSet.has(lesson.id)) count++;
      }
    }
    return count;
  };

  const currentGradeLessonIds = topics.flatMap((t) => t.lessons.map((l) => l.id));
  const selectedInCurrentGrade = currentGradeLessonIds.filter((id) => selectedSet.has(id)).length;
  const totalSelectedTopicsInGrade = topics.filter((t) =>
    t.lessons.some((l) => selectedSet.has(l.id))
  ).length;
  const totalSelectedAllGrades = GRADE_LEVELS.reduce(
    (sum, g) => sum + countSelectedInGrade(g),
    0
  );

  const toggleExpandTopic = (topicId: string) => {
    setExpandedTopicIds((prev) =>
      prev.includes(topicId) ? prev.filter((id) => id !== topicId) : [...prev, topicId]
    );
  };

  const expandAll = () => {
    setExpandedTopicIds(topics.map((t) => t.id));
  };

  const collapseAll = () => {
    setExpandedTopicIds([]);
  };

  const toggleTopic = (topicId: string) => {
    const topic = topics.find((t) => t.id === topicId);
    if (!topic) return;
    const lessonIds = topic.lessons.map((l) => l.id);
    const allSelected = lessonIds.every((id) => selectedSet.has(id));
    if (allSelected) {
      onChangeSelectedLessonIds(selectedLessonIds.filter((id) => !lessonIds.includes(id)));
    } else {
      const merged = new Set([...selectedLessonIds, ...lessonIds]);
      onChangeSelectedLessonIds(Array.from(merged));
    }
  };

  const toggleLesson = (lessonId: string) => {
    if (selectedSet.has(lessonId)) {
      onChangeSelectedLessonIds(selectedLessonIds.filter((id) => id !== lessonId));
    } else {
      onChangeSelectedLessonIds([...selectedLessonIds, lessonId]);
    }
  };

  const selectAllInCurrentGrade = () => {
    const merged = new Set([...selectedLessonIds, ...currentGradeLessonIds]);
    onChangeSelectedLessonIds(Array.from(merged));
  };

  const clearCurrentGrade = () => {
    const gradeSet = new Set(currentGradeLessonIds);
    onChangeSelectedLessonIds(selectedLessonIds.filter((id) => !gradeSet.has(id)));
  };

  const clearAllGrades = () => {
    onChangeSelectedLessonIds([]);
  };

  const allExpanded = topics.length > 0 && expandedTopicIds.length === topics.length;

  return (
    <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-sm font-bold text-slate-800 uppercase tracking-wide flex items-center gap-2">
          <span className="w-6 h-6 rounded-md bg-indigo-100 text-indigo-700 flex items-center justify-center text-xs">
            3
          </span>
          Chuyên Đề Trọng Tâm – Môn {subjectName}
        </label>
        <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
          SGK Kết nối tri thức với cuộc sống (Bộ GD&amp;ĐT)
        </span>
      </div>

      {/* Step 1: Select Grade Level */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-indigo-600" />
            <span>1/ Chọn khối lớp:</span>
          </span>
          <span className="text-[11px] text-slate-500 font-medium">
            {getGradeBookSubtitle(subjectId, selectedGrade)}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {GRADE_LEVELS.map((grade) => {
            const isActive = grade === selectedGrade;
            const gTopics = getCurriculumForSubjectAndGrade(subjectId, grade);
            const gLessonTotal = getTotalLessonsCount(gTopics);
            const gSelectedCount = countSelectedInGrade(grade);

            return (
              <button
                key={grade}
                type="button"
                onClick={() => onChangeGrade(grade)}
                className={`p-3 rounded-xl border text-left transition-all ${
                  isActive
                    ? 'border-indigo-600 bg-indigo-50/90 ring-2 ring-indigo-500/20 shadow-xs'
                    : 'border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`text-sm font-extrabold ${
                      isActive ? 'text-indigo-900' : 'text-slate-800'
                    }`}
                  >
                    Khối {grade}
                  </span>
                  {gSelectedCount > 0 && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 tabular-nums">
                      Đã chọn {gSelectedCount}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                  {gTopics.length} chủ đề · {gLessonTotal} bài
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Step 2: Select Topics & Exact Lessons */}
      <div className="space-y-3 pt-1 border-t border-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <span className="text-xs font-bold text-slate-700">
            2/ Chọn chủ đề và tên bài học (Khối {selectedGrade}):
          </span>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <button
              type="button"
              onClick={allExpanded ? collapseAll : expandAll}
              className="text-slate-600 hover:text-slate-900 hover:underline font-medium"
            >
              {allExpanded ? 'Thu gọn tất cả' : 'Mở rộng tất cả'}
            </button>
            <span className="text-slate-300">|</span>
            <button
              type="button"
              onClick={selectAllInCurrentGrade}
              className="text-indigo-600 hover:underline font-semibold"
            >
              Chọn tất cả Khối {selectedGrade}
            </button>
            <span className="text-slate-300">|</span>
            <button
              type="button"
              onClick={clearCurrentGrade}
              className="text-slate-500 hover:underline"
            >
              Bỏ chọn
            </button>
          </div>
        </div>

        {/* Topic Accordion List */}
        <div className="space-y-2.5">
          {topics.map((topic) => {
            const topicLessonIds = topic.lessons.map((l) => l.id);
            const selectedCount = topicLessonIds.filter((id) => selectedSet.has(id)).length;
            const isAllSelected =
              topic.lessons.length > 0 && selectedCount === topic.lessons.length;
            const isIndeterminate = selectedCount > 0 && selectedCount < topic.lessons.length;
            const isExpanded = expandedTopicIds.includes(topic.id);
            const trackMeta = topic.track ? TRACK_LABELS[topic.track] : null;

            return (
              <div
                key={topic.id}
                className={`rounded-xl border transition-all overflow-hidden ${
                  isAllSelected
                    ? 'border-indigo-400 bg-indigo-50/30'
                    : isIndeterminate
                    ? 'border-indigo-300 bg-indigo-50/15'
                    : 'border-slate-200 bg-white'
                }`}
              >
                {/* Topic Header Row */}
                <div className="flex items-start gap-2.5 p-3 hover:bg-slate-50/80 transition-colors">
                  <IndeterminateCheckbox
                    checked={isAllSelected}
                    indeterminate={isIndeterminate}
                    onChange={() => toggleTopic(topic.id)}
                    ariaLabel={`Chọn toàn bộ ${topic.title}`}
                  />

                  <button
                    type="button"
                    onClick={() => toggleExpandTopic(topic.id)}
                    className="flex-1 flex items-start justify-between gap-2 text-left min-w-0"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                        {topic.title}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <span className="tabular-nums font-medium">
                          {selectedCount > 0
                            ? `Đã chọn ${selectedCount}/${topic.lessons.length} bài`
                            : `${topic.lessons.length} bài học`}
                        </span>
                        {trackMeta && (
                          <span
                            className={`px-1.5 py-0.5 rounded border text-[10px] font-semibold ${trackMeta.className}`}
                          >
                            {trackMeta.label}
                          </span>
                        )}
                      </div>
                    </div>

                    <span className="text-slate-400 shrink-0 mt-0.5">
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4" />
                      ) : (
                        <ChevronRight className="w-4 h-4" />
                      )}
                    </span>
                  </button>
                </div>

                {/* Expanded Lessons List */}
                {isExpanded && (
                  <div className="px-3 pb-3 pt-2 border-t border-slate-100 bg-slate-50/60">
                    <div className="grid grid-cols-1 gap-1.5 pl-6">
                      {topic.lessons.map((lesson) => {
                        const isLessonChecked = selectedSet.has(lesson.id);
                        return (
                          <label
                            key={lesson.id}
                            className={`flex items-start gap-2.5 p-2 rounded-lg border cursor-pointer transition-colors ${
                              isLessonChecked
                                ? 'bg-white border-indigo-300 text-indigo-950 font-semibold shadow-2xs'
                                : 'bg-white/70 border-slate-200/80 text-slate-700 hover:bg-white hover:border-slate-300'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isLessonChecked}
                              onChange={() => toggleLesson(lesson.id)}
                              className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5 shrink-0"
                            />
                            <span className="text-xs leading-snug">{lesson.title}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Summary Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px]">
          <div className="text-slate-600 font-medium flex items-center gap-1.5">
            {totalSelectedAllGrades > 0 ? (
              <>
                <CheckSquare className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>
                  Đang chọn{' '}
                  <strong className="text-slate-900 tabular-nums">
                    {totalSelectedTopicsInGrade} chủ đề ({selectedInCurrentGrade} bài)
                  </strong>{' '}
                  ở Khối {selectedGrade}
                  {totalSelectedAllGrades > selectedInCurrentGrade && (
                    <span className="text-indigo-700 font-semibold">
                      {' '}
                      · Tổng cả 3 khối: {totalSelectedAllGrades} bài
                    </span>
                  )}
                </span>
              </>
            ) : (
              <>
                <Square className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>
                  Chưa chọn bài cụ thể — AI sẽ tạo đề bao quát toàn bộ chương trình Khối{' '}
                  {selectedGrade} (SGK Kết nối tri thức).
                </span>
              </>
            )}
          </div>

          {totalSelectedAllGrades > selectedInCurrentGrade && (
            <button
              type="button"
              onClick={clearAllGrades}
              className="text-rose-600 hover:underline font-semibold"
            >
              Xóa chọn cả 3 khối
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
