import type { Question, QuestionValidation } from '../types/exam.ts';

/**
 * Biểu thức kiểm tra câu hỏi trắc nghiệm kết thúc bằng cụm từ cấm "là gì" hoặc "thế nào"
 * (bỏ qua dấu câu/ngoặc/khoảng trắng cuối câu).
 */
export const FORBIDDEN_MC_ENDING_REGEX = /(là\s+gì|thế\s+nào)\s*[?!.:…"'”’)\]]*$/i;

export function hasForbiddenMultipleChoiceEnding(content: string): boolean {
  const trimmed = (content || '').trim();
  if (!trimmed) return false;
  return FORBIDDEN_MC_ENDING_REGEX.test(trimmed);
}

/**
 * Chuẩn hóa tự động câu dẫn trắc nghiệm nếu AI/tài liệu còn kết thúc bằng "là gì" hoặc "thế nào".
 */
export function sanitizeMultipleChoiceStem(content: string): string {
  const trimmed = (content || '').trim();
  if (!trimmed || !FORBIDDEN_MC_ENDING_REGEX.test(trimmed)) {
    return trimmed;
  }

  // Trường hợp "... nhằm mục đích (chính) là gì?" -> "... nhằm mục đích (chính) nào sau đây?"
  if (/mục\s+đích(?:\s+chính)?\s+là\s+gì\s*[?!.:…"'”’)\]]*$/i.test(trimmed)) {
    return trimmed.replace(/\s+là\s+gì\s*[?!.:…"'”’)\]]*$/i, ' nào sau đây?');
  }

  // Trường hợp kết thúc bằng "là gì?" / "là gì:" / "là gì" -> "... là:"
  if (/là\s+gì\s*[?!.:…"'”’)\]]*$/i.test(trimmed)) {
    return trimmed.replace(/\s*là\s+gì\s*[?!.:…"'”’)\]]*$/i, ' là:');
  }

  // Trường hợp "... thay đổi (như) thế nào?" -> "... thay đổi theo chiều hướng nào sau đây?"
  if (/thay\s+đổi\s+(?:như\s+)?thế\s+nào\s*[?!.:…"'”’)\]]*$/i.test(trimmed)) {
    return trimmed.replace(/(?:như\s+)?thế\s+nào\s*[?!.:…"'”’)\]]*$/i, 'theo chiều hướng nào sau đây?');
  }

  // Trường hợp kết thúc bằng "(như) thế nào?" -> "... theo phương án nào sau đây?"
  return trimmed.replace(/\s*(?:như\s+)?thế\s+nào\s*[?!.:…"'”’)\]]*$/i, ' theo phương án nào sau đây?');
}

/**
 * Thẩm định tự động tính chính xác, cấu trúc và quy cách khảo thí của một câu hỏi
 */
export function validateQuestion(question: Partial<Question>): QuestionValidation {
  const issues: string[] = [];
  let status: 'valid' | 'warning' | 'error' = 'valid';
  let isAnswerAccurate: boolean = true;
  let score = 100;

  // 1. Kiểm tra nội dung câu hỏi
  const content = (question.content || '').trim();
  if (!content) {
    issues.push('Nội dung câu hỏi không được để trống.');
    status = 'error';
    score -= 40;
  } else if (content.length < 8) {
    issues.push('Nội dung câu hỏi quá ngắn, chưa đủ thông tin.');
    status = 'warning';
    score -= 15;
  }

  // Cảnh báo nếu còn tồn dư tiêu đề thừa
  if (content.toLowerCase().startsWith('tình huống dẫn dắt:')) {
    issues.push('Nên bỏ tiền tố "Tình huống dẫn dắt:" ở đầu câu hỏi theo quy cách chuẩn.');
    if (status !== 'error') status = 'warning';
    score -= 5;
  }

  // 2. Kiểm tra theo từng định dạng câu hỏi
  if (question.type === 'multiple_choice') {
    if (hasForbiddenMultipleChoiceEnding(content)) {
      issues.push(
        'Vi phạm quy tắc khảo thí: Câu hỏi trắc nghiệm không được kết thúc bằng các cụm từ "là gì" hoặc "thế nào". Hãy diễn đạt lại phần dẫn (ví dụ: "... nào sau đây?", "Phát biểu nào sau đây đúng...", "... là:").'
      );
      status = 'error';
      score -= 25;
    }

    const options = question.options || [];
    
    // Kiểm tra số lượng phương án
    if (options.length === 0) {
      issues.push('Câu hỏi trắc nghiệm chưa có danh sách phương án lựa chọn.');
      status = 'error';
      score -= 50;
      isAnswerAccurate = false;
    } else if (options.length < 2) {
      issues.push(`Câu hỏi chỉ có ${options.length} phương án, tối thiểu cần 2 phương án.`);
      status = 'error';
      score -= 40;
      isAnswerAccurate = false;
    } else if (options.length !== 4) {
      issues.push(`Số lượng phương án hiện tại là ${options.length} (chuẩn Bộ GD&ĐT yêu cầu 4 phương án A, B, C, D).`);
      if (status !== 'error') status = 'warning';
      score -= 10;
    }

    // Kiểm tra phương án rỗng
    const emptyOptionIndexes = options
      .map((opt, idx) => ((opt || '').trim() === '' ? idx : -1))
      .filter((idx) => idx !== -1);
    if (emptyOptionIndexes.length > 0) {
      const labels = emptyOptionIndexes.map((i) => String.fromCharCode(65 + i)).join(', ');
      issues.push(`Phương án ${labels} đang bị để trống.`);
      status = 'error';
      score -= 30;
      isAnswerAccurate = false;
    }

    // Kiểm tra trùng lặp phương án (giữ phân biệt chữ hoa/thường cho kiểu gene Sinh học, kí hiệu Toán/Hóa)
    const trimmedOpts = options.map((o) => (o || '').trim()).filter(Boolean);
    const uniqueOpts = new Set(trimmedOpts);
    if (trimmedOpts.length > 0 && uniqueOpts.size < trimmedOpts.length) {
      issues.push('Phát hiện có từ 2 phương án lựa chọn có nội dung trùng lặp nhau.');
      status = 'error';
      score -= 30;
      isAnswerAccurate = false;
    }

    // Kiểm tra đáp án đúng (correctAnswer)
    const ans = question.correctAnswer;
    if (ans === undefined || ans === null || ans === '') {
      issues.push('Chưa chọn phương án đúng cho câu hỏi.');
      status = 'error';
      score -= 50;
      isAnswerAccurate = false;
    } else {
      const numAns = typeof ans === 'number' ? ans : parseInt(String(ans), 10);
      if (isNaN(numAns) || numAns < 0 || numAns >= options.length) {
        issues.push(`Chỉ số phương án đúng (${ans}) không hợp lệ hoặc nằm ngoài phạm vi các phương án.`);
        status = 'error';
        score -= 50;
        isAnswerAccurate = false;
      } else {
        const correctOptText = (options[numAns] || '').trim();
        if (!correctOptText) {
          issues.push(`Phương án đúng (${String.fromCharCode(65 + numAns)}) bị rỗng.`);
          status = 'error';
          score -= 40;
          isAnswerAccurate = false;
        }
      }
    }
  } else if (question.type === 'true_false') {
    const subQuestions = question.subQuestions || [];
    if (subQuestions.length === 0) {
      issues.push('Câu hỏi trắc nghiệm Đúng/Sai chưa có các ý khẳng định (a, b, c, d).');
      status = 'error';
      score -= 50;
      isAnswerAccurate = false;
    } else if (subQuestions.length !== 4) {
      issues.push(`Cần đúng 4 ý khẳng định (a, b, c, d) theo chuẩn Bộ GD&ĐT (hiện có ${subQuestions.length} ý).`);
      if (status !== 'error') status = 'warning';
      score -= 15;
    }

    // Kiểm tra từng ý
    let trueCount = 0;
    let falseCount = 0;
    subQuestions.forEach((sq, i) => {
      const sqContent = (sq.content || '').trim();
      const label = sq.label || String.fromCharCode(97 + i);
      if (!sqContent) {
        issues.push(`Ý [${label}] không có nội dung.`);
        status = 'error';
        score -= 20;
        isAnswerAccurate = false;
      }
      if (sq.isCorrect === true) trueCount++;
      if (sq.isCorrect === false) falseCount++;
    });

    // Cảnh báo nếu cả 4 ý đều đúng hoặc đều sai
    if (subQuestions.length === 4) {
      if (trueCount === 4) {
        issues.push('Lưu ý khảo thí: Cả 4 ý đều được đánh dấu là "Đúng", nên cân đối ít nhất 1 ý Sai để kiểm tra tư duy phản biện.');
        if (status !== 'error') status = 'warning';
        score -= 10;
      } else if (falseCount === 4) {
        issues.push('Lưu ý khảo thí: Cả 4 ý đều được đánh dấu là "Sai", nên cân đối ít nhất 1 ý Đúng.');
        if (status !== 'error') status = 'warning';
        score -= 10;
      }
    }
  } else if (question.type === 'short_answer') {
    const ans = String(question.correctAnswer || '').trim();
    if (!ans) {
      issues.push('Chưa nhập đáp án số hoặc từ khóa chuẩn cho câu trả lời ngắn.');
      status = 'error';
      score -= 40;
      isAnswerAccurate = false;
    }
  }

  // 3. Kiểm tra lời giải chi tiết (explanation)
  const explanation = (question.explanation || '').trim();
  if (!explanation) {
    issues.push('Chưa có lời giải chi tiết / căn cứ SGK Kết nối tri thức cho câu hỏi.');
    if (status !== 'error') status = 'warning';
    score -= 10;
  } else if (explanation.length < 15) {
    issues.push('Lời giải quá vắn tắt, nên bổ sung căn cứ SGK Kết nối tri thức với cuộc sống hoặc từng bước giải.');
    if (status !== 'error') status = 'warning';
    score -= 5;
  }

  if (question.answerSource === 'unresolved') {
    issues.push(
      'Đề tải lên chưa có gạch chân/tô màu đáp án và chưa hoàn tất phân tích AI cho câu này. Hãy kiểm tra lại đáp án hoặc bấm "Phân Tích & Thêm Đáp Án AI".'
    );
    if (status !== 'error') status = 'warning';
    score -= 15;
    isAnswerAccurate = false;
  }

  // 4. Kiểm tra chuẩn thuật ngữ & phạm vi SGK "Kết nối tri thức với cuộc sống" (GDPT 2018)
  const fullTextToAudit = [
    question.topic || '',
    question.content || '',
    ...(question.options || []),
    ...(question.subQuestions || []).map((sq) => `${sq.content || ''} ${sq.explanation || ''}`),
  ].join(' ');

  const knttLegacyRules: Array<{
    subjects: string[];
    regex: RegExp;
    message: string;
    severity: 'warning' | 'error';
  }> = [
    {
      subjects: ['hoahoc'],
      regex: /\b(este|lipit|cacbohiđrat|glucozơ|fructozơ|saccarozơ|mantozơ|xenlulozơ|amino axit|peptit|polime|etyl axetat|glixerol|ancol etylic|glyxin|metylamin|anilin)\b/i,
      message: 'Phát hiện danh pháp CT 2006 cũ trong môn Hóa học. Vui lòng chuẩn hóa theo danh pháp IUPAC của SGK Hóa học 12 – Kết nối tri thức (Ester, Lipid, Carbohydrate, Glucose, Fructose, Saccharose, Cellulose, Amine, Amino acid, Peptide, Polymer, Ethanol, Glycerol...).',
      severity: 'warning',
    },
    {
      subjects: ['sinhhoc'],
      regex: /\b(adn|arn|marn|tarn|rarn|menđen)\b/i,
      message: 'Phát hiện thuật ngữ CT 2006 cũ (ADN/ARN/Menđen) trong môn Sinh học. Vui lòng dùng chuẩn SGK Sinh học 12 – Kết nối tri thức (DNA, RNA, mRNA, tRNA, Mendel).',
      severity: 'warning',
    },
    {
      subjects: ['toan'],
      regex: /(số phức|hàm trùng phương|y\s*=\s*[-+]?\d*x\^4\s*[-+]\s*\d*x\^2)/i,
      message: 'Nội dung "số phức" hoặc "hàm trùng phương" thuộc CT 2006 cũ, không nằm trong SGK Toán 12 – Kết nối tri thức với cuộc sống (GDPT 2018).',
      severity: 'warning',
    },
    {
      subjects: ['diali'],
      regex: /\batlat\b/i,
      message: 'Theo quy chế thi Tốt nghiệp THPT GDPT 2018 và SGK Địa lí 12 – Kết nối tri thức, đề thi không yêu cầu sử dụng Atlat Địa lí Việt Nam; vui lòng thay bằng bảng số liệu, biểu đồ hoặc lược đồ đính kèm.',
      severity: 'warning',
    },
    {
      subjects: ['toan', 'vatly', 'hoahoc', 'sinhhoc', 'diali', 'lichsu', 'gdktpl', 'tienganh', 'tinhoc', 'congnghe_cn', 'congnghe_nn'],
      regex: /(cánh diều|chân trời sáng tạo)/i,
      message: 'Phát hiện dẫn chiếu bộ sách khác ("Cánh Diều" / "Chân Trời Sáng Tạo"). Hệ thống đang chuẩn hóa 100% theo bộ SGK Kết nối tri thức với cuộc sống của Bộ GD&ĐT.',
      severity: 'warning',
    },
  ];

  for (const rule of knttLegacyRules) {
    if (question.subjectId && rule.subjects.includes(question.subjectId) && rule.regex.test(fullTextToAudit)) {
      issues.push(rule.message);
      if (rule.severity === 'error') {
        status = 'error';
        score -= 25;
      } else if (status !== 'error') {
        status = 'warning';
        score -= 10;
      }
    }
  }

  return {
    status,
    checkedAt: new Date().toISOString(),
    checkedBy: 'rule',
    score: Math.max(0, Math.min(100, score)),
    issues,
    isAnswerAccurate,
  };
}

/**
 * Thẩm định hàng loạt danh sách câu hỏi
 */
export function validateQuestionsBatch(questions: Question[]): Question[] {
  return questions.map((q) => {
    // Preserve AI audit if already performed
    if (q.validation?.checkedBy === 'ai' && q.validation?.status) {
      return q;
    }
    const val = validateQuestion(q);
    return {
      ...q,
      validation: val,
    };
  });
}

/**
 * Thống kê chất lượng của danh sách câu hỏi
 */
export function getValidationSummary(questions: Question[]) {
  let validCount = 0;
  let warningCount = 0;
  let errorCount = 0;
  let unverifiedCount = 0;
  let totalScore = 0;

  questions.forEach((q) => {
    if (!q.validation) {
      unverifiedCount++;
      return;
    }
    if (q.validation.status === 'valid') validCount++;
    else if (q.validation.status === 'warning') warningCount++;
    else if (q.validation.status === 'error') errorCount++;
    totalScore += q.validation.score ?? (q.validation.status === 'valid' ? 100 : q.validation.status === 'warning' ? 75 : 30);
  });

  const checkedCount = questions.length - unverifiedCount;
  const avgScore = checkedCount > 0 ? Math.round(totalScore / checkedCount) : 0;
  const validPercentage = checkedCount > 0 ? Math.round((validCount / checkedCount) * 100) : 0;

  return {
    total: questions.length,
    checkedCount,
    validCount,
    warningCount,
    errorCount,
    unverifiedCount,
    avgScore,
    validPercentage,
  };
}
