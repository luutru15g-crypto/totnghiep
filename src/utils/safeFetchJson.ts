import { Exam, Question, SubjectId, DifficultyLevel, QuestionType } from '../types/exam';
import { INITIAL_QUESTION_BANK } from '../data/initialQuestionBank';
import { FALLBACK_TIN_HOC_EXAM } from '../data/fallbackTinHocExam';
import { SUBJECTS } from '../data/subjects';

export interface SafeFetchResult<T = any> {
  ok: boolean;
  status: number;
  isTimeout: boolean;
  data: T | null;
  error?: string;
}

/**
 * Safely fetches a JSON endpoint without ever throwing
 * `SyntaxError: Unexpected token 'u', "upstream r"... is not valid JSON`
 * when a reverse proxy returns plain-text errors like "upstream request timeout".
 */
export async function safeFetchJson<T = any>(
  url: string,
  options?: RequestInit
): Promise<SafeFetchResult<T>> {
  try {
    const response = await fetch(url, options);
    const rawText = await response.text();
    const trimmed = rawText.trim();

    if (!trimmed) {
      return {
        ok: false,
        status: response.status,
        isTimeout: response.status === 504 || response.status === 408,
        data: null,
        error: 'Máy chủ trả về phản hồi rỗng.',
      };
    }

    // Detect plain-text proxy timeouts such as "upstream request timeout" or HTML gateway pages
    const lower = trimmed.toLowerCase();
    const isProxyTimeout =
      lower.includes('upstream request timeout') ||
      lower.includes('gateway timeout') ||
      lower.includes('504 gateway') ||
      lower.includes('502 bad gateway') ||
      lower.includes('service unavailable') ||
      response.status === 504 ||
      response.status === 502 ||
      response.status === 503;

    if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
      return {
        ok: false,
        status: response.status,
        isTimeout: isProxyTimeout,
        data: null,
        error: isProxyTimeout
          ? 'Thời gian chờ phản hồi AI vượt quá giới hạn cổng kết nối.'
          : trimmed.slice(0, 180),
      };
    }

    const parsed = JSON.parse(trimmed) as T;
    return {
      ok: response.ok,
      status: response.status,
      isTimeout: false,
      data: parsed,
    };
  } catch (err: any) {
    const msg = String(err?.message || err || '');
    const isTimeout =
      msg.toLowerCase().includes('timeout') ||
      msg.toLowerCase().includes('upstream') ||
      msg.toLowerCase().includes('network') ||
      msg.toLowerCase().includes('failed to fetch');

    return {
      ok: false,
      status: 0,
      isTimeout,
      data: null,
      error: msg || 'Lỗi kết nối máy chủ.',
    };
  }
}

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Builds a complete, MoET-compliant exam locally from INITIAL_QUESTION_BANK
 * if the upstream proxy times out or AI is temporarily unreachable.
 */
export function buildClientFallbackExam(params: {
  subjectId: SubjectId;
  subjectName: string;
  grade?: number;
  examType: 'standard' | 'mini';
  selectedTopics?: string[];
  code?: string;
  durationMinutes?: number;
  customTitle?: string;
}): Exam {
  const {
    subjectId,
    subjectName,
    grade = 12,
    examType,
    selectedTopics = [],
    code = '101',
    durationMinutes,
    customTitle,
  } = params;
  const trimmedCustomTitle = (customTitle || '').trim();

  const subInfo = SUBJECTS.find((s) => s.id === subjectId);
  const isTinHoc = subjectId === 'tinhoc';
  const is22QuestionSubject = ['toan', 'vatly', 'hoahoc', 'sinhhoc', 'diali'].includes(subjectId);
  const is28QuestionSubject = ['lichsu', 'gdktpl', 'congnghe_cn', 'congnghe_nn'].includes(subjectId);

  const defaultDur =
    durationMinutes ||
    (examType === 'mini' ? 30 : subInfo?.defaultDuration || (subjectId === 'toan' ? 90 : 50));

  if (isTinHoc && examType === 'standard') {
    const fbQs: Question[] = FALLBACK_TIN_HOC_EXAM.questions.map((q: any, idx: number) => ({
      ...q,
      id: `q_ai_th_${Date.now()}_${idx + 1}`,
      subjectId: 'tinhoc' as SubjectId,
      grade: q.grade || 12,
      source: 'ai' as const,
    }));
    return {
      id: `exam_ai_${Date.now()}`,
      title: trimmedCustomTitle || `ĐỀ THI TỐT NGHIỆP THPT MÔN TIN HỌC (CHUẨN SGK KẾT NỐI TRI THỨC)`,
      subjectId: 'tinhoc',
      code,
      durationMinutes: defaultDur,
      totalQuestions: fbQs.length,
      questions: fbQs,
      createdAt: new Date().toISOString(),
      createdBy: 'ai',
      description:
        'Đề gồm 24 câu hỏi trắc nghiệm (Phần I - 6,0 điểm: 18 câu Tin 12, 3 câu Tin 11, 3 câu Tin 10) và 4 câu hỏi đúng sai (Phần II - 4,0 điểm: 3 câu Tin 12, 1 câu Tin 11) chuẩn SGK Kết Nối Tri Thức Với Cuộc Sống.',
    };
  }

  const allSubQs = INITIAL_QUESTION_BANK.filter((q) => q.subjectId === subjectId);
  const topicMatchedQs =
    selectedTopics.length > 0
      ? allSubQs.filter((q) =>
          selectedTopics.some(
            (t) =>
              q.topic.toLowerCase().includes(t.toLowerCase()) ||
              t.toLowerCase().includes(q.topic.toLowerCase())
          )
        )
      : allSubQs;

  const pool = topicMatchedQs.length >= 6 ? topicMatchedQs : allSubQs;

  const numPart1 =
    examType === 'mini'
      ? 6
      : subjectId === 'tienganh'
      ? 40
      : is22QuestionSubject
      ? 12
      : 24;
  const numPart2 =
    examType === 'mini'
      ? 2
      : subjectId === 'tienganh'
      ? 0
      : 4;
  const numPart3 =
    examType === 'mini'
      ? is22QuestionSubject
        ? 2
        : 0
      : is22QuestionSubject
      ? 6
      : 0;

  const mcPool = shuffleArray(pool.filter((q) => q.type === 'multiple_choice'));
  const tfPool = shuffleArray(pool.filter((q) => q.type === 'true_false'));
  const saPool = shuffleArray(pool.filter((q) => q.type === 'short_answer'));

  const allMcFallback = shuffleArray(allSubQs.filter((q) => q.type === 'multiple_choice'));
  const allTfFallback = shuffleArray(allSubQs.filter((q) => q.type === 'true_false'));
  const allSaFallback = shuffleArray(allSubQs.filter((q) => q.type === 'short_answer'));

  const pickWithPad = (primary: Question[], secondary: Question[], count: number, prefix: string): Question[] => {
    const combined = [...primary, ...secondary.filter((q) => !primary.some((p) => p.id === q.id))];
    if (combined.length === 0) return [];
    const result: Question[] = [];
    for (let i = 0; i < count; i++) {
      const base = combined[i % combined.length];
      result.push({
        ...base,
        id: `${prefix}_${Date.now()}_${i + 1}`,
        subjectId,
        grade: base.grade || grade,
        source: 'ai',
      });
    }
    return result;
  };

  const chosenMC = pickWithPad(mcPool, allMcFallback, numPart1, 'q_mc');
  const chosenTF = numPart2 > 0 ? pickWithPad(tfPool, allTfFallback, numPart2, 'q_tf') : [];
  const chosenSA = numPart3 > 0 ? pickWithPad(saPool, allSaFallback, numPart3, 'q_sa') : [];

  const finalQuestions = [...chosenMC, ...chosenTF, ...chosenSA];

  const description = is22QuestionSubject
    ? `Đề thi gồm ${chosenMC.length} câu trắc nghiệm (Phần I - 3.0 điểm), ${chosenTF.length} câu đúng sai (Phần II - 4.0 điểm) và ${chosenSA.length} câu trả lời ngắn (Phần III - 3.0 điểm, 0.5đ/câu) bám sát YCCĐ bộ sách Kết Nối Tri Thức Với Cuộc Sống (Tổng ${finalQuestions.length} câu - 10.0 điểm).`
    : is28QuestionSubject
    ? `Đề thi gồm ${chosenMC.length} câu hỏi trắc nghiệm (Phần I - 6.0 điểm) và ${chosenTF.length} câu hỏi đúng sai (Phần II - 4.0 điểm) chuẩn định dạng Bộ GD&ĐT và SGK Kết Nối Tri Thức Với Cuộc Sống.`
    : `Đề thi chuẩn cấu trúc mới bám sát YCCĐ bộ sách Kết Nối Tri Thức Với Cuộc Sống (${finalQuestions.length} câu).`;

  return {
    id: `exam_ai_${Date.now()}`,
    title: trimmedCustomTitle || `ĐỀ THI TỐT NGHIỆP THPT MÔN ${subjectName.toUpperCase()} (CHUẨN SGK KẾT NỐI TRI THỨC)`,
    subjectId,
    code,
    durationMinutes: defaultDur,
    totalQuestions: finalQuestions.length,
    questions: finalQuestions,
    createdAt: new Date().toISOString(),
    createdBy: 'ai',
    description,
  };
}

/**
 * Builds fallback questions for a topic & question type if the AI endpoint times out.
 */
export function buildClientFallbackQuestions(params: {
  subjectId: SubjectId;
  topic: string;
  difficulty: DifficultyLevel;
  questionType: QuestionType;
  count: number;
}): Question[] {
  const { subjectId, topic, difficulty, questionType, count } = params;
  const subQs = INITIAL_QUESTION_BANK.filter(
    (q) => q.subjectId === subjectId && q.type === questionType
  );
  const topicMatches = subQs.filter(
    (q) =>
      q.topic.toLowerCase().includes(topic.toLowerCase()) ||
      topic.toLowerCase().includes(q.topic.toLowerCase())
  );
  const pool = shuffleArray(topicMatches.length > 0 ? topicMatches : subQs);

  if (pool.length === 0) return [];

  const results: Question[] = [];
  for (let i = 0; i < count; i++) {
    const base = pool[i % pool.length];
    results.push({
      ...base,
      id: `bank_ai_${Date.now()}_${i + 1}`,
      subjectId,
      topic: topic || base.topic,
      difficulty: difficulty || base.difficulty,
      type: questionType,
      source: 'ai',
      createdAt: new Date().toISOString().split('T')[0],
    });
  }
  return results;
}
