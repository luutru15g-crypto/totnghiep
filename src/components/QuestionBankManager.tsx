import React, { useState } from 'react';
import {
  Database,
  Plus,
  Sparkles,
  Upload,
  Download,
  Filter,
  Search,
  Trash2,
  Edit3,
  Copy,
  CheckCircle2,
  AlertCircle,
  FileText,
  ChevronDown,
  X,
  RefreshCw,
  FolderPlus,
  FileUp,
  FileType,
  Check,
  ShieldCheck,
  AlertTriangle,
  XCircle,
  Info,
  ThumbsUp,
  Wrench,
  BarChart2,
  ExternalLink,
} from 'lucide-react';
import { Question, SubjectId, QuestionType, DifficultyLevel, QuestionValidation } from '../types/exam';
import { User } from '../types/auth';
import { SUBJECTS, DIFFICULTY_LABELS, QUESTION_TYPE_LABELS } from '../data/subjects';
import { MathRenderer } from './MathRenderer';
import { TrueFalseExplanationList } from './TrueFalseExplanationList';
import { validateQuestion, validateQuestionsBatch, getValidationSummary, hasForbiddenMultipleChoiceEnding } from '../utils/questionValidator';
import { safeFetchJson, buildClientFallbackQuestions } from '../utils/safeFetchJson';

interface QuestionBankManagerProps {
  questions: Question[];
  currentUser?: User | null;
  onAddQuestion: (q: Question) => void;
  onAddQuestions: (qs: Question[]) => void;
  onUpdateQuestion: (q: Question) => void;
  onUpdateQuestions?: (qs: Question[]) => void;
  onDeleteQuestion: (id: string) => void;
  onNavigateToBuilder: () => void;
}

export const QuestionBankManager: React.FC<QuestionBankManagerProps> = ({
  questions,
  currentUser,
  onAddQuestion,
  onAddQuestions,
  onUpdateQuestion,
  onUpdateQuestions,
  onDeleteQuestion,
  onNavigateToBuilder,
}) => {
  const isAdmin = currentUser?.role === 'admin';

  // Filters
  const [selectedSubject, setSelectedSubject] = useState<SubjectId | 'all'>('toan');
  const [selectedTopic, setSelectedTopic] = useState<string>('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState<DifficultyLevel | 'all'>('all');
  const [selectedType, setSelectedType] = useState<QuestionType | 'all'>('all');
  const [selectedAuthor, setSelectedAuthor] = useState<'all' | 'mine' | 'system' | 'teachers'>('all');
  const [selectedVerificationStatus, setSelectedVerificationStatus] = useState<
    'all' | 'valid' | 'warning' | 'error' | 'unverified'
  >('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState<boolean>(false);
  const [isAiGenModalOpen, setIsAiGenModalOpen] = useState<boolean>(false);
  const [isFileModalOpen, setIsFileModalOpen] = useState<boolean>(false);
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [bankNotice, setBankNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [questionPendingDelete, setQuestionPendingDelete] = useState<Question | null>(null);
  const [inspectSuccessMessage, setInspectSuccessMessage] = useState<string | null>(null);

  // Thẩm định tự động & Báo cáo chất lượng
  const [isAuditingBank, setIsAuditingBank] = useState<boolean>(false);
  const [isAuditSummaryOpen, setIsAuditSummaryOpen] = useState<boolean>(false);
  const [inspectingQuestion, setInspectingQuestion] = useState<Question | null>(null);
  const [singleQuestionAuditingId, setSingleQuestionAuditingId] = useState<string | null>(null);
  const [isFileAiVerifying, setIsFileAiVerifying] = useState<boolean>(false);
  const [isFormAiVerifying, setIsFormAiVerifying] = useState<boolean>(false);
  const [fileFilterStatus, setFileFilterStatus] = useState<'all' | 'valid' | 'issues'>('all');

  // File Import State (.docx / .pdf with underline/color detection)
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileBase64, setFileBase64] = useState<string>('');
  const [fileSubject, setFileSubject] = useState<SubjectId>('tinhoc');
  const [fileTopic, setFileTopic] = useState<string>('');
  const [fileGrade, setFileGrade] = useState<number>(12);
  const [fileParsing, setFileParsing] = useState<boolean>(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [parsedFileQuestions, setParsedFileQuestions] = useState<Question[]>([]);
  const [fileSuccessMessage, setFileSuccessMessage] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);

  // AI Bulk Parse state
  const [bulkRawText, setBulkRawText] = useState<string>('');
  const [bulkParsing, setBulkParsing] = useState<boolean>(false);
  const [bulkError, setBulkError] = useState<string | null>(null);

  // AI Bank Generator state
  const [aiGenSubject, setAiGenSubject] = useState<SubjectId>('toan');
  const [aiGenTopic, setAiGenTopic] = useState<string>('');
  const [aiGenDifficulty, setAiGenDifficulty] = useState<DifficultyLevel>('thong_hieu');
  const [aiGenType, setAiGenType] = useState<QuestionType>('multiple_choice');
  const [aiGenCount, setAiGenCount] = useState<number>(3);
  const [aiGenerating, setAiGenerating] = useState<boolean>(false);

  // Single Question Form State
  const [formSubject, setFormSubject] = useState<SubjectId>('toan');
  const [formGrade, setFormGrade] = useState<number>(12);
  const [formTopic, setFormTopic] = useState<string>('');
  const [formType, setFormType] = useState<QuestionType>('multiple_choice');
  const [formDifficulty, setFormDifficulty] = useState<DifficultyLevel>('thong_hieu');
  const [formContent, setFormContent] = useState<string>('');
  const [formOptions, setFormOptions] = useState<string[]>(['', '', '', '']);
  const [formCorrectAnswer, setFormCorrectAnswer] = useState<number>(0);
  const [formShortAnswer, setFormShortAnswer] = useState<string>('');
  const [formSubQuestions, setFormSubQuestions] = useState([
    { id: 'a', label: 'a', content: '', isCorrect: true, explanation: '' },
    { id: 'b', label: 'b', content: '', isCorrect: false, explanation: '' },
    { id: 'c', label: 'c', content: '', isCorrect: true, explanation: '' },
    { id: 'd', label: 'd', content: '', isCorrect: false, explanation: '' },
  ]);
  const [formExplanation, setFormExplanation] = useState<string>('');

  const currentSubjectMeta = SUBJECTS.find((s) => s.id === (selectedSubject === 'all' ? 'toan' : selectedSubject)) || SUBJECTS[0];

  // Filtered Questions
  const filteredQuestions = questions.filter((q) => {
    if (selectedSubject !== 'all' && q.subjectId !== selectedSubject) return false;
    if (selectedTopic !== 'all' && q.topic !== selectedTopic) return false;
    if (selectedDifficulty !== 'all' && q.difficulty !== selectedDifficulty) return false;
    if (selectedType !== 'all' && q.type !== selectedType) return false;
    
    // Author filter
    if (selectedAuthor === 'mine') {
      if (q.authorId !== currentUser?.id) return false;
    } else if (selectedAuthor === 'system') {
      if (!q.isPublic && q.authorId !== 'system') return false;
    } else if (selectedAuthor === 'teachers') {
      if (q.authorId === 'system' || q.isPublic) return false;
    }
    if (selectedVerificationStatus !== 'all') {
      const qStatus = q.validation?.status || 'unverified';
      if (selectedVerificationStatus === 'unverified') {
        if (q.validation) return false;
      } else if (qStatus !== selectedVerificationStatus) {
        return false;
      }
    }
    if (searchQuery.trim()) {
      const qLower = searchQuery.toLowerCase();
      const contentMatch = q.content.toLowerCase().includes(qLower);
      const topicMatch = q.topic.toLowerCase().includes(qLower);
      const explanationMatch = (q.explanation || '').toLowerCase().includes(qLower);
      if (!contentMatch && !topicMatch && !explanationMatch) return false;
    }
    return true;
  });

  // Open Edit Form
  const handleOpenEdit = (q: Question) => {
    setEditingQuestion(q);
    setFormSubject(q.subjectId);
    setFormGrade(q.grade || 12);
    setFormTopic(q.topic);
    setFormType(q.type);
    setFormDifficulty(q.difficulty);
    setFormContent(q.content);
    if (q.options) {
      setFormOptions(q.options.length === 4 ? [...q.options] : ['', '', '', '']);
    }
    if (typeof q.correctAnswer === 'number') {
      setFormCorrectAnswer(q.correctAnswer);
    } else if (typeof q.correctAnswer === 'string') {
      setFormShortAnswer(q.correctAnswer);
    }
    if (q.subQuestions && q.subQuestions.length === 4) {
      setFormSubQuestions(JSON.parse(JSON.stringify(q.subQuestions)));
    }
    setFormExplanation(q.explanation || '');
    setFormError(null);
    setIsAddModalOpen(true);
  };

  // Save Question Form with Auto-Verification
  const handleSaveQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formContent.trim()) {
      setFormError('Vui lòng nhập nội dung câu hỏi!');
      return;
    }
    if (formType === 'multiple_choice' && hasForbiddenMultipleChoiceEnding(formContent)) {
      setFormError('Vi phạm nguyên tắc câu hỏi trắc nghiệm: không được kết thúc bằng "là gì" hoặc "thế nào". Hãy sửa phần dẫn (ví dụ: "... nào sau đây?", "... là:").');
      return;
    }
    setFormError(null);

    const questionData: Question = {
      id: editingQuestion ? editingQuestion.id : `bank_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      subjectId: formSubject,
      grade: formGrade,
      topic: formTopic || currentSubjectMeta.topics[0] || 'Tổng hợp',
      type: formType,
      difficulty: formDifficulty,
      content: formContent,
      explanation: formExplanation,
      source: 'bank',
      authorId: editingQuestion?.authorId || currentUser?.id || 'system',
      authorName: editingQuestion?.authorName || currentUser?.name || 'Giáo viên',
      isPublic: editingQuestion?.isPublic ?? false,
      createdAt: editingQuestion?.createdAt || new Date().toISOString().split('T')[0],
    };

    if (formType === 'multiple_choice') {
      questionData.options = formOptions;
      questionData.correctAnswer = formCorrectAnswer;
    } else if (formType === 'true_false') {
      questionData.subQuestions = formSubQuestions;
    } else if (formType === 'short_answer') {
      questionData.correctAnswer = formShortAnswer;
    }

    // Auto-verify accuracy before saving
    const validationResult = validateQuestion(questionData);
    questionData.validation = validationResult;

    if (editingQuestion) {
      onUpdateQuestion(questionData);
    } else {
      onAddQuestion(questionData);
    }

    setIsAddModalOpen(false);
    setEditingQuestion(null);
  };

  // AI Bulk Parse action with Auto-Verification
  const handleBulkParse = async () => {
    if (!bulkRawText.trim()) return;
    setBulkParsing(true);
    setBulkError(null);

    try {
      const res = await safeFetchJson('/api/ai/parse-raw-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawText: bulkRawText,
          subjectId: selectedSubject === 'all' ? 'toan' : selectedSubject,
          grade: 12,
        }),
      });

      const data = res.data;
      if (!res.ok || !data || !data.success) {
        throw new Error(data?.error || res.error || 'Lỗi khi phân tích câu hỏi.');
      }

      const parsed: Question[] = (data.data || []).map((q: any, i: number) => {
        const item: Question = {
          ...q,
          id: `bulk_${Date.now()}_${i}`,
          source: 'bank',
          authorId: currentUser?.id || 'system',
          authorName: currentUser?.name || 'Giáo viên',
          isPublic: false,
          createdAt: new Date().toISOString().split('T')[0],
        };
        // Auto-validate each parsed question
        item.validation = validateQuestion(item);
        return item;
      });

      onAddQuestions(parsed);
      setIsBulkModalOpen(false);
      setBulkRawText('');
      setBankNotice({
        type: 'success',
        text: `Đã nhập thành công ${parsed.length} câu hỏi vào ngân hàng với thẩm định độ chính xác tự động!`,
      });
    } catch (err: any) {
      console.error(err);
      setBulkError(err.message || 'Không thể bóc tách câu hỏi.');
    } finally {
      setBulkParsing(false);
    }
  };

  // Process selected file (.docx or .pdf) and read as base64
  const handleProcessFile = (file: File) => {
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext !== 'docx' && ext !== 'pdf') {
      setFileError('Chỉ hỗ trợ file Word (.docx) hoặc tài liệu PDF (.pdf)!');
      return;
    }
    setSelectedFile(file);
    setFileError(null);
    setParsedFileQuestions([]);
    setFileSuccessMessage(null);

    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      setFileBase64(result);
    };
    reader.onerror = () => {
      setFileError('Không thể đọc file. Vui lòng thử lại.');
    };
    reader.readAsDataURL(file);
  };

  // Parse file via backend endpoint and automatically perform immediate accuracy validation
  const handleParseFile = async () => {
    if (!selectedFile || !fileBase64) {
      setFileError('Vui lòng chọn hoặc kéo thả file .docx hoặc .pdf');
      return;
    }

    setFileParsing(true);
    setFileError(null);
    setFileSuccessMessage(null);

    try {
      const ext = selectedFile.name.split('.').pop()?.toLowerCase();
      const currentSub = SUBJECTS.find((s) => s.id === fileSubject) || SUBJECTS[0];
      const targetTopic = fileTopic || currentSub.topics[0] || 'Tổng hợp';

      const res = await safeFetchJson('/api/ai/parse-exam-file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileData: fileBase64,
          fileName: selectedFile.name,
          fileType: ext === 'docx' ? 'docx' : 'pdf',
          subjectId: fileSubject,
          grade: fileGrade,
          defaultTopic: targetTopic,
        }),
      });

      const data = res.data;
      if (!res.ok || !data || !data.success) {
        throw new Error(data?.error || res.error || 'Lỗi bóc tách file đề thi.');
      }

      // Automatically validate every single extracted question upon loading
      const questions: Question[] = (data.data || []).map((q: any, i: number) => {
        const item: Question = {
          ...q,
          id: `file_imp_${Date.now()}_${i}`,
          subjectId: fileSubject,
          topic: q.topic || targetTopic,
          grade: fileGrade,
          source: 'bank',
          authorId: currentUser?.id || 'system',
          authorName: currentUser?.name || 'Giáo viên',
          isPublic: false,
          createdAt: new Date().toISOString().split('T')[0],
        };
        // Auto-validate accuracy and structural rules immediately
        item.validation = validateQuestion(item);
        return item;
      });

      if (questions.length === 0) {
        throw new Error(
          'Không tìm thấy câu hỏi trắc nghiệm nào trong tài liệu. Hãy đảm bảo đề thi có định dạng Câu 1, Câu 2... và các phương án A, B, C, D.'
        );
      }

      setParsedFileQuestions(questions);
      setFileSuccessMessage(
        data.message ||
          `Đã bóc tách thành công ${questions.length} câu hỏi từ "${selectedFile.name}" và tự động thẩm định độ chính xác!`
      );
    } catch (err: any) {
      console.error(err);
      setFileError(err.message || 'Lỗi khi xử lý file.');
    } finally {
      setFileParsing(false);
    }
  };

  // Deep AI Verification for parsed file questions
  const handleFileAiAudit = async () => {
    if (parsedFileQuestions.length === 0) return;
    setIsFileAiVerifying(true);
    try {
      const res = await safeFetchJson('/api/ai/verify-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questions: parsedFileQuestions,
          subjectId: fileSubject,
          grade: fileGrade,
        }),
      });
      const resData = res.data;
      if (res.ok && resData?.success && Array.isArray(resData.data)) {
        const verifiedMap = new Map<string, QuestionValidation>(
          resData.data.map((item: any) => [item.questionId, item.validation as QuestionValidation])
        );
        setParsedFileQuestions((prev) =>
          prev.map((q) => {
            const aiVal = verifiedMap.get(q.id);
            return aiVal ? { ...q, validation: aiVal } : q;
          })
        );
        setFileError(null);
        setFileSuccessMessage('Đã hoàn tất thẩm định chuyên sâu học thuật bằng AI cho toàn bộ câu hỏi trích xuất!');
      } else {
        setFileError(resData?.error || res.error || 'Không thể hoàn tất thẩm định AI.');
      }
    } catch (err: any) {
      console.error('File AI Audit error:', err);
      setFileError('Không thể hoàn tất thẩm định AI: ' + (err?.message || 'Lỗi kết nối'));
    } finally {
      setIsFileAiVerifying(false);
    }
  };

  // Apply suggested answer for a parsed question
  const handleApplySuggestedAnswer = (questionIndex: number, suggestedAnswer: number | string) => {
    setParsedFileQuestions((prev) => {
      const next = [...prev];
      const target = { ...next[questionIndex], correctAnswer: suggestedAnswer };
      target.validation = validateQuestion(target);
      next[questionIndex] = target;
      return next;
    });
  };

  // Update a single parsed question's answer in preview
  const handleUpdateParsedAnswer = (index: number, answerIndex: number) => {
    setParsedFileQuestions((prev) => {
      const next = [...prev];
      const target = { ...next[index], correctAnswer: answerIndex };
      target.validation = validateQuestion(target);
      next[index] = target;
      return next;
    });
  };

  // Remove a parsed question from preview
  const handleRemoveParsedQuestion = (index: number) => {
    setParsedFileQuestions((prev) => prev.filter((_, i) => i !== index));
  };

  // Audit a single question in the bank via AI
  const handleAuditSingleQuestion = async (q: Question) => {
    setSingleQuestionAuditingId(q.id);
    try {
      const res = await safeFetchJson('/api/ai/verify-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          questions: [q],
          subjectId: q.subjectId,
          grade: q.grade || 12,
        }),
      });
      const resData = res.data;
      if (res.ok && resData?.success && resData.data?.[0]?.validation) {
        const updatedQ = { ...q, validation: resData.data[0].validation };
        onUpdateQuestion(updatedQ);
        setInspectingQuestion(updatedQ);
      } else {
        const ruleVal = validateQuestion(q);
        const updatedQ = { ...q, validation: ruleVal };
        onUpdateQuestion(updatedQ);
        setInspectingQuestion(updatedQ);
      }
    } catch (err) {
      const ruleVal = validateQuestion(q);
      const updatedQ = { ...q, validation: ruleVal };
      onUpdateQuestion(updatedQ);
      setInspectingQuestion(updatedQ);
    } finally {
      setSingleQuestionAuditingId(null);
    }
  };

  // Audit entire question bank (Auto-Verify All)
  const handleAuditEntireBank = async () => {
    if (questions.length === 0) return;
    setIsAuditingBank(true);
    try {
      // 1. Immediately run rule validation on all questions
      const validatedList = questions.map((q) => ({
        ...q,
        validation: q.validation?.checkedBy === 'ai' ? q.validation : validateQuestion(q),
      }));

      // 2. Perform AI audit on unverified or warning/error questions
      const needAiCheck = validatedList
        .filter((q) => !q.validation || q.validation.checkedBy !== 'ai' || q.validation.status !== 'valid')
        .slice(0, 25);

      if (needAiCheck.length > 0) {
        try {
          const res = await safeFetchJson('/api/ai/verify-questions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              questions: needAiCheck,
              subjectId: selectedSubject === 'all' ? 'tinhoc' : selectedSubject,
              grade: 12,
            }),
          });
          const resData = res.data;
          if (res.ok && resData?.success && Array.isArray(resData.data)) {
            const aiMap = new Map<string, QuestionValidation>(
              resData.data.map((item: any) => [item.questionId, item.validation as QuestionValidation])
            );
            validatedList.forEach((q, idx) => {
              const aiVal = aiMap.get(q.id);
              if (aiVal) {
                validatedList[idx] = { ...q, validation: aiVal };
              }
            });
          }
        } catch (e) {
          console.warn('AI batch audit warning:', e);
        }
      }

      if (onUpdateQuestions) {
        onUpdateQuestions(validatedList);
      } else {
        validatedList.forEach((q) => onUpdateQuestion(q));
      }
      setIsAuditSummaryOpen(true);
    } finally {
      setIsAuditingBank(false);
    }
  };

  // Confirm and add parsed questions to bank
  const handleConfirmAddParsedQuestions = (onlyValid: boolean = false) => {
    if (parsedFileQuestions.length === 0) return;
    let questionsToAdd = parsedFileQuestions;
    if (onlyValid) {
      questionsToAdd = parsedFileQuestions.filter((q) => q.validation?.status === 'valid');
      if (questionsToAdd.length === 0) {
        setFileError('Không có câu hỏi nào đạt chuẩn chính xác tuyệt đối để nạp!');
        return;
      }
    }
    onAddQuestions(questionsToAdd);
    setBankNotice({
      type: 'success',
      text: `Đã thêm thành công ${questionsToAdd.length} câu hỏi vào Ngân hàng câu hỏi!`,
    });
    setIsFileModalOpen(false);
    setSelectedFile(null);
    setFileBase64('');
    setParsedFileQuestions([]);
    setFileSuccessMessage(null);
    setFileError(null);
  };

  // AI Bank Generator action
  const handleAiGenForBank = async () => {
    setAiGenerating(true);
    try {
      const targetSub = SUBJECTS.find((s) => s.id === aiGenSubject) || SUBJECTS[0];
      const targetTopic = aiGenTopic || targetSub.topics[0];

      const res = await safeFetchJson('/api/ai/generate-questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectId: aiGenSubject,
          subjectName: targetSub.name,
          grade: 12,
          topic: targetTopic,
          difficulty: aiGenDifficulty,
          questionType: aiGenType,
          count: aiGenCount,
        }),
      });

      const rawList =
        res.ok && res.data?.success && Array.isArray(res.data.data)
          ? res.data.data
          : buildClientFallbackQuestions({
              subjectId: aiGenSubject,
              topic: targetTopic,
              difficulty: aiGenDifficulty,
              questionType: aiGenType,
              count: aiGenCount,
            });

      const generated: Question[] = rawList.map((q: any, i: number) => {
        const item: Question = {
          ...q,
          id: `bank_ai_${Date.now()}_${i}`,
          subjectId: aiGenSubject,
          topic: targetTopic,
          source: 'ai',
          authorId: currentUser?.id || 'system',
          authorName: currentUser?.name || 'Giáo viên',
          isPublic: false,
          createdAt: new Date().toISOString().split('T')[0],
        };
        item.validation = validateQuestion(item);
        return item;
      });

      onAddQuestions(generated);
      setIsAiGenModalOpen(false);
      setBankNotice({
        type: 'success',
        text: `Đã thêm ${generated.length} câu hỏi mới vào chủ đề "${targetTopic}"!`,
      });
    } catch (err: any) {
      console.error(err);
      setBankNotice({
        type: 'error',
        text: err.message || 'Lỗi khi AI sinh câu hỏi.',
      });
    } finally {
      setAiGenerating(false);
    }
  };

  // Export questions to JSON
  const handleExportJSON = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(questions, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `ngan_hang_cau_hoi_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // Import JSON file
  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const imported = JSON.parse(event.target?.result as string);
        if (Array.isArray(imported)) {
          const sanitized: Question[] = imported.map((item: any, idx: number) => {
            const q: Question = {
              ...item,
              id: item.id || `imp_json_${Date.now()}_${idx}`,
              source: item.source || 'bank',
              authorId: currentUser?.id || 'system',
              authorName: currentUser?.name || 'Giáo viên',
              isPublic: false,
              createdAt: item.createdAt || new Date().toISOString().split('T')[0],
            };
            q.validation = validateQuestion(q);
            return q;
          });
          onAddQuestions(sanitized);
          setBankNotice({
            type: 'success',
            text: `Đã nhập thành công ${sanitized.length} câu hỏi từ file JSON!`,
          });
        } else {
          setBankNotice({
            type: 'error',
            text: 'Định dạng file JSON không hợp lệ (cần là một danh sách câu hỏi).',
          });
        }
      } catch (err) {
        setBankNotice({
          type: 'error',
          text: 'Lỗi đọc file JSON.',
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12">
      {/* Top Banner & Quick Controls */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
              <Database className="w-4 h-4" />
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Quản Lý Ngân Hàng Câu Hỏi
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
            Ngân Hàng Câu Hỏi Theo Chủ Đề
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Tổng cộng <strong className="text-slate-800">{questions.length}</strong> câu hỏi. Giáo viên có thể thêm, chỉnh sửa, phân loại theo chuyên đề và mức độ để ra đề thi chuẩn.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
          <button
            type="button"
            disabled={isAuditingBank}
            onClick={handleAuditEntireBank}
            className={`flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-bold text-sm shadow-xs transition-all ${
              isAuditingBank
                ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 hover:scale-[1.02]'
            }`}
            title="Tự động kiểm tra độ chính xác của toàn bộ câu hỏi trong ngân hàng"
          >
            {isAuditingBank ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin text-emerald-600" />
                <span>Đang Thẩm Định...</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Kiểm Định Tự Động Toàn Bộ</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onNavigateToBuilder}
            className="flex-1 md:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-md shadow-emerald-500/20 transition-all hover:scale-[1.02]"
          >
            <FolderPlus className="w-4 h-4" />
            <span>Ra Đề Từ Ngân Hàng Này</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingQuestion(null);
              setFormSubject(selectedSubject === 'all' ? 'toan' : selectedSubject);
              setFormTopic(currentSubjectMeta.topics[0]);
              setFormContent('');
              setFormOptions(['', '', '', '']);
              setFormCorrectAnswer(0);
              setFormExplanation('');
              setFormError(null);
              setIsAddModalOpen(true);
            }}
            className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm Câu Hỏi</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFileSubject(selectedSubject === 'all' ? 'tinhoc' : selectedSubject);
              const sub = SUBJECTS.find((s) => s.id === (selectedSubject === 'all' ? 'tinhoc' : selectedSubject));
              if (sub) setFileTopic(sub.topics[0]);
              setFileError(null);
              setParsedFileQuestions([]);
              setFileSuccessMessage(null);
              setIsFileModalOpen(true);
            }}
            className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl font-bold text-sm bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700 text-white shadow-sm transition-all hover:scale-[1.02]"
            title="Nhập nhanh bằng file .docx hoặc file .pdf (Tự động nhận diện phương án đúng được gạch chân hoặc tô màu)"
          >
            <FileUp className="w-4 h-4" />
            <span>Nhập File Word / PDF</span>
            <span className="hidden xl:inline-block text-[10px] bg-white/20 px-1.5 py-0.5 rounded-md font-medium">
              Gạch chân / Tô màu
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setAiGenSubject(selectedSubject === 'all' ? 'toan' : selectedSubject);
              setAiGenTopic(currentSubjectMeta.topics[0]);
              setIsAiGenModalOpen(true);
            }}
            className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl font-semibold text-sm bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition-colors"
          >
            <Sparkles className="w-4 h-4 text-amber-500" />
            <span>AI Sinh Câu Bổ Sung</span>
          </button>

          <button
            type="button"
            onClick={() => setIsBulkModalOpen(true)}
            className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl font-semibold text-sm bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
            title="Dán văn bản thô để AI bóc tách tự động"
          >
            <Upload className="w-4 h-4" />
            <span>Nhập Nhanh (Bulk)</span>
          </button>

          <button
            type="button"
            onClick={handleExportJSON}
            className="p-2.5 rounded-xl text-slate-600 hover:bg-slate-100 border border-slate-200 transition-colors"
            title="Sao lưu ngân hàng ra file JSON"
          >
            <Download className="w-4 h-4" />
          </button>

          <label className="p-2.5 rounded-xl text-slate-600 hover:bg-slate-100 border border-slate-200 cursor-pointer transition-colors" title="Nhập dữ liệu từ file JSON">
            <input type="file" accept=".json" onChange={handleImportJSON} className="hidden" />
            <Upload className="w-4 h-4" />
          </label>
        </div>
      </div>

      {bankNotice && (
        <div
          className={`flex items-center justify-between gap-3 p-4 rounded-2xl border text-xs sm:text-sm font-semibold ${
            bankNotice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {bankNotice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{bankNotice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBankNotice(null)}
            className="p-1 rounded-lg hover:bg-black/5"
            aria-label="Đóng thông báo"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {/* 1. Môn học */}
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Môn học</label>
            <select
              value={selectedSubject}
              onChange={(e) => {
                setSelectedSubject(e.target.value as any);
                setSelectedTopic('all');
              }}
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

          {/* 2. Chủ đề / Chuyên đề */}
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Chủ đề</label>
            <select
              value={selectedTopic}
              onChange={(e) => setSelectedTopic(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            >
              <option value="all">Tất cả chủ đề</option>
              {currentSubjectMeta.topics.map((t, i) => (
                <option key={i} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          {/* 3. Dạng câu hỏi */}
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Dạng câu</label>
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value as any)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            >
              <option value="all">Tất cả các dạng</option>
              <option value="multiple_choice">Phần I: 4 Lựa chọn (A,B,C,D)</option>
              <option value="true_false">Phần II: Đúng / Sai 4 ý</option>
              <option value="short_answer">Phần III: Trả lời ngắn</option>
            </select>
          </div>

          {/* 4. Mức độ */}
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Mức độ</label>
            <select
              value={selectedDifficulty}
              onChange={(e) => setSelectedDifficulty(e.target.value as any)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            >
              <option value="all">Tất cả mức độ</option>
              <option value="nhan_biet">Nhận biết</option>
              <option value="thong_hieu">Thông hiểu</option>
              <option value="van_dung">Vận dụng</option>
              <option value="van_dung_cao">Vận dụng cao</option>
            </select>
          </div>

          {/* 5. Trạng thái kiểm định độ chính xác */}
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Kiểm định chất lượng</label>
            <select
              value={selectedVerificationStatus}
              onChange={(e) => setSelectedVerificationStatus(e.target.value as any)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            >
              <option value="all">Tất cả trạng thái</option>
              <option value="valid">✓ Đã kiểm định (Chính xác)</option>
              <option value="warning">⚠️ Có cảnh báo / Lưu ý</option>
              <option value="error">❌ Phát hiện lỗi đáp án / Dữ liệu</option>
              <option value="unverified">⚪ Chưa kiểm định</option>
            </select>
          </div>

          {/* Nguồn / Tác giả */}
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Nguồn câu hỏi</label>
            <select
              value={selectedAuthor}
              onChange={(e) => setSelectedAuthor(e.target.value as any)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            >
              <option value="all">Tất cả nguồn</option>
              <option value="mine">Câu hỏi của tôi</option>
              <option value="system">Mẫu chuẩn Bộ GD&ĐT</option>
              {isAdmin && <option value="teachers">Giáo viên khác tạo</option>}
            </select>
          </div>

          {/* 6. Tìm kiếm */}
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Tìm kiếm</label>
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Từ khóa nội dung..."
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </div>
          </div>
        </div>

        {/* Quick summary badges */}
        {(() => {
          const valSummary = getValidationSummary(questions);
          return (
            <div className="flex flex-wrap items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100 gap-2">
              <div className="flex items-center gap-2">
                <span>
                  Đang hiển thị <strong>{filteredQuestions.length}</strong> / {questions.length} câu hỏi
                </span>
                <span className="text-slate-300">•</span>
                <span className="font-semibold text-slate-700">
                  Chất lượng ngân hàng: <strong className="text-emerald-600">{valSummary.validPercentage}%</strong> chuẩn xác
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-semibold flex items-center gap-1 border border-emerald-200">
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  <span>Chuẩn xác: {valSummary.validCount}</span>
                </span>
                {valSummary.warningCount > 0 && (
                  <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 font-semibold flex items-center gap-1 border border-amber-200">
                    <AlertTriangle className="w-3 h-3 text-amber-600" />
                    <span>Lưu ý: {valSummary.warningCount}</span>
                  </span>
                )}
                {valSummary.errorCount > 0 && (
                  <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-semibold flex items-center gap-1 border border-rose-200">
                    <XCircle className="w-3 h-3 text-rose-600" />
                    <span>Cần sửa: {valSummary.errorCount}</span>
                  </span>
                )}
                {valSummary.unverifiedCount > 0 && (
                  <button
                    type="button"
                    onClick={handleAuditEntireBank}
                    className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold flex items-center gap-1 transition-colors"
                    title="Nhấn để tự động kiểm tra"
                  >
                    <span>Chưa kiểm: {valSummary.unverifiedCount}</span>
                  </button>
                )}
              </div>
            </div>
          );
        })()}
      </div>

      {/* List of Questions */}
      {filteredQuestions.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-dashed border-slate-300">
          <Database className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-700">Chưa tìm thấy câu hỏi phù hợp</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Không có câu hỏi nào khớp với bộ lọc hiện tại. Bạn có thể thêm câu hỏi mới, dùng AI sinh câu hỏi, hoặc xóa bộ lọc.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <button
              onClick={() => {
                setSelectedSubject('all');
                setSelectedTopic('all');
                setSelectedDifficulty('all');
                setSelectedType('all');
                setSearchQuery('');
              }}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700"
            >
              Xóa Bộ Lọc
            </button>
            <button
              onClick={() => setIsAiGenModalOpen(true)}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Dùng AI Sinh Thêm</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredQuestions.map((q, idx) => {
            const diff = DIFFICULTY_LABELS[q.difficulty] || DIFFICULTY_LABELS.thong_hieu;
            const typeInfo = QUESTION_TYPE_LABELS[q.type] || QUESTION_TYPE_LABELS.multiple_choice;
            const sub = SUBJECTS.find((s) => s.id === q.subjectId);

            return (
              <div
                key={q.id}
                className="bg-white rounded-2xl p-5 border border-slate-200 hover:border-slate-300 transition-all shadow-xs space-y-3 group"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="w-6 h-6 rounded-md bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/60">
                      {sub?.name || q.subjectId}
                    </span>
                    <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      {typeInfo.label}
                    </span>
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${diff.color}`}>
                      {diff.label}
                    </span>

                    {/* Author Badge */}
                    {q.isPublic || q.authorId === 'system' ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700">
                        Bộ GD&ĐT
                      </span>
                    ) : q.authorId === currentUser?.id ? (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                        Của tôi
                      </span>
                    ) : (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 border border-purple-200">
                        {q.authorName ? `GV: ${q.authorName.split(' (')[0]}` : 'Giáo viên'}
                      </span>
                    )}

                    {/* Accuracy / Verification Status Badge */}
                    {q.validation ? (
                      <button
                        type="button"
                        onClick={() => {
                          setInspectSuccessMessage(null);
                          setInspectingQuestion(q);
                        }}
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border flex items-center gap-1 transition-transform hover:scale-105 cursor-pointer ${
                          q.validation.status === 'valid'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            : q.validation.status === 'warning'
                            ? 'bg-amber-50 text-amber-800 border-amber-300'
                            : 'bg-rose-50 text-rose-800 border-rose-300'
                        }`}
                        title="Click để xem chi tiết báo cáo thẩm định"
                      >
                        {q.validation.status === 'valid' ? (
                          <>
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>Đã kiểm định (Chính xác)</span>
                          </>
                        ) : q.validation.status === 'warning' ? (
                          <>
                            <AlertTriangle className="w-3 h-3 text-amber-600" />
                            <span>Lưu ý ({q.validation.issues?.length || 1})</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-3 h-3 text-rose-600" />
                            <span>Lỗi đáp án ({q.validation.issues?.length || 1})</span>
                          </>
                        )}
                        {q.validation.checkedBy === 'ai' && (
                          <span className="text-[9px] bg-indigo-100 text-indigo-700 px-1 rounded font-extrabold">
                            AI
                          </span>
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleAuditSingleQuestion(q)}
                        className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-200 flex items-center gap-1 transition-colors cursor-pointer"
                        title="Nhấn để kiểm tra độ chính xác của câu này"
                      >
                        <ShieldCheck className="w-3 h-3 text-slate-400" />
                        <span>Chưa kiểm định</span>
                      </button>
                    )}
                  </div>

                  {/* Quick Question Actions */}
                  <div className="flex items-center gap-1.5 opacity-90 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      type="button"
                      disabled={singleQuestionAuditingId === q.id}
                      onClick={() => handleAuditSingleQuestion(q)}
                      className="px-2.5 py-1 text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-colors flex items-center gap-1 border border-indigo-200"
                      title="Thẩm định học thuật và kiểm tra đáp án bằng AI"
                    >
                      {singleQuestionAuditingId === q.id ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                      )}
                      <span>Thẩm định AI</span>
                    </button>

                    {/* Edit: Only Admin or Owner */}
                    {(isAdmin || (q.authorId && q.authorId === currentUser?.id)) && (
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(q)}
                        className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                        title="Chỉnh sửa câu hỏi"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const copyQ: Question = {
                          ...q,
                          id: `bank_${Date.now()}_copy`,
                          authorId: currentUser?.id || 'system',
                          authorName: currentUser?.name || 'Giáo viên',
                          isPublic: false,
                          createdAt: new Date().toISOString().split('T')[0],
                        };
                        onAddQuestion(copyQ);
                      }}
                      className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                      title="Nhân bản thành câu hỏi của tôi"
                    >
                      <Copy className="w-4 h-4" />
                    </button>
                    {/* Delete: Only Admin or Owner */}
                    {(isAdmin || (q.authorId && q.authorId === currentUser?.id)) && (
                      <button
                        type="button"
                        onClick={() => setQuestionPendingDelete(q)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                        title="Xóa câu hỏi"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Issues alert bar if detected */}
                {q.validation?.issues && q.validation.issues.length > 0 && (
                  <div
                    className={`p-3 rounded-xl border text-xs space-y-1.5 ${
                      q.validation.status === 'error'
                        ? 'bg-rose-50/80 border-rose-300 text-rose-950'
                        : 'bg-amber-50/80 border-amber-300 text-amber-950'
                    }`}
                  >
                    <div className="font-bold flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5">
                        {q.validation.status === 'error' ? (
                          <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                        )}
                        <span>
                          {q.validation.status === 'error'
                            ? 'CẢNH BÁO LỖI ĐÁP ÁN / HỌC THUẬT:'
                            : 'GÓP Ý KHẢO THÍ & DIỄN ĐẠT:'}
                        </span>
                      </span>
                      {q.validation.suggestedAnswer !== undefined &&
                        q.validation.suggestedAnswer !== null && (
                          <button
                            type="button"
                            onClick={() => {
                              const updated = { ...q, correctAnswer: q.validation!.suggestedAnswer };
                              updated.validation = validateQuestion(updated);
                              onUpdateQuestion(updated);
                            }}
                            className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors flex items-center gap-1"
                          >
                            <Check className="w-3 h-3" />
                            <span>
                              Sửa thành:{' '}
                              {q.validation.suggestedAnswerLabel ||
                                `Đáp án ${String.fromCharCode(65 + Number(q.validation.suggestedAnswer))}`}
                            </span>
                          </button>
                        )}
                    </div>
                    <ul className="list-disc list-inside space-y-0.5 text-[11px] opacity-90 pl-1">
                      {q.validation.issues.map((iss, iIdx) => (
                        <li key={iIdx}>{iss}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="text-xs font-semibold text-slate-500 flex items-center gap-1">
                  <span>Chủ đề:</span>
                  <span className="text-slate-800">{q.topic}</span>
                </div>

                {/* Content */}
                <div className="text-sm font-medium text-slate-900 leading-relaxed">
                  <MathRenderer content={q.content} />
                </div>

                {/* Multiple choice options */}
                {q.type === 'multiple_choice' && q.options && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {q.options.map((opt, oIdx) => {
                      const isCorrect = q.correctAnswer === oIdx;
                      return (
                        <div
                          key={oIdx}
                          className={`p-2 rounded-xl border text-xs flex items-start gap-2 ${
                            isCorrect
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold'
                              : 'bg-slate-50/70 border-slate-200 text-slate-700'
                          }`}
                        >
                          <span className="w-5 h-5 rounded-full bg-white border border-slate-300 text-slate-700 flex items-center justify-center text-[10px] shrink-0 font-bold">
                            {String.fromCharCode(65 + oIdx)}
                          </span>
                          <div className="flex-1">
                            <MathRenderer content={opt} inline />
                            {isCorrect && (
                              <span className="ml-1 text-[10px] text-emerald-700 font-bold">✓ (Đúng)</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* True/False Statements */}
                {q.type === 'true_false' && q.subQuestions && (
                  <div className="space-y-1.5 pt-1">
                    {q.subQuestions.map((sq, sqIdx) => (
                      <div
                        key={sqIdx}
                        className="flex items-center justify-between p-2 rounded-xl bg-slate-50 border border-slate-200 text-xs"
                      >
                        <div className="flex items-start gap-2 pr-2">
                          <span className="font-bold text-indigo-700 uppercase">{sq.label})</span>
                          <MathRenderer content={sq.content} inline />
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded font-bold text-[10px] shrink-0 ${
                            sq.isCorrect ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {sq.isCorrect ? 'ĐÚNG' : 'SAI'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Short answer */}
                {q.type === 'short_answer' && (
                  <div className="p-2 rounded-xl bg-amber-50/70 border border-amber-200 text-xs font-medium text-amber-950 flex items-center gap-2">
                    <span className="font-bold">Đáp án:</span>
                    <span className="font-mono bg-white px-2 py-0.5 rounded border border-amber-300 font-bold text-indigo-700">
                      {String(q.correctAnswer)}
                    </span>
                  </div>
                )}

                {/* Explanation */}
                {(q.explanation || (q.type === 'true_false' && q.subQuestions && q.subQuestions.length > 0)) && (
                  <div className="text-xs text-slate-600 pt-2 border-t border-slate-100 space-y-1">
                    {q.explanation && (
                      <div>
                        <span className="font-semibold text-slate-700">Lời giải: </span>
                        <MathRenderer content={q.explanation} inline />
                      </div>
                    )}
                    {q.type === 'true_false' && q.subQuestions && q.subQuestions.length > 0 && (
                      <TrueFalseExplanationList subQuestions={q.subQuestions} compact />
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ================= MODAL: THÊM / SỬA CÂU HỎI ================= */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 border border-slate-200 shadow-2xl space-y-6 my-8">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <h3 className="text-lg font-bold text-slate-900">
                {editingQuestion ? 'Chỉnh Sửa Câu Hỏi' : 'Thêm Câu Hỏi Mới Vào Ngân Hàng'}
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveQuestion} className="space-y-4">
              {formError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-center gap-2 font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{formError}</span>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                {/* Môn học */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Môn học</label>
                  <select
                    value={formSubject}
                    onChange={(e) => {
                      const newSub = e.target.value as SubjectId;
                      setFormSubject(newSub);
                      const sMeta = SUBJECTS.find((s) => s.id === newSub);
                      if (sMeta) setFormTopic(sMeta.topics[0]);
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                  >
                    {SUBJECTS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Dạng câu hỏi */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Dạng câu hỏi</label>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value as QuestionType)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                  >
                    <option value="multiple_choice">Phần I: 4 Phương án (A,B,C,D)</option>
                    <option value="true_false">Phần II: Đúng / Sai (4 ý a,b,c,d)</option>
                    <option value="short_answer">Phần III: Trả lời ngắn</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {/* Chủ đề */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Chủ đề / Chuyên đề</label>
                  <select
                    value={formTopic}
                    onChange={(e) => setFormTopic(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                  >
                    {(SUBJECTS.find((s) => s.id === formSubject)?.topics || []).map((t, i) => (
                      <option key={i} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Mức độ */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Mức độ nhận thức</label>
                  <select
                    value={formDifficulty}
                    onChange={(e) => setFormDifficulty(e.target.value as DifficultyLevel)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                  >
                    <option value="nhan_biet">Nhận biết</option>
                    <option value="thong_hieu">Thông hiểu</option>
                    <option value="van_dung">Vận dụng</option>
                    <option value="van_dung_cao">Vận dụng cao</option>
                  </select>
                </div>
              </div>

              {/* Nội dung câu hỏi */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nội dung câu hỏi (Hỗ trợ công thức LaTeX $...$)
                </label>
                <textarea
                  required
                  rows={3}
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  placeholder="Nhập đề bài câu hỏi..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>

              {/* Dạng 1: 4 Options */}
              {formType === 'multiple_choice' && (
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-700">
                    4 Phương Án Lựa Chọn (Tích tròn chọn đáp án đúng)
                  </label>
                  {formOptions.map((opt, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="correctAnswerOption"
                        checked={formCorrectAnswer === i}
                        onChange={() => setFormCorrectAnswer(i)}
                        className="w-4 h-4 text-emerald-600 focus:ring-emerald-500"
                      />
                      <span className="w-5 text-xs font-bold text-slate-600">
                        {String.fromCharCode(65 + i)}.
                      </span>
                      <input
                        type="text"
                        required
                        value={opt}
                        onChange={(e) => {
                          const updated = [...formOptions];
                          updated[i] = e.target.value;
                          setFormOptions(updated);
                        }}
                        placeholder={`Phương án ${String.fromCharCode(65 + i)}`}
                        className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* Dạng 2: 4 Subquestions True/False */}
              {formType === 'true_false' && (
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-700">
                    4 Ý Khẳng Định (a, b, c, d) &amp; Tính Đúng/Sai
                  </label>
                  {formSubQuestions.map((sq, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="w-4 text-xs font-bold text-indigo-700 uppercase">
                        {sq.label})
                      </span>
                      <input
                        type="text"
                        required
                        value={sq.content}
                        onChange={(e) => {
                          const updated = [...formSubQuestions];
                          updated[i].content = e.target.value;
                          setFormSubQuestions(updated);
                        }}
                        placeholder={`Nội dung ý ${sq.label}`}
                        className="flex-1 px-3 py-1.5 border border-slate-300 rounded-lg text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                      />
                      <select
                        value={sq.isCorrect ? 'true' : 'false'}
                        onChange={(e) => {
                          const updated = [...formSubQuestions];
                          updated[i].isCorrect = e.target.value === 'true';
                          setFormSubQuestions(updated);
                        }}
                        className={`px-2 py-1.5 rounded-lg text-xs font-bold border ${
                          sq.isCorrect ? 'bg-emerald-50 text-emerald-800 border-emerald-300' : 'bg-rose-50 text-rose-800 border-rose-300'
                        }`}
                      >
                        <option value="true">ĐÚNG</option>
                        <option value="false">SAI</option>
                      </select>
                    </div>
                  ))}
                </div>
              )}

              {/* Dạng 3: Trả lời ngắn */}
              {formType === 'short_answer' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Đáp án đúng (Điền số hoặc kết quả ngắn)
                  </label>
                  <input
                    type="text"
                    required
                    value={formShortAnswer}
                    onChange={(e) => setFormShortAnswer(e.target.value)}
                    placeholder="VD: 15 hoặc -3.5 hoặc 42"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono font-bold focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                  />
                </div>
              )}

              {/* Lời giải chi tiết */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Lời giải chi tiết</label>
                <textarea
                  rows={2}
                  value={formExplanation}
                  onChange={(e) => setFormExplanation(e.target.value)}
                  placeholder="Các bước giải cụ thể giúp học sinh hiểu bài..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                />
              </div>

              {/* Kiểm tra độ chính xác trực tiếp (Live Realtime Validation) */}
              {(() => {
                const draftQ: Question = {
                  id: 'draft',
                  subjectId: formSubject,
                  grade: formGrade,
                  topic: formTopic || 'Tổng hợp',
                  type: formType,
                  difficulty: formDifficulty,
                  content: formContent,
                  explanation: formExplanation,
                  source: 'bank',
                  createdAt: '2026-01-01',
                  options: formType === 'multiple_choice' ? formOptions : undefined,
                  correctAnswer: formType === 'multiple_choice' ? formCorrectAnswer : formType === 'short_answer' ? formShortAnswer : undefined,
                  subQuestions: formType === 'true_false' ? formSubQuestions : undefined,
                };
                const liveVal = validateQuestion(draftQ);
                return (
                  <div
                    className={`p-3 rounded-2xl border text-xs transition-all ${
                      liveVal.status === 'valid'
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                        : liveVal.status === 'warning'
                        ? 'bg-amber-50/70 border-amber-200 text-amber-900'
                        : 'bg-rose-50/70 border-rose-200 text-rose-900'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-1.5 font-bold">
                        {liveVal.status === 'valid' ? (
                          <ShieldCheck className="w-4 h-4 text-emerald-600" />
                        ) : liveVal.status === 'warning' ? (
                          <AlertTriangle className="w-4 h-4 text-amber-600" />
                        ) : (
                          <XCircle className="w-4 h-4 text-rose-600" />
                        )}
                        <span>
                          {liveVal.status === 'valid'
                            ? 'Độ chính xác cấu trúc: Đạt chuẩn (100đ)'
                            : liveVal.status === 'warning'
                            ? `Cảnh báo sư phạm & cân bằng (${liveVal.score}đ)`
                            : `Lỗi cấu trúc hoặc đáp án (${liveVal.score}đ)`}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono opacity-70">Tự động kiểm tra</span>
                    </div>

                    {liveVal.issues && liveVal.issues.length > 0 ? (
                      <ul className="space-y-0.5 mt-1.5 pl-4 list-disc text-[11px]">
                        {liveVal.issues.map((iss, i) => (
                          <li key={i}>{iss}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-[11px] text-emerald-700">
                        Nội dung, cấu trúc và đáp án đạt chuẩn theo quy định kiểm tra đánh giá mới.
                      </p>
                    )}
                  </div>
                );
              })()}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm"
                >
                  {editingQuestion ? 'Cập Nhật' : 'Lưu Vào Ngân Hàng'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL: AI BỔ SUNG CÂU HỎI VÀO NGÂN HÀNG ================= */}
      {isAiGenModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 border border-slate-200 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-indigo-600" />
                <h3 className="text-base font-bold text-slate-900">AI Sinh Câu Hỏi Bổ Sung</h3>
              </div>
              <button
                onClick={() => setIsAiGenModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Chọn chuyên đề và số lượng câu. Hệ thống sẽ biên soạn câu hỏi bám sát nội dung và Yêu cầu cần đạt (YCCĐ) bộ SGK Kết nối tri thức với cuộc sống của Bộ GD&ĐT kèm đáp án và lời giải nạp ngay vào ngân hàng.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Môn học</label>
                <select
                  value={aiGenSubject}
                  onChange={(e) => {
                    const subId = e.target.value as SubjectId;
                    setAiGenSubject(subId);
                    const subMeta = SUBJECTS.find((s) => s.id === subId);
                    if (subMeta) setAiGenTopic(subMeta.topics[0]);
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                >
                  {SUBJECTS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Chủ đề cần bổ sung</label>
                <select
                  value={aiGenTopic}
                  onChange={(e) => setAiGenTopic(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                >
                  {(SUBJECTS.find((s) => s.id === aiGenSubject)?.topics || []).map((t, i) => (
                    <option key={i} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Dạng câu hỏi</label>
                  <select
                    value={aiGenType}
                    onChange={(e) => setAiGenType(e.target.value as QuestionType)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                  >
                    <option value="multiple_choice">Phần I: 4 Lựa chọn</option>
                    <option value="true_false">Phần II: Đúng / Sai 4 ý</option>
                    <option value="short_answer">Phần III: Trả lời ngắn</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Mức độ nhận thức</label>
                  <select
                    value={aiGenDifficulty}
                    onChange={(e) => setAiGenDifficulty(e.target.value as DifficultyLevel)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                  >
                    <option value="nhan_biet">Nhận biết</option>
                    <option value="thong_hieu">Thông hiểu</option>
                    <option value="van_dung">Vận dụng</option>
                    <option value="van_dung_cao">Vận dụng cao</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Số lượng câu cần sinh</label>
                <select
                  value={aiGenCount}
                  onChange={(e) => setAiGenCount(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-semibold focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
                >
                  <option value={1}>1 câu</option>
                  <option value={3}>3 câu</option>
                  <option value={5}>5 câu</option>
                  <option value={10}>10 câu</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsAiGenModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={aiGenerating}
                onClick={handleAiGenForBank}
                className={`px-5 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-2 ${
                  aiGenerating ? 'bg-slate-400 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700'
                }`}
              >
                {aiGenerating ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Đang sinh...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>Tạo Và Nạp Vào Ngân Hàng</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: NHẬP HÀNG LOẠT (AI BULK PARSER) ================= */}
      {isBulkModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 border border-slate-200 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Upload className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-bold text-slate-900">
                  Nhập Nhanh Hàng Loạt Bằng Trợ Lý AI
                </h3>
              </div>
              <button
                onClick={() => setIsBulkModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-slate-500 leading-relaxed">
              Giáo viên chỉ cần dán đoạn văn bản câu hỏi từ Word hoặc tài liệu đề thi (bao gồm các câu trắc nghiệm A, B, C, D hoặc câu Đúng/Sai). AI sẽ tự động phân tách đề bài, các phương án, nhận diện đáp án đúng và phân loại chuyên đề!
            </p>

            <textarea
              rows={8}
              value={bulkRawText}
              onChange={(e) => setBulkRawText(e.target.value)}
              placeholder={`Ví dụ dán vào đây:

Câu 1: Hàm số y = x^3 - 3x có bao nhiêu điểm cực trị?
A. 0
B. 1
C. 2
D. 3
Đáp án: C. Lời giải: y' = 3x^2 - 3 = 0 có 2 nghiệm phân biệt.

Câu 2: Cho hàm số y = f(x)... Xét tính đúng sai:
a) Hàm số liên tục trên R. (Đúng)
b) Đạo hàm luôn dương. (Sai)`}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono focus:ring-2 focus:ring-indigo-500 focus:outline-hidden"
            />

            {bulkError && (
              <div className="p-3 bg-rose-50 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{bulkError}</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsBulkModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={bulkParsing || !bulkRawText.trim()}
                onClick={handleBulkParse}
                className={`px-5 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-2 ${
                  bulkParsing || !bulkRawText.trim()
                    ? 'bg-slate-400 cursor-not-allowed'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {bulkParsing ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>AI đang bóc tách...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    <span>Bắt Đầu Bóc Tách &amp; Nạp Vào Ngân Hàng</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* ================= MODAL: NHẬP ĐỀ THI TỪ FILE (.DOCX / .PDF) ================= */}
      {isFileModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-4xl w-full p-5 sm:p-7 border border-slate-200 shadow-2xl space-y-5 my-6 max-h-[92vh] flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 shrink-0">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center font-bold">
                  <FileUp className="w-5 h-5 text-emerald-600" />
                </span>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900">
                    Nhập Câu Hỏi Nhanh Từ File Word (.docx) hoặc PDF (.pdf)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Tự động nhận diện phương án đúng được <strong className="text-emerald-700 font-semibold">gạch chân</strong> hoặc <strong className="text-emerald-700 font-semibold">tô màu / highlight</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsFileModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Smart Banner */}
            <div className="p-3.5 bg-gradient-to-r from-emerald-50 via-teal-50 to-cyan-50 border border-emerald-200/80 rounded-2xl flex items-start gap-3 shrink-0">
              <Sparkles className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-700 leading-relaxed">
                <p className="font-semibold text-emerald-950">
                  Công nghệ bóc tách định dạng khảo thí chuẩn MoET:
                </p>
                <p className="text-slate-600 mt-0.5">
                  Giáo viên chỉ cần tải lên file Word hoặc PDF có sẵn. Hệ thống sẽ tự động quét các phương án có <strong>gạch chân (<u>underline</u>)</strong> hoặc <strong>tô màu chữ / tô màu nền (đỏ, vàng, xanh lá, xanh dương...)</strong> để gán chính xác đáp án đúng cho từng câu hỏi, đồng thời làm sạch thẻ định dạng trước khi lưu vào ngân hàng.
                </p>
              </div>
            </div>

            {/* Scrollable Content */}
            <div className="overflow-y-auto space-y-4 pr-1 flex-1">
              {/* Configuration Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Môn học</label>
                  <select
                    value={fileSubject}
                    onChange={(e) => {
                      const subId = e.target.value as SubjectId;
                      setFileSubject(subId);
                      const sub = SUBJECTS.find((s) => s.id === subId);
                      if (sub) setFileTopic(sub.topics[0]);
                    }}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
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
                    value={fileGrade}
                    onChange={(e) => setFileGrade(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                  >
                    <option value={12}>Lớp 12 (Thi Tốt Nghiệp THPT)</option>
                    <option value={11}>Lớp 11</option>
                    <option value={10}>Lớp 10</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Chủ đề mặc định</label>
                  <select
                    value={fileTopic}
                    onChange={(e) => setFileTopic(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                  >
                    {(SUBJECTS.find((s) => s.id === fileSubject)?.topics || []).map((t, idx) => (
                      <option key={idx} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Drag and Drop File Area */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragOver(false);
                  const files = e.dataTransfer.files;
                  if (files && files[0]) {
                    handleProcessFile(files[0]);
                  }
                }}
                className={`border-2 border-dashed rounded-2xl p-6 transition-all text-center ${
                  isDragOver
                    ? 'border-emerald-500 bg-emerald-50/50'
                    : selectedFile
                    ? 'border-emerald-300 bg-emerald-50/20'
                    : 'border-slate-300 hover:border-slate-400 bg-slate-50/60'
                }`}
              >
                {!selectedFile ? (
                  <div className="space-y-3">
                    <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                      <FileUp className="w-6 h-6" />
                    </div>
                    <div>
                      <label className="cursor-pointer text-emerald-700 hover:text-emerald-800 font-bold text-sm">
                        <span>Click để chọn file từ máy tính</span>
                        <input
                          type="file"
                          accept=".docx,.pdf"
                          onChange={(e) => {
                            if (e.target.files && e.target.files[0]) {
                              handleProcessFile(e.target.files[0]);
                            }
                          }}
                          className="hidden"
                        />
                      </label>
                      <span className="text-slate-500 text-sm"> hoặc kéo thả vào đây</span>
                    </div>
                    <p className="text-xs text-slate-400">
                      Hỗ trợ Microsoft Word <strong>(.docx)</strong> và Adobe PDF <strong>(.pdf)</strong>. Tối đa 25MB.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-2 bg-white rounded-xl border border-slate-200">
                    <div className="flex items-center gap-3 text-left">
                      <div className="w-10 h-10 rounded-xl bg-teal-100 text-teal-800 flex items-center justify-center font-bold">
                        {selectedFile.name.endsWith('.pdf') ? (
                          <span className="text-xs text-rose-600 font-bold">PDF</span>
                        ) : (
                          <span className="text-xs text-blue-600 font-bold">DOCX</span>
                        )}
                      </div>
                      <div>
                        <div className="font-bold text-xs sm:text-sm text-slate-800 truncate max-w-xs sm:max-w-md">
                          {selectedFile.name}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {(selectedFile.size / 1024).toFixed(1)} KB • Sẵn sàng bóc tách
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <label className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer">
                        Đổi file khác
                        <input
                          type="file"
                          accept=".docx,.pdf"
                          onChange={(e) => {
                            if (e.target.files && e.target.files[0]) {
                              handleProcessFile(e.target.files[0]);
                            }
                          }}
                          className="hidden"
                        />
                      </label>
                      <button
                        type="button"
                        disabled={fileParsing}
                        onClick={handleParseFile}
                        className={`flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold text-white shadow-xs transition-all ${
                          fileParsing
                            ? 'bg-slate-400 cursor-not-allowed'
                            : 'bg-emerald-600 hover:bg-emerald-700'
                        }`}
                      >
                        {fileParsing ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            <span>Đang bóc tách...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                            <span>Bóc Tách Câu Hỏi</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Error Message */}
              {fileError && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{fileError}</span>
                </div>
              )}

              {/* Success Message */}
              {fileSuccessMessage && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  <span>{fileSuccessMessage}</span>
                </div>
              )}

              {/* Parsed Questions Preview Section with Automated Accuracy Verification */}
              {parsedFileQuestions.length > 0 && (() => {
                const valStats = getValidationSummary(parsedFileQuestions);
                const displayQuestions = parsedFileQuestions.filter((q) => {
                  if (fileFilterStatus === 'valid') return q.validation?.status === 'valid';
                  if (fileFilterStatus === 'issues') return q.validation?.status === 'warning' || q.validation?.status === 'error';
                  return true;
                });

                return (
                  <div className="space-y-4 pt-2">
                    {/* Báo cáo thẩm định độ chính xác tự động */}
                    <div className="p-4 bg-slate-900 text-white rounded-2xl shadow-sm space-y-3">
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
                            <ShieldCheck className="w-5 h-5 text-emerald-400" />
                          </span>
                          <div>
                            <h4 className="text-sm font-bold text-white flex items-center gap-2">
                              <span>Kết Quả Thẩm Định Độ Chính Xác Tự Động</span>
                              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                {valStats.validPercentage}% Đạt chuẩn
                              </span>
                            </h4>
                            <p className="text-[11px] text-slate-300">
                              Hệ thống đã tự động kiểm tra đáp án gạch chân, số lượng phương án và cấu trúc đề thi.
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={isFileAiVerifying}
                          onClick={handleFileAiAudit}
                          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 shadow-sm transition-all hover:scale-105 shrink-0"
                          title="Sử dụng Gemini AI để kiểm tra tính chính xác học thuật của câu hỏi và đáp án"
                        >
                          {isFileAiVerifying ? (
                            <>
                              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                              <span>AI Đang Thẩm Định Học Thuật...</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                              <span>Thẩm Định Chuyên Sâu Bằng AI</span>
                            </>
                          )}
                        </button>
                      </div>

                      {/* Stat Pills */}
                      <div className="grid grid-cols-3 gap-2 text-center text-xs">
                        <button
                          type="button"
                          onClick={() => setFileFilterStatus('valid')}
                          className={`p-2 rounded-xl border transition-all ${
                            fileFilterStatus === 'valid'
                              ? 'bg-emerald-500/30 border-emerald-400 text-emerald-200 ring-1 ring-emerald-400'
                              : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          <div className="font-bold text-base text-emerald-400">{valStats.validCount}</div>
                          <div className="text-[10px]">Chính xác 100%</div>
                        </button>

                        <button
                          type="button"
                          onClick={() => setFileFilterStatus('issues')}
                          className={`p-2 rounded-xl border transition-all ${
                            fileFilterStatus === 'issues'
                              ? 'bg-amber-500/30 border-amber-400 text-amber-200 ring-1 ring-amber-400'
                              : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          <div className="font-bold text-base text-amber-400">{valStats.warningCount}</div>
                          <div className="text-[10px]">Cần lưu ý</div>
                        </button>

                        <button
                          type="button"
                          onClick={() => setFileFilterStatus('issues')}
                          className={`p-2 rounded-xl border transition-all ${
                            fileFilterStatus === 'issues'
                              ? 'bg-rose-500/30 border-rose-400 text-rose-200 ring-1 ring-rose-400'
                              : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-800'
                          }`}
                        >
                          <div className="font-bold text-base text-rose-400">{valStats.errorCount}</div>
                          <div className="text-[10px]">Lỗi đáp án / Dữ liệu</div>
                        </button>
                      </div>

                      {fileFilterStatus !== 'all' && (
                        <div className="flex justify-between items-center text-[11px] text-slate-300 pt-1 border-t border-slate-800">
                          <span>
                            Đang lọc: <strong>{displayQuestions.length}</strong> câu
                          </span>
                          <button
                            type="button"
                            onClick={() => setFileFilterStatus('all')}
                            className="text-indigo-400 hover:underline"
                          >
                            Hiển thị tất cả ({parsedFileQuestions.length})
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Questions Preview List */}
                    <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                      {displayQuestions.map((q, qIdx) => {
                        const originalIndex = parsedFileQuestions.findIndex((item) => item.id === q.id);
                        const actualIdx = originalIndex !== -1 ? originalIndex : qIdx;

                        return (
                          <div
                            key={q.id || actualIdx}
                            className={`p-3.5 rounded-2xl border text-xs space-y-2.5 relative group ${
                              q.validation?.status === 'error'
                                ? 'bg-rose-50/50 border-rose-300'
                                : q.validation?.status === 'warning'
                                ? 'bg-amber-50/50 border-amber-300'
                                : 'bg-slate-50 border-slate-200'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="px-2 py-0.5 rounded-md font-bold text-[11px] bg-indigo-100 text-indigo-800">
                                  Câu {actualIdx + 1}
                                </span>
                                <span className="text-[11px] text-slate-500 font-medium">
                                  {q.type === 'multiple_choice'
                                    ? '4 Lựa chọn (A,B,C,D)'
                                    : q.type === 'true_false'
                                    ? 'Đúng / Sai 4 ý'
                                    : 'Trả lời ngắn'}
                                </span>

                                {/* Accuracy Status Badge */}
                                {q.validation && (
                                  <span
                                    className={`px-2 py-0.5 rounded-full font-bold text-[10px] flex items-center gap-1 border ${
                                      q.validation.status === 'valid'
                                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                        : q.validation.status === 'warning'
                                        ? 'bg-amber-100 text-amber-800 border-amber-300'
                                        : 'bg-rose-100 text-rose-800 border-rose-300'
                                    }`}
                                  >
                                    {q.validation.status === 'valid' ? (
                                      <>
                                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                        <span>Đạt chuẩn ({q.validation.score ?? 100}%)</span>
                                      </>
                                    ) : q.validation.status === 'warning' ? (
                                      <>
                                        <AlertTriangle className="w-3 h-3 text-amber-600" />
                                        <span>Lưu ý</span>
                                      </>
                                    ) : (
                                      <>
                                        <XCircle className="w-3 h-3 text-rose-600" />
                                        <span>Sai đáp án / Lỗi</span>
                                      </>
                                    )}
                                    {q.validation.checkedBy === 'ai' && (
                                      <span className="text-[8px] bg-indigo-200 text-indigo-800 px-1 rounded font-extrabold">
                                        AI
                                      </span>
                                    )}
                                  </span>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => handleRemoveParsedQuestion(actualIdx)}
                                className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                                title="Xóa câu hỏi này khỏi danh sách nạp"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {/* Content */}
                            <div className="font-medium text-slate-800 text-xs leading-relaxed">
                              <MathRenderer content={q.content} />
                            </div>

                            {/* Detected issues & suggestion */}
                            {q.validation?.issues && q.validation.issues.length > 0 && (
                              <div
                                className={`p-2.5 rounded-xl border text-[11px] space-y-1.5 ${
                                  q.validation.status === 'error'
                                    ? 'bg-rose-100/70 border-rose-300 text-rose-950 font-medium'
                                    : 'bg-amber-100/70 border-amber-300 text-amber-950'
                                }`}
                              >
                                <div className="font-bold flex flex-wrap items-center justify-between gap-2">
                                  <span className="flex items-center gap-1">
                                    {q.validation.status === 'error' ? (
                                      <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                                    ) : (
                                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                    )}
                                    <span>
                                      {q.validation.status === 'error'
                                        ? 'Phát hiện lỗi đáp án / dữ liệu:'
                                        : 'Lưu ý thẩm định:'}
                                    </span>
                                  </span>
                                  {q.validation.suggestedAnswer !== undefined &&
                                    q.validation.suggestedAnswer !== null && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleApplySuggestedAnswer(actualIdx, q.validation!.suggestedAnswer!)
                                        }
                                        className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors flex items-center gap-1"
                                      >
                                        <Check className="w-3 h-3" />
                                        <span>
                                          Sửa thành:{' '}
                                          {q.validation.suggestedAnswerLabel ||
                                            `Đáp án ${String.fromCharCode(65 + Number(q.validation.suggestedAnswer))}`}
                                        </span>
                                      </button>
                                    )}
                                </div>
                                <ul className="list-disc list-inside space-y-0.5 opacity-90 pl-1 text-[11px]">
                                  {q.validation.issues.map((iss, iIdx) => (
                                    <li key={iIdx}>{iss}</li>
                                  ))}
                                </ul>
                                {q.validation.comment && (
                                  <div className="pt-1 border-t border-black/10 text-[10px] text-slate-700 italic">
                                    💡 <strong>Nhận xét chuyên gia:</strong> {q.validation.comment}
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Options for Multiple Choice */}
                            {q.type === 'multiple_choice' && q.options && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                                {q.options.map((opt, optIdx) => {
                                  const isCorrect = q.correctAnswer === optIdx;
                                  return (
                                    <button
                                      key={optIdx}
                                      type="button"
                                      onClick={() => handleUpdateParsedAnswer(actualIdx, optIdx)}
                                      className={`text-left p-2.5 rounded-xl border transition-all flex items-start gap-2 ${
                                        isCorrect
                                          ? 'bg-emerald-50/80 border-emerald-400 text-emerald-950 font-semibold shadow-xs ring-1 ring-emerald-400'
                                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100/60'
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
                                        <div className="text-xs truncate">
                                          <MathRenderer content={opt.replace(/^[A-D][\.\:\)\/]\s*/, '')} />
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

                            {/* Subquestions for True/False */}
                            {q.type === 'true_false' && q.subQuestions && (
                              <div className="space-y-1.5 pt-1">
                                {q.subQuestions.map((sq, sqIdx) => (
                                  <div
                                    key={sq.id || sqIdx}
                                    className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white border border-slate-200"
                                  >
                                    <span className="text-xs text-slate-700">
                                      <strong>{sq.label})</strong> <MathRenderer content={sq.content} inline />
                                    </span>
                                    <span
                                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                        sq.isCorrect
                                          ? 'bg-emerald-100 text-emerald-800'
                                          : 'bg-rose-100 text-rose-800'
                                      }`}
                                    >
                                      {sq.isCorrect ? 'ĐÚNG' : 'SAI'}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}

                            {/* Explanation */}
                            {(q.explanation || (q.type === 'true_false' && q.subQuestions && q.subQuestions.length > 0)) && (
                              <div className="text-[11px] text-slate-600 bg-white p-2 rounded-lg border border-slate-100 space-y-1">
                                {q.explanation && (
                                  <div>
                                    <strong>Lời giải:</strong> <MathRenderer content={q.explanation} inline />
                                  </div>
                                )}
                                {q.type === 'true_false' && q.subQuestions && q.subQuestions.length > 0 && (
                                  <TrueFalseExplanationList subQuestions={q.subQuestions} compact />
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* Footer Buttons */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 pt-3 border-t border-slate-200 shrink-0">
              <button
                type="button"
                onClick={() => setIsFileModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
              >
                Đóng
              </button>

              {parsedFileQuestions.length > 0 && (() => {
                const valStats = getValidationSummary(parsedFileQuestions);
                return (
                  <div className="flex items-center gap-2">
                    {valStats.validCount < parsedFileQuestions.length && valStats.validCount > 0 && (
                      <button
                        type="button"
                        onClick={() => handleConfirmAddParsedQuestions(true)}
                        className="px-4 py-2.5 rounded-xl text-xs font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 transition-colors"
                        title="Chỉ nạp những câu hỏi đã đạt chuẩn chính xác tuyệt đối"
                      >
                        Chỉ Nạp {valStats.validCount} Câu Chuẩn Xác
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleConfirmAddParsedQuestions(false)}
                      className="flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 shadow-md transition-all hover:scale-[1.02]"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Xác Nhận Nạp Tất Cả ({parsedFileQuestions.length} Câu)</span>
                    </button>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* ================= MODAL: BÁO CÁO THẨM ĐỊNH TOÀN BỘ NGÂN HÀNG ================= */}
      {isAuditSummaryOpen && (() => {
        const summary = getValidationSummary(questions);
        const issuesQuestions = questions.filter(
          (q) => q.validation?.status === 'warning' || q.validation?.status === 'error'
        );

        return (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-3xl max-w-3xl w-full p-6 sm:p-8 border border-slate-200 shadow-2xl space-y-5 my-6 max-h-[90vh] flex flex-col">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 shrink-0">
                <div className="flex items-center gap-2.5">
                  <span className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                    <ShieldCheck className="w-6 h-6 text-emerald-600" />
                  </span>
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">
                      Báo Cáo Thẩm Định Độ Chính Xác Toàn Bộ Ngân Hàng
                    </h3>
                    <p className="text-xs text-slate-500">
                      Tổng hợp đánh giá độ chính xác học thuật, phương án đúng và quy cách khảo thí
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAuditSummaryOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Summary Stats Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 shrink-0">
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-center">
                  <div className="text-2xl font-extrabold text-slate-900">{summary.total}</div>
                  <div className="text-xs text-slate-500 mt-0.5">Tổng số câu hỏi</div>
                </div>
                <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 text-center">
                  <div className="text-2xl font-extrabold text-emerald-600">{summary.validCount}</div>
                  <div className="text-xs text-emerald-700 font-semibold mt-0.5">Chuẩn xác 100%</div>
                </div>
                <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 text-center">
                  <div className="text-2xl font-extrabold text-amber-600">{summary.warningCount}</div>
                  <div className="text-xs text-amber-700 font-semibold mt-0.5">Cần xem xét</div>
                </div>
                <div className="p-4 bg-rose-50 rounded-2xl border border-rose-200 text-center">
                  <div className="text-2xl font-extrabold text-rose-600">{summary.errorCount}</div>
                  <div className="text-xs text-rose-700 font-semibold mt-0.5">Phát hiện lỗi</div>
                </div>
              </div>

              {/* Issues List */}
              <div className="overflow-y-auto space-y-3 flex-1 pr-1">
                <h4 className="text-sm font-bold text-slate-800 flex items-center justify-between">
                  <span>Danh sách câu hỏi cần lưu ý hoặc khắc phục</span>
                  <span className="text-xs text-slate-500">({issuesQuestions.length} câu)</span>
                </h4>

                {issuesQuestions.length === 0 ? (
                  <div className="p-8 text-center bg-emerald-50 rounded-2xl border border-emerald-200 text-emerald-800 space-y-1">
                    <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                    <div className="font-bold text-sm">Tuyệt vời! Toàn bộ ngân hàng câu hỏi đều đạt chuẩn chính xác.</div>
                    <div className="text-xs text-emerald-700">
                      Không phát hiện câu hỏi nào bị sai đáp án hoặc vi phạm quy cách khảo thí.
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {issuesQuestions.map((q) => (
                      <div
                        key={q.id}
                        className={`p-3.5 rounded-2xl border text-xs space-y-2 ${
                          q.validation?.status === 'error'
                            ? 'bg-rose-50/70 border-rose-300'
                            : 'bg-amber-50/70 border-amber-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-800">{q.topic}</span>
                          <span
                            className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                              q.validation?.status === 'error'
                                ? 'bg-rose-200 text-rose-800'
                                : 'bg-amber-200 text-amber-800'
                            }`}
                          >
                            {q.validation?.status === 'error' ? 'LỖI ĐÁP ÁN' : 'CẢNH BÁO'}
                          </span>
                        </div>
                        <div className="line-clamp-2 text-slate-700 font-medium">
                          <MathRenderer content={q.content} inline />
                        </div>
                        {q.validation?.issues && (
                          <ul className="list-disc list-inside space-y-0.5 text-[11px] text-slate-600">
                            {q.validation.issues.map((iss, i) => (
                              <li key={i}>{iss}</li>
                            ))}
                          </ul>
                        )}
                        <div className="flex justify-end gap-2 pt-1">
                          {q.validation?.suggestedAnswer !== undefined &&
                            q.validation?.suggestedAnswer !== null && (
                              <button
                                type="button"
                                onClick={() => {
                                  const updated = { ...q, correctAnswer: q.validation!.suggestedAnswer };
                                  updated.validation = validateQuestion(updated);
                                  onUpdateQuestion(updated);
                                }}
                                className="px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
                              >
                                Sửa thành: {q.validation.suggestedAnswerLabel || `Đáp án ${String.fromCharCode(65 + Number(q.validation.suggestedAnswer))}`}
                              </button>
                            )}
                          <button
                            type="button"
                            onClick={() => {
                              setIsAuditSummaryOpen(false);
                              handleOpenEdit(q);
                            }}
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-white border border-slate-300 hover:bg-slate-50 text-slate-700"
                          >
                            Chỉnh sửa câu này
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end pt-3 border-t border-slate-200 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsAuditSummaryOpen(false)}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 transition-colors"
                >
                  Đóng Báo Cáo
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ================= MODAL: XEM CHI TIẾT THẨM ĐỊNH CÂU HỎI ================= */}
      {inspectingQuestion && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-7 border border-slate-200 shadow-2xl space-y-4 my-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold">
                  <ShieldCheck className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Chi Tiết Thẩm Định Câu Hỏi</h3>
                  <p className="text-xs text-slate-500">
                    Thẩm định bởi {inspectingQuestion.validation?.checkedBy === 'ai' ? 'Trợ lý AI Thẩm định Học thuật' : 'Hệ thống Khảo thí Tự động'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectingQuestion(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Status overview */}
            <div
              className={`p-4 rounded-2xl border flex items-center justify-between ${
                inspectingQuestion.validation?.status === 'valid'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                  : inspectingQuestion.validation?.status === 'warning'
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : 'bg-rose-50 border-rose-300 text-rose-950'
              }`}
            >
              <div>
                <div className="font-bold text-sm flex items-center gap-2">
                  {inspectingQuestion.validation?.status === 'valid' ? (
                    <>
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      <span>Đạt Chuẩn Chính Xác Tuyệt Đối</span>
                    </>
                  ) : inspectingQuestion.validation?.status === 'warning' ? (
                    <>
                      <AlertTriangle className="w-5 h-5 text-amber-600" />
                      <span>Có Lưu Ý Cần Xem Xét</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-5 h-5 text-rose-600" />
                      <span>Phát Hiện Lỗi Đáp Án / Dữ Liệu</span>
                    </>
                  )}
                </div>
                <div className="text-xs opacity-80 mt-0.5">
                  Kiểm tra lúc: {new Date(inspectingQuestion.validation?.checkedAt || Date.now()).toLocaleString('vi-VN')}
                </div>
              </div>

              <div className="text-right">
                <div className="text-2xl font-black">{inspectingQuestion.validation?.score ?? 100}%</div>
                <div className="text-[10px] uppercase font-bold tracking-wider opacity-70">Điểm khảo thí</div>
              </div>
            </div>

            {/* Content snippet */}
            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1">
              <div className="font-bold text-slate-700">Nội dung câu hỏi:</div>
              <div className="text-slate-800 leading-relaxed font-medium">
                <MathRenderer content={inspectingQuestion.content} />
              </div>
            </div>

            {/* Issues list */}
            {inspectingQuestion.validation?.issues && inspectingQuestion.validation.issues.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-bold text-slate-800">Các vấn đề ghi nhận:</div>
                <ul className="space-y-1 text-xs">
                  {inspectingQuestion.validation.issues.map((iss, i) => (
                    <li key={i} className="p-2 bg-slate-50 rounded-lg border border-slate-200 flex items-start gap-2">
                      <span className="text-amber-500 font-bold">•</span>
                      <span>{iss}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* AI comment */}
            {inspectingQuestion.validation?.comment && (
              <div className="p-3 bg-indigo-50/80 rounded-xl border border-indigo-200 text-xs text-indigo-950 space-y-1">
                <div className="font-bold flex items-center gap-1.5 text-indigo-800">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>Đánh giá từ chuyên gia AI:</span>
                </div>
                <p className="leading-relaxed">{inspectingQuestion.validation.comment}</p>
              </div>
            )}

            {/* Improved explanation */}
            {inspectingQuestion.validation?.improvedExplanation && (
              <div className="p-3 bg-emerald-50/80 rounded-xl border border-emerald-200 text-xs text-emerald-950 space-y-1">
                <div className="font-bold text-emerald-800">Lời giải chi tiết chuẩn:</div>
                <p className="leading-relaxed">{inspectingQuestion.validation.improvedExplanation}</p>
              </div>
            )}

            {/* Footer */}
            <div className="flex items-center justify-between pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setInspectSuccessMessage(null);
                  setInspectingQuestion(null);
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700"
              >
                Đóng
              </button>

              <div className="flex items-center gap-2">
                {inspectingQuestion.validation?.suggestedAnswer !== undefined &&
                  inspectingQuestion.validation?.suggestedAnswer !== null && (
                    <button
                      type="button"
                      onClick={() => {
                        const updated = {
                          ...inspectingQuestion,
                          correctAnswer: inspectingQuestion.validation!.suggestedAnswer,
                        };
                        updated.validation = validateQuestion(updated);
                        onUpdateQuestion(updated);
                        setInspectingQuestion(updated);
                        setInspectSuccessMessage('Đã cập nhật phương án đúng theo gợi ý!');
                      }}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 shadow-sm"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>
                        Áp dụng đáp án gợi ý ({inspectingQuestion.validation.suggestedAnswerLabel || `Đáp án ${String.fromCharCode(65 + Number(inspectingQuestion.validation.suggestedAnswer))}`})
                      </span>
                    </button>
                  )}

                <button
                  type="button"
                  onClick={() => {
                    const qToEdit = inspectingQuestion;
                    setInspectSuccessMessage(null);
                    setInspectingQuestion(null);
                    handleOpenEdit(qToEdit);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white"
                >
                  Chỉnh sửa câu này
                </button>
              </div>
            </div>

            {inspectSuccessMessage && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-xl flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                <span>{inspectSuccessMessage}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= MODAL: XÁC NHẬN XÓA CÂU HỎI ================= */}
      {questionPendingDelete && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Xác nhận xóa câu hỏi</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Bạn có chắc chắn muốn xóa câu hỏi này khỏi ngân hàng câu hỏi không? Thao tác này không thể hoàn tác.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setQuestionPendingDelete(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteQuestion(questionPendingDelete.id);
                  setQuestionPendingDelete(null);
                  setBankNotice({ type: 'success', text: 'Đã xóa câu hỏi khỏi ngân hàng.' });
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white"
              >
                Xóa Câu Hỏi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
