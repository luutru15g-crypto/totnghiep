import React, { useState, useMemo } from 'react';
import {
  Layers,
  Sparkles,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  Play,
  Save,
  Printer,
  Shuffle,
  FileCheck,
  Plus,
  RefreshCw,
  Clock,
  ArrowRight,
  BookOpen,
  BarChart3,
  QrCode,
  X,
  Pencil,
  Check,
  Calendar,
} from 'lucide-react';
import { Question, SubjectId, Exam, DifficultyLevel, MatrixRowConfig, ExamSubmission } from '../types/exam';
import { SUBJECTS, DIFFICULTY_LABELS } from '../data/subjects';
import { FALLBACK_TIN_HOC_EXAM } from '../data/fallbackTinHocExam';
import { MathRenderer } from './MathRenderer';
import { TrueFalseExplanationList } from './TrueFalseExplanationList';
import { MoETExamHeader, MoETAnswerKeyTable } from './MoETExamHeader';
import { MoETExamMatrixTable } from './MoETExamMatrixTable';
import { ExamExportButtons } from './ExamExportButtons';
import { ExamStatisticsModal } from './ExamStatisticsModal';
import { ShareExamModal } from './ShareExamModal';
import { storageService } from '../services/storage';
import { User } from '../types/auth';
import { safeFetchJson, buildClientFallbackQuestions } from '../utils/safeFetchJson';
import { formatExamCreatedAt } from '../utils/dateFormatter';

interface BankExamBuilderProps {
  questions: Question[];
  submissions?: ExamSubmission[];
  currentUser?: User | null;
  onExamCreated: (exam: Exam, startImmediately?: boolean) => void;
  onAddQuestionsToBank: (qs: Question[]) => void;
}

export const BankExamBuilder: React.FC<BankExamBuilderProps> = ({
  questions,
  submissions = [],
  currentUser,
  onExamCreated,
  onAddQuestionsToBank,
}) => {
  const [showStatsModal, setShowStatsModal] = useState<boolean>(false);
  const [showShareModal, setShowShareModal] = useState<boolean>(false);
  const [selectedSubjectId, setSelectedSubjectId] = useState<SubjectId>('toan');
  const currentSubject = SUBJECTS.find((s) => s.id === selectedSubjectId) || SUBJECTS[0];
  const [examTitle, setExamTitle] = useState<string>('Đề Thi Ra Từ Ngân Hàng Câu Hỏi');
  const [examCode, setExamCode] = useState<string>('201');
  const [durationMinutes, setDurationMinutes] = useState<number>(90);
  const [shuffleQuestions, setShuffleQuestions] = useState<boolean>(true);
  const [shuffleOptions, setShuffleOptions] = useState<boolean>(true);
  const [builderMode, setBuilderMode] = useState<'standard_28' | 'custom_matrix'>('standard_28');
  const [targetMcCount, setTargetMcCount] = useState<number>(() => currentSubject.standardStructure?.part1Count || 12);
  const [targetTfCount, setTargetTfCount] = useState<number>(() => currentSubject.standardStructure?.part2Count || 4);
  const [targetSaCount, setTargetSaCount] = useState<number>(() => currentSubject.standardStructure?.part3Count || 6);

  const [aiSupplementing, setAiSupplementing] = useState<boolean>(false);
  const [builtExam, setBuiltExam] = useState<Exam | null>(null);
  const [isEditingPreviewTitle, setIsEditingPreviewTitle] = useState<boolean>(false);
  const [previewTitleDraft, setPreviewTitleDraft] = useState<string>('');
  const [notice, setNotice] = useState<{ type: 'success' | 'error' | 'warning'; text: string } | null>(null);
  const [showShortageConfirmModal, setShowShortageConfirmModal] = useState<boolean>(false);

  const is22QuestionSubject = ['toan', 'vatly', 'hoahoc', 'sinhhoc', 'diali'].includes(selectedSubjectId);

  // Question inventory by type
  const bankInventoryByType = useMemo(() => {
    const subjectQs = questions.filter((q) => q.subjectId === selectedSubjectId);
    const mc = subjectQs.filter((q) => q.type === 'multiple_choice').length;
    const tf = subjectQs.filter((q) => q.type === 'true_false').length;
    const sa = subjectQs.filter((q) => q.type === 'short_answer').length;
    return { mc, tf, sa, total: subjectQs.length };
  }, [questions, selectedSubjectId]);

  // Dedicated Informatics inventory broken down by Grade 10, 11, 12
  const tinhocInventory = useMemo(() => {
    const isGrade10 = (q: Question) =>
      Number(q.grade) === 10 ||
      (q.topic && q.topic.includes('Tin học 10')) ||
      (q.id && (q.id.startsWith('th10_') || q.id.includes('th10_') || q.id === 'tin_mc_15' || q.id === 'tin_mc_16' || q.id === 'tin_mc_24'));

    const isGrade11 = (q: Question) =>
      Number(q.grade) === 11 ||
      (q.topic && q.topic.includes('Tin học 11')) ||
      (q.id && (q.id.startsWith('th11_') || q.id.includes('th11_') || q.id === 'th_p2_4' || q.id.includes('p2_4') || q.id === 'tin_tf_5' || q.id === 'tin_mc_13' || q.id === 'tin_mc_14' || q.id === 'tin_mc_22' || q.id === 'tin_mc_23'));

    const isGrade12 = (q: Question) => !isGrade10(q) && !isGrade11(q);

    const tinQs = questions.filter((q) => q.subjectId === 'tinhoc');
    const mc10 = tinQs.filter((q) => q.type === 'multiple_choice' && isGrade10(q)).length;
    const mc11 = tinQs.filter((q) => q.type === 'multiple_choice' && isGrade11(q)).length;
    const mc12 = tinQs.filter((q) => q.type === 'multiple_choice' && isGrade12(q)).length;
    const tf11 = tinQs.filter((q) => q.type === 'true_false' && isGrade11(q)).length;
    const tf12 = tinQs.filter((q) => q.type === 'true_false' && isGrade12(q)).length;

    return { mc10, mc11, mc12, tf11, tf12, totalMC: mc10 + mc11 + mc12, totalTF: tf11 + tf12 };
  }, [questions]);

  // Subject change handler
  const handleSubjectChange = (newSubId: SubjectId) => {
    setSelectedSubjectId(newSubId);
    const sub = SUBJECTS.find((s) => s.id === newSubId);
    if (sub) {
      setDurationMinutes(sub.defaultDuration);
      setExamTitle(`Đề Thi Tốt Nghiệp Môn ${sub.name} (Từ Ngân Hàng)`);
      if (['toan', 'vatly', 'hoahoc', 'sinhhoc', 'diali'].includes(newSubId)) {
        setTargetMcCount(12);
        setTargetTfCount(4);
        setTargetSaCount(6);
      } else {
        setTargetMcCount(sub.standardStructure?.part1Count ?? 24);
        setTargetTfCount(sub.standardStructure?.part2Count ?? 4);
        setTargetSaCount(sub.standardStructure?.part3Count ?? 0);
      }
      // Reset matrix rows
      setMatrixRows(
        sub.topics.map((t, idx) => ({
          topic: t,
          nhan_biet: idx === 0 ? 2 : 1,
          thong_hieu: idx === 0 ? 2 : 1,
          van_dung: idx === 0 ? 1 : 0,
          van_dung_cao: 0,
        }))
      );
    }
  };

  // Matrix rows state
  const [matrixRows, setMatrixRows] = useState<MatrixRowConfig[]>(() => {
    return currentSubject.topics.map((t, idx) => ({
      topic: t,
      nhan_biet: idx === 0 ? 2 : 1,
      thong_hieu: idx === 0 ? 2 : 1,
      van_dung: idx === 0 ? 1 : 0,
      van_dung_cao: 0,
    }));
  });

  // Calculate question inventory available in bank for current subject
  const bankInventory = useMemo(() => {
    const map: Record<string, Record<DifficultyLevel, number>> = {};

    currentSubject.topics.forEach((t) => {
      map[t] = {
        nhan_biet: 0,
        thong_hieu: 0,
        van_dung: 0,
        van_dung_cao: 0,
      };
    });

    questions
      .filter((q) => q.subjectId === selectedSubjectId)
      .forEach((q) => {
        if (!map[q.topic]) {
          map[q.topic] = { nhan_biet: 0, thong_hieu: 0, van_dung: 0, van_dung_cao: 0 };
        }
        if (map[q.topic][q.difficulty] !== undefined) {
          map[q.topic][q.difficulty]++;
        }
      });

    return map;
  }, [questions, selectedSubjectId, currentSubject]);

  // Update cell in matrix
  const handleMatrixCellChange = (
    topicIndex: number,
    field: 'nhan_biet' | 'thong_hieu' | 'van_dung' | 'van_dung_cao',
    value: number
  ) => {
    const updated = [...matrixRows];
    updated[topicIndex][field] = Math.max(0, value);
    setMatrixRows(updated);
  };

  // Matrix total calculations
  const totals = useMemo(() => {
    let nb = 0;
    let th = 0;
    let vd = 0;
    let vdc = 0;

    matrixRows.forEach((r) => {
      nb += r.nhan_biet;
      th += r.thong_hieu;
      vd += r.van_dung;
      vdc += r.van_dung_cao;
    });

    return {
      nhan_biet: nb,
      thong_hieu: th,
      van_dung: vd,
      van_dung_cao: vdc,
      grandTotal: nb + th + vd + vdc,
    };
  }, [matrixRows]);

  // Check if any topic/difficulty is lacking in bank
  const shortages = useMemo(() => {
    const missing: { topic: string; difficulty: DifficultyLevel; needed: number; available: number }[] = [];

    matrixRows.forEach((row) => {
      (['nhan_biet', 'thong_hieu', 'van_dung', 'van_dung_cao'] as DifficultyLevel[]).forEach((diff) => {
        const needed = row[diff];
        const available = bankInventory[row.topic]?.[diff] || 0;
        if (needed > available) {
          missing.push({
            topic: row.topic,
            difficulty: diff,
            needed,
            available,
          });
        }
      });
    });

    return missing;
  }, [matrixRows, bankInventory]);

  // AI auto-generate missing questions to fill bank
  const handleSupplementShortages = async () => {
    if (shortages.length === 0) return;
    setAiSupplementing(true);

    try {
      const newQuestionsToAdd: Question[] = [];

      for (const item of shortages) {
        const countToGen = item.needed - item.available;
        const qType = item.difficulty === 'nhan_biet' ? 'multiple_choice' : (item.difficulty === 'thong_hieu' ? 'true_false' : 'short_answer');
        const res = await safeFetchJson('/api/ai/generate-questions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            subjectId: selectedSubjectId,
            subjectName: currentSubject.name,
            grade: 12,
            topic: item.topic,
            difficulty: item.difficulty,
            questionType: qType,
            count: countToGen,
          }),
        });

        const list = res.ok && res.data?.success && Array.isArray(res.data.data)
          ? res.data.data
          : buildClientFallbackQuestions({
              subjectId: selectedSubjectId,
              topic: item.topic,
              difficulty: item.difficulty,
              questionType: qType,
              count: countToGen,
            });

        list.forEach((q: any, i: number) => {
          newQuestionsToAdd.push({
            ...q,
            id: `bank_auto_sup_${Date.now()}_${i}`,
            subjectId: selectedSubjectId,
            topic: item.topic,
            difficulty: item.difficulty,
            source: 'ai',
            createdAt: new Date().toISOString().split('T')[0],
          });
        });
      }

      if (newQuestionsToAdd.length > 0) {
        onAddQuestionsToBank(newQuestionsToAdd);
        setNotice({
          type: 'success',
          text: `Đã dùng AI bổ sung thành công ${newQuestionsToAdd.length} câu hỏi còn thiếu vào Ngân hàng!`,
        });
      }
    } catch (e: any) {
      console.error(e);
      setNotice({
        type: 'error',
        text: 'Lỗi khi bổ sung câu hỏi bằng AI. Vui lòng thử lại.',
      });
    } finally {
      setAiSupplementing(false);
    }
  };

  // Apply Quick Preset: Standard MoET exam structure (22 or 28 questions)
  const applyMoETPreset = () => {
    if (selectedSubjectId === 'tinhoc') {
      // 28 questions: Tin 12 (20 questions ~70%), Tin 11 (4 questions ~15%), Tin 10 (4 questions ~15%)
      const updated = currentSubject.topics.map((t) => {
        if (t.includes('Chủ đề 7') || t.includes('Ứng dụng')) {
          return { topic: t, nhan_biet: 2, thong_hieu: 1, van_dung: 1, van_dung_cao: 0 };
        }
        if (t.includes('Tin học 11') || t.includes('Tin học 10')) {
          return { topic: t, nhan_biet: 1, thong_hieu: 2, van_dung: 1, van_dung_cao: 0 };
        }
        if (t.includes('Chủ đề 5') || t.includes('Chủ đề 6')) {
          return { topic: t, nhan_biet: 1, thong_hieu: 1, van_dung: 0, van_dung_cao: 0 };
        }
        return { topic: t, nhan_biet: 1, thong_hieu: 1, van_dung: 1, van_dung_cao: 0 };
      });
      setMatrixRows(updated);
      return;
    }

    if (is22QuestionSubject) {
      // Distribute exactly 22 questions (9 NB + 7 TH + 4 VD + 2 VDC) evenly across topics
      const topicRows = currentSubject.topics.map((t) => ({
        topic: t,
        nhan_biet: 0,
        thong_hieu: 0,
        van_dung: 0,
        van_dung_cao: 0,
      }));
      const quotas: Array<{ field: 'nhan_biet' | 'thong_hieu' | 'van_dung' | 'van_dung_cao'; count: number }> = [
        { field: 'nhan_biet', count: 9 },
        { field: 'thong_hieu', count: 7 },
        { field: 'van_dung', count: 4 },
        { field: 'van_dung_cao', count: 2 },
      ];
      if (topicRows.length > 0) {
        quotas.forEach((q, qIdx) => {
          for (let i = 0; i < q.count; i++) {
            const targetIdx = (i + qIdx) % topicRows.length;
            topicRows[targetIdx][q.field] += 1;
          }
        });
      }
      setMatrixRows(topicRows);
      return;
    }

    const updated = currentSubject.topics.map((t, idx) => {
      if (idx === 0) return { topic: t, nhan_biet: 3, thong_hieu: 2, van_dung: 1, van_dung_cao: 1 };
      if (idx === 1) return { topic: t, nhan_biet: 2, thong_hieu: 2, van_dung: 1, van_dung_cao: 0 };
      if (idx === 2) return { topic: t, nhan_biet: 2, thong_hieu: 1, van_dung: 1, van_dung_cao: 0 };
      return { topic: t, nhan_biet: 1, thong_hieu: 1, van_dung: 0, van_dung_cao: 0 };
    });
    setMatrixRows(updated);
  };

  // Helper: Shuffle array
  const shuffleArray = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  // Build Standard 28-Question Exam (24 Multiple Choice + 4 True/False)
  const handleBuildStandard28Exam = () => {
    const availableSubjectQuestions = questions.filter((q) => q.subjectId === selectedSubjectId);

    let chosenMC: Question[] = [];
    let chosenTF: Question[] = [];
    let chosenSA: Question[] = [];

    // Dedicated MoET exam drawing for Informatics:
    // Tin 10: 3 TN (0,75đ)
    // Tin 11: 3 TN (0,75đ) + 1 Đ/S (1,0đ)
    // Tin 12: 18 TN (4,5đ) + 3 Đ/S (3,0đ)
    // Total: 24 TN (6,0đ) + 4 Đ/S (4,0đ) = 28 questions
    if (selectedSubjectId === 'tinhoc') {
      const isGrade10 = (q: any) =>
        Number(q.grade) === 10 ||
        (q.topic && q.topic.includes('Tin học 10')) ||
        (q.id && (q.id.startsWith('th10_') || q.id.includes('th10_') || q.id === 'tin_mc_15' || q.id === 'tin_mc_16' || q.id === 'tin_mc_24'));

      const isGrade11 = (q: any) =>
        Number(q.grade) === 11 ||
        (q.topic && q.topic.includes('Tin học 11')) ||
        (q.id && (q.id.startsWith('th11_') || q.id.includes('th11_') || q.id === 'th_p2_4' || q.id.includes('p2_4') || q.id === 'tin_tf_5' || q.id === 'tin_mc_13' || q.id === 'tin_mc_14' || q.id === 'tin_mc_22' || q.id === 'tin_mc_23'));

      const isGrade12 = (q: any) => !isGrade10(q) && !isGrade11(q);

      let mc10 = availableSubjectQuestions.filter((q) => q.type === 'multiple_choice' && isGrade10(q));
      let mc11 = availableSubjectQuestions.filter((q) => q.type === 'multiple_choice' && isGrade11(q));
      let mc12 = availableSubjectQuestions.filter((q) => q.type === 'multiple_choice' && isGrade12(q));
      let tf11 = availableSubjectQuestions.filter((q) => q.type === 'true_false' && isGrade11(q));
      let tf12 = availableSubjectQuestions.filter((q) => q.type === 'true_false' && isGrade12(q));

      // Check if any bucket needs supplementation from fallback exam
      const fbQuestions = FALLBACK_TIN_HOC_EXAM.questions as Question[];
      const missingToBank: Question[] = [];

      if (mc12.length < 18) {
        const needed = 18 - mc12.length;
        const pool = fbQuestions.filter((q) => q.type === 'multiple_choice' && isGrade12(q) && !mc12.some((m) => m.content === q.content));
        const added = pool.slice(0, needed);
        missingToBank.push(...added);
        mc12 = [...mc12, ...added];
      }
      if (mc11.length < 3) {
        const needed = 3 - mc11.length;
        const pool = fbQuestions.filter((q) => q.type === 'multiple_choice' && isGrade11(q) && !mc11.some((m) => m.content === q.content));
        const added = pool.slice(0, needed);
        missingToBank.push(...added);
        mc11 = [...mc11, ...added];
      }
      if (mc10.length < 3) {
        const needed = 3 - mc10.length;
        const pool = fbQuestions.filter((q) => q.type === 'multiple_choice' && isGrade10(q) && !mc10.some((m) => m.content === q.content));
        const added = pool.slice(0, needed);
        missingToBank.push(...added);
        mc10 = [...mc10, ...added];
      }
      if (tf12.length < 3) {
        const needed = 3 - tf12.length;
        const pool = fbQuestions.filter((q) => q.type === 'true_false' && isGrade12(q) && !tf12.some((m) => m.content === q.content));
        const added = pool.slice(0, needed);
        missingToBank.push(...added);
        tf12 = [...tf12, ...added];
      }
      if (tf11.length < 1) {
        const needed = 1 - tf11.length;
        const pool = fbQuestions.filter((q) => q.type === 'true_false' && isGrade11(q) && !tf11.some((m) => m.content === q.content));
        const added = pool.slice(0, needed);
        missingToBank.push(...added);
        tf11 = [...tf11, ...added];
      }

      if (missingToBank.length > 0) {
        onAddQuestionsToBank(missingToBank);
      }

      const selMC12 = shuffleArray(mc12).slice(0, 18).map((q) => ({ ...q, grade: 12 }));
      const selMC11 = shuffleArray(mc11).slice(0, 3).map((q) => ({ ...q, grade: 11 }));
      const selMC10 = shuffleArray(mc10).slice(0, 3).map((q) => ({ ...q, grade: 10 }));
      const selTF12 = shuffleArray(tf12).slice(0, 3).map((q) => ({ ...q, grade: 12 }));
      const selTF11 = shuffleArray(tf11).slice(0, 1).map((q) => ({ ...q, grade: 11 }));

      chosenMC = [...selMC12, ...selMC11, ...selMC10];
      chosenTF = [...selTF12, ...selTF11];
    } else if (is22QuestionSubject) {
      const mcAvailable = availableSubjectQuestions.filter((q) => q.type === 'multiple_choice');
      const tfAvailable = availableSubjectQuestions.filter((q) => q.type === 'true_false');
      const saAvailable = availableSubjectQuestions.filter((q) => q.type === 'short_answer');

      const numMC = targetMcCount || 12;
      const numTF = targetTfCount || 4;
      const numSA = targetSaCount || 6;

      if (mcAvailable.length === 0 && tfAvailable.length === 0 && saAvailable.length === 0) {
        setNotice({
          type: 'warning',
          text: `Ngân hàng môn ${currentSubject.name} chưa có câu hỏi để ra đề. Vui lòng thêm câu hỏi vào ngân hàng hoặc nạp file .docx/.pdf!`,
        });
        return;
      }

      chosenMC = shuffleArray(mcAvailable).slice(0, numMC);
      if (chosenMC.length < numMC && mcAvailable.length > 0) {
        let i = 0;
        while (chosenMC.length < numMC) {
          const base = mcAvailable[i % mcAvailable.length];
          chosenMC.push({ ...base, id: `${base.id}_sup_${chosenMC.length + 1}` });
          i++;
        }
      }

      chosenTF = shuffleArray(tfAvailable).slice(0, numTF);
      if (chosenTF.length < numTF && tfAvailable.length > 0) {
        let i = 0;
        while (chosenTF.length < numTF) {
          const base = tfAvailable[i % tfAvailable.length];
          chosenTF.push({ ...base, id: `${base.id}_sup_${chosenTF.length + 1}` });
          i++;
        }
      }

      chosenSA = shuffleArray(saAvailable).slice(0, numSA);
      if (chosenSA.length < numSA && saAvailable.length > 0) {
        let i = 0;
        while (chosenSA.length < numSA) {
          const base = saAvailable[i % saAvailable.length];
          chosenSA.push({ ...base, id: `${base.id}_sup_${chosenSA.length + 1}` });
          i++;
        }
      }
    } else {
      let mcAvailable = availableSubjectQuestions.filter((q) => q.type === 'multiple_choice');
      let tfAvailable = availableSubjectQuestions.filter((q) => q.type === 'true_false');

      if (mcAvailable.length === 0 || tfAvailable.length === 0) {
        setNotice({
          type: 'warning',
          text: `Ngân hàng môn ${currentSubject.name} chưa có đủ câu hỏi để ra đề. Vui lòng thêm câu hỏi vào ngân hàng hoặc nạp file .docx/.pdf!`,
        });
        return;
      }

      chosenMC = shuffleArray(mcAvailable).slice(0, targetMcCount);
      if (chosenMC.length < targetMcCount && mcAvailable.length > 0) {
        let i = 0;
        while (chosenMC.length < targetMcCount) {
          const base = mcAvailable[i % mcAvailable.length];
          chosenMC.push({ ...base, id: `${base.id}_sup_${chosenMC.length + 1}` });
          i++;
        }
      }

      chosenTF = shuffleArray(tfAvailable).slice(0, targetTfCount);
      if (chosenTF.length < targetTfCount && tfAvailable.length > 0) {
        let i = 0;
        while (chosenTF.length < targetTfCount) {
          const base = tfAvailable[i % tfAvailable.length];
          chosenTF.push({ ...base, id: `${base.id}_sup_${chosenTF.length + 1}` });
          i++;
        }
      }
    }

    let finalQuestions = [...chosenMC, ...chosenTF, ...chosenSA];

    if (shuffleOptions) {
      finalQuestions = finalQuestions.map((q) => {
        if (q.type === 'multiple_choice' && q.options && typeof q.correctAnswer === 'number') {
          const originalCorrect = q.options[q.correctAnswer];
          const shuffledOpts = shuffleArray(q.options);
          const newCorrectIndex = shuffledOpts.indexOf(originalCorrect);
          return {
            ...q,
            options: shuffledOpts,
            correctAnswer: newCorrectIndex,
          };
        }
        return q;
      });
    }

    const newExam: Exam = {
      id: `exam_bank_${Date.now()}`,
      title: examTitle || `Đề Thi Tốt Nghiệp THPT Môn ${currentSubject.name} (${is22QuestionSubject ? 'Chuẩn 12 TN + 4 Đ/S + 6 Ngắn' : 'Chuẩn 24 TN + 4 Đ/S'})`,
      subjectId: selectedSubjectId,
      code: examCode || '201',
      durationMinutes,
      totalQuestions: finalQuestions.length,
      questions: finalQuestions,
      createdAt: new Date().toISOString(),
      createdBy: 'bank',
      description: selectedSubjectId === 'tinhoc'
        ? `Đề gồm 24 câu hỏi trắc nghiệm (Phần I - 6,0 điểm: 18 câu Tin 12, 3 câu Tin 11, 3 câu Tin 10) và 4 câu hỏi đúng sai (Phần II - 4,0 điểm: 3 câu Tin 12, 1 câu Tin 11) chuẩn cấu trúc Bộ GD&ĐT - Bộ SGK Kết Nối Tri Thức Với Cuộc Sống.`
        : is22QuestionSubject
        ? `Đề gồm ${chosenMC.length} câu hỏi trắc nghiệm (Phần I - 3.0 điểm, 0.25đ/câu), ${chosenTF.length} câu hỏi đúng sai (Phần II - 4.0 điểm) và ${chosenSA.length} câu hỏi trả lời ngắn (Phần III - 3.0 điểm, 0.5đ/câu) chuẩn cấu trúc Bộ GD&ĐT & YCCĐ SGK Kết Nối Tri Thức Với Cuộc Sống (Tổng 22 câu - 10.0 điểm).`
        : `Đề gồm ${chosenMC.length} câu hỏi trắc nghiệm (Phần I - 6.0 điểm) và ${chosenTF.length} câu hỏi đúng sai (Phần II - 4.0 điểm) theo đúng định dạng Bộ GD&ĐT & YCCĐ SGK Kết Nối Tri Thức Với Cuộc Sống.`,
    };

    setBuiltExam(newExam);
  };

  // Build the Exam from Question Bank
  const executeBuildCustomMatrixExam = () => {
    setNotice(null);
    const availableSubjectQuestions = questions.filter((q) => q.subjectId === selectedSubjectId);
    const selectedQuestions: Question[] = [];

    // Helper: Shuffle array
    const shuffleArray = <T,>(arr: T[]): T[] => {
      const copy = [...arr];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    };

    // Pick questions according to matrix
    matrixRows.forEach((row) => {
      (['nhan_biet', 'thong_hieu', 'van_dung', 'van_dung_cao'] as DifficultyLevel[]).forEach((diff) => {
        const count = row[diff];
        if (count > 0) {
          const matching = availableSubjectQuestions.filter(
            (q) => q.topic === row.topic && q.difficulty === diff && !selectedQuestions.some((sq) => sq.id === q.id)
          );

          const shuffled = shuffleArray(matching);
          const chosen = shuffled.slice(0, count);
          selectedQuestions.push(...chosen);
        }
      });
    });

    // If still missing some questions due to shortages, fill with other questions from the same subject
    if (selectedQuestions.length < totals.grandTotal) {
      const remainingNeeded = totals.grandTotal - selectedQuestions.length;
      const others = availableSubjectQuestions.filter(
        (q) => !selectedQuestions.some((sq) => sq.id === q.id)
      );
      const extra = shuffleArray(others).slice(0, remainingNeeded);
      selectedQuestions.push(...extra);
    }

    // Sort logically by Part I -> Part II -> Part III, then difficulty
    const typeOrder: Record<string, number> = {
      multiple_choice: 1,
      true_false: 2,
      short_answer: 3,
      essay: 4,
    };

    let finalQuestions = selectedQuestions.sort((a, b) => {
      const orderA = typeOrder[a.type] || 9;
      const orderB = typeOrder[b.type] || 9;
      return orderA - orderB;
    });

    // If shuffle questions is enabled within each section
    if (shuffleQuestions) {
      const part1 = shuffleArray(finalQuestions.filter((q) => q.type === 'multiple_choice'));
      const part2 = shuffleArray(finalQuestions.filter((q) => q.type === 'true_false'));
      const part3 = shuffleArray(finalQuestions.filter((q) => q.type === 'short_answer'));
      const partOther = shuffleArray(finalQuestions.filter((q) => !['multiple_choice', 'true_false', 'short_answer'].includes(q.type)));
      finalQuestions = [...part1, ...part2, ...part3, ...partOther];
    }

    // Shuffle options if enabled
    if (shuffleOptions) {
      finalQuestions = finalQuestions.map((q) => {
        if (q.type === 'multiple_choice' && q.options && typeof q.correctAnswer === 'number') {
          const originalCorrect = q.options[q.correctAnswer];
          const shuffledOpts = shuffleArray(q.options);
          const newCorrectIndex = shuffledOpts.indexOf(originalCorrect);
          return {
            ...q,
            options: shuffledOpts,
            correctAnswer: newCorrectIndex,
          };
        }
        return q;
      });
    }

    const newExam: Exam = {
      id: `exam_bank_${Date.now()}`,
      title: examTitle || `Đề Thi Môn ${currentSubject.name} (Từ Ngân Hàng)`,
      subjectId: selectedSubjectId,
      code: examCode || '201',
      durationMinutes,
      totalQuestions: finalQuestions.length,
      questions: finalQuestions,
      createdAt: new Date().toISOString(),
      createdBy: 'bank',
      description: `Đề thi được ra từ Ngân hàng câu hỏi theo ma trận chuyên đề môn ${currentSubject.name}.`,
    };

    setBuiltExam(newExam);
  };

  const handleBuildExam = () => {
    if (totals.grandTotal === 0) {
      setNotice({
        type: 'warning',
        text: 'Vui lòng nhập số câu hỏi cần lấy trong ma trận đề!',
      });
      return;
    }

    if (shortages.length > 0) {
      setShowShortageConfirmModal(true);
      return;
    }

    executeBuildCustomMatrixExam();
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 pb-12">
      {/* Banner */}
      <div className="bg-gradient-to-r from-emerald-800 via-teal-800 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl relative overflow-hidden">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/30 border border-emerald-400/30 text-emerald-200 text-xs font-bold uppercase tracking-wider mb-3">
            <Layers className="w-3.5 h-3.5" />
            <span>Tính Năng 2: Ra Đề Thi Theo Ngân Hàng</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Thiết Lập Ma Trận &amp; Ra Đề Từ Ngân Hàng Câu Hỏi
          </h1>
          <p className="mt-2 text-emerald-100 text-sm sm:text-base leading-relaxed">
            Giáo viên tự do định lượng số câu hỏi cho từng Chuyên đề x Mức độ nhận thức bám sát nội dung và Yêu cầu cần đạt (YCCĐ) bộ SGK Kết nối tri thức với cuộc sống (Bộ GD&amp;ĐT). Hệ thống tự động kiểm tra kho câu hỏi, hỗ trợ trộn đề, đảo phương án và sinh bù câu hỏi bằng AI nếu thiếu.
          </p>
        </div>
      </div>

      {notice && (
        <div
          className={`flex items-center justify-between gap-3 p-4 rounded-2xl border text-xs sm:text-sm font-semibold ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : notice.type === 'warning'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-rose-50 border-rose-200 text-rose-900'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {notice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
            )}
            <span>{notice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="p-1 rounded-lg hover:bg-black/5"
            aria-label="Đóng thông báo"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {!builtExam ? (
        <div className="space-y-6">
          {/* 1. General Config & Subject */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-5">
            <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wide flex items-center gap-2">
              <span className="w-6 h-6 rounded-md bg-emerald-100 text-emerald-800 flex items-center justify-center text-xs">
                1
              </span>
              Thông Tin Chung Đề Thi
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Môn */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Môn thi</label>
                <select
                  value={selectedSubjectId}
                  onChange={(e) => handleSubjectChange(e.target.value as SubjectId)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs sm:text-sm font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                >
                  {SUBJECTS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Tên đề */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">Tiêu đề đề thi</label>
                <input
                  type="text"
                  value={examTitle}
                  onChange={(e) => setExamTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs sm:text-sm font-semibold focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                />
              </div>

              {/* Mã đề & Thời gian */}
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Mã đề</label>
                  <input
                    type="text"
                    value={examCode}
                    onChange={(e) => setExamCode(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs sm:text-sm font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Thời gian (phút)</label>
                  <input
                    type="number"
                    min={10}
                    max={180}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value) || 50)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs sm:text-sm font-bold focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                  />
                </div>
              </div>
            </div>

            {/* Shuffle Options */}
            <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-6 text-xs text-slate-700">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={shuffleQuestions}
                  onChange={(e) => setShuffleQuestions(e.target.checked)}
                  className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                />
                <span className="font-semibold">Xáo trộn ngẫu nhiên thứ tự câu hỏi</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={shuffleOptions}
                  onChange={(e) => setShuffleOptions(e.target.checked)}
                  className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500"
                />
                <span className="font-semibold">Đảo ngẫu nhiên vị trí các phương án A, B, C, D</span>
              </label>
            </div>
          </div>

          {/* 2. Interactive Matrix & Structure Builder */}
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wide flex items-center gap-2">
                  <span className="w-6 h-6 rounded-md bg-emerald-100 text-emerald-800 flex items-center justify-center text-xs">
                    2
                  </span>
                  Cấu Trúc Ra Đề Từ Ngân Hàng ({currentSubject.name})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {is22QuestionSubject
                    ? 'Chọn cấu trúc chuẩn 22 câu (12 TN + 4 Đúng/Sai + 6 Trả lời ngắn) hoặc thiết lập ma trận chi tiết.'
                    : 'Chọn cấu trúc chuẩn 28 câu (24 TN + 4 Đúng/Sai) hoặc thiết lập ma trận chi tiết.'}
                </p>
              </div>

              {/* Mode Switcher */}
              <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
                <button
                  type="button"
                  onClick={() => setBuilderMode('standard_28')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    builderMode === 'standard_28'
                      ? 'bg-white text-emerald-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {is22QuestionSubject ? 'Chuẩn BGD (12 TN + 4 Đ/S + 6 Ngắn)' : 'Chuẩn BGD (24 TN + 4 Đ/S)'}
                </button>
                <button
                  type="button"
                  onClick={() => setBuilderMode('custom_matrix')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    builderMode === 'custom_matrix'
                      ? 'bg-white text-emerald-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Ma Trận Tự Chọn
                </button>
              </div>
            </div>

            {/* TAB 1: STANDARD STRUCTURE */}
            {builderMode === 'standard_28' ? (
              <div className="space-y-6">
                <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-slate-50 border border-emerald-200">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <Layers className="w-5 h-5 text-emerald-700" />
                      <span className="font-bold text-sm text-emerald-950">
                        {is22QuestionSubject
                          ? `Định Dạng Đề Thi Tốt Nghiệp THPT Chuẩn Bộ GD&ĐT (22 Câu - ${durationMinutes} Phút)`
                          : `Định Dạng Đề Thi Tốt Nghiệp THPT Chuẩn Bộ GD&ĐT (28 Câu - ${durationMinutes} Phút)`}
                      </span>
                    </div>
                    <span className="px-3 py-1 rounded-full bg-emerald-600 text-white font-extrabold text-xs shadow-xs">
                      Thang Điểm: 10.0
                    </span>
                  </div>
                  <p className="text-xs text-emerald-800 mt-1">
                    {is22QuestionSubject
                      ? 'Cấu trúc chính thức gồm 3 phần: Phần I - 12 câu trắc nghiệm 4 lựa chọn (3.0 điểm, 0.25đ/câu), Phần II - 4 câu trắc nghiệm Đúng / Sai (4.0 điểm, tối đa 1.0đ/câu), Phần III - 6 câu trắc nghiệm Trả lời ngắn (3.0 điểm, 0.5đ/câu). Tổng 22 câu (10.0 điểm).'
                      : selectedSubjectId === 'tinhoc'
                      ? 'Cấu trúc chính thức: 3 câu TN ở Tin học 10 (0,75đ), 3 câu TN (0,75đ) & 1 câu Đ/S ở Tin học 11 (1,0đ), và 18 câu TN (4,5đ) & 3 câu Đ/S ở Tin học 12 (3,0đ).'
                      : 'Cấu trúc chính thức gồm 2 phần độc lập: 24 câu hỏi trắc nghiệm 4 lựa chọn (Phần I - 6.0 điểm) và 4 câu hỏi trắc nghiệm Đúng / Sai (Phần II - 4.0 điểm).'}
                  </p>
                </div>

                {selectedSubjectId === 'tinhoc' ? (
                  /* 3-Tier Grade Breakdown for Informatics */
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Card 1: Khối 10 */}
                    <div className="p-5 rounded-2xl border-2 border-emerald-200 bg-white space-y-3 shadow-xs">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-0.5 rounded-lg text-xs font-extrabold bg-emerald-100 text-emerald-800 uppercase">
                          Khối 10: Chủ Đề 4
                        </span>
                        <span className="text-xs font-bold text-emerald-700">0,75 Điểm</span>
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm sm:text-base">Tin học 10 (Python)</h4>
                        <p className="text-xs text-slate-500 mt-1">
                          Lấy <strong>3 câu trắc nghiệm</strong> (0,25đ/câu) về biến, toán tử, vòng lặp for/while, danh sách list và xử lý lỗi.
                        </p>
                      </div>
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                        <span className="text-slate-600">
                          Kho có: <strong className="text-slate-900 font-bold">{tinhocInventory.mc10}</strong> câu TN
                        </span>
                        <span
                          className={`font-bold px-2 py-0.5 rounded-md text-[11px] ${
                            tinhocInventory.mc10 >= 3
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {tinhocInventory.mc10 >= 3 ? '✓ Đủ 3 câu' : `Thiếu ${3 - tinhocInventory.mc10} câu`}
                        </span>
                      </div>
                    </div>

                    {/* Card 2: Khối 11 */}
                    <div className="p-5 rounded-2xl border-2 border-blue-200 bg-white space-y-3 shadow-xs">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-0.5 rounded-lg text-xs font-extrabold bg-blue-100 text-blue-800 uppercase">
                          Khối 11: Chủ Đề 4
                        </span>
                        <span className="text-xs font-bold text-blue-700">1,75 Điểm</span>
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm sm:text-base">Tin học 11 (CSDL &amp; SQL)</h4>
                        <p className="text-xs text-slate-500 mt-1">
                          Lấy <strong>3 câu trắc nghiệm</strong> (0,75đ) và <strong>1 câu đúng sai</strong> (1,0đ) về CSDL quan hệ, khóa, bảng và SQL.
                        </p>
                      </div>
                      <div className="pt-2 border-t border-slate-100 space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-600">Trắc nghiệm:</span>
                          <span className="font-bold text-slate-900">{tinhocInventory.mc11}/3 câu</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-600">Đúng / Sai:</span>
                          <span className="font-bold text-slate-900">{tinhocInventory.tf11}/1 câu</span>
                        </div>
                      </div>
                    </div>

                    {/* Card 3: Khối 12 */}
                    <div className="p-5 rounded-2xl border-2 border-indigo-200 bg-white space-y-3 shadow-xs">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-0.5 rounded-lg text-xs font-extrabold bg-indigo-100 text-indigo-800 uppercase">
                          Khối 12: 7 Chủ Đề
                        </span>
                        <span className="text-xs font-bold text-indigo-700">7,50 Điểm</span>
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900 text-sm sm:text-base">Tin học 12 (Trọng tâm)</h4>
                        <p className="text-xs text-slate-500 mt-1">
                          Lấy <strong>18 câu trắc nghiệm</strong> (4,5đ) và <strong>3 câu đúng sai</strong> (3,0đ) từ AI, Mạng LAN/Internet, Web, Đạo đức số.
                        </p>
                      </div>
                      <div className="pt-2 border-t border-slate-100 space-y-1 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-slate-600">Trắc nghiệm:</span>
                          <span className="font-bold text-slate-900">{tinhocInventory.mc12}/18 câu</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-slate-600">Đúng / Sai:</span>
                          <span className="font-bold text-slate-900">{tinhocInventory.tf12}/3 câu</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : is22QuestionSubject ? (
                  /* 3 Cards for 22-Question Subjects (Toán, Lý, Hóa, Sinh, Địa) */
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Card 1: Phần I */}
                    <div className="p-5 rounded-2xl border-2 border-emerald-200 bg-white space-y-3 shadow-xs">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-0.5 rounded-lg text-xs font-extrabold bg-emerald-100 text-emerald-800 uppercase">
                          Phần I: Trắc Nghiệm 4 Lựa Chọn
                        </span>
                        <span className="text-xs font-bold text-emerald-700">3.0 Điểm (0.25đ / câu)</span>
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900 text-base">12 Câu Hỏi Trắc Nghiệm</h4>
                        <p className="text-xs text-slate-500 mt-1">
                          Học sinh chọn 1 trong 4 phương án A, B, C, D. Phân bổ trải đều các chủ đề.
                        </p>
                      </div>
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                        <span className="text-slate-600">
                          Kho ngân hàng có:{' '}
                          <strong className="text-slate-900 font-bold">{bankInventoryByType.mc}</strong> câu
                        </span>
                        <span
                          className={`font-bold px-2 py-0.5 rounded-md text-[11px] ${
                            bankInventoryByType.mc >= targetMcCount
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {bankInventoryByType.mc >= targetMcCount
                            ? `✓ Đủ ${targetMcCount} câu`
                            : `Thiếu ${targetMcCount - bankInventoryByType.mc} câu`}
                        </span>
                      </div>
                    </div>

                    {/* Card 2: Phần II */}
                    <div className="p-5 rounded-2xl border-2 border-teal-200 bg-white space-y-3 shadow-xs">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-0.5 rounded-lg text-xs font-extrabold bg-teal-100 text-teal-800 uppercase">
                          Phần II: Đúng / Sai (4 Ý)
                        </span>
                        <span className="text-xs font-bold text-teal-700">4.0 Điểm (Tối đa 1.0đ / câu)</span>
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900 text-base">4 Câu Hỏi Đúng / Sai (16 Ý)</h4>
                        <p className="text-xs text-slate-500 mt-1">
                          Mỗi câu có 1 tình huống thực tế và 4 nhận định. Tính điểm bậc thang (0.1đ - 0.25đ - 0.5đ - 1.0đ).
                        </p>
                      </div>
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                        <span className="text-slate-600">
                          Kho ngân hàng có:{' '}
                          <strong className="text-slate-900 font-bold">{bankInventoryByType.tf}</strong> câu
                        </span>
                        <span
                          className={`font-bold px-2 py-0.5 rounded-md text-[11px] ${
                            bankInventoryByType.tf >= targetTfCount
                              ? 'bg-teal-100 text-teal-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {bankInventoryByType.tf >= targetTfCount
                            ? `✓ Đủ ${targetTfCount} câu`
                            : `Thiếu ${targetTfCount - bankInventoryByType.tf} câu`}
                        </span>
                      </div>
                    </div>

                    {/* Card 3: Phần III */}
                    <div className="p-5 rounded-2xl border-2 border-indigo-200 bg-white space-y-3 shadow-xs">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-0.5 rounded-lg text-xs font-extrabold bg-indigo-100 text-indigo-800 uppercase">
                          Phần III: Trả Lời Ngắn
                        </span>
                        <span className="text-xs font-bold text-indigo-700">3.0 Điểm (0.5đ / câu)</span>
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900 text-base">6 Câu Hỏi Trả Lời Ngắn</h4>
                        <p className="text-xs text-slate-500 mt-1">
                          Thí sinh tự tính toán và điền đáp số dạng số hoặc kết quả ngắn (0.5đ/câu).
                        </p>
                      </div>
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                        <span className="text-slate-600">
                          Kho ngân hàng có:{' '}
                          <strong className="text-slate-900 font-bold">{bankInventoryByType.sa}</strong> câu
                        </span>
                        <span
                          className={`font-bold px-2 py-0.5 rounded-md text-[11px] ${
                            bankInventoryByType.sa >= targetSaCount
                              ? 'bg-indigo-100 text-indigo-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {bankInventoryByType.sa >= targetSaCount
                            ? `✓ Đủ ${targetSaCount} câu`
                            : `Thiếu ${targetSaCount - bankInventoryByType.sa} câu`}
                        </span>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Standard 2 Cards for other subjects */
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Card 1: Phần I */}
                    <div className="p-5 rounded-2xl border-2 border-emerald-200 bg-white space-y-3 shadow-xs">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-0.5 rounded-lg text-xs font-extrabold bg-emerald-100 text-emerald-800 uppercase">
                          Phần I: Trắc Nghiệm 4 Lựa Chọn
                        </span>
                        <span className="text-xs font-bold text-emerald-700">6.0 Điểm (0.25đ / câu)</span>
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900 text-base">24 Câu Hỏi Trắc Nghiệm A, B, C, D</h4>
                        <p className="text-xs text-slate-500 mt-1">
                          Học sinh chọn 1 trong 4 phương án. Các câu hỏi được chọn ngẫu nhiên phân bổ đều qua các chủ đề kiến thức.
                        </p>
                      </div>
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                        <span className="text-slate-600">
                          Kho ngân hàng hiện có:{' '}
                          <strong className="text-slate-900 font-bold">{bankInventoryByType.mc}</strong> câu
                        </span>
                        <span
                          className={`font-bold px-2 py-0.5 rounded-md text-[11px] ${
                            bankInventoryByType.mc >= targetMcCount
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {bankInventoryByType.mc >= targetMcCount
                            ? `✓ Đủ ${targetMcCount} câu`
                            : `Thiếu ${targetMcCount - bankInventoryByType.mc} câu`}
                        </span>
                      </div>
                    </div>

                    {/* Card 2: Phần II */}
                    <div className="p-5 rounded-2xl border-2 border-teal-200 bg-white space-y-3 shadow-xs">
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-0.5 rounded-lg text-xs font-extrabold bg-teal-100 text-teal-800 uppercase">
                          Phần II: Trắc Nghiệm Đúng / Sai
                        </span>
                        <span className="text-xs font-bold text-teal-700">4.0 Điểm (Tối đa 1.0đ / câu)</span>
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-900 text-base">4 Câu Hỏi Đúng / Sai (16 Ý a, b, c, d)</h4>
                        <p className="text-xs text-slate-500 mt-1">
                          Mỗi câu có 1 tình huống thực tế và 4 nhận định độc lập. Tính điểm bậc thang (0.1đ - 0.25đ - 0.5đ - 1.0đ).
                        </p>
                      </div>
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                        <span className="text-slate-600">
                          Kho ngân hàng hiện có:{' '}
                          <strong className="text-slate-900 font-bold">{bankInventoryByType.tf}</strong> câu
                        </span>
                        <span
                          className={`font-bold px-2 py-0.5 rounded-md text-[11px] ${
                            bankInventoryByType.tf >= targetTfCount
                              ? 'bg-teal-100 text-teal-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {bankInventoryByType.tf >= targetTfCount
                            ? `✓ Đủ ${targetTfCount} câu`
                            : `Thiếu ${targetTfCount - bankInventoryByType.tf} câu`}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Bottom Action for Standard Mode */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="text-xs text-slate-600">
                    <span>Tổng đề thi: </span>
                    <strong className="text-slate-900 text-sm font-extrabold">
                      {is22QuestionSubject
                        ? '22 câu (12 TN + 4 Đúng/Sai + 6 Trả lời ngắn)'
                        : '28 câu (24 TN + 4 Đúng/Sai)'}
                    </strong>
                    <span className="mx-2">•</span>
                    <span>Thời gian: </span>
                    <strong className="text-slate-900 text-sm font-extrabold">{durationMinutes} phút</strong>
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={handleBuildStandard28Exam}
                      className="flex-1 sm:flex-none px-6 py-2.5 rounded-xl font-bold text-sm bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-md shadow-emerald-500/20 flex items-center justify-center gap-2 transition-all hover:scale-[1.02]"
                    >
                      <Shuffle className="w-4 h-4" />
                      <span>
                        {is22QuestionSubject
                          ? 'Ra Đề (Chuẩn 12 TN + 4 Đ/S + 6 Ngắn)'
                          : 'Ra Đề (Chuẩn 24 TN + 4 Đúng Sai)'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* TAB 2: CUSTOM MATRIX BUILDER */
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-slate-500">
                    Nhập số lượng câu hỏi cần lấy từ ngân hàng cho từng chủ đề và mức độ nhận thức.
                  </p>
                  <button
                    type="button"
                    onClick={applyMoETPreset}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200"
                  >
                    Áp Dụng Ma Trận Chuẩn BGD ({is22QuestionSubject ? '22' : '28'} Câu)
                  </button>
                </div>

            {/* Shortages Alert & AI Supplement Button */}
            {shortages.length > 0 && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 text-xs text-amber-900">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold">Ngân hàng đang thiếu một số câu hỏi: </span>
                    <span>
                      Có {shortages.length} vị trí ma trận yêu cầu nhiều hơn số câu có trong kho ngân hàng.
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={aiSupplementing}
                  onClick={handleSupplementShortages}
                  className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white flex items-center gap-2 shrink-0 shadow-sm"
                >
                  {aiSupplementing ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Đang sinh bổ sung...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>⚡ AI Sinh Bù Câu Còn Thiếu Vào Ngân Hàng</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Matrix Table */}
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100/80 text-slate-700 font-bold border-b border-slate-200">
                    <th className="p-3 w-1/3">Chuyên đề kiến thức</th>
                    <th className="p-3 text-center">
                      <span className="text-emerald-700">Nhận biết</span>
                    </th>
                    <th className="p-3 text-center">
                      <span className="text-blue-700">Thông hiểu</span>
                    </th>
                    <th className="p-3 text-center">
                      <span className="text-amber-700">Vận dụng</span>
                    </th>
                    <th className="p-3 text-center">
                      <span className="text-rose-700">Vận dụng cao</span>
                    </th>
                    <th className="p-3 text-center font-extrabold">Tổng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {matrixRows.map((row, rIdx) => {
                    const rowTotal =
                      row.nhan_biet + row.thong_hieu + row.van_dung + row.van_dung_cao;
                    const inventory = bankInventory[row.topic] || {
                      nhan_biet: 0,
                      thong_hieu: 0,
                      van_dung: 0,
                      van_dung_cao: 0,
                    };

                    return (
                      <tr key={rIdx} className="hover:bg-slate-50/60 transition-colors">
                        <td className="p-3 font-semibold text-slate-800">
                          {row.topic}
                        </td>

                        {/* Nhận biết */}
                        <td className="p-2 text-center">
                          <div className="flex flex-col items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              max={20}
                              value={row.nhan_biet}
                              onChange={(e) =>
                                handleMatrixCellChange(rIdx, 'nhan_biet', Number(e.target.value))
                              }
                              className="w-14 text-center py-1 border border-slate-300 rounded-lg font-bold text-xs focus:ring-1 focus:ring-emerald-500 focus:outline-hidden"
                            />
                            <span
                              className={`text-[10px] font-medium ${
                                row.nhan_biet > inventory.nhan_biet
                                  ? 'text-rose-600 font-bold'
                                  : 'text-slate-400'
                              }`}
                            >
                              Kho: {inventory.nhan_biet}
                            </span>
                          </div>
                        </td>

                        {/* Thông hiểu */}
                        <td className="p-2 text-center">
                          <div className="flex flex-col items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              max={20}
                              value={row.thong_hieu}
                              onChange={(e) =>
                                handleMatrixCellChange(rIdx, 'thong_hieu', Number(e.target.value))
                              }
                              className="w-14 text-center py-1 border border-slate-300 rounded-lg font-bold text-xs focus:ring-1 focus:ring-blue-500 focus:outline-hidden"
                            />
                            <span
                              className={`text-[10px] font-medium ${
                                row.thong_hieu > inventory.thong_hieu
                                  ? 'text-rose-600 font-bold'
                                  : 'text-slate-400'
                              }`}
                            >
                              Kho: {inventory.thong_hieu}
                            </span>
                          </div>
                        </td>

                        {/* Vận dụng */}
                        <td className="p-2 text-center">
                          <div className="flex flex-col items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              max={20}
                              value={row.van_dung}
                              onChange={(e) =>
                                handleMatrixCellChange(rIdx, 'van_dung', Number(e.target.value))
                              }
                              className="w-14 text-center py-1 border border-slate-300 rounded-lg font-bold text-xs focus:ring-1 focus:ring-amber-500 focus:outline-hidden"
                            />
                            <span
                              className={`text-[10px] font-medium ${
                                row.van_dung > inventory.van_dung
                                  ? 'text-rose-600 font-bold'
                                  : 'text-slate-400'
                              }`}
                            >
                              Kho: {inventory.van_dung}
                            </span>
                          </div>
                        </td>

                        {/* Vận dụng cao */}
                        <td className="p-2 text-center">
                          <div className="flex flex-col items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              max={20}
                              value={row.van_dung_cao}
                              onChange={(e) =>
                                handleMatrixCellChange(rIdx, 'van_dung_cao', Number(e.target.value))
                              }
                              className="w-14 text-center py-1 border border-slate-300 rounded-lg font-bold text-xs focus:ring-1 focus:ring-rose-500 focus:outline-hidden"
                            />
                            <span
                              className={`text-[10px] font-medium ${
                                row.van_dung_cao > inventory.van_dung_cao
                                  ? 'text-rose-600 font-bold'
                                  : 'text-slate-400'
                              }`}
                            >
                              Kho: {inventory.van_dung_cao}
                            </span>
                          </div>
                        </td>

                        <td className="p-3 text-center font-extrabold text-slate-800 text-sm">
                          {rowTotal}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-100 font-extrabold text-slate-900 border-t border-slate-300">
                    <td className="p-3 uppercase">Tổng số câu theo mức độ</td>
                    <td className="p-3 text-center text-emerald-800">{totals.nhan_biet} câu</td>
                    <td className="p-3 text-center text-blue-800">{totals.thong_hieu} câu</td>
                    <td className="p-3 text-center text-amber-800">{totals.van_dung} câu</td>
                    <td className="p-3 text-center text-rose-800">{totals.van_dung_cao} câu</td>
                    <td className="p-3 text-center text-base text-emerald-700 bg-emerald-100/60">
                      {totals.grandTotal} câu
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            {/* Bottom Action */}
            <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-xs text-slate-500">
                <span>Tổng đề thi: </span>
                <strong className="text-slate-900 text-sm">{totals.grandTotal} câu</strong>
                <span className="mx-2">•</span>
                <span>Thời gian: </span>
                <strong className="text-slate-900 text-sm">{durationMinutes} phút</strong>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <button
                  type="button"
                  onClick={handleBuildExam}
                  className="flex-1 sm:flex-none px-6 py-3 rounded-xl font-bold text-sm bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-md shadow-emerald-500/20 flex items-center justify-center gap-2 transition-all hover:scale-[1.02]"
                >
                  <Shuffle className="w-4 h-4" />
                  <span>Ra Đề Thi Ngay</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  ) : (
        /* Preview Built Exam */
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden space-y-6 p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800">
                  Mã đề: {builtExam.code}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-100 text-indigo-800">
                  {builtExam.totalQuestions} câu hỏi
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                  {builtExam.durationMinutes} phút
                </span>
                {builtExam.createdAt && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                    <Calendar className="w-3 h-3 text-amber-600" />
                    <span>Tạo lúc: {formatExamCreatedAt(builtExam.createdAt)}</span>
                  </span>
                )}
              </div>
              {isEditingPreviewTitle ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = previewTitleDraft.trim();
                    if (trimmed) {
                      setBuiltExam((prev) => (prev ? { ...prev, title: trimmed } : prev));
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
                    className="flex-1 min-w-[240px] px-3 py-1.5 border-2 border-emerald-400 rounded-xl text-base font-bold text-slate-900 focus:ring-2 focus:ring-emerald-500 focus:outline-hidden"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors"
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
                    {builtExam.title}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setPreviewTitleDraft(builtExam.title);
                      setIsEditingPreviewTitle(true);
                    }}
                    className="mt-0.5 shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors"
                    title="Đổi tên đề thi trước khi lưu hoặc xuất file"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Đổi tên</span>
                  </button>
                </div>
              )}
              <p className="text-xs text-slate-500 mt-1">{builtExam.description}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => {
                  const examWithAuthor: Exam = {
                    ...builtExam,
                    authorId: currentUser?.id || 'system',
                    authorName: currentUser?.name || 'Giáo viên',
                    isPublic: false,
                  };
                  onExamCreated(examWithAuthor, true);
                }}
                className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-sm bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-md shadow-emerald-500/20 transition-all hover:scale-[1.02]"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Thi Thử Ngay</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const examWithAuthor: Exam = {
                    ...builtExam,
                    authorId: currentUser?.id || 'system',
                    authorName: currentUser?.name || 'Giáo viên',
                    isPublic: false,
                  };
                  onExamCreated(examWithAuthor, false);
                  setNotice({
                    type: 'success',
                    text: 'Đề thi đã được lưu thành công vào Kho Đề của bạn!',
                  });
                }}
                className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-sm bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition-colors"
              >
                <Save className="w-4 h-4" />
                <span>Lưu Vào Kho Đề</span>
              </button>

              <ExamExportButtons
                exam={builtExam}
                subjectName={currentSubject.name}
                targetElementId="bank-exam-printable-area"
              />

              <button
                type="button"
                onClick={() => {
                  const examWithAuthor: Exam = {
                    ...builtExam,
                    authorId: currentUser?.id || 'system',
                    authorName: currentUser?.name || 'Giáo viên',
                    isPublic: false,
                  };
                  storageService.addExam(examWithAuthor);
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

              <button
                type="button"
                onClick={() => setBuiltExam(null)}
                className="px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors"
              >
                Chỉnh Sửa Ma Trận
              </button>
            </div>
          </div>

          {/* Printable Exam Paper Container for PDF / Print Capture */}
          <div id="bank-exam-printable-area" className="space-y-6 bg-white p-2 sm:p-4 rounded-2xl">
            {/* Official MoET Exam Header */}
            <MoETExamHeader exam={builtExam} subjectName={currentSubject.name} />

          {/* Questions preview with official MoET Section Banners */}
          {(() => {
            const mcCount = builtExam.questions.filter((item) => item.type === 'multiple_choice').length;
            const tfCount = builtExam.questions.filter((item) => item.type === 'true_false').length;
            const saCount = builtExam.questions.filter((item) => item.type === 'short_answer').length;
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

            {builtExam.questions.map((q, idx) => {
              const diff = DIFFICULTY_LABELS[q.difficulty] || DIFFICULTY_LABELS.thong_hieu;
              const isFirstTF = q.type === 'true_false' && (idx === 0 || builtExam.questions[idx - 1].type !== 'true_false');
              const tfIndex = q.type === 'true_false'
                ? builtExam.questions.slice(0, idx + 1).filter(item => item.type === 'true_false').length
                : 0;
              const isFirstSA = q.type === 'short_answer' && (idx === 0 || builtExam.questions[idx - 1].type !== 'short_answer');
              const saIndex = q.type === 'short_answer'
                ? builtExam.questions.slice(0, idx + 1).filter(item => item.type === 'short_answer').length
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
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-md bg-emerald-600 text-white font-bold text-xs flex items-center justify-center">
                          {q.type === 'true_false' ? `Câu ${tfIndex}` : q.type === 'short_answer' ? `Câu ${saIndex}` : idx + 1}
                        </span>
                        {(q.type === 'true_false' || q.type === 'short_answer') && (
                          <span className="text-[11px] font-semibold text-slate-500">
                            (Câu {idx + 1} trong đề)
                          </span>
                        )}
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

                    <div className="text-sm font-medium text-slate-900">
                      <MathRenderer content={q.content} />
                    </div>

                    {q.type === 'multiple_choice' && q.options && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        {q.options.map((opt, oIdx) => (
                          <div
                            key={oIdx}
                            className={`p-2.5 rounded-xl border text-xs sm:text-sm font-medium flex items-start gap-2 ${
                              q.correctAnswer === oIdx
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold'
                                : 'bg-slate-50 border-slate-200 text-slate-800'
                            }`}
                          >
                            <span className="w-5 h-5 rounded-full bg-white border border-slate-300 text-slate-700 flex items-center justify-center text-xs shrink-0 font-bold">
                              {String.fromCharCode(65 + oIdx)}
                            </span>
                            <div className="flex-1">
                              <MathRenderer content={opt} inline />
                              {q.correctAnswer === oIdx && (
                                <span className="ml-2 text-[10px] text-emerald-700 font-bold">
                                  ✓ (Đáp án đúng)
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {q.type === 'true_false' && q.subQuestions && (
                      <div className="space-y-1.5 pt-1">
                        {q.subQuestions.map((sq, sqIdx) => (
                          <div
                            key={sqIdx}
                            className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs sm:text-sm"
                          >
                            <div className="flex items-start gap-2 pr-2">
                              <span className="font-bold text-indigo-700 uppercase">{sq.label})</span>
                              <MathRenderer content={sq.content} inline />
                            </div>
                            <span
                              className={`px-2.5 py-1 rounded-md font-bold text-xs shrink-0 ${
                                sq.isCorrect ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {sq.isCorrect ? 'ĐÚNG' : 'SAI'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {q.type === 'short_answer' && (
                      <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs sm:text-sm font-medium text-amber-950 flex items-center gap-2">
                        <span className="font-bold">Đáp án điền:</span>
                        <span className="font-mono bg-white px-2.5 py-0.5 rounded border border-amber-300 font-bold text-indigo-700">
                          {String(q.correctAnswer)}
                        </span>
                      </div>
                    )}

                    {(q.explanation || (q.type === 'true_false' && q.subQuestions && q.subQuestions.length > 0)) && (
                      <div className="text-xs text-slate-600 pt-2 border-t border-slate-100 space-y-1">
                        {q.explanation && (
                          <div>
                            <span className="font-semibold text-slate-700">Lời giải chi tiết: </span>
                            <MathRenderer content={q.explanation} inline />
                          </div>
                        )}
                        {q.type === 'true_false' && q.subQuestions && q.subQuestions.length > 0 && (
                          <TrueFalseExplanationList subQuestions={q.subQuestions} compact />
                        )}
                      </div>
                    )}
                  </div>
                </React.Fragment>
              );
            })}
          </div>
            );
          })()}

          {/* Official MoET Answer Key & Grading Scale Table */}
          <MoETAnswerKeyTable exam={builtExam} />

          {/* Official MoET Exam Matrix and Specification Table (CV 7991/BGDĐT-GDTrH) */}
          <MoETExamMatrixTable exam={builtExam} />
        </div>

        {showStatsModal && (
          <ExamStatisticsModal
            exam={builtExam}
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
            exam={builtExam}
            isOpen={showShareModal}
            onClose={() => setShowShareModal(false)}
          />
        )}
      </div>
      )}

      {/* Modal xác nhận khi ngân hàng thiếu câu so với ma trận */}
      {showShortageConfirmModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 border border-slate-200 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Ngân hàng câu hỏi chưa đủ</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Ngân hàng hiện đang thiếu một số câu hỏi so với ma trận yêu cầu. Bạn có thể hủy để bấm{' '}
                  <strong>&quot;⚡ AI Sinh Bù Câu Còn Thiếu&quot;</strong> trước, hoặc tiếp tục lấy tối đa số câu hiện có trong kho.
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowShortageConfirmModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700"
              >
                Quay Lại Bổ Sung AI
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowShortageConfirmModal(false);
                  executeBuildCustomMatrixExam();
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                Tiếp Tục Ra Đề
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
