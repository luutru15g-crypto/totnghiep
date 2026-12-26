export type SubjectId =
  | 'toan'
  | 'vatly'
  | 'hoahoc'
  | 'sinhhoc'
  | 'tienganh'
  | 'lichsu'
  | 'diali'
  | 'gdktpl'
  | 'tinhoc'
  | 'congnghe_cn'
  | 'congnghe_nn'
  | 'nguvan';

export type QuestionType =
  | 'multiple_choice' // Phần I: Trắc nghiệm 4 lựa chọn (A, B, C, D)
  | 'true_false'       // Phần II: Đúng / Sai đa ý (4 ý a, b, c, d)
  | 'short_answer'     // Phần III: Trả lời ngắn (điền số/chữ)
  | 'essay';           // Tự luận (Ngữ văn hoặc phần đọc hiểu)

export type DifficultyLevel =
  | 'nhan_biet'   // Nhận biết
  | 'thong_hieu'  // Thông hiểu
  | 'van_dung'    // Vận dụng
  | 'van_dung_cao'; // Vận dụng cao

export interface SubQuestionItem {
  id: string; // 'a', 'b', 'c', 'd'
  label: string; // 'a', 'b', 'c', 'd'
  content: string;
  isCorrect: boolean; // true nếu ý này là ĐÚNG, false nếu là SAI
  explanation?: string;
}

export interface QuestionValidation {
  status: 'valid' | 'warning' | 'error';
  checkedAt: string;
  checkedBy: 'rule' | 'ai';
  score?: number; // 0 - 100
  issues?: string[]; // Danh sách các vấn đề phát hiện
  isAnswerAccurate?: boolean; // Đáp án đúng có chính xác không
  suggestedAnswer?: number | string; // Đáp án đúng gợi ý nếu phát hiện sai
  suggestedAnswerLabel?: string; // Ví dụ: "Phương án B"
  comment?: string; // Nhận xét học thuật từ AI
  improvedExplanation?: string; // Lời giải chi tiết cải thiện
}

export interface Question {
  id: string;
  subjectId: SubjectId;
  grade: number; // 10, 11, 12
  topic: string; // Tên chủ đề/chuyên đề
  type: QuestionType;
  difficulty: DifficultyLevel;
  content: string;
  options?: string[]; // Cho multiple_choice: [A, B, C, D]
  correctAnswer?: number | string; // index 0-3 cho MC, hoặc string cho short_answer
  subQuestions?: SubQuestionItem[]; // Cho true_false (4 ý a, b, c, d)
  explanation: string;
  source?: 'ai' | 'bank' | 'sample';
  createdAt?: string;
  createdBy?: string; // Tên tài khoản hoặc nguồn gốc
  authorId?: string; // id của người tạo (admin hoặc giáo viên)
  authorName?: string; // tên giáo viên / quản trị viên
  isPublic?: boolean; // true nếu là câu hỏi dùng chung (Bộ GD&ĐT / hệ thống)
  detectedFromFormatting?: boolean; // true nếu đáp án lấy từ gạch chân / tô màu trong file tải lên
  answerSource?: 'formatting' | 'answer_key' | 'ai_analyzed' | 'unresolved'; // Nguồn xác định đáp án khi nhập đề mẫu
  validation?: QuestionValidation; // Trạng thái và kết quả thẩm định độ chính xác
}

export interface Exam {
  id: string;
  title: string;
  subjectId: SubjectId;
  code: string; // Ví dụ: '101', '102'
  durationMinutes: number;
  totalQuestions: number;
  questions: Question[];
  createdAt: string;
  createdBy: 'ai' | 'bank' | 'system' | string;
  authorId?: string; // id của giáo viên tạo đề
  authorName?: string; // Tên giáo viên tạo đề
  isPublic?: boolean; // true nếu là đề thi chung của hệ thống
  description?: string;
  passage?: string; // Đoạn trích đọc hiểu (nếu có, như môn Văn)
}

export interface ExamSubmission {
  id: string;
  examId: string;
  examTitle: string;
  examCode?: string; // Mã đề thi (VD: '101', '501')
  subjectId: SubjectId;
  studentName?: string; // Họ và tên học sinh làm bài
  studentClass?: string; // Lớp (ví dụ: 12A1)
  studentCode?: string; // Mã học sinh / Số báo danh
  authorId?: string; // ID của người tạo đề (để đồng bộ phân quyền)
  score: number; // Điểm thang 10
  maxScore: number;
  timeSpentSeconds: number;
  totalQuestions: number;
  totalCorrect: number;
  submittedAt: string;
  answers: Record<string, any>; // questionId -> answer
  analysis: {
    part1Score: number;
    part1Total: number;
    part2Score: number;
    part2Total: number;
    part3Score: number;
    part3Total: number;
    topicBreakdown: Record<string, { correct: number; total: number; score: number }>;
    difficultyBreakdown: Record<string, { correct: number; total: number }>;
  };
}

export interface MatrixRowConfig {
  topic: string;
  nhan_biet: number;
  thong_hieu: number;
  van_dung: number;
  van_dung_cao: number;
}

export interface MatrixConfig {
  subjectId: SubjectId;
  examTitle: string;
  code: string;
  durationMinutes: number;
  topicsMatrix: MatrixRowConfig[];
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  generateVariantsCount: number; // Số mã đề cần sinh (ví dụ 1, 2, 4)
}
