import React, { useState, useRef } from 'react';
import {
  FileUp,
  X,
  Sparkles,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  XCircle,
  ShieldCheck,
  Trash2,
  Check,
  FileText,
  Clock,
  Lightbulb,
} from 'lucide-react';
import { Exam, Question, QuestionValidation, SubjectId } from '../types/exam';
import { User } from '../types/auth';
import { SUBJECTS } from '../data/subjects';
import { safeFetchJson } from '../utils/safeFetchJson';
import { validateQuestion, getValidationSummary } from '../utils/questionValidator';
import { MathRenderer } from './MathRenderer';

interface SampleExamUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser?: User | null;
  onExamUploaded: (exam: Exam) => void;
}

interface UploadExamItem {
  id: string;
  file: File;
  fileName: string;
  fileSize: number;
  fileType: 'docx' | 'pdf';
  base64: string;
  title: string;
  code: string;
  subjectId: SubjectId;
  grade: number;
  durationMinutes: number;
  defaultTopic: string;
  status: 'reading' | 'parsing' | 'ready' | 'error';
  error?: string;
  parseMessage?: string;
  questions: Question[];
}

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024;

function deriveDefaultTitle(fileName: string): string {
  const withoutExt = fileName.replace(/\.(docx|pdf)$/i, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
  return withoutExt || 'Đề thi mẫu tải lên';
}

function deriveDefaultCode(fileName: string, index: number): string {
  const codeMatch = /(?:ma|mã|de|đề)[\s_-]*([0-9]{2,4})/i.exec(fileName);
  if (codeMatch) return codeMatch[1];
  return `M${String(index + 1).padStart(2, '0')}`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve((e.target?.result as string) || '');
    reader.onerror = () => reject(new Error('Không thể đọc nội dung tệp từ máy tính.'));
    reader.readAsDataURL(file);
  });
}

export const SampleExamUploadModal: React.FC<SampleExamUploadModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onExamUploaded,
}) => {
  const defaultSubject = SUBJECTS.find((s) => s.id === 'tinhoc') || SUBJECTS[0];
  const [defaultSubjectId, setDefaultSubjectId] = useState<SubjectId>(defaultSubject.id);
  const [defaultGrade, setDefaultGrade] = useState<number>(12);
  const [defaultDuration, setDefaultDuration] = useState<number>(defaultSubject.defaultDuration);
  const [defaultTopic, setDefaultTopic] = useState<string>(defaultSubject.topics[0] || 'Tổng hợp');

  const [items, setItems] = useState<UploadExamItem[]>([]);
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | 'valid' | 'issues'>('all');
  const [isAiVerifying, setIsAiVerifying] = useState<boolean>(false);
  const [isAiSolving, setIsAiSolving] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const activeItem = items.find((it) => it.id === activeItemId) || items[0] || null;
  const readyItems = items.filter((it) => it.status === 'ready' && it.questions.length > 0);
  const isBusy = items.some((it) => it.status === 'reading' || it.status === 'parsing');

  const updateItem = (id: string, updater: (prev: UploadExamItem) => UploadExamItem) => {
    setItems((prev) => prev.map((it) => (it.id === id ? updater(it) : it)));
  };

  const parseSingleItem = async (item: UploadExamItem, overrideBase64?: string) => {
    const base64Data = overrideBase64 ?? item.base64;
    if (!base64Data) {
      updateItem(item.id, (prev) => ({
        ...prev,
        status: 'error',
        error: 'Dữ liệu tệp trống hoặc chưa đọc xong.',
      }));
      return;
    }

    updateItem(item.id, (prev) => ({
      ...prev,
      status: 'parsing',
      error: undefined,
      parseMessage: undefined,
    }));

    try {
      const res = await safeFetchJson('/api/ai/parse-exam-file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileData: base64Data,
          fileName: item.fileName,
          fileType: item.fileType,
          subjectId: item.subjectId,
          grade: item.grade,
          defaultTopic: item.defaultTopic,
        }),
      });

      const data = res.data;
      if (!res.ok || !data || !data.success) {
        throw new Error(data?.error || res.error || 'Không thể bóc tách đề thi từ tệp này.');
      }

      let rawParsedList: any[] = data.data || [];

      const buildQuestionsList = (list: any[]): Question[] =>
        list.map((q: any, idx: number) => {
          const questionItem: Question = {
            ...q,
            id: `sample_q_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
            subjectId: item.subjectId,
            grade: item.grade,
            topic: q.topic || item.defaultTopic,
            source: 'sample',
            authorId: currentUser?.id || 'system',
            authorName: currentUser?.name || 'Giáo viên',
            isPublic: false,
            createdAt: new Date().toISOString().split('T')[0],
          };
          questionItem.validation = validateQuestion(questionItem);
          return questionItem;
        });

      const initialQuestions = buildQuestionsList(rawParsedList);

      if (initialQuestions.length === 0) {
        throw new Error(
          'Không nhận diện được câu hỏi nào trong tệp. Hãy đảm bảo đề có dạng Câu 1, Câu 2... kèm các phương án A, B, C, D hoặc ý a, b, c, d.'
        );
      }

      const unresolvedTargets = initialQuestions.filter(
        (q) => q.answerSource === 'unresolved' || (q.answerSource as string) === 'needs_ai_solve'
      );

      const initialAiSolved = initialQuestions.filter((q) => q.answerSource === 'ai_analyzed').length;
      const initialFormatting = initialQuestions.filter(
        (q) => q.answerSource === 'formatting' || (q.detectedFromFormatting && !q.answerSource)
      ).length;

      let summaryMsg =
        data.message ||
        `Đã bóc tách ${initialQuestions.length} câu hỏi từ "${item.fileName}".`;
      if (unresolvedTargets.length > 0) {
        summaryMsg = `Đã bóc tách ${initialQuestions.length} câu hỏi từ "${item.fileName}". Đang tự phân tích & giải đáp án bằng AI (0/${unresolvedTargets.length} câu)...`;
      } else if (initialFormatting === 0 && initialAiSolved > 0) {
        summaryMsg = `Đề "${item.fileName}" chưa có tô màu hay gạch chân đáp án — hệ thống đã tự động phân tích đề và thêm đáp án phù hợp cho toàn bộ ${initialAiSolved} câu hỏi.`;
      }

      // Immediately show parsed questions so PDF uploads never feel stuck waiting for batch solving
      updateItem(item.id, (prev) => ({
        ...prev,
        status: 'ready',
        questions: initialQuestions,
        parseMessage: summaryMsg,
      }));

      // Run background AI solving in chunks of 10 with early stop on timeout/503/429
      if (unresolvedTargets.length > 0) {
        let solvedSoFar = 0;
        let aiOverloaded = false;

        for (let i = 0; i < unresolvedTargets.length; i += 10) {
          const chunk = unresolvedTargets.slice(i, i + 10);
          try {
            const solveRes = await safeFetchJson('/api/ai/solve-questions', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                questions: chunk,
                subjectId: item.subjectId,
                grade: item.grade,
              }),
            });

            if (solveRes.isTimeout || solveRes.status === 429 || solveRes.status === 503) {
              aiOverloaded = true;
              break;
            }

            if (solveRes.ok && solveRes.data?.success && Array.isArray(solveRes.data.data)) {
              const solvedMap = new Map<string, any>();
              solveRes.data.data.forEach((sq: any) => {
                solvedMap.set(sq.id || sq.content, sq);
              });
              const batchResolved = solveRes.data.data.filter((sq: any) => sq.answerSource === 'ai_analyzed').length;
              solvedSoFar += batchResolved;

              updateItem(item.id, (prev) => ({
                ...prev,
                questions: prev.questions.map((orig) => {
                  const updated = solvedMap.get(orig.id) || solvedMap.get(orig.content);
                  if (!updated) return orig;
                  const merged: Question = {
                    ...orig,
                    ...updated,
                    id: orig.id,
                    subjectId: orig.subjectId,
                    grade: orig.grade,
                    topic: updated.topic || orig.topic,
                    source: 'sample',
                  };
                  merged.validation = validateQuestion(merged);
                  return merged;
                }),
                parseMessage: `Đã bóc tách ${prev.questions.length} câu hỏi. Đang tự giải đáp án bằng AI (${Math.min(i + chunk.length, unresolvedTargets.length)}/${unresolvedTargets.length} câu)...`,
              }));

              if (batchResolved === 0 && i === 0) {
                aiOverloaded = true;
                break;
              }
            }
          } catch {
            aiOverloaded = true;
            break;
          }
        }

        updateItem(item.id, (prev) => {
          const total = prev.questions.length;
          const aiCount = prev.questions.filter((q) => q.answerSource === 'ai_analyzed').length;
          const fmtCount = prev.questions.filter(
            (q) => q.answerSource === 'formatting' || (q.detectedFromFormatting && !q.answerSource)
          ).length;
          const remCount = prev.questions.filter(
            (q) => q.answerSource === 'unresolved' || (q.answerSource as string) === 'needs_ai_solve'
          ).length;

          const finalMsg =
            remCount === 0
              ? fmtCount === 0 && aiCount > 0
                ? `Đã bóc tách ${total} câu hỏi và tự động phân tích thêm đáp án cho toàn bộ ${aiCount} câu.`
                : `Đã bóc tách ${total} câu hỏi (${fmtCount} câu từ định dạng, ${aiCount} câu do AI tự giải).`
              : aiOverloaded && solvedSoFar === 0
              ? `Đã bóc tách thành công ${total} câu hỏi từ "${item.fileName}". Dịch vụ AI giải đáp án đang tạm bận — bạn có thể bấm "AI Tự Động Giải & Thêm Đáp Án" sau ít giây hoặc chỉnh tay.`
              : `Đã bóc tách ${total} câu hỏi (${aiCount} câu đã có đáp án AI, còn ${remCount} câu chưa giải).`;

          return { ...prev, parseMessage: finalMsg };
        });
      }
    } catch (err: any) {
      updateItem(item.id, (prev) => ({
        ...prev,
        status: 'error',
        error: err?.message || 'Lỗi khi bóc tách tệp đề thi.',
      }));
    }
  };

  const handleAddFiles = async (fileList: FileList | File[]) => {
    setGlobalError(null);
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const rejected: string[] = [];
    const newItems: UploadExamItem[] = [];
    const startIndex = items.length;

    for (let i = 0; i < incoming.length; i++) {
      const file = incoming[i];
      const ext = file.name.split('.').pop()?.toLowerCase();
      if (ext !== 'docx' && ext !== 'pdf') {
        rejected.push(`${file.name} (chỉ hỗ trợ .docx hoặc .pdf)`);
        continue;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        rejected.push(`${file.name} (vượt quá 25MB)`);
        continue;
      }

      const id = `upload_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`;
      newItems.push({
        id,
        file,
        fileName: file.name,
        fileSize: file.size,
        fileType: ext === 'pdf' ? 'pdf' : 'docx',
        base64: '',
        title: deriveDefaultTitle(file.name),
        code: deriveDefaultCode(file.name, startIndex + newItems.length),
        subjectId: defaultSubjectId,
        grade: defaultGrade,
        durationMinutes: defaultDuration,
        defaultTopic,
        status: 'reading',
        questions: [],
      });
    }

    if (rejected.length > 0) {
      setGlobalError(`Một số tệp không hợp lệ bị bỏ qua: ${rejected.join(', ')}`);
    }

    if (newItems.length === 0) return;

    setItems((prev) => [...prev, ...newItems]);
    setActiveItemId(newItems[0].id);
    setFilterStatus('all');

    // Read and parse files sequentially to prevent backend overload
    for (const item of newItems) {
      try {
        const base64 = await readFileAsDataUrl(item.file);
        updateItem(item.id, (prev) => ({ ...prev, base64 }));
        await parseSingleItem(item, base64);
      } catch (err: any) {
        updateItem(item.id, (prev) => ({
          ...prev,
          status: 'error',
          error: err?.message || 'Không thể đọc tệp.',
        }));
      }
    }
  };

  const handleRemoveItem = (id: string) => {
    setItems((prev) => {
      const next = prev.filter((it) => it.id !== id);
      if (activeItemId === id) {
        setActiveItemId(next[0]?.id || null);
      }
      return next;
    });
  };

  const handleResetAndClose = () => {
    if (isBusy) return;
    setItems([]);
    setActiveItemId(null);
    setGlobalError(null);
    setFilterStatus('all');
    onClose();
  };

  const handleAiAuditActive = async () => {
    if (!activeItem || activeItem.questions.length === 0) return;
    setIsAiVerifying(true);
    setGlobalError(null);
    try {
      const res = await safeFetchJson('/api/ai/verify-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questions: activeItem.questions,
          subjectId: activeItem.subjectId,
          grade: activeItem.grade,
        }),
      });
      const resData = res.data;
      if (res.ok && resData?.success && Array.isArray(resData.data)) {
        const verifiedMap = new Map<string, QuestionValidation>(
          resData.data.map((entry: any) => [entry.questionId, entry.validation as QuestionValidation])
        );
        updateItem(activeItem.id, (prev) => ({
          ...prev,
          parseMessage: 'Đã hoàn tất thẩm định chuyên sâu học thuật bằng AI cho đề mẫu này.',
          questions: prev.questions.map((q) => {
            const aiVal = verifiedMap.get(q.id);
            return aiVal ? { ...q, validation: aiVal } : q;
          }),
        }));
      } else {
        setGlobalError(resData?.error || res.error || 'Không thể hoàn tất thẩm định AI.');
      }
    } catch (err: any) {
      setGlobalError('Không thể hoàn tất thẩm định AI: ' + (err?.message || 'Lỗi kết nối'));
    } finally {
      setIsAiVerifying(false);
    }
  };

  const handleAiSolveUnmarked = async () => {
    if (!activeItem || activeItem.questions.length === 0) return;
    const unmarked = activeItem.questions.filter(
      (q) => !q.detectedFromFormatting && q.answerSource !== 'formatting'
    );
    const targets = unmarked.length > 0 ? unmarked : activeItem.questions;

    setIsAiSolving(true);
    setGlobalError(null);
    try {
      const res = await safeFetchJson('/api/ai/solve-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questions: targets,
          subjectId: activeItem.subjectId,
          grade: activeItem.grade,
        }),
      });
      const resData = res.data;
      if (res.ok && resData?.success && Array.isArray(resData.data)) {
        const solvedMap = new Map<string, any>(
          resData.data.map((sq: any) => [sq.id, sq])
        );
        updateItem(activeItem.id, (prev) => ({
          ...prev,
          parseMessage:
            resData.message ||
            `Hệ thống đã tự động phân tích đề và cập nhật đáp án cho ${resData.resolvedCount || targets.length} câu hỏi.`,
          questions: prev.questions.map((q) => {
            const solved = solvedMap.get(q.id);
            if (!solved) return q;
            const merged: Question = {
              ...q,
              correctAnswer: solved.correctAnswer ?? q.correctAnswer,
              subQuestions: solved.subQuestions ?? q.subQuestions,
              explanation: solved.explanation || q.explanation,
              topic: solved.topic || q.topic,
              detectedFromFormatting: false,
              answerSource: solved.answerSource || 'ai_analyzed',
            };
            merged.validation = validateQuestion(merged);
            return merged;
          }),
        }));
      } else {
        setGlobalError(resData?.error || res.error || 'Không thể phân tích đề để thêm đáp án tự động.');
      }
    } catch (err: any) {
      setGlobalError('Lỗi khi phân tích đề thêm đáp án: ' + (err?.message || 'Lỗi kết nối'));
    } finally {
      setIsAiSolving(false);
    }
  };

  const handleUpdateMcAnswer = (questionIndex: number, answerIndex: number) => {
    if (!activeItem) return;
    updateItem(activeItem.id, (prev) => {
      const nextQs = [...prev.questions];
      const target = nextQs[questionIndex];
      const updated: Question = {
        ...target,
        correctAnswer: answerIndex,
        answerSource: target.answerSource === 'unresolved' ? 'answer_key' : target.answerSource,
      };
      updated.validation = validateQuestion(updated);
      nextQs[questionIndex] = updated;
      return { ...prev, questions: nextQs };
    });
  };

  const handleApplySuggestedAnswer = (questionIndex: number, suggestedAnswer: number | string) => {
    if (!activeItem) return;
    updateItem(activeItem.id, (prev) => {
      const nextQs = [...prev.questions];
      const target = nextQs[questionIndex];
      const updated: Question = {
        ...target,
        correctAnswer: suggestedAnswer,
        answerSource: 'ai_analyzed',
      };
      updated.validation = validateQuestion(updated);
      nextQs[questionIndex] = updated;
      return { ...prev, questions: nextQs };
    });
  };

  const handleToggleTrueFalseSub = (questionIndex: number, subIndex: number) => {
    if (!activeItem) return;
    updateItem(activeItem.id, (prev) => {
      const nextQs = [...prev.questions];
      const target = nextQs[questionIndex];
      if (!target.subQuestions) return prev;
      const nextSubs = target.subQuestions.map((sq, idx) =>
        idx === subIndex ? { ...sq, isCorrect: !sq.isCorrect } : sq
      );
      const updated: Question = {
        ...target,
        subQuestions: nextSubs,
        answerSource: target.answerSource === 'unresolved' ? 'answer_key' : target.answerSource,
      };
      updated.validation = validateQuestion(updated);
      nextQs[questionIndex] = updated;
      return { ...prev, questions: nextQs };
    });
  };

  const handleUpdateShortAnswer = (questionIndex: number, value: string) => {
    if (!activeItem) return;
    updateItem(activeItem.id, (prev) => {
      const nextQs = [...prev.questions];
      const target = nextQs[questionIndex];
      const updated: Question = {
        ...target,
        correctAnswer: value,
        answerSource: target.answerSource === 'unresolved' ? 'answer_key' : target.answerSource,
      };
      updated.validation = validateQuestion(updated);
      nextQs[questionIndex] = updated;
      return { ...prev, questions: nextQs };
    });
  };

  const handleRemoveQuestion = (questionIndex: number) => {
    if (!activeItem) return;
    updateItem(activeItem.id, (prev) => ({
      ...prev,
      questions: prev.questions.filter((_, idx) => idx !== questionIndex),
    }));
  };

  const buildExamFromItem = (item: UploadExamItem, idxOffset: number): Exam => {
    const cleanTitle = item.title.trim() || deriveDefaultTitle(item.fileName);
    const cleanCode = item.code.trim() || deriveDefaultCode(item.fileName, idxOffset);
    const stampedQuestions: Question[] = item.questions.map((q) => ({
      ...q,
      subjectId: item.subjectId,
      grade: item.grade,
      source: 'sample',
      authorId: currentUser?.id || 'system',
      authorName: currentUser?.name || 'Giáo viên',
      isPublic: false,
    }));

    return {
      id: `exam_sample_${Date.now()}_${idxOffset}_${Math.random().toString(36).slice(2, 5)}`,
      title: cleanTitle,
      subjectId: item.subjectId,
      code: cleanCode,
      durationMinutes: Math.max(5, Number(item.durationMinutes) || 50),
      totalQuestions: stampedQuestions.length,
      questions: stampedQuestions,
      createdAt: new Date().toISOString(),
      createdBy: 'sample',
      authorId: currentUser?.id || 'system',
      authorName: currentUser?.name || 'Giáo viên',
      isPublic: false,
      description: `Đề mẫu tải lên từ tệp ${item.fileName} (${stampedQuestions.length} câu hỏi).`,
    };
  };

  const handleSaveSingleActive = () => {
    if (!activeItem || activeItem.status !== 'ready' || activeItem.questions.length === 0) return;
    const exam = buildExamFromItem(activeItem, 0);
    onExamUploaded(exam);

    const remaining = items.filter((it) => it.id !== activeItem.id);
    if (remaining.length === 0) {
      setItems([]);
      setActiveItemId(null);
      setGlobalError(null);
      onClose();
    } else {
      setItems(remaining);
      setActiveItemId(remaining[0].id);
    }
  };

  const handleSaveAllReady = () => {
    if (readyItems.length === 0) return;
    readyItems.forEach((item, idx) => {
      const exam = buildExamFromItem(item, idx);
      onExamUploaded(exam);
    });
    setItems([]);
    setActiveItemId(null);
    setGlobalError(null);
    onClose();
  };

  const activeSubjectTopics =
    SUBJECTS.find((s) => s.id === (activeItem?.subjectId || defaultSubjectId))?.topics || [];

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-5xl w-full p-5 sm:p-7 border border-slate-200 shadow-2xl space-y-5 my-4 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 shrink-0 gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 border border-teal-200 flex items-center justify-center shrink-0">
              <FileUp className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900">
                Tải Đề Mẫu Lên Ngân Hàng Đề (.docx / .pdf)
              </h3>
              <p className="text-xs text-slate-500">
                Tự động nhận diện đáp án gạch chân/tô màu trong tệp Word, PDF — hoặc tự phân tích đề để thêm đáp án phù hợp nếu đề chưa đánh dấu.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            disabled={isBusy}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors disabled:opacity-50"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto space-y-5 pr-1 flex-1">
          {/* Default Upload Settings */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Môn học mặc định</label>
              <select
                value={defaultSubjectId}
                onChange={(e) => {
                  const nextSubId = e.target.value as SubjectId;
                  setDefaultSubjectId(nextSubId);
                  const sub = SUBJECTS.find((s) => s.id === nextSubId);
                  if (sub) {
                    setDefaultDuration(sub.defaultDuration);
                    setDefaultTopic(sub.topics[0] || 'Tổng hợp');
                  }
                }}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
              >
                {SUBJECTS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Khối lớp</label>
              <select
                value={defaultGrade}
                onChange={(e) => setDefaultGrade(Number(e.target.value))}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
              >
                <option value={12}>Lớp 12 (Tốt nghiệp THPT)</option>
                <option value={11}>Lớp 11</option>
                <option value={10}>Lớp 10</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Thời gian mặc định (phút)</label>
              <input
                type="number"
                min={5}
                max={180}
                value={defaultDuration}
                onChange={(e) => setDefaultDuration(Number(e.target.value) || 50)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold tabular-nums focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Chủ đề mặc định</label>
              <select
                value={defaultTopic}
                onChange={(e) => setDefaultTopic(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
              >
                {(SUBJECTS.find((s) => s.id === defaultSubjectId)?.topics || ['Tổng hợp']).map((topic, idx) => (
                  <option key={idx} value={topic}>
                    {topic}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Dropzone (supports single or multiple .docx / .pdf files) */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragOver(false);
              if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
                handleAddFiles(e.dataTransfer.files);
              }
            }}
            className={`border-2 border-dashed rounded-2xl p-5 transition-all text-center ${
              isDragOver
                ? 'border-teal-500 bg-teal-50/60'
                : 'border-slate-300 hover:border-teal-400 bg-slate-50/70'
            }`}
          >
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0">
                <FileUp className="w-5 h-5" />
              </div>
              <div className="text-center sm:text-left">
                <div className="text-sm text-slate-700">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="font-bold text-teal-700 hover:text-teal-800 underline underline-offset-2 cursor-pointer"
                  >
                    Chọn một hoặc nhiều tệp (.docx, .pdf)
                  </button>{' '}
                  <span className="text-slate-500">hoặc kéo thả vào khung này</span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Hỗ trợ Microsoft Word (.docx) và PDF (.pdf), tối đa 25MB/tệp. Tự động bóc tách ngay khi chọn.
                </p>
              </div>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".docx,.pdf"
              multiple
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  handleAddFiles(e.target.files);
                  e.target.value = '';
                }
              }}
              className="hidden"
            />
          </div>

          {/* Global Error */}
          {globalError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{globalError}</span>
            </div>
          )}

          {/* Queued Files Selector */}
          {items.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                <span>Danh sách tệp đề mẫu đã chọn ({items.length})</span>
                <span className="text-slate-500 font-medium">
                  Bấm vào từng tệp để kiểm tra &amp; chỉnh sửa thông tin đề
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {items.map((item) => {
                  const isSelected = activeItem?.id === item.id;
                  return (
                    <div
                      key={item.id}
                      className={`p-3 rounded-2xl border transition-all flex items-start justify-between gap-2 cursor-pointer ${
                        isSelected
                          ? 'bg-teal-50/70 border-teal-500 ring-1 ring-teal-500'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                      onClick={() => {
                        setActiveItemId(item.id);
                        setFilterStatus('all');
                      }}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                          <FileText className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                          <span className="truncate">{item.title}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                          <span className="uppercase font-mono font-semibold">{item.fileType}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{(item.fileSize / 1024).toFixed(0)} KB</span>
                          <span aria-hidden="true">·</span>
                          {item.status === 'reading' || item.status === 'parsing' ? (
                            <span className="text-indigo-600 font-semibold flex items-center gap-1">
                              <RefreshCw className="w-3 h-3 animate-spin" />
                              <span>{item.status === 'reading' ? 'Đang đọc...' : 'Đang bóc tách...'}</span>
                            </span>
                          ) : item.status === 'ready' ? (
                            <span className="text-emerald-700 font-semibold flex items-center gap-1 tabular-nums">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{item.questions.length} câu</span>
                            </span>
                          ) : (
                            <span className="text-rose-600 font-semibold flex items-center gap-1">
                              <AlertCircle className="w-3 h-3" />
                              <span>Lỗi đọc</span>
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveItem(item.id);
                        }}
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0"
                        title="Xóa tệp này khỏi hàng đợi"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Active Item Details & Questions Preview */}
          {activeItem && (
            <div className="space-y-4 pt-2 border-t border-slate-200">
              {/* Editable Metadata for Active Sample Exam */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs sm:text-sm font-bold text-slate-800">
                    Thông tin đề mẫu: <span className="text-teal-700">{activeItem.fileName}</span>
                  </h4>
                  <button
                    type="button"
                    disabled={activeItem.status === 'reading' || activeItem.status === 'parsing'}
                    onClick={() => parseSingleItem(activeItem)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 transition-colors disabled:opacity-50"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${activeItem.status === 'parsing' ? 'animate-spin' : ''}`}
                    />
                    <span>Bóc tách lại tệp này</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-5">
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Tên đề mẫu hiển thị trong Kho Đề
                    </label>
                    <input
                      type="text"
                      value={activeItem.title}
                      onChange={(e) =>
                        updateItem(activeItem.id, (prev) => ({ ...prev, title: e.target.value }))
                      }
                      placeholder="VD: Đề thi thử THPT Quốc gia 2025 - Môn Tin học"
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Mã đề</label>
                    <input
                      type="text"
                      value={activeItem.code}
                      onChange={(e) =>
                        updateItem(activeItem.id, (prev) => ({ ...prev, code: e.target.value }))
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm font-mono font-bold text-slate-900 focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Môn học</label>
                    <select
                      value={activeItem.subjectId}
                      onChange={(e) => {
                        const subId = e.target.value as SubjectId;
                        const sub = SUBJECTS.find((s) => s.id === subId);
                        updateItem(activeItem.id, (prev) => ({
                          ...prev,
                          subjectId: subId,
                          durationMinutes: sub?.defaultDuration || prev.durationMinutes,
                          defaultTopic: sub?.topics[0] || prev.defaultTopic,
                          questions: prev.questions.map((q) => ({ ...q, subjectId: subId })),
                        }));
                      }}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold text-slate-900 focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                    >
                      {SUBJECTS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">
                      Thời gian (phút)
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        min={5}
                        max={180}
                        value={activeItem.durationMinutes}
                        onChange={(e) =>
                          updateItem(activeItem.id, (prev) => ({
                            ...prev,
                            durationMinutes: Number(e.target.value) || 50,
                          }))
                        }
                        className="w-full pl-8 pr-2.5 py-2 bg-white border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold tabular-nums text-slate-900 focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                      />
                      <Clock className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                    </div>
                  </div>
                </div>

                {activeSubjectTopics.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Khối lớp
                      </label>
                      <select
                        value={activeItem.grade}
                        onChange={(e) => {
                          const g = Number(e.target.value);
                          updateItem(activeItem.id, (prev) => ({
                            ...prev,
                            grade: g,
                            questions: prev.questions.map((q) => ({ ...q, grade: g })),
                          }));
                        }}
                        className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-800"
                      >
                        <option value={12}>Lớp 12</option>
                        <option value={11}>Lớp 11</option>
                        <option value={10}>Lớp 10</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        Chủ đề áp dụng khi bóc tách lại
                      </label>
                      <select
                        value={activeItem.defaultTopic}
                        onChange={(e) =>
                          updateItem(activeItem.id, (prev) => ({
                            ...prev,
                            defaultTopic: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-800"
                      >
                        {activeSubjectTopics.map((t, idx) => (
                          <option key={idx} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              {/* Active Item Status Messages */}
              {(activeItem.status === 'reading' || activeItem.status === 'parsing') && (
                <div className="p-6 rounded-2xl bg-indigo-50/70 border border-indigo-200 text-center space-y-2">
                  <RefreshCw className="w-7 h-7 text-indigo-600 animate-spin mx-auto" />
                  <p className="text-sm font-bold text-indigo-950">
                    {activeItem.status === 'reading'
                      ? 'Đang đọc nội dung tệp...'
                      : 'Hệ thống đang bóc tách câu hỏi, nhận diện tô màu/gạch chân hoặc tự phân tích thêm đáp án...'}
                  </p>
                  <p className="text-xs text-indigo-700">Vui lòng đợi trong giây lát.</p>
                </div>
              )}

              {activeItem.status === 'error' && (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="font-bold">Không thể bóc tách tệp "{activeItem.fileName}"</div>
                    <p>{activeItem.error}</p>
                  </div>
                </div>
              )}

              {activeItem.parseMessage && activeItem.status === 'ready' && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{activeItem.parseMessage}</span>
                </div>
              )}

              {/* Questions Validation & Preview */}
              {activeItem.status === 'ready' && activeItem.questions.length > 0 && (() => {
                const valStats = getValidationSummary(activeItem.questions);
                const displayQuestions = activeItem.questions.filter((q) => {
                  if (filterStatus === 'valid') return q.validation?.status === 'valid';
                  if (filterStatus === 'issues') {
                    return q.validation?.status === 'warning' || q.validation?.status === 'error';
                  }
                  return true;
                });

                return (
                  <div className="space-y-4">
                    <div className="p-4 bg-slate-900 text-white rounded-2xl space-y-3">
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                            <ShieldCheck className="w-5 h-5" />
                          </span>
                          <div>
                            <div className="text-sm font-bold text-white flex flex-wrap items-center gap-2">
                              <span>Kiểm Tra Cấu Trúc &amp; Đáp Án Đề Mẫu</span>
                              <span className="text-xs font-semibold text-emerald-300 tabular-nums">
                                ({valStats.validPercentage}% đạt chuẩn)
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-300">
                              Nhấp trực tiếp vào A/B/C/D hoặc trạng thái Đúng/Sai bên dưới nếu cần điều chỉnh đáp án trước khi lưu đề.
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={isAiSolving || isAiVerifying}
                            onClick={handleAiSolveUnmarked}
                            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-teal-950 bg-teal-300 hover:bg-teal-200 transition-colors shrink-0 disabled:opacity-60"
                          >
                            {isAiSolving ? (
                              <>
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                <span>Đang phân tích đề...</span>
                              </>
                            ) : (
                              <>
                                <Sparkles className="w-3.5 h-3.5 text-teal-900" />
                                <span>Phân Tích &amp; Thêm Đáp Án AI</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            disabled={isAiVerifying || isAiSolving}
                            onClick={handleAiAuditActive}
                            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 transition-colors shrink-0 disabled:opacity-60"
                          >
                            {isAiVerifying ? (
                              <>
                                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                <span>Đang thẩm định AI...</span>
                              </>
                            ) : (
                              <>
                                <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                                <span>Thẩm Định Học Thuật AI</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-center text-xs">
                        <button
                          type="button"
                          onClick={() => setFilterStatus(filterStatus === 'valid' ? 'all' : 'valid')}
                          className={`p-2 rounded-xl border transition-colors ${
                            filterStatus === 'valid'
                              ? 'bg-emerald-500/30 border-emerald-400 text-emerald-100'
                              : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-800/80'
                          }`}
                        >
                          <div className="font-bold text-base text-emerald-400 tabular-nums">
                            {valStats.validCount}
                          </div>
                          <div className="text-[11px]">Đạt chuẩn</div>
                        </button>

                        <button
                          type="button"
                          onClick={() => setFilterStatus(filterStatus === 'issues' ? 'all' : 'issues')}
                          className={`p-2 rounded-xl border transition-colors ${
                            filterStatus === 'issues'
                              ? 'bg-amber-500/30 border-amber-400 text-amber-100'
                              : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-800/80'
                          }`}
                        >
                          <div className="font-bold text-base text-amber-400 tabular-nums">
                            {valStats.warningCount}
                          </div>
                          <div className="text-[11px]">Cần lưu ý</div>
                        </button>

                        <button
                          type="button"
                          onClick={() => setFilterStatus(filterStatus === 'issues' ? 'all' : 'issues')}
                          className={`p-2 rounded-xl border transition-colors ${
                            filterStatus === 'issues'
                              ? 'bg-rose-500/30 border-rose-400 text-rose-100'
                              : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-800/80'
                          }`}
                        >
                          <div className="font-bold text-base text-rose-400 tabular-nums">
                            {valStats.errorCount}
                          </div>
                          <div className="text-[11px]">Cần kiểm tra lỗi</div>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                      {displayQuestions.map((q, qIdx) => {
                        const originalIndex = activeItem.questions.findIndex((it) => it.id === q.id);
                        const actualIdx = originalIndex !== -1 ? originalIndex : qIdx;

                        return (
                          <div
                            key={q.id || actualIdx}
                            className={`p-3.5 rounded-2xl border text-xs space-y-2.5 ${
                              q.validation?.status === 'error'
                                ? 'bg-rose-50/50 border-rose-300'
                                : q.validation?.status === 'warning'
                                ? 'bg-amber-50/50 border-amber-300'
                                : 'bg-slate-50 border-slate-200'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-bold text-indigo-800">Câu {actualIdx + 1}</span>
                                <span aria-hidden="true" className="text-slate-300">·</span>
                                <span className="text-slate-600 font-medium">
                                  {q.type === 'multiple_choice'
                                    ? 'Trắc nghiệm 4 lựa chọn'
                                    : q.type === 'true_false'
                                    ? 'Đúng / Sai 4 ý'
                                    : 'Trả lời ngắn'}
                                </span>
                                {q.validation && (
                                  <>
                                    <span aria-hidden="true" className="text-slate-300">·</span>
                                    <span
                                      className={`inline-flex items-center gap-1 font-semibold ${
                                        q.validation.status === 'valid'
                                          ? 'text-emerald-700'
                                          : q.validation.status === 'warning'
                                          ? 'text-amber-700'
                                          : 'text-rose-700'
                                      }`}
                                    >
                                      {q.validation.status === 'valid' ? (
                                        <>
                                          <CheckCircle2 className="w-3.5 h-3.5" />
                                          <span>Đạt chuẩn</span>
                                        </>
                                      ) : q.validation.status === 'warning' ? (
                                        <>
                                          <AlertTriangle className="w-3.5 h-3.5" />
                                          <span>Cần lưu ý</span>
                                        </>
                                      ) : (
                                        <>
                                          <XCircle className="w-3.5 h-3.5" />
                                          <span>Lỗi cấu trúc / đáp án</span>
                                        </>
                                      )}
                                    </span>
                                  </>
                                )}
                                <span aria-hidden="true" className="text-slate-300">·</span>
                                <span
                                  className={`text-[11px] font-semibold ${
                                    q.answerSource === 'ai_analyzed'
                                      ? 'text-indigo-700'
                                      : q.answerSource === 'unresolved'
                                      ? 'text-amber-700'
                                      : q.answerSource === 'answer_key'
                                      ? 'text-teal-700'
                                      : 'text-emerald-700'
                                  }`}
                                >
                                  {q.answerSource === 'ai_analyzed'
                                    ? 'AI tự động phân tích đề'
                                    : q.answerSource === 'unresolved'
                                    ? 'Chưa rõ đáp án'
                                    : q.answerSource === 'answer_key'
                                    ? 'Từ bảng đáp án'
                                    : 'Từ tô màu / gạch chân'}
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleRemoveQuestion(actualIdx)}
                                className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                title="Xóa câu hỏi này khỏi đề mẫu"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <div className="font-medium text-slate-800 leading-relaxed">
                              <MathRenderer content={q.content} />
                            </div>

                            {q.validation?.issues && q.validation.issues.length > 0 && (
                              <div
                                className={`p-2.5 rounded-xl border text-[11px] space-y-1.5 ${
                                  q.validation.status === 'error'
                                    ? 'bg-rose-100/70 border-rose-300 text-rose-950'
                                    : 'bg-amber-100/70 border-amber-300 text-amber-950'
                                }`}
                              >
                                <div className="font-bold flex flex-wrap items-center justify-between gap-2">
                                  <span>
                                    {q.validation.status === 'error' ? 'Cảnh báo lỗi:' : 'Lưu ý:'}
                                  </span>
                                  {q.validation.suggestedAnswer !== undefined &&
                                    q.validation.suggestedAnswer !== null && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleApplySuggestedAnswer(
                                            actualIdx,
                                            q.validation!.suggestedAnswer!
                                          )
                                        }
                                        className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1"
                                      >
                                        <Check className="w-3 h-3" />
                                        <span>
                                          Sửa thành{' '}
                                          {q.validation.suggestedAnswerLabel ||
                                            `Phương án ${String.fromCharCode(
                                              65 + Number(q.validation.suggestedAnswer)
                                            )}`}
                                        </span>
                                      </button>
                                    )}
                                </div>
                                <ul className="list-disc list-inside space-y-0.5">
                                  {q.validation.issues.map((iss, iIdx) => (
                                    <li key={iIdx}>{iss}</li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {/* Multiple Choice Options */}
                            {q.type === 'multiple_choice' && q.options && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {q.options.map((opt, optIdx) => {
                                  const isCorrect = q.correctAnswer === optIdx;
                                  return (
                                    <button
                                      key={optIdx}
                                      type="button"
                                      onClick={() => handleUpdateMcAnswer(actualIdx, optIdx)}
                                      className={`text-left p-2.5 rounded-xl border transition-all flex items-start gap-2 ${
                                        isCorrect
                                          ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-semibold ring-1 ring-emerald-400'
                                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100/70'
                                      }`}
                                    >
                                      <span
                                        className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5 ${
                                          isCorrect
                                            ? 'bg-emerald-600 text-white'
                                            : 'bg-slate-100 text-slate-600'
                                        }`}
                                      >
                                        {String.fromCharCode(65 + optIdx)}
                                      </span>
                                      <div className="flex-1 min-w-0">
                                        <div className="text-xs">
                                          <MathRenderer
                                            content={opt.replace(/^[A-D][\.\:\)\/]\s*/, '')}
                                          />
                                        </div>
                                        {isCorrect && (
                                          <span className="inline-block text-[10px] text-emerald-700 font-semibold mt-0.5">
                                            ✓ Đáp án đúng
                                          </span>
                                        )}
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            )}

                            {/* True/False Subquestions */}
                            {q.type === 'true_false' && q.subQuestions && (
                              <div className="space-y-1.5">
                                {q.subQuestions.map((sq, sqIdx) => (
                                  <div
                                    key={sq.id || sqIdx}
                                    className="p-2 rounded-lg bg-white border border-slate-200 space-y-1"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-xs text-slate-700">
                                        <strong>{sq.label})</strong> <MathRenderer content={sq.content} inline />
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() => handleToggleTrueFalseSub(actualIdx, sqIdx)}
                                        className={`px-2.5 py-1 rounded-md text-[10px] font-bold shrink-0 transition-colors ${
                                          sq.isCorrect
                                            ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                            : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                                        }`}
                                        title="Nhấp để đổi Đúng / Sai"
                                      >
                                        {sq.isCorrect ? 'ĐÚNG' : 'SAI'}
                                      </button>
                                    </div>
                                    {sq.explanation && (
                                      <div className="text-[11px] text-slate-600 pl-3 border-l-2 border-emerald-300">
                                        <MathRenderer content={sq.explanation} />
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* Short Answer Input */}
                            {q.type === 'short_answer' && (
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-bold text-slate-600">
                                  Đáp án ngắn:
                                </span>
                                <input
                                  type="text"
                                  value={String(q.correctAnswer ?? '')}
                                  onChange={(e) =>
                                    handleUpdateShortAnswer(actualIdx, e.target.value)
                                  }
                                  className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-xs font-mono font-bold text-slate-900 w-36 focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                                />
                              </div>
                            )}

                            {/* Answer Explanation */}
                            {(() => {
                              const answerRationale = (
                                q.validation?.improvedExplanation ||
                                q.explanation ||
                                ''
                              ).trim();
                              if (!answerRationale) return null;
                              const selectedLetter =
                                q.type === 'multiple_choice' &&
                                typeof q.correctAnswer === 'number' &&
                                q.correctAnswer >= 0 &&
                                q.correctAnswer <= 3
                                  ? String.fromCharCode(65 + q.correctAnswer)
                                  : null;
                              return (
                                <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-[11px] text-emerald-950 space-y-1">
                                  <div className="flex items-center gap-1.5 font-bold text-emerald-800">
                                    <Lightbulb className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                    <span>
                                      {selectedLetter
                                        ? `Giải thích đáp án ${selectedLetter}:`
                                        : 'Giải thích đáp án:'}
                                    </span>
                                  </div>
                                  <div className="leading-relaxed text-emerald-950">
                                    <MathRenderer content={answerRationale} />
                                  </div>
                                </div>
                              );
                            })()}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 shrink-0">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleResetAndClose}
              disabled={isBusy}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors disabled:opacity-50"
            >
              Đóng
            </button>

            {activeItem && activeItem.status === 'ready' && activeItem.questions.length > 0 && readyItems.length === 1 && (
              <button
                type="button"
                onClick={handleSaveSingleActive}
                className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 shadow-md transition-all whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Lưu Đề Mẫu Vào Kho Đề ({activeItem.questions.length} câu)</span>
              </button>
            )}

            {readyItems.length > 1 && (
              <>
                {activeItem && activeItem.status === 'ready' && activeItem.questions.length > 0 && (
                  <button
                    type="button"
                    onClick={handleSaveSingleActive}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-300 transition-colors whitespace-nowrap shrink-0"
                  >
                    Lưu Đề Đang Xem ({activeItem.questions.length} câu)
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSaveAllReady}
                  className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 shadow-md transition-all whitespace-nowrap shrink-0"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Lưu Tất Cả ({readyItems.length} Đề Mẫu)</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
