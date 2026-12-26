import { Question, Exam, ExamSubmission } from '../types/exam';
import { User } from '../types/auth';
import { INITIAL_QUESTION_BANK } from '../data/initialQuestionBank';
import { SAMPLE_EXAMS } from '../data/sampleExams';
import { INITIAL_SAMPLE_SUBMISSIONS } from '../data/sampleSubmissions';

const STORAGE_KEYS = {
  QUESTION_BANK: 'onthitotnghiep_question_bank_v10',
  EXAMS: 'onthitotnghiep_exams_v10',
  SUBMISSIONS: 'onthitotnghiep_submissions_v10',
};

// Seed default items with system metadata
const SEED_QUESTIONS: Question[] = INITIAL_QUESTION_BANK.map((q) => ({
  ...q,
  isPublic: true,
  authorId: 'system',
  authorName: 'Hệ Thống (Bộ GD&ĐT)',
}));

const SEED_EXAMS: Exam[] = SAMPLE_EXAMS.map((e) => ({
  ...e,
  isPublic: true,
  authorId: 'system',
  authorName: 'Hệ Thống (Bộ GD&ĐT)',
}));

export const storageService = {
  // Question Bank
  getQuestions(): Question[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.QUESTION_BANK);
      if (!data) {
        this.saveQuestions(SEED_QUESTIONS);
        return SEED_QUESTIONS;
      }
      return JSON.parse(data);
    } catch (e) {
      console.error('Error loading question bank:', e);
      return SEED_QUESTIONS;
    }
  },

  getQuestionsForUser(user: User | null): Question[] {
    const all = this.getQuestions();
    if (!user || user.role === 'admin') {
      return all;
    }
    // Teacher: strictly see only their own questions OR official system SGK questions.
    // Questions created by any other teacher (authorId !== user.id && authorId !== 'system') are strictly hidden.
    return all.filter((q) => {
      // 1. My own questions
      if (q.authorId === user.id) return true;
      // 2. Official system repository
      if (q.authorId === 'system') return true;
      // 3. Legacy system items
      if (!q.authorId && (q.createdBy === 'system' || q.authorName?.includes('Bộ GD'))) return true;
      // All other teachers' content is strictly inaccessible
      return false;
    });
  },

  saveQuestions(questions: Question[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.QUESTION_BANK, JSON.stringify(questions));
    } catch (e) {
      console.error('Error saving question bank:', e);
    }
  },

  addQuestion(question: Question): Question[] {
    const questions = this.getQuestions();
    const updated = [question, ...questions];
    this.saveQuestions(updated);
    return updated;
  },

  addQuestions(newQuestions: Question[]): Question[] {
    const questions = this.getQuestions();
    const updated = [...newQuestions, ...questions];
    this.saveQuestions(updated);
    return updated;
  },

  updateQuestion(question: Question): Question[] {
    const questions = this.getQuestions();
    const updated = questions.map((q) => (q.id === question.id ? question : q));
    this.saveQuestions(updated);
    return updated;
  },

  updateQuestions(updatedQuestions: Question[]): Question[] {
    this.saveQuestions(updatedQuestions);
    return updatedQuestions;
  },

  deleteQuestion(id: string): Question[] {
    const questions = this.getQuestions();
    const updated = questions.filter((q) => q.id !== id);
    this.saveQuestions(updated);
    return updated;
  },

  // Exams
  getExams(): Exam[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.EXAMS);
      if (!data) {
        this.saveExams(SEED_EXAMS);
        return SEED_EXAMS;
      }
      return JSON.parse(data);
    } catch (e) {
      console.error('Error loading exams:', e);
      return SEED_EXAMS;
    }
  },

  getExamsForUser(user: User | null): Exam[] {
    const all = this.getExams();
    if (!user || user.role === 'admin') {
      return all;
    }
    // Teacher: strictly see only their own exams OR official system SGK exams.
    // Any exam authored by another teacher (authorId !== user.id && authorId !== 'system') is strictly hidden.
    return all.filter((e) => {
      // 1. My own created exams
      if (e.authorId === user.id) return true;
      if (e.createdBy === user.username || e.createdBy === user.id) return true;
      // 2. Official system repository
      if (e.authorId === 'system') return true;
      if (!e.authorId && (e.createdBy === 'system' || e.authorName?.includes('Bộ GD'))) return true;
      // All other teachers' exams are strictly inaccessible
      return false;
    });
  },

  saveExams(exams: Exam[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.EXAMS, JSON.stringify(exams));
    } catch (e) {
      console.error('Error saving exams:', e);
    }
  },

  addExam(exam: Exam): Exam[] {
    const exams = this.getExams();
    const existingIdx = exams.findIndex((e) => e.id === exam.id);
    const updated =
      existingIdx >= 0
        ? exams.map((e, i) => (i === existingIdx ? exam : e))
        : [exam, ...exams];
    this.saveExams(updated);
    // Also publish to backend shared store so student link / QR works across devices
    this.publishSharedExam(exam).catch(() => {});
    return updated;
  },

  renameExam(id: string, newTitle: string): Exam[] {
    const trimmed = newTitle.trim();
    if (!trimmed) return this.getExams();
    const exams = this.getExams();
    let renamedExam: Exam | null = null;
    const updated = exams.map((e) => {
      if (e.id === id) {
        renamedExam = { ...e, title: trimmed };
        return renamedExam;
      }
      return e;
    });
    this.saveExams(updated);

    // Keep submissions' examTitle synchronized for statistics & history views
    const subs = this.getSubmissions();
    let subsChanged = false;
    const updatedSubs = subs.map((s) => {
      if (s.examId === id && s.examTitle !== trimmed) {
        subsChanged = true;
        return { ...s, examTitle: trimmed };
      }
      return s;
    });
    if (subsChanged) {
      this.saveSubmissions(updatedSubs);
    }

    if (renamedExam) {
      this.publishSharedExam(renamedExam).catch(() => {});
    }
    return updated;
  },

  deleteExam(id: string): Exam[] {
    const exams = this.getExams();
    const updated = exams.filter((e) => e.id !== id);
    this.saveExams(updated);
    return updated;
  },

  getExamById(id: string): Exam | undefined {
    const exams = this.getExams();
    return exams.find(
      (e) => e.id === id || String(e.code).toLowerCase() === String(id).toLowerCase()
    );
  },

  async publishSharedExam(exam: Exam): Promise<boolean> {
    try {
      const res = await fetch('/api/shared/exams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ exam }),
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async fetchSharedExamById(idOrCode: string): Promise<Exam | null> {
    const cleanId = idOrCode.trim();
    if (!cleanId) return null;

    // 1. Check backend shared store first (for cross-device student access)
    try {
      const res = await fetch(`/api/shared/exams/${encodeURIComponent(cleanId)}`);
      if (res.ok) {
        const json = await res.json();
        if (json?.success && json?.data) {
          return json.data as Exam;
        }
      }
    } catch {
      // Fallback to local storage below
    }

    // 2. Fallback to local storage or SAMPLE_EXAMS
    const localMatch = this.getExamById(cleanId);
    if (localMatch) return localMatch;

    const sampleMatch = SAMPLE_EXAMS.find(
      (e) => e.id === cleanId || String(e.code).toLowerCase() === cleanId.toLowerCase()
    );
    return sampleMatch || null;
  },

  // Submissions (Exam results)
  getSubmissions(): ExamSubmission[] {
    try {
      const data = localStorage.getItem(STORAGE_KEYS.SUBMISSIONS);
      if (data) {
        return JSON.parse(data);
      }
      // Initialize with sample submissions
      this.saveSubmissions(INITIAL_SAMPLE_SUBMISSIONS);
      return INITIAL_SAMPLE_SUBMISSIONS;
    } catch (e) {
      console.error('Error loading submissions:', e);
      return INITIAL_SAMPLE_SUBMISSIONS;
    }
  },

  getSubmissionsForUser(user: User | null): ExamSubmission[] {
    const all = this.getSubmissions();
    if (!user || user.role === 'admin') {
      return all;
    }
    // Teacher: only see submissions from exams they have created or system sample exams
    const visibleExams = this.getExamsForUser(user);
    const visibleExamIds = new Set(visibleExams.map((e) => e.id));
    const visibleExamTitles = new Set(visibleExams.map((e) => e.title));
    const visibleExamCodes = new Set(visibleExams.map((e) => String(e.code)));

    return all.filter(
      (s) =>
        visibleExamIds.has(s.examId) ||
        visibleExamTitles.has(s.examTitle) ||
        (s.examCode && visibleExamCodes.has(String(s.examCode)))
    );
  },

  saveSubmissions(subs: ExamSubmission[]): void {
    try {
      localStorage.setItem(STORAGE_KEYS.SUBMISSIONS, JSON.stringify(subs));
    } catch (e) {
      console.error('Error saving submissions list:', e);
    }
  },

  saveSubmission(submission: ExamSubmission): ExamSubmission[] {
    try {
      const subs = this.getSubmissions();
      const exists = subs.some((s) => s.id === submission.id);
      const updated = exists
        ? subs.map((s) => (s.id === submission.id ? submission : s))
        : [submission, ...subs];
      localStorage.setItem(STORAGE_KEYS.SUBMISSIONS, JSON.stringify(updated));
      // Sync student submission to backend server
      this.publishSharedSubmission(submission).catch(() => {});
      return updated;
    } catch (e) {
      console.error('Error saving submission:', e);
      return [];
    }
  },

  async publishSharedSubmission(submission: ExamSubmission): Promise<boolean> {
    try {
      const res = await fetch('/api/shared/submissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ submission }),
      });
      return res.ok;
    } catch {
      return false;
    }
  },

  async syncSubmissionsFromServer(): Promise<ExamSubmission[]> {
    try {
      const res = await fetch('/api/shared/submissions');
      if (!res.ok) return this.getSubmissions();
      const json = await res.json();
      if (json?.success && Array.isArray(json.data)) {
        const serverSubs: ExamSubmission[] = json.data;
        const localSubs = this.getSubmissions();
        const map = new Map<string, ExamSubmission>();
        for (const s of localSubs) {
          map.set(s.id, s);
        }
        for (const s of serverSubs) {
          map.set(s.id, s);
        }
        const merged = Array.from(map.values()).sort(
          (a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
        );
        this.saveSubmissions(merged);
        return merged;
      }
    } catch {
      // Ignore network error and use local submissions
    }
    return this.getSubmissions();
  },

  // Reset to factory defaults
  resetToDefaults(): void {
    this.saveQuestions(SEED_QUESTIONS);
    this.saveExams(SEED_EXAMS);
  },
};

