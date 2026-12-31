import express from 'express';
import type { Request, Response } from 'express';
import dotenv from 'dotenv';
import fs from 'fs';
import os from 'os';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';
import AdmZip from 'adm-zip';
import { extractText as extractPdfWithUnpdf } from 'unpdf';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { FALLBACK_TIN_HOC_EXAM } from './src/data/fallbackTinHocExam.ts';
import { SAMPLE_EXAMS } from './src/data/sampleExams.ts';
import { INITIAL_QUESTION_BANK } from './src/data/initialQuestionBank.ts';
import { INITIAL_SAMPLE_SUBMISSIONS } from './src/data/sampleSubmissions.ts';
import { INITIAL_USERS, normalizeLoginIdentifier, sanitizeUsernameInput } from './src/data/initialUsers.ts';
import { validateQuestion, sanitizeMultipleChoiceStem } from './src/utils/questionValidator.ts';
import { repairLatexInObject } from './src/utils/chemistryFormatter.ts';

function normalizeMultipleChoiceQuestions<T extends Record<string, any>>(questions: T[]): T[] {
  if (!Array.isArray(questions)) return questions;
  return questions.map((q) => {
    if (q && q.type === 'multiple_choice' && typeof q.content === 'string') {
      return { ...q, content: sanitizeMultipleChoiceStem(q.content) };
    }
    return q;
  });
}

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function parseArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < process.argv.length) {
    return process.argv[idx + 1];
  }
  const prefix = `${flag}=`;
  const eqArg = process.argv.find((arg) => arg.startsWith(prefix));
  if (eqArg) {
    return eqArg.slice(prefix.length);
  }
  return undefined;
}

const app = express();
// In Cloud Run containers, Nginx binds to 8080 (process.env.PORT) and proxies to 3000 (DEFAULT_APP_PORT).
// The Node app must ALWAYS listen on port 3000 unless an explicit internal port is specified.
const explicitPort = parseArg('--port') || process.env.APP_PORT || process.env.DEFAULT_APP_PORT;
const PORT = explicitPort ? Number(explicitPort) : (process.env.PORT && process.env.PORT !== '8080' ? Number(process.env.PORT) : 3000);
const HOST = parseArg('--host') || process.env.HOST || '0.0.0.0';

app.use(express.json({ limit: '40mb' }));

// Initialize GoogleGenAI server-side with required User-Agent header
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || 'MISSING_API_KEY',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Helper: Strip unwanted 'Tình huống dẫn dắt:' labels from question content
function cleanLeadingSituationLabel(str: any): any {
  if (typeof str !== 'string') return str;
  return str.replace(/^(?:TÌNH HUỐNG DẪN DẮT|Tình huống dẫn dắt|Ngữ cảnh)[:\s]*\n*/i, '').trim();
}

// Helper: Safely parse JSON from model output and repair single-backslash LaTeX/mhchem escapes
function extractJsonFromText(text: string): any {
  let cleaned = text.trim();
  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.replace(/^```json\s*/, '').replace(/\s*```$/, '');
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
  }
  let rawParsed: any;
  try {
    rawParsed = JSON.parse(cleaned);
  } catch {
    // Recover from invalid JSON escapes caused by LaTeX/mhchem (e.g. \ce, \pu, \xrightarrow, \uparrow, \downarrow, \circ, \alpha, \sqrt)
    const repairedJson = cleaned.replace(/\\(?!["\\/bfnrt]|u[0-9a-fA-F]{4})/g, '\\\\');
    rawParsed = JSON.parse(repairedJson);
  }
  const parsed = repairLatexInObject(rawParsed);

  const cleanQ = (q: any) => {
    if (q && q.content) {
      q.content = cleanLeadingSituationLabel(q.content);
    }
    return q;
  };

  if (Array.isArray(parsed)) {
    return parsed.map(cleanQ);
  }
  if (parsed && Array.isArray(parsed.questions)) {
    parsed.questions = parsed.questions.map(cleanQ);
  }
  return parsed;
}

function shuffleItems<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Track temporary upstream high-demand cooldowns so requests fail over rapidly without hanging
let hydrogenCooldownUntil = 0;
let flashLiteCooldownUntil = 0;

// Helper: Call Gemini with fast failover and cooldown tracking on 503/429/timeout
async function generateContentWithRetry(params: any, _maxRetries = 1, timeoutMs = 18000): Promise<any> {
  const currentKey = process.env.GEMINI_API_KEY;
  if (!currentKey || currentKey.trim() === '' || currentKey === 'MY_GEMINI_API_KEY') {
    throw new Error('API_KEY_UNAVAILABLE');
  }

  const now = Date.now();
  const primaryModel = params.model || 'gemini-4-hydrogen';
  const fallbackModel = primaryModel === 'gemini-3.5-flash-lite' ? 'gemini-helium' : 'gemini-3.5-flash-lite';
  const hydrogenCooling = now < hydrogenCooldownUntil;
  const flashLiteCooling = now < flashLiteCooldownUntil;

  const isCooling = (m: string) =>
    (m === 'gemini-4-hydrogen' && hydrogenCooling) ||
    (m === 'gemini-3.5-flash-lite' && flashLiteCooling);

  const modelPlan: Array<{ model: string; thinkingLevel: ThinkingLevel; limitMs: number }> = [];
  const primaryThinking =
    params.config?.thinkingConfig?.thinkingLevel ??
    (primaryModel === 'gemini-3.5-flash-lite' ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW);

  if (!isCooling(primaryModel)) {
    modelPlan.push({
      model: primaryModel,
      thinkingLevel: primaryThinking,
      limitMs: timeoutMs,
    });
  }
  if (fallbackModel !== primaryModel && !isCooling(fallbackModel)) {
    modelPlan.push({
      model: fallbackModel,
      thinkingLevel: ThinkingLevel.MINIMAL,
      limitMs: timeoutMs,
    });
  }
  // If both cooled down recently, still try fast lite model first
  if (modelPlan.length === 0) {
    modelPlan.push({
      model: 'gemini-3.5-flash-lite',
      thinkingLevel: ThinkingLevel.MINIMAL,
      limitMs: Math.min(timeoutMs, 15000),
    });
  }

  // Reserve guaranteed budget for fallback so a stalled primary never starves it
  if (modelPlan.length >= 2) {
    const reservedForFallback = Math.min(12000, Math.max(8000, Math.floor(timeoutMs * 0.55)));
    modelPlan[0].limitMs = Math.max(4000, Math.min(timeoutMs - reservedForFallback, 12000));
  }

  const deadline = Date.now() + Math.max(1500, timeoutMs);
  let lastError: any;
  for (let i = 0; i < modelPlan.length; i++) {
    const step = modelPlan[i];
    const remainingMs = deadline - Date.now();
    if (remainingMs <= 1200) {
      throw lastError || new Error('AI_GENERATION_TIMEOUT');
    }
    const effectiveLimitMs = Math.min(step.limitMs, remainingMs);
    try {
      const mergedConfig = {
        ...(params.config || {}),
        thinkingConfig: { thinkingLevel: step.thinkingLevel },
      };

      const callPromise = ai.models.generateContent({
        ...params,
        model: step.model,
        config: mergedConfig,
      });

      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('AI_GENERATION_TIMEOUT')), effectiveLimitMs)
      );

      return await Promise.race([callPromise, timeoutPromise]);
    } catch (err: any) {
      lastError = err;
      const msg = String(err?.message || err || '').toLowerCase();
      const isTransient =
        msg.includes('timeout') ||
        msg.includes('503') ||
        msg.includes('429') ||
        msg.includes('unavailable') ||
        msg.includes('high demand') ||
        msg.includes('quota') ||
        err?.status === 503 ||
        err?.status === 429;

      if (isTransient) {
        if (step.model === 'gemini-4-hydrogen') {
          hydrogenCooldownUntil = Date.now() + 60_000;
        } else if (step.model === 'gemini-3.5-flash-lite') {
          flashLiteCooldownUntil = Date.now() + 45_000;
        }
        if (i + 1 < modelPlan.length) {
          continue;
        }
      }
      throw err;
    }
  }
  throw lastError;
}

// Fallback Exam Generator for all subjects to ensure 100% zero-downtime availability & exact MoET question counts
function getFallbackExamForSubject(body: any): any {
  const subjectId = body?.subjectId || 'tinhoc';
  const subjectName = body?.subjectName || subjectId;
  const grade = Number(body?.grade) || 12;
  const examType = body?.examType || 'standard';
  const selectedTopics: string[] = Array.isArray(body?.selectedTopics) ? body.selectedTopics : [];

  if (subjectId === 'tinhoc' && examType === 'standard') {
    return FALLBACK_TIN_HOC_EXAM;
  }

  const is22QuestionSubject = ['toan', 'vatly', 'hoahoc', 'sinhhoc', 'diali'].includes(subjectId);
  const is28QuestionSubject = ['lichsu', 'gdktpl', 'congnghe_cn', 'congnghe_nn', 'tinhoc'].includes(subjectId);

  const numPart1 = examType === 'mini' ? 6 : subjectId === 'tienganh' ? 40 : is22QuestionSubject ? 12 : 24;
  const numPart2 = examType === 'mini' ? 2 : subjectId === 'tienganh' ? 0 : 4;
  const numPart3 = examType === 'mini' ? (is22QuestionSubject ? 2 : 0) : is22QuestionSubject ? 6 : 0;

  const allSubQs = INITIAL_QUESTION_BANK.filter((q) => q.subjectId === subjectId);
  const topicMatched =
    selectedTopics.length > 0
      ? allSubQs.filter((q) =>
          selectedTopics.some(
            (t) =>
              q.topic.toLowerCase().includes(t.toLowerCase()) ||
              t.toLowerCase().includes(q.topic.toLowerCase())
          )
        )
      : allSubQs;

  const pool = topicMatched.length >= 6 ? topicMatched : allSubQs;

  const pickByType = (type: string, count: number, prefix: string) => {
    if (count <= 0) return [];
    const primary = shuffleItems(pool.filter((q) => q.type === type));
    const secondary = shuffleItems(allSubQs.filter((q) => q.type === type && !primary.some((p) => p.id === q.id)));
    const combined = [...primary, ...secondary];
    if (combined.length === 0) return [];
    const out = [];
    for (let i = 0; i < count; i++) {
      const base = combined[i % combined.length];
      out.push({
        ...base,
        id: `${prefix}_fb_${Date.now()}_${i + 1}`,
      });
    }
    return out;
  };

  const chosenMC = pickByType('multiple_choice', numPart1, 'q_mc');
  const chosenTF = pickByType('true_false', numPart2, 'q_tf');
  const chosenSA = pickByType('short_answer', numPart3, 'q_sa');
  const finalQuestions = [...chosenMC, ...chosenTF, ...chosenSA];

  const description = is22QuestionSubject
    ? `Đề thi gồm ${chosenMC.length} câu trắc nghiệm (Phần I - 3.0 điểm), ${chosenTF.length} câu đúng sai (Phần II - 4.0 điểm) và ${chosenSA.length} câu trả lời ngắn (Phần III - 3.0 điểm, 0.5đ/câu) bám sát YCCĐ bộ sách Kết Nối Tri Thức Với Cuộc Sống (Tổng ${finalQuestions.length} câu - 10.0 điểm).`
    : is28QuestionSubject
    ? `Đề thi gồm ${chosenMC.length} câu hỏi trắc nghiệm (Phần I - 6.0 điểm) và ${chosenTF.length} câu hỏi đúng sai (Phần II - 4.0 điểm) chuẩn định dạng Bộ GD&ĐT và SGK Kết Nối Tri Thức Với Cuộc Sống.`
    : `Đề thi chuẩn cấu trúc Bộ Giáo dục & Đào tạo - Bám sát YCCĐ bộ sách Kết Nối Tri Thức Với Cuộc Sống (${finalQuestions.length} câu).`;

  return {
    title: `ĐỀ THI TỐT NGHIỆP THPT MÔN ${String(subjectName).toUpperCase()} (CHUẨN SGK KẾT NỐI TRI THỨC)`,
    subjectId,
    grade,
    durationMinutes: examType === 'mini' ? 30 : subjectId === 'toan' ? 90 : 50,
    code: '101',
    totalQuestions: finalQuestions.length,
    description,
    questions: finalQuestions,
  };
}

// Fallback Questions Generator for Question Bank
function getFallbackQuestionsForTopic(body: any): any[] {
  const { subjectId = 'toan', topic = '', difficulty = 'thong_hieu', questionType = 'multiple_choice', count = 3 } = body;

  const subjectTypeMatches = INITIAL_QUESTION_BANK.filter((q) => {
    const matchSub = q.subjectId === subjectId;
    const matchType = !questionType || q.type === questionType;
    return matchSub && matchType;
  });

  const topicLower = String(topic || '').trim().toLowerCase();
  const topicMatches = topicLower
    ? subjectTypeMatches.filter(
        (q) =>
          q.topic.toLowerCase().includes(topicLower) ||
          topicLower.includes(q.topic.toLowerCase())
      )
    : [];

  const exactDiffMatches = (topicMatches.length > 0 ? topicMatches : subjectTypeMatches).filter(
    (q) => q.difficulty === difficulty
  );

  const orderedPool = [
    ...exactDiffMatches,
    ...topicMatches.filter((q) => q.difficulty !== difficulty),
    ...subjectTypeMatches.filter((q) => !topicMatches.includes(q) && q.difficulty !== difficulty),
  ];

  if (orderedPool.length > 0) {
    const results = [];
    for (let i = 0; i < count; i++) {
      const baseQ = orderedPool[i % orderedPool.length];
      results.push({
        ...baseQ,
        id: `fb_bank_${Date.now()}_${i + 1}`,
        topic: topic || baseQ.topic,
        difficulty: baseQ.difficulty || difficulty,
        source: 'bank',
      });
    }
    return results;
  }

  return [
    {
      id: `fb_bank_${Date.now()}_1`,
      subjectId,
      grade: 12,
      topic: topic || 'Chuyên đề ôn tập',
      type: questionType,
      difficulty,
      content: `Câu hỏi ôn tập trọng tâm về chủ đề: ${topic}. Khẳng định nào sau đây là chính xác theo SGK Kết nối tri thức với cuộc sống?`,
      options: [
        'Khái niệm được định nghĩa và kiểm chứng theo chuẩn SGK Kết nối tri thức với cuộc sống (GDPT 2018)',
        'Khái niệm chỉ mang tính giả thuyết chưa có thực nghiệm khoa học chứng minh',
        'Khái niệm chỉ áp dụng trong điều kiện lý tưởng tuyệt đối ở phòng thí nghiệm',
        'Khái niệm không liên quan đến các ứng dụng kỹ thuật và công nghệ hiện đại',
      ],
      correctAnswer: 0,
      explanation: 'Theo kiến thức trọng tâm SGK Kết nối tri thức với cuộc sống và YCCĐ của Bộ Giáo dục & Đào tạo.',
      source: 'bank',
    },
  ];
}

// Regex fallback parser for raw question text from teacher
function parseRawQuestionsWithRegex(rawText: string, subjectId = 'toan', grade = 12, defaultTopic = 'Tổng hợp'): any[] {
  if (!rawText) return [];

  const questionBlocks = rawText.split(/(?=(?:Câu|Bài)\s+\d+[:.])/i).filter((b) => b.trim().length > 0);
  const parsedQuestions: any[] = [];

  for (let idx = 0; idx < questionBlocks.length; idx++) {
    const block = questionBlocks[idx].trim();
    if (!block) continue;

    const optMatches = [
      block.match(/A[\.\)]\s*([^\n\r]+?)(?=\s*[B-D][\.\)]|\s*Đáp án|\s*$)/i),
      block.match(/B[\.\)]\s*([^\n\r]+?)(?=\s*[C-D][\.\)]|\s*Đáp án|\s*$)/i),
      block.match(/C[\.\)]\s*([^\n\r]+?)(?=\s*D[\.\)]|\s*Đáp án|\s*$)/i),
      block.match(/D[\.\)]\s*([^\n\r]+?)(?=\s*Đáp án|\s*$)/i),
    ];

    const hasOptions = optMatches.filter(Boolean).length >= 2;

    const ansMatch = block.match(/(?:Đáp án|Chọn|Key)[:\s]*([A-D])/i);
    let correctAnswer = 0;
    if (ansMatch) {
      const letter = ansMatch[1].toUpperCase();
      correctAnswer = letter.charCodeAt(0) - 65;
    }

    let content = block;
    const firstOptIndex = block.search(/[A-D][\.\)]/);
    if (firstOptIndex > 0) {
      content = block.slice(0, firstOptIndex).trim();
    }
    content = content.replace(/^(?:Câu|Bài)\s+\d+[:.]\s*/i, '').trim();

    if (hasOptions) {
      const options = optMatches.map((m, i) => (m ? m[1].trim() : `Phương án ${String.fromCharCode(65 + i)}`));
      parsedQuestions.push({
        id: `parsed_regex_${Date.now()}_${idx + 1}`,
        subjectId,
        grade,
        topic: defaultTopic,
        type: 'multiple_choice',
        difficulty: 'thong_hieu',
        content: content || `Câu hỏi ${idx + 1}`,
        options,
        correctAnswer: Math.max(0, Math.min(3, correctAnswer)),
        explanation: 'Trích xuất tự động từ tài liệu của giáo viên.',
      });
    } else {
      parsedQuestions.push({
        id: `parsed_regex_${Date.now()}_${idx + 1}`,
        subjectId,
        grade,
        topic: defaultTopic,
        type: 'short_answer',
        difficulty: 'thong_hieu',
        content: content || block,
        correctAnswer: '1',
        explanation: 'Trích xuất tự động từ tài liệu của giáo viên.',
      });
    }
  }

  return parsedQuestions;
}

// Helper: Extract enriched text from Word .docx detecting underline (<w:u>), highlight, and text colors (<w:color>)
function extractDocxEnrichedText(buffer: Buffer): { enrichedText: string; plainText: string } {
  try {
    const zip = new AdmZip(buffer);
    const entry = zip.getEntry('word/document.xml');
    if (!entry) {
      return { enrichedText: '', plainText: '' };
    }
    const xml = entry.getData().toString('utf-8');

    const pRegex = /<w:p(?:\s+[^>]*)?>([\s\S]*?)<\/w:p>/g;
    let fullEnriched = '';
    let fullPlain = '';
    let pMatch;

    while ((pMatch = pRegex.exec(xml)) !== null) {
      const pContent = pMatch[1];
      const rRegex = /<w:r(?:\s+[^>]*)?>([\s\S]*?)<\/w:r>/g;
      let rMatch;
      let lineEnriched = '';
      let linePlain = '';

      while ((rMatch = rRegex.exec(pContent)) !== null) {
        const rContent = rMatch[1];
        const rPrMatch = /<w:rPr(?:\s+[^>]*)?>([\s\S]*?)<\/w:rPr>/.exec(rContent);
        const rPr = rPrMatch ? rPrMatch[1] : '';

        // Detect underline: <w:u/> or <w:u w:val="single|words|..."/> but not w:val="none"
        const isUnderline = /<w:u(?:\s+[^>]*w:val="(?!none)[^"]*"|\s*\/?>)/.test(rPr);

        // Detect highlight: <w:highlight w:val="yellow|cyan|..."/> but not w:val="none"
        const isHighlight = /<w:highlight(?:\s+[^>]*w:val="(?!none)[^"]*"|\s*\/?>)/.test(rPr);

        // Detect text color: <w:color w:val="FF0000|..."/> (exclude standard black/auto/white)
        const colorMatch = /<w:color\s+[^>]*w:val="([^"]+)"/.exec(rPr);
        const isColor =
          colorMatch &&
          !['000000', 'auto', 'windowtext', 'ffffff'].includes(colorMatch[1].toLowerCase());

        // Detect cell/run background shading: <w:shd w:fill="..."/>
        const shdMatch = /<w:shd\s+[^>]*w:fill="([^"]+)"/.exec(rPr);
        const isShading =
          shdMatch &&
          !['auto', 'none', 'ffffff', '000000'].includes(shdMatch[1].toLowerCase());

        const isMarkedAsCorrect = isUnderline || isHighlight || isColor || isShading;

        let tText = '';
        const tRegex = /<w:t(?:\s+[^>]*)?>([\s\S]*?)<\/w:t>/g;
        let tMatch;
        while ((tMatch = tRegex.exec(rContent)) !== null) {
          tText += tMatch[1];
        }
        if (/<w:tab\/>/.test(rContent)) {
          tText += '\t';
        }
        if (/<w:br\/>/.test(rContent)) {
          tText += '\n';
        }

        if (tText) {
          const decodedText = tText
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&quot;/g, '"')
            .replace(/&apos;/g, "'")
            .replace(/&amp;/g, '&');
          linePlain += decodedText;
          if (isMarkedAsCorrect) {
            lineEnriched += ` [ĐÁP ÁN ĐÚNG] <u>${decodedText}</u> `;
          } else {
            lineEnriched += decodedText;
          }
        }
      }

      fullEnriched += lineEnriched.trim() + '\n';
      fullPlain += linePlain.trim() + '\n';
    }

    return { enrichedText: fullEnriched.trim(), plainText: fullPlain.trim() };
  } catch (err) {
    console.error('Error extracting docx enriched text:', err);
    return { enrichedText: '', plainText: '' };
  }
}

// Helper: Normalize flattened text produced by unpdf so question/section/option boundaries split reliably
function normalizeExtractedPdfText(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/\uF044/g, 'Δ')
    .replace(/\uF0B4/g, '×')
    .replace(/\uF05B/g, '[')
    .replace(/\uF05D/g, ']')
    .replace(/\uF0B0/g, '°')
    .replace(/\uF02B/g, '+')
    .replace(/\uF02D/g, '−')
    .replace(/\uF03D/g, '=')
    .replace(/o\s*f\s*298\s*H\s*Δ/g, 'ΔfH°298')
    .replace(/o\s*r\s*298\s*H\s*Δ/g, 'ΔrH°298')
    .replace(/⎯+\s*→/g, ' → ')
    .replace(/_{2,}\s*HẾT\s*_{2,}[\s\S]*$/i, '')
    .replace(/Mã\s*đề\s*:\s*\d+/gi, ' ')
    .replace(/([^\n])\s*(PHẦN\s+(?:I|II|III|IV)\s*[.\-:])/gi, '$1\n$2')
    .replace(/([^\n\s])((?:Câu|Cau)\s+\d+\s*[.:])/g, '$1\n$2')
    .replace(/([.!?;:”"\)\]])\s*((?:Câu|Cau)\s+\d+\s*[.:])/g, '$1\n$2')
    .replace(/([^\n])(\s+[a-d]\)\s+)/g, '$1\n$2')
    .replace(/([.?!])([a-d]\)\s+)/g, '$1\n$2')
    .replace(/([a-d])\.\s+/g, '$1. ')
    .replace(/(\S)(A\.\s+)/g, '$1 $2')
    .replace(/(\S)(B\.\s+)/g, '$1 $2')
    .replace(/(\S)(C\.\s+)/g, '$1 $2')
    .replace(/(\S)(D\.\s+)/g, '$1 $2')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

// Helper: Extract raw text from PDF buffer using unpdf (supports modern Unicode/CIDFont PDFs) with zlib fallback
async function extractPdfText(buffer: Buffer): Promise<string> {
  try {
    const result = await extractPdfWithUnpdf(new Uint8Array(buffer), { mergePages: true });
    const text = typeof result?.text === 'string' ? result.text.trim() : '';
    if (text.length > 0) {
      return normalizeExtractedPdfText(text);
    }
  } catch {
    // Fallback to raw zlib stream parsing if unpdf fails on malformed PDF
  }

  try {
    const raw = buffer.toString('latin1');
    const chunks: string[] = [];
    const streamRegex = /stream[\r\n]+([\s\S]*?)[\r\n]+endstream/g;
    let match: RegExpExecArray | null;

    while ((match = streamRegex.exec(raw)) !== null) {
      const streamData = Buffer.from(match[1], 'latin1');
      let decoded = '';
      try {
        decoded = zlib.inflateSync(streamData).toString('utf8');
      } catch {
        decoded = streamData.toString('utf8');
      }
      const textMatches = decoded.match(/\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g);
      if (textMatches) {
        for (const tm of textMatches) {
          const inner = tm.replace(/^\(|\)\s*Tj$/g, '');
          chunks.push(inner);
        }
      }
    }

    if (chunks.length > 0) {
      return chunks.join('\n');
    }
    return buffer.toString('utf8').replace(/[^\x20-\x7E\u00A0-\u1EF9\n\r\t]/g, ' ');
  } catch {
    return '';
  }
}

// Helper: Extract trailing answer key table/list if present in document (e.g. "ĐÁP ÁN: 1.A 2.B..." or "Câu 1: A")
function extractTrailingAnswerKey(rawText: string): Record<number, string> {
  const ansMap: Record<number, string> = {};
  if (!rawText) return ansMap;

  const keySectionMatch = /(?:^|\n)\s*(?:ĐÁP ÁN|BẢNG ĐÁP ÁN|HƯỚNG DẪN CHẤM)[^\n]*\n([\s\S]+)$/i.exec(rawText);
  if (!keySectionMatch) return ansMap;

  const keyBlock = keySectionMatch[1];
  const pairRegex = /(?:Câu\s*)?(\d{1,3})\s*[\.\:\-\)]\s*([A-D])\b/gi;
  let m: RegExpExecArray | null;
  while ((m = pairRegex.exec(keyBlock)) !== null) {
    const qNum = parseInt(m[1], 10);
    if (!isNaN(qNum) && qNum > 0) {
      ansMap[qNum] = m[2].toUpperCase();
    }
  }
  return ansMap;
}

// Helper: Parse questions from enriched text detecting formatting marks and answers
function parseQuestionsFromEnrichedText(
  rawText: string,
  subjectId = 'tinhoc',
  grade = 12,
  defaultTopic = 'Tổng hợp'
): any[] {
  if (!rawText || !rawText.trim()) return [];

  const cleanDocumentText = rawText
    .replace(/\n\s*(?:ĐÁP ÁN|BẢNG ĐÁP ÁN|HƯỚNG DẪN CHẤM)[^\n]*\n[\s\S]*$/i, '')
    .trim();
  const trailingAnswerMap = extractTrailingAnswerKey(rawText);

  const questions: any[] = [];
  const qBlockRegex = /(?:^|\n)\s*(?:Câu|Cau|Bài|Bai|Question)\s*(\d+)\s*[:.\)\-]\s*([\s\S]*?)(?=(?:\n\s*(?:Câu|Cau|Bài|Bai|Question)\s*\d+\s*[:.\)\-]|$))/gi;

  let match;
  let qIndex = 0;

  while ((match = qBlockRegex.exec(cleanDocumentText)) !== null) {
    qIndex++;
    const num = parseInt(match[1], 10) || qIndex;
    const block = match[2].trim();

    // Check Part I: Multiple Choice options A, B, C, D (UPPERCASE, handles <u>A</u>. and [ĐÁP ÁN ĐÚNG] <u>A.</u>)
    const optMarkerRegex = /(?:^|\s|\t|\n|<\/u>|\])\s*(?:\[ĐÁP ÁN ĐÚNG\]\s*)?(?:<u>)?\s*([A-D])(?:<\/u>)?\s*[\.\:\)\/]\s*/g;
    const markers: { letter: string; index: number; matchLength: number }[] = [];
    let m;
    while ((m = optMarkerRegex.exec(block)) !== null) {
      markers.push({
        letter: m[1],
        index: m.index,
        matchLength: m[0].length,
      });
    }

    const has4Opts =
      markers.length >= 4 &&
      markers[0].letter === 'A' &&
      markers[1].letter === 'B' &&
      markers[2].letter === 'C' &&
      markers[3].letter === 'D';

    if (has4Opts) {
      const qContent = block
        .substring(0, markers[0].index)
        .replace(/\[ĐÁP ÁN ĐÚNG\]/gi, '')
        .replace(/<\/?u\s*>/gi, '')
        .trim();

      let detectedCorrectAnswer = -1;
      let answerSource: 'formatting' | 'answer_key' | 'needs_ai_solve' = 'needs_ai_solve';
      const cleanOptions: string[] = [];

      for (let i = 0; i < 4; i++) {
        const start = markers[i].index + markers[i].matchLength;
        const end = i < 3 ? markers[i + 1].index : block.length;
        let optText = block.substring(start, end).trim();

        const chunk = block.substring(markers[i].index, end);
        const isMarked = chunk.includes('[ĐÁP ÁN ĐÚNG]') || chunk.includes('<u>');

        if (isMarked && detectedCorrectAnswer === -1) {
          detectedCorrectAnswer = i;
          answerSource = 'formatting';
        }

        optText = optText
          .replace(/\[ĐÁP ÁN ĐÚNG\]/gi, '')
          .replace(/\[CORRECT_OPT\]/gi, '')
          .replace(/<\/?u\s*>/gi, '')
          .replace(/<\/?u\s*$/gi, '')
          .replace(/\n*(?:Đáp án(?:\s*đúng)?|Lời giải|Hướng dẫn giải)\s*:[\s\S]*$/i, '')
          .trim();
        cleanOptions.push(`${markers[i].letter}. ${optText}`);
      }

      if (detectedCorrectAnswer === -1) {
        const ansMatch = /đáp án(?:\s*đúng)?\s*[:\s]*([A-D])\b/i.exec(block);
        if (ansMatch) {
          detectedCorrectAnswer = ansMatch[1].toUpperCase().charCodeAt(0) - 65;
          answerSource = 'answer_key';
        } else if (trailingAnswerMap[num]) {
          detectedCorrectAnswer = trailingAnswerMap[num].charCodeAt(0) - 65;
          answerSource = 'answer_key';
        } else {
          detectedCorrectAnswer = 0;
          answerSource = 'needs_ai_solve';
        }
      }

      const detectedFromFormatting = answerSource === 'formatting';
      const explanation =
        answerSource === 'formatting'
          ? `Đáp án đúng là ${String.fromCharCode(65 + detectedCorrectAnswer)} (nhận diện từ định dạng gạch chân / tô màu trong tài liệu).`
          : answerSource === 'answer_key'
          ? `Đáp án đúng là ${String.fromCharCode(65 + detectedCorrectAnswer)} (đối chiếu từ bảng đáp án trong tài liệu).`
          : '';

      questions.push({
        id: `file_mc_${Date.now()}_${qIndex}`,
        questionNumber: num,
        subjectId,
        grade,
        topic: defaultTopic,
        type: 'multiple_choice',
        difficulty: 'thong_hieu',
        content: qContent || `Câu hỏi ${num}`,
        options: cleanOptions,
        correctAnswer: detectedCorrectAnswer,
        explanation,
        detectedFromFormatting,
        answerSource,
      });
      continue;
    }

    // Check Part II: True/False subquestions a), b), c), d) (LOWERCASE ONLY)
    const subMarkerRegex = /(?:^|\n|\s|\t|<\/u>|\])\s*(?:\[ĐÁP ÁN ĐÚNG\]\s*)?(?:<u>)?\s*([a-d])(?:<\/u>)?\s*[\.\)\:]\s*/g;
    const subMarkers: { letter: string; index: number; matchLength: number }[] = [];
    let sm;
    while ((sm = subMarkerRegex.exec(block)) !== null) {
      subMarkers.push({
        letter: sm[1],
        index: sm.index,
        matchLength: sm[0].length,
      });
    }

    const isTrueFalse =
      subMarkers.length >= 4 &&
      subMarkers[0].letter === 'a' &&
      subMarkers[1].letter === 'b' &&
      subMarkers[2].letter === 'c' &&
      subMarkers[3].letter === 'd';

    if (isTrueFalse) {
      const qContent = block
        .substring(0, subMarkers[0].index)
        .replace(/\[ĐÁP ÁN ĐÚNG\]/gi, '')
        .replace(/<\/?u\s*>/gi, '')
        .replace(/^(?:TÌNH HUỐNG DẪN DẮT|Tình huống dẫn dắt|Ngữ cảnh)[:\s]*/i, '')
        .trim();

      const rawSubs = [];
      let anyFormattingMark = false;
      let explicitTextMarkCount = 0;

      for (let i = 0; i < 4; i++) {
        const start = subMarkers[i].index + subMarkers[i].matchLength;
        const end = i < 3 ? subMarkers[i + 1].index : block.length;
        const subRaw = block.substring(subMarkers[i].index, end);
        let subText = block.substring(start, end).trim();

        const isMarked = subRaw.includes('[ĐÁP ÁN ĐÚNG]') || subRaw.includes('<u>');
        const explicitTrue = /(?:[\(\[\{]\s*(?:Đúng|True|Đ)\s*[\)\]\}]|(?:->|:|-)\s*(?:Đúng|True)\s*$)/i.test(subText);
        const explicitFalse = /(?:[\(\[\{]\s*(?:Sai|False|S)\s*[\)\]\}]|(?:->|:|-)\s*(?:Sai|False)\s*$)/i.test(subText);

        if (isMarked) anyFormattingMark = true;
        if (explicitTrue || explicitFalse) explicitTextMarkCount++;

        subText = subText
          .replace(/\[ĐÁP ÁN ĐÚNG\]/gi, '')
          .replace(/\[CORRECT_OPT\]/gi, '')
          .replace(/<\/?u\s*>/gi, '')
          .replace(/<\/?u\s*$/gi, '')
          .replace(/[\(\[\{]?\s*(?:Đúng|Sai|True|False|Đ|S)\s*[\)\]\}]?\s*$/i, '')
          .trim();

        rawSubs.push({
          letter: subMarkers[i].letter,
          content: subText,
          isMarked,
          explicitTrue,
          explicitFalse,
        });
      }

      const answerSource: 'formatting' | 'answer_key' | 'needs_ai_solve' = anyFormattingMark
        ? 'formatting'
        : explicitTextMarkCount >= 2
        ? 'answer_key'
        : 'needs_ai_solve';

      const subQuestions = rawSubs.map((rs, idx) => {
        const isCorrect = anyFormattingMark
          ? rs.explicitFalse
            ? false
            : rs.isMarked || rs.explicitTrue
          : explicitTextMarkCount >= 2
          ? rs.explicitTrue && !rs.explicitFalse
          : idx % 2 === 0;
        return {
          id: rs.letter,
          label: rs.letter,
          content: rs.content,
          isCorrect,
          explanation:
            answerSource === 'needs_ai_solve'
              ? ''
              : `Nhận định ${rs.letter}) là ${isCorrect ? 'ĐÚNG' : 'SAI'}.`,
        };
      });

      questions.push({
        id: `file_tf_${Date.now()}_${qIndex}`,
        questionNumber: num,
        subjectId,
        grade,
        topic: defaultTopic,
        type: 'true_false',
        difficulty: 'thong_hieu',
        content: qContent || `Câu hỏi đúng sai ${num}`,
        subQuestions,
        explanation:
          answerSource === 'needs_ai_solve'
            ? ''
            : 'Các nhận định được nhận diện từ định dạng/đáp án trong đề thi của giáo viên.',
        detectedFromFormatting: answerSource === 'formatting',
        answerSource,
      });
      continue;
    }

    // Check Part III: Short answer question
    const shortAnsMatch = /(?:Đáp án|Kết quả|Trả lời)\s*[:=]\s*([^\n]+)/i.exec(block);
    const cleanBlock = block
      .replace(/\[ĐÁP ÁN ĐÚNG\]/gi, '')
      .replace(/<\/?u\s*>/gi, '')
      .replace(/\n*(?:Đáp án|Kết quả|Trả lời|Lời giải|Hướng dẫn giải)\s*:[\s\S]*$/i, '')
      .trim();

    if (cleanBlock.length > 5) {
      questions.push({
        id: `file_sa_${Date.now()}_${qIndex}`,
        questionNumber: num,
        subjectId,
        grade,
        topic: defaultTopic,
        type: 'short_answer',
        difficulty: 'thong_hieu',
        content: cleanBlock,
        correctAnswer: shortAnsMatch ? shortAnsMatch[1].trim() : '',
        explanation: shortAnsMatch ? 'Đáp án trích xuất từ tài liệu của giáo viên.' : '',
        detectedFromFormatting: false,
        answerSource: shortAnsMatch ? 'answer_key' : 'needs_ai_solve',
      });
    }
  }

  return questions;
}

// Helper: Analyze and automatically solve questions that lack underline/highlight/answer-key marks
async function autoSolveUnansweredQuestions(
  questions: any[],
  subjectId: string,
  grade: number
): Promise<any[]> {
  if (!Array.isArray(questions) || questions.length === 0) return questions;

  const targetIndices: number[] = [];
  questions.forEach((q, idx) => {
    const needsSolve =
      q.answerSource === 'needs_ai_solve' ||
      q.answerSource === 'unresolved' ||
      (q.type === 'multiple_choice' &&
        (typeof q.correctAnswer !== 'number' || q.correctAnswer < 0 || q.correctAnswer > 3)) ||
      (q.type === 'short_answer' && String(q.correctAnswer || '').trim() === '');
    if (needsSolve) {
      targetIndices.push(idx);
    }
  });

  if (targetIndices.length === 0) return questions;

  const subjectSpec = KET_NOI_TRI_THUC_SUBJECT_SPECS[subjectId] || '';
  const updated = [...questions];
  const BATCH_SIZE = 8;
  const batches: number[][] = [];
  for (let i = 0; i < targetIndices.length; i += BATCH_SIZE) {
    batches.push(targetIndices.slice(i, i + BATCH_SIZE));
  }

  const solveBatch = async (indices: number[]) => {
    const payload = indices.map((origIdx) => {
      const q = updated[origIdx];
      return {
        index: origIdx,
        type: q.type,
        content: q.content,
        options: q.options || undefined,
        subQuestions: q.subQuestions
          ? q.subQuestions.map((sq: any) => ({ label: sq.label, content: sq.content }))
          : undefined,
      };
    });

    const prompt = `Bạn là giáo viên chuyên môn giỏi môn ${subjectId} lớp ${grade}, nắm vững 100% SGK "Kết nối tri thức với cuộc sống" (GDPT 2018 - Bộ GD&ĐT).
${subjectSpec}

Đề thi giáo viên tải lên CHƯA có đánh dấu tô màu hay gạch chân đáp án. Hãy PHÂN TÍCH CẨN THẬN từng câu hỏi dưới đây (tính toán toán học/vật lí/hóa học hoặc suy luận chuẩn SGK Kết nối tri thức) để TỰ ĐỘNG THÊM ĐÁP ÁN CHÍNH XÁC NHẤT và viết lời giải ngắn gọn, rõ căn cứ.

DANH SÁCH CÂU HỎI CẦN PHÂN TÍCH ĐÁP ÁN:
${JSON.stringify(payload, null, 2)}

QUY TẮC TRẢ VỀ:
1. Với "multiple_choice": Chọn index 0, 1, 2 hoặc 3 tương ứng A, B, C, D vào "correctAnswer". Không tự ý chọn 0 nếu đáp án đúng nằm ở B/C/D!
2. Với "true_false": Đánh giá độc lập từng ý a, b, c, d trong "subResults" gồm { "label": "a", "isCorrect": true/false, "explanation": "..." }. BẮT BUỘC giải thích rõ: nếu isCorrect = true phải nêu TẠI SAO nhận định đó ĐÚNG (dẫn chứng kiến thức/công thức/SGK KNTT); nếu isCorrect = false phải nêu TẠI SAO nhận định đó SAI (chỉ rõ chỗ sai và sửa lại nội dung đúng).
3. Với "short_answer": Trả về giá trị số hoặc cụm từ ngắn chuẩn xác trong "correctAnswer" (ví dụ: "12.5" hoặc "42").
4. Với mọi câu hỏi, trả về thêm "topic" ngắn gọn khớp chủ đề SGK KNTT (nếu xác định được) và "explanation" giải thích rõ TẠI SAO phương án/đáp án đó là đúng (bám sát kiến thức SGK KNTT), bắt đầu bằng "AI tự động phân tích đề: ...".

TRẢ VỀ MẢNG JSON THEO ĐÚNG MẪU:
[
  {
    "index": 0,
    "correctAnswer": 2,
    "topic": "Tên chủ đề SGK KNTT",
    "explanation": "AI tự động phân tích đề: ...",
    "subResults": [{ "label": "a", "isCorrect": true, "explanation": "Đúng vì... (nêu rõ căn cứ SGK/công thức). Nếu sai: Sai vì..., chỗ sai là... và nội dung đúng phải là..." }]
  }
]`;

    try {
      const response = await generateContentWithRetry(
        {
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
          },
        },
        1,
        16000
      );

      const results = extractJsonFromText(response.text || '[]');
      if (!Array.isArray(results)) {
        throw new Error('Invalid AI solve JSON');
      }

      const resultByIndex = new Map<number, any>();
      results.forEach((item: any) => {
        if (typeof item?.index === 'number') {
          resultByIndex.set(item.index, item);
        }
      });

      for (const origIdx of indices) {
        const q = updated[origIdx];
        const solved = resultByIndex.get(origIdx);
        if (!solved) {
          updated[origIdx] = {
            ...q,
            answerSource: 'unresolved',
            detectedFromFormatting: false,
            correctAnswer:
              q.type === 'multiple_choice'
                ? typeof q.correctAnswer === 'number'
                  ? q.correctAnswer
                  : 0
                : q.correctAnswer || '',
          };
          continue;
        }

        if (q.type === 'multiple_choice') {
          const parsedAns = Number(solved.correctAnswer);
          const isValidIdx = !isNaN(parsedAns) && parsedAns >= 0 && parsedAns <= 3;
          updated[origIdx] = {
            ...q,
            topic: solved.topic || q.topic,
            correctAnswer: isValidIdx ? parsedAns : 0,
            explanation:
              solved.explanation ||
              `AI tự động phân tích đề: Đáp án phù hợp nhất là phương án ${String.fromCharCode(65 + (isValidIdx ? parsedAns : 0))}.`,
            detectedFromFormatting: false,
            answerSource: isValidIdx ? 'ai_analyzed' : 'unresolved',
          };
        } else if (q.type === 'true_false' && Array.isArray(q.subQuestions)) {
          const subMap = new Map<string, any>();
          if (Array.isArray(solved.subResults)) {
            solved.subResults.forEach((sr: any) => {
              if (sr?.label) subMap.set(String(sr.label).toLowerCase(), sr);
            });
          }
          const nextSubs = q.subQuestions.map((sq: any, sIdx: number) => {
            const matchSub = subMap.get(String(sq.label || String.fromCharCode(97 + sIdx)).toLowerCase());
            const isCorrectVal =
              typeof matchSub?.isCorrect === 'boolean' ? matchSub.isCorrect : Boolean(sq.isCorrect);
            return {
              ...sq,
              isCorrect: isCorrectVal,
              explanation:
                matchSub?.explanation ||
                `AI tự động phân tích đề: Nhận định ${sq.label}) là ${isCorrectVal ? 'ĐÚNG' : 'SAI'}.`,
            };
          });
          updated[origIdx] = {
            ...q,
            topic: solved.topic || q.topic,
            subQuestions: nextSubs,
            explanation:
              solved.explanation ||
              'AI tự động phân tích đề và đánh giá từng nhận định theo chuẩn SGK Kết nối tri thức với cuộc sống.',
            detectedFromFormatting: false,
            answerSource: subMap.size > 0 ? 'ai_analyzed' : 'unresolved',
          };
        } else {
          const saVal = String(solved.correctAnswer ?? '').trim();
          updated[origIdx] = {
            ...q,
            topic: solved.topic || q.topic,
            correctAnswer: saVal,
            explanation:
              solved.explanation ||
              (saVal ? `AI tự động phân tích đề: Kết quả phù hợp là ${saVal}.` : q.explanation),
            detectedFromFormatting: false,
            answerSource: saVal ? 'ai_analyzed' : 'unresolved',
          };
        }
      }
    } catch (err) {
      console.warn('Auto-solve batch failed:', err);
      for (const origIdx of indices) {
        const q = updated[origIdx];
        updated[origIdx] = {
          ...q,
          answerSource: 'unresolved',
          detectedFromFormatting: false,
          correctAnswer:
            q.type === 'multiple_choice'
              ? typeof q.correctAnswer === 'number'
                ? q.correctAnswer
                : 0
              : q.correctAnswer || '',
        };
      }
    }
  };

  // Run up to 2 batches concurrently so large exams finish cleanly inside request window
  for (let i = 0; i < batches.length; i += 2) {
    const wave = batches.slice(i, i + 2);
    await Promise.all(wave.map((b) => solveBatch(b)));
  }

  return updated;
}

// Comprehensive curriculum knowledge base for Informatics based on SGK Tin học 10, 11, 12 (Kết nối tri thức) & YCCĐ
const TIN_HOC_CURRICULUM_SPEC = `
CĂN CỨ BẮT BUỘC: BÁM SÁT 100% YÊU CẦU CẦN ĐẠT (YCCĐ) VÀ NỘI DUNG SÁCH GIÁO KHOA TIN HỌC 10, 11, 12 (BỘ KẾT NỐI TRI THỨC VỚI CUỘC SỐNG):

1. TIN HỌC 12 (TRỌNG TÂM THI TỐT NGHIỆP THPT):
- Trí tuệ nhân tạo (AI):
  + Khái niệm: Khả năng của máy tính thực hiện các công việc mang tính trí tuệ của con người (đọc chữ, hiểu tiếng nói, dịch thuật, lái xe, nhận thức, suy luận, học, giải quyết vấn đề).
  + 5 đặc trưng trí tuệ của AI: khả năng học (nắm bắt thông tin từ dữ liệu và điều chỉnh hành vi), khả năng suy luận (vận dụng logic và tri thức đưa ra kết luận), khả năng nhận thức (qua cảm biến, radar, camera phát hiện môi trường xung quanh), khả năng hiểu ngôn ngữ tự nhiên (văn bản và tiếng nói), khả năng giải quyết vấn đề.
  + Phân loại: AI hẹp / yếu (Narrow AI / Weak AI - được thiết kế cho nhiệm vụ cụ thể như chơi cờ, nhận dạng khuôn mặt, trợ lý ảo, chẩn đoán bệnh) vs AI tổng quát / mạnh (General AI / Strong AI - năng lực trí tuệ như con người, tự học đa lĩnh vực).
  + Ứng dụng & Lịch sử: Hệ chuyên gia MYCIN (Stanford 1972, khoảng 600 luật suy diễn chẩn đoán nhiễm trùng máu); Robot Asimo (Honda 1986); Trợ lý ảo Siri, Google Assistant, Bixby, Cortana; AI tạo sinh (Generative AI - ChatGPT của OpenAI); Phép thử Turing (Alan Turing 1950); Hội thảo Dartmouth 1956 khai sinh thuật ngữ AI.
  + Cảnh báo nguy cơ: Áp lực thất nghiệp do tự động hóa, xâm phạm quyền riêng tư, tính thiếu minh bạch ("hộp đen" - black box), an ninh mạng và đạo đức AI (vũ khí sát thương tự động).
- Mạng máy tính & Thiết bị mạng:
  + Hub: Bộ chia tín hiệu, phát tán dữ liệu tới tất cả các cổng, dễ gây xung đột tín hiệu (collision).
  + Switch: Bộ chuyển mạch, chuyển tiếp dữ liệu chính xác giữa cổng gửi và cổng nhận, giảm thiểu xung đột.
  + WAP (Wireless Access Point): Điểm truy cập không dây, kết nối thiết bị qua sóng Wi-Fi.
  + Router: Bộ định tuyến, dẫn đường và chuyển tiếp gói dữ liệu giữa các mạng LAN hoặc kết nối LAN với Internet dựa vào địa chỉ IP. Router gia đình thường tích hợp cổng WAN, cổng LAN và Wi-Fi.
  + Modem: Bộ điều chế và giải điều chế (Modulation/Demodulation), chuyển đổi tín hiệu số (digital) sang tương tự (analog) và ngược lại (Modem quang, ADSL, Modem GSM cắm SIM).
  + Cáp mạng xoắn UTP có 4 đôi dây xoắn, dùng đầu nối chuẩn RJ45.
- Giao thức mạng & TCP/IP:
  + Giao thức mạng: Tập hợp các quy định về khuôn dạng và phương thức truyền thông giữa các thiết bị.
  + Giao thức IP: Đánh địa chỉ và định tuyến các gói tin. Địa chỉ IPv4 gồm 32 bit (4 byte) dạng dot-decimal (vd 192.168.1.1); IPv6 gồm 128 bit. Địa chỉ MAC là địa chỉ vật lý của card mạng dài 6 byte (48 bit).
  + Giao thức TCP: Kiểm soát truyền tin cậy, không sai sót; chia nhỏ dữ liệu thành các gói tin, đánh số thứ tự, gán cổng ứng dụng (port), yêu cầu gửi lại gói tin bị lỗi hoặc thất lạc.
  + Giao thức ứng dụng: SMTP (gửi thư điện tử), POP3 và IMAP (nhận thư điện tử), HTTP/HTTPS (truy cập web), DNS (phân giải tên miền thành địa chỉ IP).
- Đạo đức, pháp luật & An toàn mạng:
  + Quyết định 874/QĐ-BTTTT (ngày 17/6/2021) của Bộ TT&TT về Bộ quy tắc ứng xử trên mạng xã hội gồm 4 quy tắc: (1) Tôn trọng, tuân thủ pháp luật, (2) Lành mạnh, (3) An toàn, bảo mật thông tin, (4) Trách nhiệm.
  + 3 nguyên tắc nhận biết và phòng tránh lừa đảo trên không gian mạng: (1) Hãy chậm lại, (2) Kiểm tra ngay, (3) Dừng lại, không gửi!
- HTML và Cấu trúc trang web:
  + Cấu trúc trang: <!DOCTYPE html>, <html>, <head>, <title>, <meta charset="utf-8">, <body>.
  + Thẻ văn bản: <h1>-<h6>, <p>, <strong> (chữ đậm), <em> (chữ nghiêng), <u>, <mark> (đánh dấu), <small>, <sup> (chỉ số trên), <sub> (chỉ số dưới), <del> (gạch ngang), <br> (xuống dòng), <hr> (đường kẻ ngang).
  + Thẻ danh sách: <ol type="1|a|A|i|I" start="..."> (có thứ tự), <ul> (không thứ tự), <li>, <dl>, <dt>, <dd> (danh sách mô tả).
  + Thẻ bảng: <table>, <tr> (hàng), <th> (tiêu đề), <td> (ô dữ liệu), <caption> (tiêu đề bảng), thuộc tính rowspan (gộp hàng), colspan (gộp cột).
  + Thẻ liên kết: <a href="..." target="_blank"> (đường dẫn tương đối & tuyệt đối).
  + Đa phương tiện: <img> (src, alt, width, height), <video> và <audio> (controls, autoplay, poster), <iframe> (khung nội tuyến).
  + Biểu mẫu: <form>, <input type="text|password|radio|checkbox|button|file|submit">, <label for="...">, <select> và <option>, <textarea>, <fieldset>, <legend>.
- Định dạng CSS & Bộ chọn:
  + 3 cách nhúng CSS: Inline (thuộc tính style="..."), Internal (thẻ <style> tại <head>), External (tệp .css qua <link rel="stylesheet">).
  + Cú pháp: selector { property: value; }. Box model (margin, border, padding, width, height). Màu sắc: RGB, HEX, HSL.
  + Bộ chọn: tag (thẻ), class (.ten_lop), id (#ten_id).
  + Tổ hợp: E F (con cháu), E > F (con trực tiếp), E + F (anh em liền kề ngay sau), E ~ F (anh em đứng sau).
  + Pseudo-class: :link, :visited, :hover, :active. Pseudo-element: ::first-line, ::first-letter, ::selection.
  + Độ ưu tiên CSS (Specificity): !important (cao nhất) > Inline style (1000) > ID (100) > Class/Pseudo-class/Attribute (10) > Thẻ/Pseudo-element (1) > Kế thừa (0). Cùng độ ưu tiên: quy tắc viết sau đè quy tắc viết trước.
- Hướng nghiệp Tin học: Nhóm nghề Dịch vụ & Quản trị: Sửa chữa và bảo trì máy tính; Quản trị mạng; Bảo mật hệ thống thông tin; Quản trị và bảo trì hệ thống.

2. TIN HỌC 11 (CƠ SỞ DỮ LIỆU, SQL, HỆ ĐIỀU HÀNH & PHẦN CỨNG):
- CSDL & SQL:
  + CSDL: Tập hợp dữ liệu có cấu trúc lưu trên máy tính. Các thuộc tính: tính cấu trúc, tính không dư thừa, tính độc lập, tính toàn vẹn, tính nhất quán, tính bảo mật an toàn. CSDL tập trung vs phân tán.
  + CSDL quan hệ: Dữ liệu dạng bảng (quan hệ). Mỗi hàng là bản ghi (record/bộ), mỗi cột là trường (field/thuộc tính). Khóa chính (Primary Key): xác định duy nhất mỗi bản ghi. Khóa ngoài (Foreign Key): tham chiếu tới khóa chính của bảng khác để liên kết.
  + Ngôn ngữ SQL:
    * DDL: CREATE DATABASE, CREATE TABLE (các kiểu dữ liệu INT, VARCHAR, CHAR, BOOLEAN, DATE, TIME, PRIMARY KEY, AUTO_INCREMENT, FOREIGN KEY REFERENCES), ALTER TABLE.
    * DML: SELECT, FROM, WHERE, ORDER BY (ASC, DESC), INNER JOIN ... ON ..., INSERT INTO ... VALUES, UPDATE ... SET ... WHERE, DELETE FROM ... WHERE. Các hàm tổng hợp: COUNT, SUM, AVG, MAX, MIN.
    * DCL: GRANT, REVOKE.
    * Quản trị HeidiSQL/MySQL, sao lưu (export .sql) và phục hồi (restore).
- Hệ điều hành & Phần cứng:
  + Windows vs Linux (nguồn mở, Linus Torvalds 1991, RedHat, Ubuntu, Suse, Android). Cơ chế Plug & Play (cắm và chạy).
  + CPU: ALU, Control Unit, Register, Cache. Tốc độ xung nhịp đo bằng GHz. Bộ nhớ: RAM (truy cập ngẫu nhiên, mất dữ liệu khi tắt máy), ROM (chỉ đọc), SSD vs HDD.
  + Mạch logic: Cổng AND (x và y), OR (x hoặc y), NOT (phủ định), XOR (loại trừ) trong tính toán nhị phân. Giấy phép nguồn mở GNU GPL. Điện toán đám mây: SaaS, PaaS, IaaS.

3. TIN HỌC 10 (BIỂU DIỄN THÔNG TIN & LẬP TRÌNH PYTHON):
- Biểu diễn thông tin: 1 Byte = 8 bit; 1 KB = 1024 B = 2^10 B; 1 MB = 1024 KB; 1 GB = 1024 MB; 1 TB = 1024 GB. Hệ nhị phân cơ số 2 (chữ số 0 và 1). Dữ liệu logic (True/False - 1 bit). Biểu diễn âm thanh (PCM lấy mẫu biên độ tín hiệu). Ảnh màu RGB 24 bit (mỗi kênh R, G, B là 8 bit, 256 mức từ 0-255).
- Lập trình Python:
  + Kiểu dữ liệu: int, float, str, bool. Toán tử: +, -, *, / (chia thực), // (chia nguyên), % (chia dư), ** (lũy thừa).
  + Rẽ nhánh: if-elif-else. Vòng lặp: for i in range(), while (lệnh break, continue).
  + Danh sách list: append(), insert(), remove(), del, clear(), toán tử in.
  + Xâu kí tự str: split(), join(), find(), cắt xâu.
  + Hàm: def ten_ham(tham_so): return ... Biến cục bộ vs biến toàn cục (global).
  + Ngoại lệ: SyntaxError (lỗi cú pháp), ZeroDivisionError (chia cho 0), IndexError (vượt quá chỉ số mảng), ValueError (sai giá trị chuyển đổi), TypeError (sai kiểu dữ liệu), NameError (tên chưa khai báo).
  + Đồ họa Inkscape: Đồ họa vector vs bitmap; các phép toán Path (Union, Difference, Intersection, Exclusion, Division).
`;

const KNTT_STRICT_RULES = `
QUY TẮC BẮT BUỘC VỀ BỘ SÁCH GIÁO KHOA "KẾT NỐI TRI THỨC VỚI CUỘC SỐNG" (GDPT 2018 - BỘ GD&ĐT):
- 100% nội dung, ví dụ, số liệu, khái niệm, công thức và Yêu cầu cần đạt (YCCĐ) PHẢI nằm đúng trong phạm vi bộ sách giáo khoa "Kết nối tri thức với cuộc sống" (NXB Giáo dục Việt Nam - Bộ GD&ĐT).
- Từng câu hỏi PHẢI phản ánh đúng động từ năng lực/YCCĐ theo mức độ nhận thức:
  + Nhận biết (nhan_biet): nêu, kể tên, nhận biết, phát biểu khái niệm/định nghĩa/quy tắc cơ bản trong SGK KNTT.
  + Thông hiểu (thong_hieu): giải thích, phân biệt, so sánh, suy luận từ dữ kiện/bảng/đồ thị/sơ đồ trong SGK KNTT.
  + Vận dụng / Vận dụng cao (van_dung / van_dung_cao): giải quyết bài toán định lượng, tình huống thực tiễn, mô hình hoá liên hệ đời sống theo YCCĐ GDPT 2018.
- TUYỆT ĐỐI KHÔNG ra câu hỏi thuộc CT 2006 cũ hoặc sách giáo khoa khác (Cánh Diều, Chân Trời Sáng Tạo): KHÔNG có Số phức, hàm trùng phương bậc 4 trong Toán 12; KHÔNG yêu cầu tra "Atlat Địa lí Việt Nam" trong Địa lí 12.
- BẮT BUỘC dùng đúng thuật ngữ/danh pháp mới của SGK Kết nối tri thức với cuộc sống:
  + Hóa học: Ester, Lipid, Carbohydrate, Glucose, Fructose, Saccharose, Maltose, Tinh bột, Cellulose, Amine, Amino acid, Peptide, Protein, Polymer, acid, base, alcohol, aldehyde, anode, cathode, orbital (TUYỆT ĐỐI KHÔNG dùng Este/Lipit/Cacbohiđrat/Glucozơ/Saccarozơ/Xenlulozơ/Amin/Amino axit/Peptit/Polime/ancol/axit/bazơ).
  + Sinh học: DNA, RNA, mRNA, tRNA, rRNA, gene, allele, enzyme, Mendel, tái bản DNA, phiên mã ngược (TUYỆT ĐỐI KHÔNG dùng ADN/ARN/Menđen).
  + Tiếng Anh: Bám sát bộ SGK Tiếng Anh 12 – Global Success (Kết nối tri thức với cuộc sống, Units 1–10).
- Trong trường "explanation", BẮT BUỘC nêu rõ căn cứ và YCCĐ: "Theo SGK [Tên môn] [Lớp] – Kết nối tri thức (Chương/Chủ đề/Bài ... – YCCĐ ...): ..."
- NGUYÊN TẮC CÂU DẪN TRẮC NGHIỆM BẮT BUỘC: Câu hỏi trắc nghiệm ('multiple_choice') TUYỆT ĐỐI KHÔNG được kết thúc bằng các cụm từ "là gì" hoặc "thế nào" (kể cả "như thế nào" hay có dấu ?, :, . ở cuối). Phải diễn đạt chuẩn khảo thí như "... nào sau đây?", "Phát biểu nào sau đây đúng về...?", "... là:".
- NGUYÊN TẮC ĐỘ DÀI PHƯƠNG ÁN TRẮC NGHIỆM: 4 phương án A, B, C, D PHẢI có độ dài kí tự tương đồng nhau (tỷ lệ giữa phương án dài nhất và ngắn nhất không vượt quá 1,4 lần, cùng cấu trúc ngữ pháp và mức độ chi tiết, tuyệt đối không để phương án đúng dài hoặc ngắn hơn hẳn các phương án nhiễu).`;

const KET_NOI_TRI_THUC_SUBJECT_SPECS: Record<string, string> = {
  toan: `CHUẨN KIẾN THỨC & YÊU CẦU CẦN ĐẠT SGK TOÁN 12 - BỘ "KẾT NỐI TRI THỨC VỚI CUỘC SỐNG":
- Chương I (Bài 1–5): Ứng dụng đạo hàm để khảo sát và vẽ đồ thị hàm số (Tính đơn điệu và cực trị; GTLN–GTNN; Đường tiệm cận đứng, ngang, xiên; Khảo sát và vẽ đồ thị hàm bậc ba, phân thức bậc 1/bậc 1 và bậc 2/bậc 1; Ứng dụng đạo hàm giải quyết bài toán thực tiễn). KHÔNG ra hàm trùng phương bậc 4, KHÔNG ra số phức.
- Chương II (Bài 6–8): Vectơ và hệ trục toạ độ trong không gian Oxyz (Vectơ trong không gian; Hệ trục toạ độ Oxyz; Biểu thức toạ độ các phép toán vectơ, tích vô hướng).
- Chương III (Bài 9–10): Các số đặc trưng đo mức độ phân tán của mẫu số liệu ghép nhóm (Khoảng biến thiên, khoảng tứ phân vị, phương sai và độ lệch chuẩn của mẫu số liệu ghép nhóm).
- Chương IV (Bài 11–13): Nguyên hàm và Tích phân (Nguyên hàm của hàm số sơ cấp; Tích phân và tính chất; Ứng dụng hình học của tích phân tính diện tích hình phẳng và thể tích vật thể tròn xoay).
- Chương V (Bài 14–17): Phương pháp toạ độ trong không gian (Phương trình mặt phẳng; Phương trình đường thẳng trong không gian; Công thức tính góc trong không gian; Phương trình mặt cầu).
- Chương VI (Bài 18–19): Xác suất có điều kiện (Xác suất có điều kiện; Công thức xác suất toàn phần và công thức Bayes).`,

  vatly: `CHUẨN KIẾN THỨC & YÊU CẦU CẦN ĐẠT SGK VẬT LÍ 12 - BỘ "KẾT NỐI TRI THỨC VỚI CUỘC SỐNG":
- Chương I (Bài 1–7): Vật lí nhiệt (Cấu trúc của chất và sự chuyển thể; Nội năng, Định luật 1 của nhiệt động lực học ΔU = A + Q; Nhiệt độ, thang nhiệt độ Kelvin – Celsius; Nhiệt dung riêng, nhiệt nóng chảy riêng, nhiệt hoá hơi riêng).
- Chương II (Bài 8–13): Khí lí tưởng (Mô hình động học phân tử chất khí; Định luật Boyle; Định luật Charles; Phương trình trạng thái khí lí tưởng pV/T = const; Áp suất khí theo mô hình động học phân tử và động năng phân tử).
- Chương III (Bài 14–19): Từ trường (Từ trường, cảm ứng từ; Lực từ tác dụng lên đoạn dây dẫn mang dòng điện F = BILsinθ; Từ thông và hiện tượng cảm ứng điện từ; Máy phát điện xoay chiều, đại cương dòng điện xoay chiều và sóng điện từ).
- Chương IV (Bài 20–24): Vật lí hạt nhân (Cấu trúc hạt nhân; Năng lượng liên kết, độ hụt khối Δm, hệ thức Einstein E = mc²; Hiện tượng phóng xạ, chu kì bán rã T, định luật phóng xạ; Phản ứng phân hạch, nhiệt hạch và an toàn bức xạ).
- Kiến thức liên thông Vật lí 11 KNTT (tối đa 10%): Dao động điều hoà, sóng cơ và sóng điện từ.`,

  hoahoc: `CHUẨN KIẾN THỨC & YÊU CẦU CẦN ĐẠT SGK HÓA HỌC 12 - BỘ "KẾT NỐI TRI THỨC VỚI CUỘC SỐNG" (BẮT BUỘC danh pháp IUPAC GDPT 2018):
- Chương 1 (Bài 1–3): Ester – Lipid (Ester, chất béo/triglyceride, phản ứng thuỷ phân ester, phản ứng xà phòng hoá, xà phòng và chất giặt rửa tổng hợp).
- Chương 2 (Bài 4–7): Carbohydrate (Glucose, Fructose, Saccharose, Maltose, Tinh bột, Cellulose: cấu tạo mạch hở/vòng, thuốc thử Tollens, Cu(OH)2, iodine).
- Chương 3 (Bài 8–11): Hợp chất chứa nitrogen (Amine, Amino acid, Peptide, Protein, Enzyme: tính base, ion lưỡng cực, phản ứng màu biuret, đông tụ).
- Chương 4 (Bài 12–14): Polymer (Đại cương về polymer, phản ứng trùng hợp/trùng ngưng, chất dẻo, composite, tơ, cao su, keo dán).
- Chương 5 (Bài 15–17): Pin điện và điện phân (Thế điện cực chuẩn E°, pin Galvani, E°pin = E°cathode - E°anode, điện phân nóng chảy và dung dịch).
- Chương 6 (Bài 18–23): Đại cương về kim loại (Tinh thể kim loại, tính chất vật lí/hoá học, tách kim loại, hợp kim, ăn mòn điện hoá).
- Chương 7 (Bài 24–26): Nguyên tố nhóm IA và nhóm IIA (Kim loại kiềm, kiềm thổ, nước cứng tạm thời/vĩnh cửu/toàn phần và cách làm mềm).
- Chương 8 (Bài 27–29): Sơ lược về dãy kim loại chuyển tiếp thứ nhất và phức chất (Cấu hình d, số oxi hoá, màu sắc ion, nguyên tử trung tâm, phối tử, hình học phức chất).
- QUY TẮC VIẾT CÔNG THỨC & PHƯƠNG TRÌNH HÓA HỌC (BẮT BUỘC):
  + Mọi công thức hoá học, ion và phương trình phản ứng PHẢI đặt trong cặp dấu $...$ dùng cú pháp chuẩn mhchem $\\ce{...}$ và escape dấu gạch chéo kép trong JSON (ví dụ: "$\\\\ce{CH3COOH + C2H5OH <=>[H2SO4, t^\\\\circ] CH3COOC2H5 + H2O}$", "$\\\\ce{CuSO4 + 2NaOH -> Cu(OH)2 v + Na2SO4}$", "$\\\\ce{C6H12O6 ->[men] 2C2H5OH + 2CO2 ^}$", "$\\\\ce{Zn -> Zn^2+ + 2e}$", "$\\\\ce{Fe^3+}$", "$\\\\ce{SO4^2-}$").
  + Không viết lồng \\text{} bên trong \\ce{}, không để thiếu dấu đóng } hoặc thiếu dấu $ đóng.`,

  sinhhoc: `CHUẨN KIẾN THỨC & YÊU CẦU CẦN ĐẠT SGK SINH HỌC 12 - BỘ "KẾT NỐI TRI THỨC VỚI CUỘC SỐNG" (BẮT BUỘC thuật ngữ DNA, RNA, gene, allele, enzyme, Mendel):
- Chương 1 (Bài 1–6): Di truyền phân tử (DNA và cơ chế tái bản DNA; Gene, phiên mã, phiên mã ngược, dịch mã; Điều hoà biểu hiện gene – Operon lac; Đột biến gene; Công nghệ DNA tái tổ hợp và sinh vật biến đổi gene).
- Chương 2 (Bài 7–12): Di truyền nhiễm sắc thể (Cấu trúc NST; Quy luật di truyền Mendel và mở rộng học thuyết Mendel; Di truyền liên kết giới tính, liên kết gene và hoán vị gene; Di truyền ngoài nhân; Đột biến cấu trúc và số lượng NST).
- Chương 3 (Bài 13–15): Di truyền học quần thể (Cân bằng Hardy-Weinberg) và di truyền học người, y học tư vấn.
- Chương 4 (Bài 16–19): Tiến hoá (Bằng chứng tiến hoá; Học thuyết Darwin; Thuyết tiến hoá tổng hợp hiện đại: phiêu bạt di truyền, dòng gene, chọn lọc tự nhiên, hình thành loài; Lịch sử phát triển sinh giới).
- Chương 5 (Bài 20–21): Môi trường và các nhân tố sinh thái; Sinh thái học quần thể sinh vật.
- Chương 6 (Bài 22–24): Quần xã sinh vật; Hệ sinh thái, dòng năng lượng và chu trình sinh – địa – hoá.
- Chương 7 (Bài 25–27): Sinh quyển, sinh thái học phục hồi, bảo tồn đa dạng sinh học và phát triển bền vững.`,

  diali: `CHUẨN KIẾN THỨC & YÊU CẦU CẦN ĐẠT SGK ĐỊA LÍ 12 - BỘ "KẾT NỐI TRI THỨC VỚI CUỘC SỐNG":
- Chương 1: Địa lí tự nhiên Việt Nam (Vị trí địa lí và phạm vi lãnh thổ; Thiên nhiên nhiệt đới ẩm gió mùa; Sự phân hoá đa dạng của thiên nhiên; Sử dụng hợp lí tài nguyên và bảo vệ môi trường).
- Chương 2: Địa lí dân cư (Dân số, cơ cấu dân số, phân bố dân cư; Lao động và việc làm; Đô thị hoá).
- Chương 3: Địa lí các ngành kinh tế (Chuyển dịch cơ cấu kinh tế; Nông nghiệp – Lâm nghiệp – Thuỷ sản; Công nghiệp; Dịch vụ: GTVT, viễn thông, thương mại, du lịch).
- Chương 4: Địa lí các vùng kinh tế – xã hội và phát triển kinh tế biển đảo (6 vùng kinh tế – xã hội và Phát triển kinh tế – xã hội gắn với an ninh quốc phòng ở Biển Đông, đảo, quần đảo).
- Thực hành kĩ năng bản đồ, bảng số liệu và biểu đồ địa lí (TUYỆT ĐỐI KHÔNG ra câu hỏi yêu cầu tra Atlat Địa lí Việt Nam theo quy chế thi GDPT 2018 mới của Bộ GD&ĐT; cung cấp đầy đủ số liệu/biểu đồ ngay trong đề).`,

  lichsu: `CHUẨN KIẾN THỨC & YÊU CẦU CẦN ĐẠT SGK LỊCH SỬ 12 - BỘ "KẾT NỐI TRI THỨC VỚI CUỘC SỐNG":
- Chủ đề 1 (Bài 1–3): Thế giới trong và sau Chiến tranh lạnh (Liên hợp quốc; Trật tự thế giới hai cực I-an-ta; Trật tự thế giới sau Chiến tranh lạnh và xu thế đa cực).
- Chủ đề 2 (Bài 4–5): ASEAN: Những chặng đường lịch sử (Thành lập & phát triển ASEAN; Cộng đồng ASEAN với 3 trụ cột APSC, AEC, ASCC).
- Chủ đề 3 (Bài 6–9): Cách mạng tháng Tám năm 1945; Kháng chiến chống Pháp (1945–1954); Kháng chiến chống Mỹ (1954–1975); Đấu tranh bảo vệ Tổ quốc từ sau tháng 4/1975 đến nay (biên giới Tây Nam, biên giới phía Bắc, bảo vệ chủ quyền Biển Đông).
- Chủ đề 4 (Bài 10–11): Công cuộc Đổi mới ở Việt Nam từ năm 1986 đến nay (Khởi xướng từ Đại hội VI, nội dung, thành tựu, bài học kinh nghiệm).
- Chủ đề 5 (Bài 12–13): Lịch sử đối ngoại của Việt Nam thời cận – hiện đại (Phan Bội Châu, Phan Châu Trinh, Nguyễn Ái Quốc, đối ngoại trong kháng chiến và thời kì Đổi mới).
- Chủ đề 6 (Bài 14–16): Hồ Chí Minh trong lịch sử Việt Nam (Khái quát cuộc đời, sự nghiệp cách mạng, dấu ấn trong lòng nhân dân thế giới và Nghị quyết UNESCO 1987).`,

  gdktpl: `CHUẨN KIẾN THỨC & YÊU CẦU CẦN ĐẠT SGK GIÁO DỤC KINH TẾ VÀ PHÁP LUẬT 12 - BỘ "KẾT NỐI TRI THỨC VỚI CUỘC SỐNG":
- Chủ đề 1 (Bài 1): Tăng trưởng và phát triển kinh tế (GDP, GNI, HDI, chuyển dịch cơ cấu kinh tế, phát triển bền vững).
- Chủ đề 2 (Bài 2): Hội nhập kinh tế quốc tế (Song phương, khu vực, toàn cầu; thương mại quốc tế, FDI, ODA, dịch vụ thu ngoại tệ).
- Chủ đề 3 (Bài 3–4): Bảo hiểm (BHXH bắt buộc/tự nguyện, BHYT, BHTN, BH thương mại) và An sinh xã hội (4 nhóm chính sách).
- Chủ đề 4 (Bài 5): Lập kế hoạch kinh doanh (Các bước lập kế hoạch, phân tích SWOT/thị trường).
- Chủ đề 5 (Bài 6): Trách nhiệm xã hội của doanh nghiệp (4 hình thức: kinh tế, pháp lí, đạo đức, nhân văn).
- Chủ đề 6 (Bài 7): Quản lí thu, chi trong gia đình (Chi tiêu thiết yếu, không thiết yếu, tiết kiệm, cân đối ngân sách).
- Chủ đề 7–8 (Bài 8–13): Quyền và nghĩa vụ công dân về kinh tế, văn hoá, xã hội (Kinh doanh & nộp thuế; sở hữu tài sản; hôn nhân & gia đình; học tập, chăm sóc sức khoẻ; bảo vệ di sản văn hoá, môi trường và tài nguyên thiên nhiên).
- Chủ đề 9 (Bài 14–16): Một số vấn đề cơ bản của pháp luật quốc tế (7 nguyên tắc cơ bản; Công ước Luật Biển UNCLOS 1982: lãnh hải 12 hải lí, tiếp giáp 24 hải lí, EEZ 200 hải lí; nguyên tắc thương mại WTO: MFN, NT).`,

  tienganh: `CHUẨN KIẾN THỨC & YÊU CẦU CẦN ĐẠT SGK TIẾNG ANH 12 – GLOBAL SUCCESS (BỘ "KẾT NỐI TRI THỨC VỚI CUỘC SỐNG"):
- Bám sát 10 đơn vị bài học Global Success 12:
  + Unit 1: Life stories we admire (Past simple vs Past continuous).
  + Unit 2: A multicultural world (Articles a/an/the/Ø, cultural diversity).
  + Unit 3: Green living (Verbs with prepositions, Relative clauses referring to a whole sentence ", which").
  + Unit 4: Urbanisation (Present perfect, Double comparatives "The + comp..., the + comp...").
  + Unit 5: The world of work (Simple, compound, complex sentences).
  + Unit 6: Artificial intelligence (Active & passive causatives: have/get sth done).
  + Unit 7: The world of mass media (Adverbial clauses of manner and result: so...that, such...that, as if).
  + Unit 8: Wildlife conservation (Adverbial clauses of condition and comparison).
  + Unit 9: Career paths (Three-word phrasal verbs: keep up with, look forward to, put up with...).
  + Unit 10: Lifelong learning (Reported speech: reporting orders, requests, offers, and advice).`,

  congnghe_cn: `CHUẨN KIẾN THỨC & YÊU CẦU CẦN ĐẠT SGK CÔNG NGHỆ 12 - ĐỊNH HƯỚNG CÔNG NGHIỆP (CÔNG NGHỆ ĐIỆN - ĐIỆN TỬ) - BỘ "KẾT NỐI TRI THỨC VỚI CUỘC SỐNG":
- Phần I - KĨ THUẬT ĐIỆN:
  + Hệ thống điện quốc gia và sản xuất điện năng (lưới truyền tải siêu cao áp 500 kV, cao áp 220 kV/110 kV, trung áp, hạ áp; tần số 50 Hz; nhà máy thủy điện, nhiệt điện, điện hạt nhân, điện gió, điện mặt trời; mạng điện hạ áp sinh hoạt 380/220 V).
  + Mạch điện xoay chiều ba pha (Nguồn và tải ba pha nối hình sao Y, hình sao có dây trung tính Y0 và hình tam giác Δ; nối hình sao Id = Ip, Ud = √3 Up; nối hình tam giác Ud = Up, Id = √3 Ip).
  + Máy điện ba pha (Máy biến áp ba pha, Động cơ không đồng bộ ba pha gồm Stato và Rôto, tốc độ từ trường quay n1 = 60f/p, hệ số trượt s).
  + Hệ thống điện trong gia đình & An toàn, tiết kiệm điện năng (Sơ đồ nguyên lí, sơ đồ lắp đặt, công tắc, ổ cắm, cầu dao, aptomat MCB/MCCB, thiết bị chống dòng rò ELCB/RCCB, chọn tiết diện dây dẫn).
- Phần II - KĨ THUẬT ĐIỆN TỬ:
  + Linh kiện điện tử (Điện trở R, Tụ điện C, Cuộn cảm L, Diode bán dẫn tiếp giáp P-N và chỉnh lưu, Transistor lưỡng cực BJT 3 cực E-B-C, IC).
  + Điện tử tương tự (Khuếch đại thuật toán Op-Amp đầu vào đảo V- và không đảo V+; mạch khuếch đại và so sánh).
  + Điện tử số & Vi điều khiển (Cổng logic cơ bản AND, OR, NOT, NAND, NOR, XOR và bảng chân lí; Cấu trúc vi điều khiển gồm CPU, ROM/RAM, cổng I/O và ứng dụng điều khiển tự động).`,

  congnghe_nn: `CHUẨN KIẾN THỨC & YÊU CẦU CẦN ĐẠT SGK CÔNG NGHỆ 12 - ĐỊNH HƯỚNG NÔNG NGHIỆP (LÂM NGHIỆP - THỦY SẢN) - BỘ "KẾT NỐI TRI THỨC VỚI CUỘC SỐNG":
- Phần I - LÂM NGHIỆP:
  + Giới thiệu chung về lâm nghiệp (Vai trò kinh tế, sinh thái, hấp thụ carbon và tín chỉ carbon rừng; 3 loại rừng ở Việt Nam: Rừng đặc dụng, Rừng phòng hộ, Rừng sản xuất; suy thoái tài nguyên rừng và giải pháp).
  + Trồng và chăm sóc rừng (Sinh trưởng phát triển cây rừng; sản xuất cây giống bằng hạt, giâm hom, nuôi cấy mô; chuẩn bị bầu đất; thời vụ và kĩ thuật trồng rừng cây có bầu/rễ trần; chăm sóc rừng: làm cỏ, xới đất, bón phân, tỉa thưa, trồng dặm).
  + Bảo vệ và khai thác tài nguyên rừng bền vững (Phòng chống sâu bệnh và phòng cháy chữa cháy rừng - 5 cấp dự báo cháy rừng, đường băng cản lửa).
- Phần II - THỦY SẢN:
  + Giới thiệu chung & Môi trường nuôi thủy sản (Nhiệt độ, độ trong, màu nước xanh nõn chuối/vàng nâu; độ pH 7.0-8.5, độ mặn, oxy hòa tan DO ≥ 4-5 mg/L, khí độc NH3, H2S; xử lí nước bằng vôi, quạt nước, chế phẩm vi sinh).
  + Công nghệ giống, thức ăn và nuôi thủy sản (Ương nuôi giống cá, tôm; thức ăn thủy sản; kĩ thuật nuôi cá tra thâm canh, nuôi cá lồng bè, nuôi tôm thẻ chân trắng/tôm sú, hệ thống nuôi tuần hoàn RAS và công nghệ Biofloc).
  + Phòng, trị bệnh và bảo vệ nguồn lợi thủy sản (Phòng bệnh là chính, bệnh đốm trắng WSSV, gan tụy cấp; công nghệ sinh học vaccine, probiotic; bảo vệ nguồn lợi thủy sản, chống khai thác IUU, cấm dùng chất nổ, xung điện, chất độc).`,

  tinhoc: TIN_HOC_CURRICULUM_SPEC,
};

// 1. POST /api/ai/generate-exam: Generate comprehensive exam matching MoET (Bộ GD&ĐT) 2025/2026 format
app.post('/api/ai/generate-exam', async (req: Request, res: Response) => {
  try {
    const {
      subjectId = 'toan',
      subjectName = 'Toán học',
      grade = 12,
      examType = 'standard', // 'standard' | 'mini' | 'topic'
      selectedTopics = [],
      difficultyDistribution = { nhan_biet: 40, thong_hieu: 30, van_dung: 20, van_dung_cao: 10 },
      customNotes = '',
      examTitle = '',
    } = req.body;
    const trimmedExamTitle = typeof examTitle === 'string' ? examTitle.trim() : '';

    const isTinHoc = subjectId === 'tinhoc';
    const is22QuestionSubject = ['toan', 'vatly', 'hoahoc', 'sinhhoc', 'diali'].includes(subjectId);
    const is28QuestionSubject = ['lichsu', 'gdktpl', 'congnghe_cn', 'congnghe_nn'].includes(subjectId);
    const subjectCurriculumSpec = KET_NOI_TRI_THUC_SUBJECT_SPECS[subjectId] || '';

    let prompt = '';
    if (isTinHoc) {
      const duration = examType === 'mini' ? 25 : 50;

      prompt = `Bạn là chuyên gia thẩm định và ra đề thi Tốt nghiệp THPT môn Tin học của Bộ Giáo dục và Đào tạo Việt Nam.
YÊU CẦU BẮT BUỘC: Đề thi môn Tin học PHẢI BÁM SÁT 100% YÊU CẦU CẦN ĐẠT (YCCĐ) VÀ NỘI DUNG SGK TIN HỌC 10, 11, 12 (BỘ KẾT NỐI TRI THỨC VỚI CUỘC SỐNG).

${TIN_HOC_CURRICULUM_SPEC}
${KNTT_STRICT_RULES}

Khối lớp ưu tiên: ${grade} (nếu danh sách bên dưới gồm nhiều khối thì phối hợp đúng các khối đã chọn).
Chủ đề & tên bài học ưu tiên (bám sát đúng tên bài trong SGK KNTT): ${selectedTopics.length > 0 ? selectedTopics.join('; ') : 'AI, Mạng máy tính & TCP/IP, Đạo đức số, HTML/CSS, CSDL & SQL, Lập trình Python'}.
Tỷ lệ mức độ: Nhận biết ${difficultyDistribution.nhan_biet}%, Thông hiểu ${difficultyDistribution.thong_hieu}%, Vận dụng ${difficultyDistribution.van_dung}%, Vận dụng cao ${difficultyDistribution.van_dung_cao}%.
${customNotes ? `Ghi chú riêng của giáo viên: ${customNotes}` : ''}

Hãy biên soạn nhanh một cụm 6 câu hỏi mới đặc sắc nhất (gồm 4 câu multiple_choice và 2 câu true_false có tình huống thực tế cùng 4 ý a, b, c, d; nội dung PHẢI bám sát đúng khối lớp, chủ đề và tên bài học đã chọn ở trên; trường "topic" khớp đúng tên chủ đề; lời giải ngắn gọn 1-2 câu chỉ rõ căn cứ Bài/Chủ đề trong SGK Tin học – Kết nối tri thức với cuộc sống) để hệ thống ghép hoàn chỉnh thành đề chuẩn 28 câu:
TRẢ VỀ KẾT QUẢ DƯỚI DẠNG JSON DUY NHẤT:
{
  "title": "ĐỀ THI TỐT NGHIỆP THPT MÔN TIN HỌC (BÁM SÁT SGK & YCCĐ KẾT NỐI TRI THỨC)",
  "subjectId": "tinhoc",
  "grade": 12,
  "durationMinutes": ${duration},
  "code": "501",
  "description": "Đề thi chuẩn cấu trúc tốt nghiệp THPT bám sát YCCĐ và SGK Tin học 10-11-12 Kết nối tri thức",
  "questions": [
    {
      "id": "q1",
      "type": "multiple_choice",
      "grade": 12,
      "difficulty": "nhan_biet",
      "topic": "Tin học 12: Chủ đề 1 -  Máy tính và xã hội tri thức.",
      "content": "Khẳng định nào sau đây là đúng về đặc trưng trí tuệ của Trí tuệ nhân tạo (AI) theo SGK Tin học 12?",
      "options": [
        "AI có khả năng học từ dữ liệu và điều chỉnh hành vi",
        "AI chỉ thực hiện được các phép toán số học đơn giản",
        "AI là hệ thống cơ khí thuần túy không có phần mềm",
        "AI không thể kết hợp với các cảm biến nhận thức ngoài"
      ],
      "correctAnswer": 0,
      "explanation": "Theo SGK Tin học 12 (Bài 1 - Kết Nối Tri Thức), 5 đặc trưng của AI gồm học, suy luận, nhận thức, hiểu ngôn ngữ tự nhiên và giải quyết vấn đề."
    },
    {
      "id": "q_p2_1",
      "type": "true_false",
      "grade": 12,
      "difficulty": "thong_hieu",
      "topic": "Tin học 12: Chủ đề 7 - Ứng dụng tin học.",
      "content": "Một học sinh thiết kế trang web giới thiệu câu lạc bộ trường học bằng HTML5 và CSS. Xét tính đúng/sai của các khẳng định sau:",
      "subQuestions": [
        {"id": "a", "label": "a", "content": "Thẻ <th> dùng để tạo ô tiêu đề trong hàng của bảng", "isCorrect": true, "explanation": "Đúng vì trong HTML5, thẻ <th> (table header) mặc định định nghĩa ô tiêu đề (in đậm và căn giữa) cho hàng/cột của bảng theo SGK Tin học 12."},
        {"id": "b", "label": "b", "content": "Thuộc tính rowspan dùng để gộp các ô trên cùng hàng", "isCorrect": false, "explanation": "Sai vì rowspan dùng để gộp ô theo nhiều hàng (chiều dọc); muốn gộp các ô trên cùng một hàng (chiều ngang) phải dùng thuộc tính colspan."},
        {"id": "c", "label": "c", "content": "Bộ chọn ID có độ ưu tiên cao hơn hẳn bộ chọn Class", "isCorrect": true, "explanation": "Đúng vì trong CSS specificity, bộ chọn ID (#) có trọng số 100, lớn hơn hẳn bộ chọn Class (.) có trọng số 10."},
        {"id": "d", "label": "d", "content": "Từ khóa !important mang mức ưu tiên hiển thị cao nhất", "isCorrect": true, "explanation": "Đúng vì theo chuẩn CSS, khai báo có !important ghi đè các bộ chọn thông thường (ID, Class, phần tử)."}
      ],
      "explanation": "Theo SGK Tin học 12 - Kết Nối Tri Thức (Chủ đề F)."
    }
  ]
}`;
    } else {
      const numPart1 = examType === 'mini'
        ? 6
        : subjectId === 'tienganh'
        ? 40
        : is22QuestionSubject
        ? 12
        : 24;
      const numPart2 = examType === 'mini'
        ? 2
        : subjectId === 'tienganh'
        ? 0
        : 4;
      const numPart3 = examType === 'mini'
        ? (is22QuestionSubject ? 2 : 0)
        : is22QuestionSubject
        ? 6
        : 0;
      const duration = examType === 'mini' ? 30 : (subjectId === 'toan' ? 90 : 50);

      const aiSampleMcCount = 4;
      const aiSampleTfCount = numPart2 > 0 ? 1 : 0;
      const aiSampleSaCount = numPart3 > 0 ? 2 : 0;

      prompt = `Bạn là chuyên gia hàng đầu về khảo thí và biên soạn đề thi Tốt nghiệp THPT của Bộ Giáo dục và Đào tạo Việt Nam.
YÊU CẦU TỐI THƯỢNG BẮT BUỘC:
Toàn bộ câu hỏi, thuật ngữ, kiến thức và tình huống trong đề thi môn ${subjectName} (Lớp ${grade}) PHẢI BÁM SÁT 100% NỘI DUNG VÀ YÊU CẦU CẦN ĐẠT (YCCĐ) CỦA BỘ SÁCH GIÁO KHOA "KẾT NỐI TRI THỨC VỚI CUỘC SỐNG" (Chương trình GDPT 2018).

${subjectCurriculumSpec}
${KNTT_STRICT_RULES}

Chuyên đề & tên bài học trọng tâm (PHẢI bám sát đúng nội dung các bài học sau trong SGK ${subjectName} – Kết nối tri thức với cuộc sống và đặt trường "topic" khớp đúng chủ đề/bài): ${selectedTopics.length > 0 ? selectedTopics.join(' | ') : `Toàn bộ các chủ đề cốt lõi trong SGK ${subjectName} ${grade} - Bộ Kết Nối Tri Thức Với Cuộc Sống`}.
Tỷ lệ mức độ nhận thức: Nhận biết ${difficultyDistribution.nhan_biet}%, Thông hiểu ${difficultyDistribution.thong_hieu}%, Vận dụng ${difficultyDistribution.van_dung}%, Vận dụng cao ${difficultyDistribution.van_dung_cao}%.
${customNotes ? `Ghi chú riêng: ${customNotes}` : ''}

Hãy biên soạn nhanh một cụm câu hỏi mới chất lượng cao gồm: ${aiSampleMcCount} câu 'multiple_choice' (Phần I)${aiSampleTfCount > 0 ? `, ${aiSampleTfCount} câu 'true_false' có ngữ cảnh thực tế và 4 ý a, b, c, d (Phần II)` : ''}${aiSampleSaCount > 0 ? `, và ${aiSampleSaCount} câu 'short_answer' điền số (Phần III)` : ''} để hệ thống hoàn thiện đề thi chuẩn (${numPart1 + numPart2 + numPart3} câu).
QUY TẮC BẮT BUỘC:
- Sử dụng đúng 100% thuật ngữ, danh pháp và kiến thức chuẩn trong bộ sách giáo khoa "Kết Nối Tri Thức Với Cuộc Sống". Tuyệt đối không dùng thuật ngữ CT 2006 cũ.
- Phương án A, B, C, D PHẢI có độ dài kí tự tương đồng nhau (chênh lệch tối đa 30-40%, cùng cấu trúc ngữ pháp); câu hỏi trắc nghiệm ('multiple_choice') TUYỆT ĐỐI KHÔNG kết thúc bằng các chữ "là gì", "thế nào" (kể cả có dấu ?); câu Đúng/Sai mở đầu trực tiếp bằng tình huống thực tế (không ghi nhãn "Tình huống dẫn dắt:"); lời giải ngắn gọn 1-2 câu súc tích ghi rõ "Theo SGK ${subjectName} ${grade} – Kết nối tri thức (Chương/Bài ...): ...". ĐẶC BIỆT với mọi câu 'true_false', trường "explanation" của TỪNG ý a, b, c, d BẮT BUỘC giải thích cụ thể TẠI SAO nhận định đó ĐÚNG (nếu isCorrect = true: nêu căn cứ SGK/công thức/tính toán) hoặc TẠI SAO nhận định đó SAI (nếu isCorrect = false: chỉ rõ điểm sai và sửa lại cho đúng).${subjectId === 'hoahoc' ? '\n- ĐẶC BIỆT MÔN HÓA HỌC: Mọi công thức hoá học, ion, phức chất và phương trình phản ứng trong content, options, subQuestions và explanation PHẢI dùng cú pháp $\\\\ce{...}$ chuẩn mhchem (escape dấu \\\\ kép hợp lệ trong JSON), ví dụ: "$\\\\ce{CH3COOC2H5 + NaOH ->[t^\\\\circ] CH3COONa + C2H5OH}$", "$\\\\ce{Cu(OH)2 v}$", "$\\\\ce{CO2 ^}$", "$\\\\ce{[Cu(NH3)4]^2+}$".' : ''}

TRẢ VỀ KẾT QUẢ DƯỚI DẠNG JSON DUY NHẤT:
{
  "title": "ĐỀ THI TỐT NGHIỆP THPT MÔN ${subjectName.toUpperCase()} (CHUẨN SGK KẾT NỐI TRI THỨC)",
  "subjectId": "${subjectId}",
  "grade": ${grade},
  "durationMinutes": ${duration},
  "code": "101",
  "description": "Đề thi chuẩn cấu trúc Bộ GD&ĐT - Bám sát YCCĐ bộ sách Kết Nối Tri Thức Với Cuộc Sống",
  "questions": [
    {
      "id": "q1",
      "type": "multiple_choice",
      "difficulty": "nhan_biet",
      "topic": "Tên chủ đề trong SGK Kết Nối Tri Thức",
      "content": "Nội dung câu hỏi...",
      "options": ["Phương án A", "Phương án B", "Phương án C", "Phương án D"],
      "correctAnswer": 0,
      "explanation": "Theo SGK ${subjectName} 12 - Kết Nối Tri Thức: Giải thích ngắn gọn..."
    }${numPart2 > 0 ? `,
    {
      "id": "q_p2_1",
      "type": "true_false",
      "difficulty": "thong_hieu",
      "topic": "Tên chủ đề trong SGK Kết Nối Tri Thức",
      "content": "Nội dung tình huống thực tiễn/bài toán... Xét tính đúng sai của các khẳng định sau:",
      "subQuestions": [
        {"id": "a", "label": "a", "content": "Phát biểu a", "isCorrect": true, "explanation": "Đúng vì... (nêu rõ căn cứ SGK/công thức/tính toán chứng minh nhận định đúng)"},
        {"id": "b", "label": "b", "content": "Phát biểu b", "isCorrect": false, "explanation": "Sai vì... (chỉ rõ chỗ sai và sửa lại nội dung đúng)"},
        {"id": "c", "label": "c", "content": "Phát biểu c", "isCorrect": true, "explanation": "Đúng vì... (nêu rõ căn cứ SGK/công thức/tính toán chứng minh nhận định đúng)"},
        {"id": "d", "label": "d", "content": "Phát biểu d", "isCorrect": false, "explanation": "Sai vì... (chỉ rõ chỗ sai và sửa lại nội dung đúng)"}
      ],
      "explanation": "Theo SGK ${subjectName} 12 - Kết Nối Tri Thức..."
    }` : ''}${numPart3 > 0 ? `,
    {
      "id": "q_p3_1",
      "type": "short_answer",
      "difficulty": "van_dung",
      "topic": "Tên chủ đề trong SGK Kết Nối Tri Thức",
      "content": "Nội dung bài toán cần tính toán ra một giá trị số cụ thể...",
      "correctAnswer": "15",
      "explanation": "Cách tính ngắn gọn dẫn đến kết quả 15..."
    }` : ''}
  ]
}`;
    }

    const response = await generateContentWithRetry(
      {
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      },
      1,
      9000
    );

    const outputText = response.text || '{}';
    let examData = extractJsonFromText(outputText);

    // Enforce exact MoET question structure & pad with shuffled questions from INITIAL_QUESTION_BANK
    if (examData && Array.isArray(examData.questions)) {
      if (isTinHoc) {
        const rawQuestions = examData.questions;

        const isGrade10 = (q: any) =>
          Number(q.grade) === 10 ||
          (q.topic && q.topic.includes('Tin học 10')) ||
          (q.id && (q.id.startsWith('th10_') || q.id.includes('th10_') || q.id === 'tin_mc_15' || q.id === 'tin_mc_16' || q.id === 'tin_mc_24'));

        const isGrade11 = (q: any) =>
          Number(q.grade) === 11 ||
          (q.topic && q.topic.includes('Tin học 11')) ||
          (q.id && (q.id.startsWith('th11_') || q.id.includes('th11_') || q.id === 'th_p2_4' || q.id.includes('p2_4') || q.id === 'tin_tf_5' || q.id === 'tin_mc_13' || q.id === 'tin_mc_14' || q.id === 'tin_mc_22' || q.id === 'tin_mc_23'));

        const isGrade12 = (q: any) => !isGrade10(q) && !isGrade11(q);

        // Partition AI questions
        let mc10 = rawQuestions.filter((q: any) => q.type === 'multiple_choice' && isGrade10(q));
        let mc11 = rawQuestions.filter((q: any) => q.type === 'multiple_choice' && isGrade11(q));
        let mc12 = rawQuestions.filter((q: any) => q.type === 'multiple_choice' && isGrade12(q));
        let tf11 = rawQuestions.filter((q: any) => q.type === 'true_false' && isGrade11(q));
        let tf12 = rawQuestions.filter((q: any) => q.type === 'true_false' && isGrade12(q));

        // Shuffled fallback pools from standard official exam & bank
        const fbQs = shuffleItems(FALLBACK_TIN_HOC_EXAM.questions);
        const fbMC10 = fbQs.filter((q: any) => q.type === 'multiple_choice' && isGrade10(q));
        const fbMC11 = fbQs.filter((q: any) => q.type === 'multiple_choice' && isGrade11(q));
        const fbMC12 = fbQs.filter((q: any) => q.type === 'multiple_choice' && isGrade12(q));
        const fbTF11 = fbQs.filter((q: any) => q.type === 'true_false' && isGrade11(q));
        const fbTF12 = fbQs.filter((q: any) => q.type === 'true_false' && isGrade12(q));

        const targetMc12 = examType === 'mini' ? 9 : 18;
        const targetMc11 = examType === 'mini' ? 2 : 3;
        const targetMc10 = examType === 'mini' ? 1 : 3;
        const targetTf12 = examType === 'mini' ? 1 : 3;
        const targetTf11 = 1;

        while (mc12.length < targetMc12 && fbMC12.length > 0) {
          const nextFb = fbMC12[mc12.length % fbMC12.length];
          mc12.push({ ...nextFb, id: `q_mc12_pad_${Date.now()}_${mc12.length + 1}`, grade: 12 });
        }
        while (mc11.length < targetMc11 && fbMC11.length > 0) {
          const nextFb = fbMC11[mc11.length % fbMC11.length];
          mc11.push({ ...nextFb, id: `q_mc11_pad_${Date.now()}_${mc11.length + 1}`, grade: 11 });
        }
        while (mc10.length < targetMc10 && fbMC10.length > 0) {
          const nextFb = fbMC10[mc10.length % fbMC10.length];
          mc10.push({ ...nextFb, id: `q_mc10_pad_${Date.now()}_${mc10.length + 1}`, grade: 10 });
        }
        while (tf12.length < targetTf12 && fbTF12.length > 0) {
          const nextFb = fbTF12[tf12.length % fbTF12.length];
          tf12.push({ ...nextFb, id: `q_tf12_pad_${Date.now()}_${tf12.length + 1}`, grade: 12 });
        }
        while (tf11.length < targetTf11 && fbTF11.length > 0) {
          const nextFb = fbTF11[tf11.length % fbTF11.length];
          tf11.push({ ...nextFb, id: `q_tf11_pad_${Date.now()}_${tf11.length + 1}`, grade: 11 });
        }

        const finalMC12 = mc12.slice(0, targetMc12).map((q: any) => ({ ...q, grade: 12 }));
        const finalMC11 = mc11.slice(0, targetMc11).map((q: any) => ({ ...q, grade: 11 }));
        const finalMC10 = mc10.slice(0, targetMc10).map((q: any) => ({ ...q, grade: 10 }));
        const finalTF12 = tf12.slice(0, targetTf12).map((q: any) => ({ ...q, grade: 12 }));
        const finalTF11 = tf11.slice(0, targetTf11).map((q: any) => ({ ...q, grade: 11 }));

        examData.questions = [...finalMC12, ...finalMC11, ...finalMC10, ...finalTF12, ...finalTF11];
        examData.totalQuestions = examData.questions.length;
        examData.description = 'Đề gồm 24 câu hỏi trắc nghiệm (Phần I - 6,0 điểm: 18 câu Tin 12, 3 câu Tin 11, 3 câu Tin 10) và 4 câu hỏi đúng sai (Phần II - 4,0 điểm: 3 câu Tin 12, 1 câu Tin 11) chuẩn SGK Kết Nối Tri Thức.';
      } else {
        const targetMc = examType === 'mini' ? 6 : subjectId === 'tienganh' ? 40 : is22QuestionSubject ? 12 : 24;
        const targetTf = examType === 'mini' ? 2 : subjectId === 'tienganh' ? 0 : 4;
        const targetSa = examType === 'mini' ? (is22QuestionSubject ? 2 : 0) : is22QuestionSubject ? 6 : 0;

        const mcList = examData.questions.filter((q: any) => q.type === 'multiple_choice');
        const tfList = examData.questions.filter((q: any) => q.type === 'true_false');
        const saList = examData.questions.filter((q: any) => q.type === 'short_answer');

        const allSubQs = INITIAL_QUESTION_BANK.filter((q) => q.subjectId === subjectId);
        const topicMatchedQs =
          selectedTopics.length > 0
            ? allSubQs.filter((q) =>
                selectedTopics.some(
                  (t: string) =>
                    q.topic.toLowerCase().includes(t.toLowerCase()) ||
                    t.toLowerCase().includes(q.topic.toLowerCase())
                )
              )
            : allSubQs;
        const bankPool = topicMatchedQs.length >= 6 ? topicMatchedQs : allSubQs;

        const fbMC = [
          ...shuffleItems(bankPool.filter((q) => q.type === 'multiple_choice')),
          ...shuffleItems(allSubQs.filter((q) => q.type === 'multiple_choice')),
        ];
        const fbTF = [
          ...shuffleItems(bankPool.filter((q) => q.type === 'true_false')),
          ...shuffleItems(allSubQs.filter((q) => q.type === 'true_false')),
        ];
        const fbSA = [
          ...shuffleItems(bankPool.filter((q) => q.type === 'short_answer')),
          ...shuffleItems(allSubQs.filter((q) => q.type === 'short_answer')),
        ];

        while (mcList.length < targetMc && fbMC.length > 0) {
          const nextFb = fbMC[mcList.length % fbMC.length];
          mcList.push({ ...nextFb, id: `q_mc_pad_${Date.now()}_${mcList.length + 1}` });
        }
        while (tfList.length < targetTf && fbTF.length > 0) {
          const nextFb = fbTF[tfList.length % fbTF.length];
          tfList.push({ ...nextFb, id: `q_tf_pad_${Date.now()}_${tfList.length + 1}` });
        }
        while (saList.length < targetSa && fbSA.length > 0) {
          const nextFb = fbSA[saList.length % fbSA.length];
          saList.push({ ...nextFb, id: `q_sa_pad_${Date.now()}_${saList.length + 1}` });
        }

        const finalMc = mcList.slice(0, targetMc);
        const finalTf = tfList.slice(0, targetTf);
        const finalSa = saList.slice(0, targetSa);
        examData.questions = [...finalMc, ...finalTf, ...finalSa];
        examData.totalQuestions = examData.questions.length;
        examData.description = is22QuestionSubject
          ? `Đề thi gồm ${finalMc.length} câu trắc nghiệm (Phần I - 3.0 điểm), ${finalTf.length} câu đúng sai (Phần II - 4.0 điểm) và ${finalSa.length} câu trả lời ngắn (Phần III - 3.0 điểm, 0.5đ/câu) bám sát YCCĐ bộ sách Kết Nối Tri Thức Với Cuộc Sống (Tổng ${examData.questions.length} câu - 10.0 điểm).`
          : is28QuestionSubject
          ? `Đề thi gồm ${finalMc.length} câu hỏi trắc nghiệm (Phần I - 6.0 điểm) và ${finalTf.length} câu hỏi đúng sai (Phần II - 4.0 điểm) chuẩn định dạng Bộ GD&ĐT và SGK Kết Nối Tri Thức Với Cuộc Sống.`
          : `Đề thi chuẩn cấu trúc mới bám sát YCCĐ bộ sách Kết Nối Tri Thức Với Cuộc Sống (${examData.questions.length} câu).`;
      }
    }

    if (examData && Array.isArray(examData.questions)) {
      examData.questions = normalizeMultipleChoiceQuestions(examData.questions);
    }
    if (examData && trimmedExamTitle) {
      examData.title = trimmedExamTitle;
    }

    const reqUserId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
    if (reqUserId) {
      touchUserActivity(reqUserId, { incrementExam: true });
      appendActivityLog(
        reqUserId,
        'exam_generate',
        `Tạo đề AI: "${examData?.title || trimmedExamTitle || 'Đề thi mới'}" (${subjectName} - Lớp ${grade})`
      );
    }

    return res.json({
      success: true,
      data: examData,
    });
  } catch (error: any) {
    const fallbackExam = getFallbackExamForSubject(req.body);
    const trimmedExamTitle = typeof req.body?.examTitle === 'string' ? req.body.examTitle.trim() : '';
    if (trimmedExamTitle) {
      fallbackExam.title = trimmedExamTitle;
    }
    const reqUserId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
    if (reqUserId) {
      touchUserActivity(reqUserId, { incrementExam: true });
      appendActivityLog(
        reqUserId,
        'exam_generate',
        `Tạo đề ôn tập: "${fallbackExam.title}" (${req.body?.subjectName || req.body?.subjectId || ''} - Lớp ${req.body?.grade || 12})`
      );
    }
    return res.json({
      success: true,
      data: fallbackExam,
      isFallback: true,
    });
  }
});

// 2. POST /api/ai/generate-questions: Generate questions to expand the Question Bank
app.post('/api/ai/generate-questions', async (req: Request, res: Response) => {
  try {
    const {
      subjectId = 'toan',
      subjectName = 'Toán học',
      grade = 12,
      topic = 'Khảo sát và vẽ đồ thị hàm số',
      difficulty = 'thong_hieu',
      questionType = 'multiple_choice',
      count = 3,
    } = req.body;

    const subjectSpec = KET_NOI_TRI_THUC_SUBJECT_SPECS[subjectId] || '';

    const prompt = `Bạn là chuyên gia biên soạn ngân hàng câu hỏi ôn thi tốt nghiệp THPT chuẩn định dạng mới của Bộ GD&ĐT Việt Nam.
YÊU CẦU BẮT BUỘC TỐI THƯỢNG:
Tất cả câu hỏi được tạo ra PHẢI BÁM SÁT 100% NỘI DUNG, THUẬT NGỮ KHOA HỌC VÀ YÊU CẦU CẦN ĐẠT (YCCĐ) CỦA BỘ SÁCH GIÁO KHOA "KẾT NỐI TRI THỨC VỚI CUỘC SỐNG" (Chương trình GDPT 2018).
${subjectSpec}
${KNTT_STRICT_RULES}

Hãy tạo ${count} câu hỏi chất lượng cao thuộc:
- Môn học: ${subjectName} (Lớp ${grade} - Bộ sách Kết Nối Tri Thức Với Cuộc Sống)
- Chuyên đề: ${topic}
- Mức độ nhận thức: ${difficulty} (nhan_biet / thong_hieu / van_dung / van_dung_cao)
- Dạng câu hỏi: ${questionType} ('multiple_choice' cho 4 đáp án A-B-C-D, 'true_false' cho Đúng/Sai 4 ý a-b-c-d, 'short_answer' cho trả lời ngắn điền số).

QUY TẮC KHẢO THÍ BẮT BUỘC:
- Nếu dạng câu hỏi là 'multiple_choice': BẮT BUỘC 4 phương án A, B, C, D phải có ĐỘ DÀI KÍ TỰ TƯƠNG ĐỒNG NHAU (chênh lệch độ dài giữa phương án dài nhất và ngắn nhất không quá 1,4 lần), cùng cấu trúc ngữ pháp đồng nhất, tuyệt đối không để phương án đúng dài hoặc ngắn vượt trội; TUYỆT ĐỐI KHÔNG được kết thúc câu hỏi bằng các chữ "là gì", "thế nào" (hãy dùng "... nào sau đây?", "Phát biểu nào sau đây đúng...", "... là:").
- Nếu dạng câu hỏi là 'true_false': BẮT BUỘC phải có MỘT TÌNH HUỐNG/NGỮ CẢNH THỰC TẾ chuẩn kiến thức SGK Kết Nối Tri Thức trước khi đưa ra 4 nhận định a, b, c, d. LƯU Ý: Mở đầu trực tiếp bằng nội dung tình huống, TUYỆT ĐỐI KHÔNG thêm dòng chữ "Tình huống dẫn dắt:". Với TỪNG ý a, b, c, d, trường "explanation" BẮT BUỘC nêu rõ TẠI SAO nhận định đó ĐÚNG (dẫn chứng SGK/công thức) hoặc TẠI SAO nhận định đó SAI (chỉ rõ chỗ sai và sửa lại đúng).
- Bám sát 100% nội dung và yêu cầu cần đạt của bộ sách giáo khoa "Kết Nối Tri Thức Với Cuộc Sống", TUYỆT ĐỐI KHÔNG dùng thuật ngữ CT 2006 cũ. Trong phần "explanation" phải chỉ rõ Chương/Bài căn cứ theo SGK Kết Nối Tri Thức.

Yêu cầu định dạng JSON trả về:
Mảng JSON danh sách câu hỏi:
[
  {
    "id": "bank_gen_1",
    "subjectId": "${subjectId}",
    "grade": ${grade},
    "topic": "${topic}",
    "type": "${questionType}",
    "difficulty": "${difficulty}",
    "content": "Nội dung câu hỏi...",
    ${questionType === 'multiple_choice' ? '"options": ["A. ...", "B. ...", "C. ...", "D. ..."], "correctAnswer": 0,' : ''}
    ${questionType === 'true_false' ? '"subQuestions": [{"id": "a", "label": "a", "content": "Khẳng định 1", "isCorrect": true, "explanation": "Đúng vì... (căn cứ SGK/công thức)"}, {"id": "b", "label": "b", "content": "Khẳng định 2", "isCorrect": false, "explanation": "Sai vì... (chỉ rõ điểm sai và sửa lại đúng)"}, {"id": "c", "label": "c", "content": "Khẳng định 3", "isCorrect": true, "explanation": "Đúng vì... (căn cứ SGK/công thức)"}, {"id": "d", "label": "d", "content": "Khẳng định 4", "isCorrect": false, "explanation": "Sai vì... (chỉ rõ điểm sai và sửa lại đúng)"}],' : ''}
    ${questionType === 'short_answer' ? '"correctAnswer": "42",' : ''}
    "explanation": "Theo SGK ${subjectName} 12 (Kết Nối Tri Thức): Lời giải chi tiết từng bước..."
  }
]`;

    const response = await generateContentWithRetry({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const rawQuestions = extractJsonFromText(response.text || '[]');
    const questions = Array.isArray(rawQuestions) ? normalizeMultipleChoiceQuestions(rawQuestions) : rawQuestions;
    return res.json({
      success: true,
      data: questions,
    });
  } catch (error: any) {
    const fallbackQuestions = getFallbackQuestionsForTopic(req.body);
    return res.json({
      success: true,
      data: fallbackQuestions,
      isFallback: true,
    });
  }
});

// 3. POST /api/ai/parse-raw-questions: AI Smart Importer for teacher's raw test text
app.post('/api/ai/parse-raw-questions', async (req: Request, res: Response) => {
  try {
    const { rawText, subjectId = 'toan', grade = 12, defaultTopic = 'Tổng hợp' } = req.body;

    if (!rawText || !rawText.trim()) {
      return res.status(400).json({ success: false, error: 'Vui lòng cung cấp văn bản câu hỏi.' });
    }

    const subjectSpec = KET_NOI_TRI_THUC_SUBJECT_SPECS[subjectId] || '';
    const prompt = `Bạn là trợ lý AI chuyên bóc tách và chuẩn hóa câu hỏi trắc nghiệm ôn thi THPT từ văn bản do giáo viên copy từ Word hoặc tài liệu đề thi, đối chiếu chuẩn SGK "Kết nối tri thức với cuộc sống" (GDPT 2018).
${subjectSpec}

Hãy phân tích đoạn văn bản sau đây và trích xuất thành danh sách các câu hỏi chuẩn định dạng JSON:

VĂN BẢN ĐẦU VÀO:
${rawText}

QUY TẮC PHÂN TÍCH:
1. Nhận diện dạng câu hỏi:
   - Dạng 'multiple_choice': Có 4 phương án A, B, C, D (options là mảng 4 chuỗi, correctAnswer là số index 0 đến 3 tương ứng A, B, C, D).
   - Dạng 'true_false': Có các ý a), b), c), d) dạng đúng/sai (subQuestions gồm 4 ý có label "a", "b", "c", "d" và isCorrect: true/false).
   - Dạng 'short_answer': Câu hỏi tính toán hoặc điền kết quả ngắn.
2. Tự động nhận diện Mức độ nhận thức (nhan_biet, thong_hieu, van_dung, van_dung_cao) và phân loại Chủ đề (topic) khớp với chương/chủ đề của SGK Kết nối tri thức với cuộc sống ở trên (nếu không rõ thì dùng "${defaultTopic}").
3. Chuẩn hóa thuật ngữ về đúng SGK Kết nối tri thức với cuộc sống (GDPT 2018) và chuẩn hóa câu dẫn trắc nghiệm (KHÔNG để câu hỏi trắc nghiệm kết thúc bằng "là gì" hoặc "thế nào", chuyển sang dạng "... nào sau đây?" hoặc "... là:"). Nếu trong đề có đáp án và lời giải, hãy trích xuất vào "explanation" và "correctAnswer". Nếu không có đáp án sẵn, hãy tự giải chính xác theo SGK Kết nối tri thức để điền đáp án đúng và giải thích ngắn gọn có dẫn chiếu Chương/Bài!

TRẢ VỀ MẢNG JSON CÁC CÂU HỎI:
[
  {
    "id": "parsed_1",
    "subjectId": "${subjectId}",
    "grade": ${grade},
    "topic": "${defaultTopic}",
    "type": "multiple_choice",
    "difficulty": "thong_hieu",
    "content": "Nội dung câu hỏi...",
    "options": ["A. ...", "B. ...", "C. ...", "D. ..."],
    "correctAnswer": 0,
    "explanation": "Lời giải chi tiết..."
  }
]`;

    const response = await generateContentWithRetry({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });

    const rawParsed = extractJsonFromText(response.text || '[]');
    const parsedQuestions = Array.isArray(rawParsed) ? normalizeMultipleChoiceQuestions(rawParsed) : rawParsed;
    return res.json({
      success: true,
      data: parsedQuestions,
    });
  } catch (error: any) {
    const parsedQuestions = normalizeMultipleChoiceQuestions(
      parseRawQuestionsWithRegex(
        req.body?.rawText,
        req.body?.subjectId,
        req.body?.grade,
        req.body?.defaultTopic
      )
    );
    return res.json({
      success: true,
      data: parsedQuestions,
      isFallback: true,
    });
  }
});

function buildExamParseStats(questions: any[]) {
  let fromFormatting = 0;
  let fromAnswerKey = 0;
  let aiAnalyzed = 0;
  let unresolved = 0;

  for (const q of questions) {
    if (q.answerSource === 'formatting' || (q.detectedFromFormatting && !q.answerSource)) {
      fromFormatting++;
    } else if (q.answerSource === 'answer_key') {
      fromAnswerKey++;
    } else if (q.answerSource === 'ai_analyzed') {
      aiAnalyzed++;
    } else if (q.answerSource === 'unresolved' || q.answerSource === 'needs_ai_solve') {
      unresolved++;
    } else {
      aiAnalyzed++;
    }
  }

  return {
    total: questions.length,
    fromFormatting,
    fromAnswerKey,
    aiAnalyzed,
    unresolved,
  };
}

function buildExamParseMessage(fileName: string, fileLabel: string, stats: ReturnType<typeof buildExamParseStats>): string {
  if (stats.total === 0) {
    return `Không tìm thấy câu hỏi nào trong ${fileLabel} "${fileName}".`;
  }
  if (stats.fromFormatting === stats.total) {
    return `Đã bóc tách ${stats.total} câu hỏi từ ${fileLabel} với đáp án nhận diện từ định dạng gạch chân / tô màu.`;
  }
  if (stats.fromFormatting === 0 && stats.fromAnswerKey === 0 && stats.aiAnalyzed > 0) {
    if (stats.unresolved === 0) {
      return `Đề chưa có tô màu hay gạch chân đáp án — hệ thống đã tự động phân tích đề và thêm đáp án phù hợp cho toàn bộ ${stats.aiAnalyzed} câu hỏi.`;
    }
    return `Đề chưa có tô màu hay gạch chân đáp án — hệ thống đã phân tích và thêm đáp án cho ${stats.aiAnalyzed}/${stats.total} câu hỏi (còn ${stats.unresolved} câu cần kiểm tra lại).`;
  }

  const parts: string[] = [];
  if (stats.fromFormatting > 0) parts.push(`${stats.fromFormatting} câu từ gạch chân/tô màu`);
  if (stats.fromAnswerKey > 0) parts.push(`${stats.fromAnswerKey} câu từ bảng đáp án`);
  if (stats.aiAnalyzed > 0) parts.push(`${stats.aiAnalyzed} câu do AI tự động phân tích thêm đáp án`);
  if (stats.unresolved > 0) parts.push(`${stats.unresolved} câu chưa xác định đáp án`);
  return `Đã bóc tách ${stats.total} câu hỏi từ ${fileLabel} (${parts.join(', ')}).`;
}

// 3.5. POST /api/ai/parse-exam-file: Import questions directly from .docx or .pdf with underline/color detection OR automatic AI analysis
app.post('/api/ai/parse-exam-file', async (req: Request, res: Response) => {
  try {
    const {
      fileData,
      fileName = 'document',
      fileType = 'docx',
      subjectId = 'tinhoc',
      grade = 12,
      defaultTopic = 'Tổng hợp',
    } = req.body;

    if (!fileData) {
      return res.status(400).json({ success: false, error: 'Vui lòng cung cấp dữ liệu file.' });
    }

    // Strip data URL prefix if present
    const base64Clean = fileData.replace(/^data:[^;]+;base64,/, '');
    const fileBuffer = Buffer.from(base64Clean, 'base64');

    const isDocx = fileType === 'docx' || (fileName && fileName.toLowerCase().endsWith('.docx'));
    const isPdf = fileType === 'pdf' || (fileName && fileName.toLowerCase().endsWith('.pdf'));

    if (isDocx) {
      const { enrichedText } = extractDocxEnrichedText(fileBuffer);
      const hasFormattingMarks = /\[ĐÁP ÁN ĐÚNG\]|<u>/i.test(enrichedText);
      const hasTrailingKey = /(?:^|\n)\s*(?:ĐÁP ÁN|BẢNG ĐÁP ÁN|HƯỚNG DẪN CHẤM)\b/i.test(enrichedText);
      let parsedQuestions: any[] = [];
      let usedAi = false;

      // Try AI parsing with enriched text
      try {
        const subjectSpec = KET_NOI_TRI_THUC_SUBJECT_SPECS[subjectId] || '';
        const formattingGuidance = hasFormattingMarks
          ? `LƯU Ý VỀ ĐỊNH DẠNG TRONG TÀI LIỆU:
- Hệ thống đã quét và gắn thẻ [ĐÁP ÁN ĐÚNG] hoặc <u>...</u> tại các phương án/ý được gạch chân, tô màu chữ hoặc tô nền highlight.
- Nếu câu hỏi có thẻ đánh dấu [ĐÁP ÁN ĐÚNG] / <u>...</u> -> BẮT BUỘC chọn đúng đáp án đó và gán "detectedFromFormatting": true, "answerSource": "formatting".
- Nếu câu hỏi KHÔNG có thẻ đánh dấu nhưng tài liệu có bảng Đáp án đi kèm -> gán theo bảng đáp án và đặt "detectedFromFormatting": false, "answerSource": "answer_key".
- Nếu câu hỏi nào KHÔNG có bất kỳ đánh dấu hay đáp án sẵn -> PHẢI tự phân tích đề bài và giải chính xác để thêm đáp án phù hợp, gán "detectedFromFormatting": false, "answerSource": "ai_analyzed".`
          : `LƯU Ý QUAN TRỌNG — ĐỀ TẢI LÊN CHƯA CÓ TÔ MÀU HAY GẠCH CHÂN ĐÁP ÁN:
- Trong tài liệu Word này KHÔNG có phương án nào được gạch chân hay tô màu.
- Nếu tài liệu có mục/bảng ĐÁP ÁN ở cuối -> đối chiếu theo bảng đáp án đó và gán "detectedFromFormatting": false, "answerSource": "answer_key".
- Nếu KHÔNG có đáp án sẵn -> BẮT BUỘC tự động phân tích sâu nội dung đề bài, dữ kiện và các phương án theo SGK "Kết nối tri thức với cuộc sống" (GDPT 2018) để giải và thêm ĐÁP ÁN ĐÚNG CHÍNH XÁC nhất cho từng câu, viết giải thích bắt đầu bằng "AI tự động phân tích đề: ..." và gán "detectedFromFormatting": false, "answerSource": "ai_analyzed". TUYỆT ĐỐI KHÔNG mặc định toàn bộ là đáp án A (0)!`;

        const prompt = `Bạn là chuyên gia khảo thí và số hóa đề thi tốt nghiệp THPT của Bộ GD&ĐT theo chuẩn SGK "Kết nối tri thức với cuộc sống" (GDPT 2018).
${subjectSpec}
Chúng tôi cung cấp nội dung đề thi được trích xuất từ file Word (.docx) của giáo viên.
${formattingGuidance}

NHIỆM VỤ BẮT BUỘC:
1. Câu hỏi trắc nghiệm 4 lựa chọn ('multiple_choice'):
   - "options": mảng 4 chuỗi ["A. ...", "B. ...", "C. ...", "D. ..."].
   - "correctAnswer": số nguyên 0, 1, 2 hoặc 3 tương ứng A, B, C, D.
2. Câu hỏi Đúng / Sai ('true_false' - 4 ý a, b, c, d):
   - "subQuestions": 4 đối tượng { id: "a", label: "a", content: "...", isCorrect: true/false, explanation: "..." }.
3. Câu hỏi trả lời ngắn ('short_answer'):
   - "correctAnswer": chuỗi kết quả số hoặc từ khóa chính xác.
4. Xóa bỏ hoàn toàn các ký hiệu [ĐÁP ÁN ĐÚNG], <u>, </u> khỏi nội dung câu hỏi và phương án trước khi trả về JSON.
5. Phân loại "topic" khớp với chương/chủ đề của SGK Kết nối tri thức với cuộc sống ở trên.${subjectId === 'hoahoc' ? `
6. ĐỊNH DẠNG CHUẨN CÔNG THỨC & BẢNG MÔN HÓA HỌC (escape dấu \\\\ kép trong JSON):
   - Công thức, ion, phức chất, trạng thái (s/l/g/aq), oleum: "$\\\\ce{Ca^2+(aq)}$", "$\\\\ce{[Cu(OH2)6]^2+}$", "$\\\\ce{Zn(s) + CuSO4(aq) -> ZnSO4(aq) + Cu(s)}$", "$\\\\ce{H2SO4.nSO3}$".
   - Mũi tên có điều kiện trên/dưới: "$\\\\ce{C2H4 + H2O ->[H3PO4, t^\\\\circ] C2H5OH}$", "$\\\\ce{H2(g) + I2(g) <=>[t^\\\\circ] 2HI(g)}$", "$\\\\ce{2NaCl(aq) + 2H2O(l) ->[\\\\text{điện phân}][\\\\text{có màng ngăn}] 2NaOH(aq) + H2(g) + Cl2(g)}$".
   - Carbocation/carbanion/gốc tự do: "$\\\\ce{(CH3)3C+}$", "$\\\\ce{(CH3)2CH-}$", "$\\\\ce{^\\\\bullet CH3}$".
   - Nhiệt động/điện hóa/cấu hình e/đơn vị/phân số: "$\\\\Delta_f H^\\\\circ_{298}$", "$\\\\Delta_r H^\\\\circ_{298}$", "$E_{\\\\text{pin}}^\\\\circ = E_1^\\\\circ - E_2^\\\\circ$", "$1s^22s^22p^63s^23p^2$", "$K_C = \\\\frac{[\\\\ce{HI}]^2}{[\\\\ce{H2}][\\\\ce{I2}]}$", "$q\\\\% = \\\\frac{C_1 - C_2}{C_1} \\\\times 100\\\\%$", "$\\\\text{kJ}\\\\cdot\\\\text{mol}^{-1}$", "$\\\\text{mol}\\\\cdot\\\\text{L}^{-1}$", "$\\\\text{cm}^{-1}$".
   - Bảng số liệu (phổ IR, nhiệt tạo thành): trình bày bằng bảng Markdown GFM (| Cột 1 | Cột 2 |\\n| --- | --- |\\n| ... | ... |).` : ''}

NỘI DUNG TÀI LIỆU TRÍCH XUẤT TỪ FILE WORD:
${enrichedText.slice(0, 32000)}

TRẢ VỀ DUY NHẤT MẢNG JSON DANH SÁCH CÂU HỎI (không kèm markdown ngoài JSON):
[
  {
    "id": "docx_q1",
    "subjectId": "${subjectId}",
    "grade": ${grade},
    "topic": "${defaultTopic}",
    "type": "multiple_choice",
    "difficulty": "thong_hieu",
    "content": "Nội dung câu hỏi...",
    "options": ["A. ...", "B. ...", "C. ...", "D. ..."],
    "correctAnswer": 0,
    "explanation": "Giải thích rõ tại sao phương án đó là đáp án đúng (căn cứ SGK Kết nối tri thức)...",
    "detectedFromFormatting": ${hasFormattingMarks},
    "answerSource": "${hasFormattingMarks ? 'formatting' : hasTrailingKey ? 'answer_key' : 'ai_analyzed'}"
  }
]`;

        const response = await generateContentWithRetry(
          {
            model: 'gemini-4-hydrogen',
            contents: prompt,
            config: {
              responseMimeType: 'application/json',
            },
          },
          1,
          20000
        );

        const aiResult = extractJsonFromText(response.text || '[]');
        if (Array.isArray(aiResult) && aiResult.length > 0) {
          parsedQuestions = aiResult.map((q: any) => {
            const validMc =
              q.type !== 'multiple_choice' ||
              (typeof q.correctAnswer === 'number' && q.correctAnswer >= 0 && q.correctAnswer <= 3);
            const validSa =
              q.type !== 'short_answer' || String(q.correctAnswer ?? '').trim().length > 0;
            const validTf =
              q.type !== 'true_false' ||
              (Array.isArray(q.subQuestions) &&
                q.subQuestions.length > 0 &&
                q.subQuestions.every((sq: any) => typeof sq?.isCorrect === 'boolean'));

            let answerSource = q.answerSource;
            if (!['formatting', 'answer_key', 'ai_analyzed', 'unresolved'].includes(answerSource)) {
              answerSource = q.detectedFromFormatting
                ? 'formatting'
                : hasTrailingKey
                ? 'answer_key'
                : 'ai_analyzed';
            }
            if (!validMc || !validSa || !validTf) {
              answerSource = 'needs_ai_solve';
            }
            const synthesizedExplanation =
              (q.explanation || '').trim() ||
              (q.type === 'true_false' && Array.isArray(q.subQuestions)
                ? q.subQuestions
                    .map((sq: any) => `${sq.label}) ${sq.isCorrect ? 'Đúng' : 'Sai'}${sq.explanation ? ` (${sq.explanation})` : ''}`)
                    .join('; ')
                : '');
            return {
              ...q,
              explanation: synthesizedExplanation,
              detectedFromFormatting: answerSource === 'formatting',
              answerSource,
            };
          });
          usedAi = true;
        }
      } catch (aiErr) {
        console.warn('AI Docx parse fallback to local enriched parser + AI auto-solve:', aiErr);
      }

      // If AI failed or returned empty, extract structure locally and auto-solve any unmarked questions
      if (!parsedQuestions || parsedQuestions.length === 0) {
        parsedQuestions = parseQuestionsFromEnrichedText(enrichedText, subjectId, grade, defaultTopic);
      }

      if (parsedQuestions.some((q) => q.answerSource === 'needs_ai_solve' || q.answerSource === 'unresolved')) {
        parsedQuestions = await autoSolveUnansweredQuestions(parsedQuestions, subjectId, grade);
        if (parsedQuestions.some((q) => q.answerSource === 'ai_analyzed')) {
          usedAi = true;
        }
      }

      parsedQuestions = normalizeMultipleChoiceQuestions(parsedQuestions);
      const stats = buildExamParseStats(parsedQuestions);

      return res.json({
        success: true,
        data: parsedQuestions,
        totalCount: parsedQuestions.length,
        fileType: 'docx',
        fileName,
        usedAi,
        stats,
        message: buildExamParseMessage(fileName, 'file Word (.docx)', stats),
      });
    } else if (isPdf) {
      let parsedQuestions: any[] = [];
      let usedAi = false;

      // Pre-extract text layer fast via unpdf (used as fallback or to skip oversized multimodal timeout)
      const rawPdfText = await extractPdfText(fileBuffer);
      const localPdfQuestions = parseQuestionsFromEnrichedText(rawPdfText, subjectId, grade, defaultTopic);

      const hasLocalTextQuestions = localPdfQuestions.length > 0;
      const nowMs = Date.now();
      const bothModelsCooling = nowMs < hydrogenCooldownUntil && nowMs < flashLiteCooldownUntil;

      // Keep total PDF request time strictly under reverse-proxy timeouts (~25-30s)
      const pdfDeadline = Date.now() + (hasLocalTextQuestions ? 9500 : 18000);

      // If both AI models recently timed out/503 AND we already extracted valid PDF questions via unpdf, return immediately
      if (!(hasLocalTextQuestions && bothModelsCooling)) {
        // Try Gemini multimodal with a compact, low-latency extraction prompt (explanations solved client-side if missing)
        try {
          const prompt = `Trích xuất nhanh toàn bộ câu hỏi từ PDF môn ${subjectId} lớp ${grade} thành mảng JSON duy nhất.
QUY TẮC:
- Nếu đáp án có gạch chân/tô màu/highlight -> "answerSource":"formatting","detectedFromFormatting":true.
- Nếu cuối file có bảng ĐÁP ÁN -> "answerSource":"answer_key".
- Nếu chưa có đáp án -> chọn tạm "correctAnswer":0 và "answerSource":"needs_ai_solve" (để hệ thống giải sau), KHÔNG viết explanation dài (để "" hoặc <12 từ).
- multiple_choice: "options":["A. ...","B. ...","C. ...","D. ..."],"correctAnswer":0..3.
- true_false: "subQuestions":[{"id":"a","label":"a","content":"...","isCorrect":true},...].
- short_answer: "correctAnswer":"...".${subjectId === 'hoahoc' ? `
- HÓA HỌC (escape \\\\ kép trong JSON): dùng "$\\\\ce{...}$" cho công thức/ion/phức chất/trạng thái/mũi tên điều kiện ("$\\\\ce{Ca^2+(aq)}$", "$\\\\ce{[Cu(OH2)6]^2+}$", "$\\\\ce{C2H4 + H2O ->[H3PO4, t^\\\\circ] C2H5OH}$", "$\\\\ce{2NaCl(aq) + 2H2O(l) ->[\\\\text{điện phân}][\\\\text{có màng ngăn}] 2NaOH(aq) + H2(g) + Cl2(g)}$", "$\\\\ce{H2SO4.nSO3}$", "$\\\\ce{(CH3)3C+}$", "$\\\\Delta_f H^\\\\circ_{298}$", "$E_{\\\\text{pin}}^\\\\circ$"); bảng số liệu dùng Markdown GFM (| --- | --- |).` : ''}
JSON: [{"id":"pdf_q1","subjectId":"${subjectId}","grade":${grade},"topic":"${defaultTopic}","type":"multiple_choice","difficulty":"thong_hieu","content":"...","options":["A. ...","B. ...","C. ...","D. ..."],"correctAnswer":0,"explanation":"","detectedFromFormatting":false,"answerSource":"needs_ai_solve"}]`;

          const remainingBudget = Math.max(1500, pdfDeadline - Date.now());
          const response = await generateContentWithRetry(
            {
              model: 'gemini-4-hydrogen',
              contents: [
                {
                  role: 'user',
                  parts: [
                    {
                      inlineData: {
                        mimeType: 'application/pdf',
                        data: base64Clean,
                      },
                    },
                    {
                      text: prompt,
                    },
                  ],
                },
              ],
              config: {
                responseMimeType: 'application/json',
              },
            },
            1,
            remainingBudget
          );

          const aiResult = extractJsonFromText(response.text || '[]');
          if (Array.isArray(aiResult) && aiResult.length > 0) {
            parsedQuestions = aiResult.map((q: any) => {
              const validMc =
                q.type !== 'multiple_choice' ||
                (typeof q.correctAnswer === 'number' && q.correctAnswer >= 0 && q.correctAnswer <= 3);
              const validSa =
                q.type !== 'short_answer' || String(q.correctAnswer ?? '').trim().length > 0;
              const validTf =
                q.type !== 'true_false' ||
                (Array.isArray(q.subQuestions) &&
                  q.subQuestions.length > 0 &&
                  q.subQuestions.every((sq: any) => typeof sq?.isCorrect === 'boolean'));

              let answerSource = q.answerSource;
              if (!['formatting', 'answer_key', 'ai_analyzed', 'needs_ai_solve', 'unresolved'].includes(answerSource)) {
                answerSource = q.detectedFromFormatting ? 'formatting' : 'needs_ai_solve';
              }
              if (!validMc || !validSa || !validTf) {
                answerSource = 'needs_ai_solve';
              }
              const synthesizedExplanation =
                (q.explanation || '').trim() ||
                (q.type === 'true_false' && Array.isArray(q.subQuestions)
                  ? q.subQuestions
                      .map((sq: any) => `${sq.label}) ${sq.isCorrect ? 'Đúng' : 'Sai'}${sq.explanation ? ` (${sq.explanation})` : ''}`)
                      .join('; ')
                  : '');
              return {
                ...q,
                explanation: synthesizedExplanation,
                detectedFromFormatting: answerSource === 'formatting',
                answerSource,
              };
            });
            usedAi = true;
          }
        } catch (aiErr: any) {
          console.info('PDF multimodal switched to unpdf text extractor:', aiErr?.message || aiErr);
        }
      }

      // If multimodal failed, skipped due to cooldown, or timed out, use pre-extracted normalized unpdf questions immediately
      if (!parsedQuestions || parsedQuestions.length === 0) {
        parsedQuestions = localPdfQuestions;
      }

      // Only solve inline if there is plenty of time budget remaining and batch is small;
      // otherwise return 200 OK immediately so the client solves remaining items in smooth chunks of 10
      const pendingSolve = parsedQuestions.filter(
        (q) => q.answerSource === 'needs_ai_solve' || q.answerSource === 'unresolved'
      );
      if (pendingSolve.length > 0 && pendingSolve.length <= 6 && Date.now() < pdfDeadline - 6000) {
        parsedQuestions = await autoSolveUnansweredQuestions(parsedQuestions, subjectId, grade);
        if (parsedQuestions.some((q) => q.answerSource === 'ai_analyzed')) {
          usedAi = true;
        }
      }

      parsedQuestions = normalizeMultipleChoiceQuestions(parsedQuestions);
      const stats = buildExamParseStats(parsedQuestions);

      return res.json({
        success: true,
        data: parsedQuestions,
        totalCount: parsedQuestions.length,
        fileType: 'pdf',
        fileName,
        usedAi,
        stats,
        message: buildExamParseMessage(fileName, 'file PDF', stats),
      });
    } else {
      return res.status(400).json({
        success: false,
        error: 'Định dạng file không được hỗ trợ. Vui lòng tải lên file .docx hoặc .pdf.',
      });
    }
  } catch (error: any) {
    console.error('File parsing error:', error);
    return res.status(500).json({
      success: false,
      error: `Lỗi bóc tách file: ${error?.message || 'Không thể xử lý file.'}`,
    });
  }
});

// 3.6. POST /api/ai/solve-questions: Analyze and add answers for unmarked questions
app.post('/api/ai/solve-questions', async (req: Request, res: Response) => {
  try {
    const { questions = [], subjectId = 'tinhoc', grade = 12 } = req.body;
    if (!Array.isArray(questions) || questions.length === 0) {
      return res.status(400).json({ success: false, error: 'Danh sách câu hỏi trống.' });
    }

    const markedForSolve = questions.map((q: any) => ({
      ...q,
      answerSource: 'needs_ai_solve',
    }));

    const solved = await autoSolveUnansweredQuestions(markedForSolve, subjectId, grade);
    const resolvedCount = solved.filter((q) => q.answerSource === 'ai_analyzed').length;

    return res.json({
      success: true,
      data: solved,
      resolvedCount,
      message:
        resolvedCount > 0
          ? `Hệ thống đã phân tích đề và tự động thêm đáp án cho ${resolvedCount}/${questions.length} câu hỏi.`
          : 'Không thể kết nối AI để phân tích đáp án lúc này. Vui lòng kiểm tra cấu hình hoặc thử lại.',
    });
  } catch (error: any) {
    console.error('Error auto-solving questions:', error);
    return res.status(500).json({
      success: false,
      error: error?.message || 'Lỗi khi phân tích đề và thêm đáp án tự động.',
    });
  }
});

// 3.5 POST /api/ai/verify-questions: Automatically check accuracy, answer correctness, and exam standards
app.post('/api/ai/verify-questions', async (req: Request, res: Response) => {
  try {
    const { questions = [], subjectId = 'tinhoc', grade = 12 } = req.body;

    if (!Array.isArray(questions) || questions.length === 0) {
      return res.json({
        success: true,
        data: [],
        message: 'Không có câu hỏi nào để thẩm định.',
      });
    }

    // Limit batch size to 30 for token efficiency; split if necessary
    const batchToVerify = questions.slice(0, 30);

    const questionsSummary = batchToVerify.map((q: any, idx: number) => {
      let optStr = '';
      if (q.options && Array.isArray(q.options)) {
        optStr = q.options.map((opt: string, i: number) => `   ${String.fromCharCode(65 + i)}. ${opt}`).join('\n');
      }
      let subStr = '';
      if (q.subQuestions && Array.isArray(q.subQuestions)) {
        subStr = q.subQuestions.map((sq: any) => `   ${sq.label || 'ý'}). ${sq.content} -> [Đã đánh dấu: ${sq.isCorrect ? 'ĐÚNG' : 'SAI'}]`).join('\n');
      }

      return `[CÂU ${idx + 1}] (ID: ${q.id || `q_${idx + 1}`}, Loại: ${q.type || 'multiple_choice'}, Chủ đề: ${q.topic || 'Chung'})
Nội dung: ${q.content}
${optStr ? `Phương án:\n${optStr}` : ''}
${subStr ? `Các ý Đúng/Sai:\n${subStr}` : ''}
Đáp án hiện tại: ${q.type === 'multiple_choice' ? `${String.fromCharCode(65 + (Number(q.correctAnswer) || 0))} (chỉ số: ${q.correctAnswer})` : JSON.stringify(q.correctAnswer)}
Lời giải hiện có: ${q.explanation || '(Chưa có)'}
`;
    }).join('\n----------------------------------------\n');

    const subjectSpec = KET_NOI_TRI_THUC_SUBJECT_SPECS[subjectId] || '';
    const prompt = `Bạn là Hội đồng Thẩm định Quốc gia Đề thi Tốt nghiệp THPT của Bộ Giáo dục & Đào tạo.
NHIỆM VỤ: Thẩm định TỰ ĐỘNG ĐỘ CHÍNH XÁC HỌC THUẬT, ĐỘ BÁM SÁT BỘ SÁCH GIÁO KHOA "KẾT NỐI TRI THỨC VỚI CUỘC SỐNG" (GDPT 2018), TÍNH ĐÚNG ĐẮN CỦA ĐÁP ÁN, VÀ QUY CÁCH KHẢO THÍ cho các câu hỏi đưa vào ngân hàng.
Môn học: ${subjectId} - Khối lớp: ${grade}.
${subjectSpec}
${KNTT_STRICT_RULES}

QUY TẮC THẨM ĐỊNH CỰC KỲ NGHIÊM NGẶT:
1. ĐỘ CHÍNH XÁC CỦA ĐÁP ÁN (Trọng tâm cao nhất):
   - Phương án đang được đánh dấu đáp án đúng có THẬT SỰ ĐÚNG VỀ KHOA HỌC không?
   - Nếu tác giả đánh dấu sai (ví dụ đánh dấu A nhưng thực tế khoa học phải là B), BẮT BUỘC gán:
     "status": "error", "isAnswerAccurate": false, "suggestedAnswer": <chỉ số đúng 0-3>, "suggestedAnswerLabel": "Phương án B", và chỉ rõ lý do trong "issues".
   - Với câu Đúng / Sai: kiểm tra xem từng ý khẳng định có đúng sự thật không, ý nào bị đánh dấu sai tính đúng sai.
2. ĐỘ BÁM SÁT NỘI DUNG & YÊU CẦU CẦN ĐẠT (YCCĐ) SGK "KẾT NỐI TRI THỨC VỚI CUỘC SỐNG" (GDPT 2018 - BỘ GD&ĐT):
   - Câu hỏi có bám sát đúng nội dung bài học, thuật ngữ khoa học và YCCĐ tương ứng với mức độ nhận thức (Nhận biết / Thông hiểu / Vận dụng) của SGK Kết nối tri thức với cuộc sống không?
   - Nếu rơi vào nội dung CT 2006 đã bỏ (số phức, hàm trùng phương, tra Atlat Địa lí Việt Nam...), thuật ngữ bộ sách khác (Cánh Diều, Chân Trời Sáng Tạo), hoặc thuật ngữ cũ (Este, Lipit, Glucozơ, Saccarozơ, Xenlulozơ, Amino axit, Polime, ADN, ARN, Menđen...) thì PHẢI ghi rõ cảnh báo và hướng dẫn sửa trong "issues" (gán "status": "warning" nếu đáp án đúng nhưng dùng thuật ngữ cũ, hoặc "error" nếu sai kiến thức/ngoài chương trình GDPT 2018).
   - Câu hỏi có bị mơ hồ, thiếu dữ kiện, hay có 2 đáp án cùng đúng không?
3. QUY CÁCH KHẢO THÍ:
   - Câu hỏi trắc nghiệm ('multiple_choice') TUYỆT ĐỐI KHÔNG được kết thúc bằng các cụm từ "là gì" hoặc "thế nào" (kể cả "như thế nào" hay có dấu ?, :). Nếu phát hiện vi phạm, BẮT BUỘC gán "status": "error" và ghi rõ lỗi + gợi ý viết lại câu dẫn trong "issues".
   - KHÔNG nhận xét hoặc cảnh báo về độ dài kí tự giữa các phương án A, B, C, D.
4. ĐÁNH GIÁ CHUNG:
   - "status": "valid" (Chính xác hoàn hảo & bám sát 100% nội dung + YCCĐ SGK Kết nối tri thức), "warning" (Đáp án đúng nhưng diễn đạt/thuật ngữ cũ CT 2006 chưa tối ưu), "error" (Sai đáp án, sai kiến thức hoặc ngoài chương trình GDPT 2018).
   - "score": Điểm chất lượng từ 0 - 100.
   - "comment": Lời nhận xét chuyên môn ngắn gọn của chuyên gia thẩm định (1-2 câu).
   - "issues": Mảng các lưu ý cụ thể bằng tiếng Việt (không ghi lưu ý về độ dài kí tự phương án).
   - "improvedExplanation": Lời giải chi tiết giải thích rõ TẠI SAO phương án đó lại là đáp án đúng (ghi rõ căn cứ Chương/Bài trong SGK Kết nối tri thức với cuộc sống khi phù hợp).

DANH SÁCH CÂU HỎI CẦN THẨM ĐỊNH:
${questionsSummary}

TRẢ VỀ DUY NHẤT MẢNG JSON CÁC KẾT QUẢ THẨM ĐỊNH (đúng số lượng và thứ tự câu hỏi):
[
  {
    "questionId": "id_cua_cau",
    "status": "valid",
    "score": 95,
    "isAnswerAccurate": true,
    "suggestedAnswer": null,
    "suggestedAnswerLabel": null,
    "comment": "Câu hỏi chuẩn xác theo chương trình SGK, đáp án hoàn toàn chính xác.",
    "issues": [],
    "improvedExplanation": "Lời giải chi tiết chuẩn mực..."
  }
]`;

    let verificationList: any[] = [];
    try {
      const response = await generateContentWithRetry({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      });

      verificationList = extractJsonFromText(response.text || '[]');
    } catch (aiErr) {
      console.warn('AI question verification error, falling back to rule-based verification:', aiErr);
    }

    // Merge AI verification with baseline structural validation
    const results = batchToVerify.map((q: any, i: number) => {
      const baseVal = validateQuestion(q);
      const aiResult = Array.isArray(verificationList) ? verificationList.find((v: any) => v.questionId === q.id) || verificationList[i] : null;

      if (aiResult && aiResult.status) {
        const combinedIssues = Array.from(new Set([...(baseVal.issues || []), ...(Array.isArray(aiResult.issues) ? aiResult.issues : [])]));
        const finalStatus = baseVal.status === 'error' ? 'error' : (aiResult.status as 'valid' | 'warning' | 'error');
        return {
          questionId: q.id,
          validation: {
            status: finalStatus,
            checkedAt: new Date().toISOString(),
            checkedBy: 'ai' as const,
            score: typeof aiResult.score === 'number' ? Math.min(baseVal.score ?? 100, aiResult.score) : (finalStatus === 'valid' ? 95 : finalStatus === 'warning' ? 75 : 40),
            issues: combinedIssues,
            isAnswerAccurate: finalStatus !== 'error' && (aiResult.isAnswerAccurate ?? true),
            suggestedAnswer: aiResult.suggestedAnswer ?? null,
            suggestedAnswerLabel: aiResult.suggestedAnswerLabel ?? null,
            comment: aiResult.comment || 'Đã được thẩm định tự động bởi AI.',
            improvedExplanation: aiResult.improvedExplanation || q.explanation,
          },
        };
      }

      return {
        questionId: q.id,
        validation: baseVal,
      };
    });

    return res.json({
      success: true,
      data: results,
      totalChecked: results.length,
      message: `Đã thẩm định thành công ${results.length} câu hỏi bằng AI.`,
    });
  } catch (error: any) {
    console.error('Verify questions error:', error);
    return res.status(500).json({
      success: false,
      error: `Lỗi khi thẩm định câu hỏi: ${error?.message || 'Lỗi không xác định'}`,
    });
  }
});

// 4. POST /api/ai/tutor-explain: Ask AI Tutor for extra explanation or alternate method
app.post('/api/ai/tutor-explain', async (req: Request, res: Response) => {
  try {
    const { question, userAnswer, studentQuery } = req.body;

    const subjectSpec = KET_NOI_TRI_THUC_SUBJECT_SPECS[question?.subjectId] || '';
    const prompt = `Bạn là Gia Sư Luyện Thi Tốt Nghiệp THPT tận tâm, sâu sắc, giảng dạy bám sát 100% bộ sách giáo khoa "Kết nối tri thức với cuộc sống" (Chương trình GDPT 2018).
${subjectSpec}
Học sinh đang thắc mắc về câu hỏi sau đây:

MÔN: ${question.subjectId} - CHỦ ĐỀ: ${question.topic}
CÂU HỎI:
${question.content}

${question.options ? `CÁC LỰA CHỌN:\n${question.options.map((opt: string, i: number) => `${String.fromCharCode(65 + i)}. ${opt}`).join('\n')}` : ''}
${question.subQuestions ? `CÁC Ý ĐÚNG SAI:\n${question.subQuestions.map((sq: any) => `${sq.label}) ${sq.content} -> ${sq.isCorrect ? 'ĐÚNG' : 'SAI'}`).join('\n')}` : ''}

ĐÁP ÁN ĐÚNG CỦA ĐỀ: ${question.correctAnswer ?? 'Xem các ý'}
ĐÁP ÁN HỌC SINH ĐÃ CHỌN: ${JSON.stringify(userAnswer)}
CÂU HỎI / BĂN KHOĂN CỦA HỌC SINH: "${studentQuery || 'Giải thích vì sao em làm sai và cách làm nhanh nhất câu này'}"

Hãy trả lời cho học sinh bằng tiếng Việt sư phạm, thân thiện, sử dụng đúng thuật ngữ và danh pháp chuẩn SGK Kết nối tri thức với cuộc sống:
1. Chỉ rõ kiến thức câu này thuộc Chương/Bài nào trong SGK Kết nối tri thức với cuộc sống.
2. Phân tích bẫy / lỗi sai thường gặp mà học sinh hay mắc phải ở câu này.
3. Hướng dẫn phương pháp giải chuẩn từng bước mạch lạc.
4. Mẹo giải nhanh / bấm máy tính Casio (nếu là môn Toán/KHTN) và tóm tắt 1-2 công thức/định lý then chốt cần ghi nhớ.`;

    const response = await generateContentWithRetry({
      model: 'gemini-4-hydrogen',
      contents: prompt,
    });

    return res.json({
      success: true,
      explanation: response.text,
    });
  } catch (error: any) {
    const q = req.body?.question || {};
    return res.json({
      success: true,
      explanation: `**Hướng dẫn giải chuẩn SGK Kết nối tri thức môn ${q.subjectId || 'học'}:**\n\n${q.explanation || 'Xem lại định nghĩa, công thức và phương pháp giải trong Sách giáo khoa Kết nối tri thức với cuộc sống tương ứng.'}\n\n**Lời khuyên từ Gia sư:**\n- Luôn đọc kỹ yêu cầu của đề bài và đối chiếu định nghĩa chuẩn trong SGK Kết nối tri thức.\n- Kiểm tra lại từng bước biến đổi hoặc đối chiếu đáp án với các phương án nhiễu.`,
      isFallback: true,
    });
  }
});

// 4.5. POST /api/ai/generate-theory: Generate structured lesson theory summary aligned strictly with KNTT textbook
app.post('/api/ai/generate-theory', async (req: Request, res: Response) => {
  try {
    const subjectId = String(req.body?.subjectId || '').trim();
    const subjectName = String(req.body?.subjectName || subjectId).trim();
    const grade = Number(req.body?.grade);
    const topicTitle = String(req.body?.topicTitle || '').trim();
    const lessonTitle = String(req.body?.lessonTitle || '').trim();

    if (!subjectId || !lessonTitle || ![10, 11, 12].includes(grade)) {
      return res.status(400).json({
        success: false,
        error: 'Thiếu thông tin môn học, khối lớp (10/11/12) hoặc tên bài học.',
      });
    }

    const subjectSpec = KET_NOI_TRI_THUC_SUBJECT_SPECS[subjectId] || '';
    const isChemistry = subjectId === 'hoahoc';
    const isStem = ['toan', 'vatly', 'hoahoc'].includes(subjectId);

    const prompt = `Bạn là Giáo viên THPT giỏi, biên soạn TÀI LIỆU ÔN LÝ THUYẾT NGẮN GỌN, CHÍNH XÁC, DỄ NHỚ bám sát 100% sách giáo khoa "Kết nối tri thức với cuộc sống" (Chương trình GDPT 2018).
${subjectSpec}

THÔNG TIN BÀI HỌC:
- Môn học: ${subjectName} (${subjectId})
- Khối lớp: Lớp ${grade}
- Chủ đề / Chương: ${topicTitle || '(theo SGK)'}
- Bài học: ${lessonTitle}

YÊU CẦU NỘI DUNG:
- Đúng danh mục, thuật ngữ, danh pháp IUPAC (nếu là Hóa học) và trọng tâm thi tốt nghiệp THPT.
- Trình bày cô đọng, súc tích, có hệ thống; dùng bảng Markdown GFM (| Cột 1 | Cột 2 |\\n| --- | --- |) khi cần so sánh/phân loại.${
      isChemistry
        ? `
- QUY TẮC HÓA HỌC (escape \\\\ kép trong JSON): Dùng "$\\\\ce{...}$" cho MỌI công thức hóa học, ion, phức chất, trạng thái (s)/(l)/(g)/(aq), phương trình phản ứng và điều kiện trên/dưới mũi tên (ví dụ: "$\\\\ce{C2H4 + H2O ->[H3PO4, t^\\\\circ] C2H5OH}$", "$\\\\Delta_f H^\\\\circ_{298}$", "$E_{\\\\text{pin}}^\\\\circ$").`
        : isStem
        ? `
- QUY TẮC CÔNG THỨC TOÁN/LÍ (escape \\\\ kép trong JSON): Dùng LaTeX đặt trong cặp dấu "$...$" cho mọi biểu thức, phân số, vectơ, tích phân, đơn vị có số mũ.`
        : subjectId === 'tienganh'
        ? `
- QUY TẮC TIẾNG ANH: Dùng thẻ <u>...</u> nếu nhấn mạnh phát âm/trọng âm, giải thích ngữ pháp bằng tiếng Việt ngắn gọn kèm ví dụ tiếng Anh chuẩn.`
        : ''
    }

TRẢ VỀ DUY NHẤT 1 ĐỐI TƯỢNG JSON THEO CẤU TRÚC:
{
  "objectives": ["Mục tiêu / Yêu cầu cần đạt 1", "Mục tiêu 2", "Mục tiêu 3"],
  "keyPoints": [
    { "heading": "1. Khái niệm / Đặc điểm chính", "content": "Nội dung chi tiết, gạch đầu dòng bằng dấu - hoặc bảng Markdown..." },
    { "heading": "2. Tính chất / Nội dung trọng tâm", "content": "..." }
  ],
  "mindMap": {
    "center": "Tên ngắn gọn chủ đề trung tâm của bài học",
    "branches": [
      { "title": "Nhánh chính 1 (ngắn gọn)", "children": ["Ý khóa 1", "Ý khóa 2", "Ý khóa 3"] },
      { "title": "Nhánh chính 2 (ngắn gọn)", "children": ["Ý khóa 1", "Ý khóa 2"] }
    ]
  },
  "formulasOrExamples": [
    { "label": "Công thức / Phương trình / Ví dụ 1", "content": "Trình bày rõ công thức hoặc ví dụ kèm giải thích ngắn..." }
  ],
  "tipsAndMistakes": [
    "Mẹo ghi nhớ hoặc lỗi sai học sinh hay gặp 1",
    "Mẹo ghi nhớ hoặc lỗi sai 2"
  ],
  "quickCheck": [
    {
      "type": "multiple_choice",
      "difficulty": "nhan_biet",
      "question": "Câu hỏi trắc nghiệm mức Biết (nhận diện khái niệm, đặc điểm, công thức cơ bản)?",
      "options": ["Phương án A", "Phương án B", "Phương án C", "Phương án D"],
      "correctIndex": 0,
      "explanation": "Giải thích ngắn gọn vì sao phương án này đúng."
    },
    {
      "type": "multiple_choice",
      "difficulty": "thong_hieu",
      "question": "Câu hỏi trắc nghiệm mức Hiểu (phân biệt, so sánh, suy luận ngắn, giải thích bản chất)?",
      "options": ["Phương án A", "Phương án B", "Phương án C", "Phương án D"],
      "correctIndex": 1,
      "explanation": "Giải thích ngắn gọn vì sao phương án này đúng."
    },
    {
      "type": "true_false",
      "difficulty": "thong_hieu",
      "question": "Cho tình huống/ngữ cảnh thực tế gắn với bài học. Xét tính đúng/sai của các nhận định sau:",
      "subQuestions": [
        { "id": "a", "label": "a", "content": "Nhận định a", "isCorrect": true, "explanation": "Đúng vì... (nêu rõ căn cứ SGK/công thức)." },
        { "id": "b", "label": "b", "content": "Nhận định b", "isCorrect": false, "explanation": "Sai vì..., chỗ sai là... và nội dung đúng phải là..." },
        { "id": "c", "label": "c", "content": "Nhận định c", "isCorrect": true, "explanation": "Đúng vì..." },
        { "id": "d", "label": "d", "content": "Nhận định d", "isCorrect": false, "explanation": "Sai vì..." }
      ],
      "explanation": "Tổng kết ngắn gọn căn cứ SGK Kết nối tri thức của bài học."
    }${
      new Set(['toan', 'vatly', 'hoahoc', 'sinhhoc', 'diali']).has(subjectId)
        ? `,
    {
      "type": "short_answer",
      "difficulty": "van_dung",
      "question": "Câu hỏi trả lời ngắn yêu cầu tính toán ra một giá trị số cụ thể (nêu rõ đơn vị và quy tắc làm tròn nếu có)?",
      "correctAnswer": "12,5",
      "explanation": "Trình bày rõ các bước tính để ra đáp án chuẩn."
    }`
        : ''
    }
  ]
}
YÊU CẦU SỐ LƯỢNG BẮT BUỘC:
- 3-4 ý objectives
- 3-5 mục keyPoints
- 1 mindMap (center ngắn gọn + 4-5 nhánh chính súc tích bám sát keyPoints, mỗi nhánh 2-4 từ khóa ngắn dưới 12 từ)
- 2-4 mục formulasOrExamples
- 2-3 mục tipsAndMistakes
- Mảng "quickCheck" PHẢI CÓ ĐÚNG ${new Set(['toan', 'vatly', 'hoahoc', 'sinhhoc', 'diali']).has(subjectId) ? '8 CÂU' : '7 CÂU'} theo đúng thứ tự và cơ cấu sau:
  + 3 câu đầu: "type": "multiple_choice", "difficulty": "nhan_biet" (mức Biết).
  + 2 câu tiếp theo: "type": "multiple_choice", "difficulty": "thong_hieu" (mức Hiểu).
  + 2 câu tiếp theo: "type": "true_false", "difficulty": "thong_hieu" (2 tình huống/ngữ cảnh KHÁC NHAU bám sát bài học), MỖI câu gồm ĐÚNG 4 ý a, b, c, d có cả nhận định đúng và sai; mỗi ý BẮT BUỘC có "explanation" nêu rõ TẠI SAO nhận định đó đúng (Đúng vì...) hoặc TẠI SAO sai (Sai vì..., chỗ sai là... và sửa lại đúng là...).${
    new Set(['toan', 'vatly', 'hoahoc', 'sinhhoc', 'diali']).has(subjectId)
      ? '\n  + 1 câu cuối: "type": "short_answer", "difficulty": "van_dung" (dạng trả lời ngắn theo chuẩn thi tốt nghiệp THPT), trường "correctAnswer" CHỈ chứa giá trị số hoặc kết quả rất ngắn gọn (tối đa 4 kí tự số nếu có thể, ví dụ "12,5", "42", "-3", "0,75"), trường "explanation" hướng dẫn giải chi tiết từng bước.'
      : ''
  }
- Với câu multiple_choice: 4 options KHÔNG ghi tiền tố A./B./C./D., độ dài tương đồng nhau.`;

    const includeShortAnswer = new Set(['toan', 'vatly', 'hoahoc', 'sinhhoc', 'diali']).has(subjectId);

    const response = await generateContentWithRetry(
      {
        model: 'gemini-3.5-flash-lite',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
        },
      },
      1,
      35000
    );

    const parsed = extractJsonFromText(response.text || '{}');
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.keyPoints) || parsed.keyPoints.length === 0) {
      throw new Error('INVALID_THEORY_JSON');
    }

    const cleanArr = (arr: any) => (Array.isArray(arr) ? arr.filter(Boolean) : []);
    const keyPoints = cleanArr(parsed.keyPoints).map((k: any) => ({
      heading: String(k?.heading || 'Kiến thức trọng tâm'),
      content: String(k?.content || ''),
    }));

    const rawBranches = cleanArr(parsed.mindMap?.branches)
      .slice(0, 6)
      .map((b: any) => ({
        title: String(b?.title || '').trim(),
        children: cleanArr(b?.children)
          .slice(0, 5)
          .map((c: any) => String(c || '').trim())
          .filter(Boolean),
      }))
      .filter((b: { title: string; children: string[] }) => b.title.length > 0);

    const mindMap =
      rawBranches.length > 0
        ? {
            center: String(parsed.mindMap?.center || lessonTitle).trim(),
            branches: rawBranches,
          }
        : undefined;

    const rawQuickCheck = cleanArr(parsed.quickCheck);
    const normalizedMc: any[] = [];
    const normalizedTf: any[] = [];
    const normalizedSa: any[] = [];

    for (const q of rawQuickCheck) {
      if (!q?.question) continue;
      if (q.type === 'true_false' && Array.isArray(q.subQuestions) && q.subQuestions.length > 0) {
        const subQuestions = q.subQuestions.slice(0, 4).map((sq: any, sIdx: number) => {
          const fallbackLabel = String.fromCharCode(97 + sIdx);
          const lbl = String(sq?.label || sq?.id || fallbackLabel)
            .replace(/[).:\s]+$/g, '')
            .trim()
            .toLowerCase() || fallbackLabel;
          const isCorrect = Boolean(sq?.isCorrect);
          return {
            id: lbl,
            label: lbl,
            content: String(sq?.content || '').trim(),
            isCorrect,
            explanation: String(
              sq?.explanation ||
                (isCorrect
                  ? 'Đúng theo nội dung kiến thức SGK Kết nối tri thức.'
                  : 'Sai so với nội dung kiến thức SGK Kết nối tri thức.')
            ).trim(),
          };
        }).filter((sq: any) => sq.content.length > 0);

        if (subQuestions.length >= 2) {
          normalizedTf.push({
            type: 'true_false',
            difficulty: 'thong_hieu',
            question: String(q.question).trim(),
            options: [],
            correctIndex: 0,
            subQuestions,
            explanation: String(q.explanation || '').trim(),
          });
        }
      } else if (q.type === 'short_answer' || (includeShortAnswer && q.correctAnswer !== undefined && !Array.isArray(q.options))) {
        const ans = String(q.correctAnswer ?? '').trim();
        if (ans.length > 0) {
          normalizedSa.push({
            type: 'short_answer',
            difficulty: 'van_dung',
            question: String(q.question).trim(),
            options: [],
            correctIndex: 0,
            correctAnswer: ans,
            explanation: String(q.explanation || '').trim(),
          });
        }
      } else if (Array.isArray(q.options) && q.options.length >= 2) {
        const rawDiff = String(q.difficulty || '').toLowerCase();
        const inferredDiff: 'nhan_biet' | 'thong_hieu' =
          rawDiff.includes('hieu') || rawDiff.includes('hiểu') || rawDiff === 'thong_hieu'
            ? 'thong_hieu'
            : rawDiff.includes('biet') || rawDiff.includes('biết') || rawDiff === 'nhan_biet'
            ? 'nhan_biet'
            : normalizedMc.length < 3
            ? 'nhan_biet'
            : 'thong_hieu';

        normalizedMc.push({
          type: 'multiple_choice',
          difficulty: inferredDiff,
          question: String(q.question).trim(),
          options: q.options
            .slice(0, 4)
            .map((o: any) => String(o).replace(/^\s*[A-D][.:\)/]\s*/i, '').trim()),
          correctIndex:
            typeof q.correctIndex === 'number' && q.correctIndex >= 0 && q.correctIndex <= 3
              ? q.correctIndex
              : 0,
          explanation: String(q.explanation || '').trim(),
        });
      }
    }

    const knowMc = normalizedMc.filter((q) => q.difficulty === 'nhan_biet');
    const understandMc = normalizedMc.filter((q) => q.difficulty === 'thong_hieu');
    const orderedMc = [...knowMc, ...understandMc]
      .slice(0, 5)
      .map((q, idx) => ({
        ...q,
        difficulty: idx < 3 ? 'nhan_biet' : 'thong_hieu',
      }));
    const quickCheck = [
      ...orderedMc,
      ...normalizedTf.slice(0, 2),
      ...(includeShortAnswer ? normalizedSa.slice(0, 1) : []),
    ];

    const normalized = {
      objectives: cleanArr(parsed.objectives).map((x: any) => String(x)),
      keyPoints,
      mindMap,
      formulasOrExamples: cleanArr(parsed.formulasOrExamples).map((f: any) => ({
        label: String(f?.label || 'Công thức / Ví dụ'),
        content: String(f?.content || ''),
      })),
      tipsAndMistakes: cleanArr(parsed.tipsAndMistakes).map((x: any) => String(x)),
      quickCheck,
    };

    const reqUserId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
    if (reqUserId) {
      appendActivityLog(
        reqUserId,
        'theory_generate',
        `Tạo tóm tắt lý thuyết: "${lessonTitle}" (${subjectName} - Lớp ${grade})`
      );
    }

    return res.json({
      success: true,
      data: normalized,
    });
  } catch (error: any) {
    const msg = String(error?.message || error || '');
    const isTimeout = msg.includes('TIMEOUT') || msg.includes('503') || msg.includes('429');
    console.warn('Theory generation error:', msg);
    return res.status(isTimeout ? 503 : 500).json({
      success: false,
      error: isTimeout
        ? 'Hệ thống AI đang bận hoặc quá thời gian chờ. Vui lòng bấm Thử lại sau vài giây.'
        : 'Không thể tạo tóm tắt lý thuyết cho bài học này. Vui lòng thử lại.',
    });
  }
});

// ============================================================================
// 5. PERSISTENT SHARED EXAMS & STUDENT SUBMISSIONS (LINK / QR CODE PORTAL)
// ============================================================================
const DATA_DIR = path.join(os.tmpdir(), 'onthi_thpt_shared_data');
const SHARED_STORE_PATH = path.join(DATA_DIR, 'shared_store.json');

interface UserActivityRecord {
  userId: string;
  totalActiveSeconds: number;
  lastLoginAt?: string;
  lastSeenAt?: string;
  aiExamsGenerated: number;
  sessionsCount: number;
}

type ActivityActionType =
  | 'login'
  | 'logout'
  | 'exam_generate'
  | 'exam_save'
  | 'exam_share'
  | 'exam_delete'
  | 'exam_rename'
  | 'theory_generate'
  | 'password_change'
  | 'tab_visit';

const ALLOWED_ACTIVITY_ACTIONS: ReadonlySet<string> = new Set<ActivityActionType>([
  'login',
  'logout',
  'exam_generate',
  'exam_save',
  'exam_share',
  'exam_delete',
  'exam_rename',
  'theory_generate',
  'password_change',
  'tab_visit',
]);

interface ActivityLogEntry {
  id: string;
  userId: string;
  username: string;
  userName: string;
  role: string;
  subjectId?: string;
  action: ActivityActionType;
  detail: string;
  createdAt: string;
}

interface SharedStoreData {
  exams: any[];
  submissions: any[];
  users: any[];
  activity: Record<string, UserActivityRecord>;
  activityLogs: ActivityLogEntry[];
}

const ONLINE_THRESHOLD_MS = 2 * 60 * 1000; // Consider account online if active within last 2 minutes
const MAX_ACTIVITY_LOGS = 500;

function ensureInitialUsers(usersList: any[]): any[] {
  const valid = Array.isArray(usersList)
    ? usersList.filter((u) => u && typeof u === 'object' && u.username).map((u) => ({
        ...u,
        status: u.status === 'locked' ? 'locked' : 'active',
      }))
    : [];

  if (valid.length === 0) {
    return INITIAL_USERS.map((u) => ({ ...u }));
  }

  // Ensure default admin and default student practice account exist
  const result = [...valid];
  if (!result.some((u) => u.id === 'u_admin' || String(u.username).toLowerCase() === 'admin')) {
    result.unshift({ ...INITIAL_USERS[0] });
  }
  const defaultStudent = INITIAL_USERS.find((u) => u.id === 'u_hocsinh');
  if (defaultStudent && !result.some((u) => u.id === 'u_hocsinh' || String(u.username).toLowerCase() === 'hocsinh')) {
    result.push({ ...defaultStudent });
  }
  return result;
}

function loadSharedStore(): SharedStoreData {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(SHARED_STORE_PATH)) {
      const raw = fs.readFileSync(SHARED_STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      return {
        exams: Array.isArray(parsed.exams) ? parsed.exams : [...SAMPLE_EXAMS],
        submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [...INITIAL_SAMPLE_SUBMISSIONS],
        users: ensureInitialUsers(parsed.users),
        activity: parsed.activity && typeof parsed.activity === 'object' ? parsed.activity : {},
        activityLogs: Array.isArray(parsed.activityLogs) ? parsed.activityLogs : [],
      };
    }
  } catch (err) {
    console.warn('Warning loading shared_store.json, using default seed:', err);
  }
  return {
    exams: [...SAMPLE_EXAMS],
    submissions: [...INITIAL_SAMPLE_SUBMISSIONS],
    users: INITIAL_USERS.map((u) => ({ ...u })),
    activity: {},
    activityLogs: [],
  };
}

const sharedStore: SharedStoreData = loadSharedStore();

function saveSharedStore() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(SHARED_STORE_PATH, JSON.stringify(sharedStore, null, 2), 'utf-8');
  } catch (err) {
    console.warn('Warning saving shared_store.json:', err);
  }
}

function touchUserActivity(
  userId: string,
  options: { isLogin?: boolean; addSeconds?: number; incrementExam?: boolean } = {}
): UserActivityRecord | null {
  const cleanId = String(userId || '').trim();
  if (!cleanId) return null;
  if (!sharedStore.users.some((u) => u.id === cleanId)) return null;

  const nowIso = new Date().toISOString();
  if (!sharedStore.activity || typeof sharedStore.activity !== 'object') {
    sharedStore.activity = {};
  }

  const prev = sharedStore.activity[cleanId] || {
    userId: cleanId,
    totalActiveSeconds: 0,
    aiExamsGenerated: 0,
    sessionsCount: 0,
  };

  const clampedSeconds =
    typeof options.addSeconds === 'number' && Number.isFinite(options.addSeconds)
      ? Math.max(0, Math.min(120, Math.round(options.addSeconds)))
      : 0;

  const next: UserActivityRecord = {
    ...prev,
    userId: cleanId,
    lastSeenAt: nowIso,
    lastLoginAt: options.isLogin ? nowIso : prev.lastLoginAt || nowIso,
    sessionsCount: (prev.sessionsCount || 0) + (options.isLogin ? 1 : 0),
    totalActiveSeconds: (prev.totalActiveSeconds || 0) + clampedSeconds,
    aiExamsGenerated: (prev.aiExamsGenerated || 0) + (options.incrementExam ? 1 : 0),
  };

  sharedStore.activity[cleanId] = next;
  saveSharedStore();
  return next;
}

function appendActivityLog(
  userId: string,
  action: ActivityActionType,
  detail: string
): ActivityLogEntry | null {
  const cleanId = String(userId || '').trim();
  if (!cleanId || !ALLOWED_ACTIVITY_ACTIONS.has(action)) return null;
  const user = sharedStore.users.find((u) => u.id === cleanId);
  if (!user) return null;

  // Record usage history specifically for teacher accounts
  const role = user.role === 'admin' ? 'admin' : user.role === 'student' ? 'student' : 'teacher';
  if (role !== 'teacher') return null;

  const cleanDetail = String(detail || '').trim().slice(0, 300);
  if (!Array.isArray(sharedStore.activityLogs)) {
    sharedStore.activityLogs = [];
  }

  // Deduplicate identical consecutive actions within 30s to prevent noisy rapid clicks
  const nowMs = Date.now();
  const recentDup = sharedStore.activityLogs.find(
    (entry) =>
      entry.userId === cleanId &&
      entry.action === action &&
      entry.detail === cleanDetail &&
      nowMs - Date.parse(entry.createdAt) < 30_000
  );
  if (recentDup) return recentDup;

  const entry: ActivityLogEntry = {
    id: `log_${nowMs}_${Math.random().toString(36).slice(2, 7)}`,
    userId: user.id,
    username: user.username,
    userName: user.name,
    role,
    subjectId: user.subjectId || '',
    action,
    detail: cleanDetail,
    createdAt: new Date(nowMs).toISOString(),
  };

  sharedStore.activityLogs.unshift(entry);
  if (sharedStore.activityLogs.length > MAX_ACTIVITY_LOGS) {
    sharedStore.activityLogs = sharedStore.activityLogs.slice(0, MAX_ACTIVITY_LOGS);
  }
  saveSharedStore();
  return entry;
}

// GET /api/shared/exams - List all shared exams
app.get('/api/shared/exams', (_req: Request, res: Response) => {
  res.json({
    success: true,
    data: sharedStore.exams,
  });
});

// GET /api/shared/exams/:id - Get a single shared exam by ID or Exam Code
app.get('/api/shared/exams/:id', (req: Request, res: Response) => {
  const idOrCode = String(req.params.id || '').trim();
  const found =
    sharedStore.exams.find((e) => e.id === idOrCode) ||
    SAMPLE_EXAMS.find((e) => e.id === idOrCode) ||
    sharedStore.exams.find((e) => String(e.code).toLowerCase() === idOrCode.toLowerCase()) ||
    SAMPLE_EXAMS.find((e) => String(e.code).toLowerCase() === idOrCode.toLowerCase());

  if (!found) {
    return res.status(404).json({
      success: false,
      error: 'Không tìm thấy đề thi tương ứng với đường link hoặc mã phòng thi này.',
    });
  }

  return res.json({
    success: true,
    data: found,
  });
});

// POST /api/shared/exams - Publish or update an exam for student sharing via Link / QR
app.post('/api/shared/exams', (req: Request, res: Response) => {
  try {
    const exam = req.body?.exam || req.body;
    if (!exam || !exam.id || !Array.isArray(exam.questions)) {
      return res.status(400).json({
        success: false,
        error: 'Dữ liệu đề thi không hợp lệ.',
      });
    }

    const existingIdx = sharedStore.exams.findIndex((e) => e.id === exam.id);
    if (existingIdx >= 0) {
      sharedStore.exams[existingIdx] = exam;
    } else {
      sharedStore.exams.unshift(exam);
    }
    saveSharedStore();

    if (exam.authorId) {
      appendActivityLog(
        String(exam.authorId),
        existingIdx >= 0 ? 'exam_share' : 'exam_save',
        `${existingIdx >= 0 ? 'Cập nhật / chia sẻ đề' : 'Lưu & chia sẻ đề'}: "${exam.title || 'Đề thi'}"`
      );
    }

    return res.json({
      success: true,
      data: exam,
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'Không thể lưu đề chia sẻ.',
    });
  }
});

// GET /api/shared/submissions - Get all student submissions (or filter by examId)
app.get('/api/shared/submissions', (req: Request, res: Response) => {
  const examId = req.query.examId ? String(req.query.examId).trim() : '';
  const list = examId
    ? sharedStore.submissions.filter((s) => s.examId === examId)
    : sharedStore.submissions;

  res.json({
    success: true,
    data: list,
  });
});

// POST /api/shared/submissions - Save a student's completed exam submission
app.post('/api/shared/submissions', (req: Request, res: Response) => {
  try {
    const submission = req.body?.submission || req.body;
    if (!submission || !submission.examId) {
      return res.status(400).json({
        success: false,
        error: 'Dữ liệu bài nộp không hợp lệ.',
      });
    }

    const subWithId = {
      ...submission,
      id: submission.id || `sub_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      submittedAt: submission.submittedAt || new Date().toISOString(),
    };

    const existingIdx = sharedStore.submissions.findIndex((s) => s.id === subWithId.id);
    if (existingIdx >= 0) {
      sharedStore.submissions[existingIdx] = subWithId;
    } else {
      sharedStore.submissions.unshift(subWithId);
    }
    saveSharedStore();

    return res.json({
      success: true,
      data: subWithId,
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'Không thể lưu kết quả bài làm.',
    });
  }
});

// ============================================================================
// 6. PERSISTENT AUTH & TEACHER ACCOUNT MANAGEMENT ENDPOINTS
// ============================================================================

// GET /api/auth/users - List all user accounts
app.get('/api/auth/users', (_req: Request, res: Response) => {
  res.json({
    success: true,
    data: sharedStore.users,
  });
});

// POST /api/auth/login - Authenticate admin or teacher across any device/browser
app.post('/api/auth/login', (req: Request, res: Response) => {
  try {
    const rawUsername = String(req.body?.username || '');
    const rawPassword = String(req.body?.password ?? '');
    const cleanInput = normalizeLoginIdentifier(rawUsername);

    if (!cleanInput) {
      return res.status(400).json({
        success: false,
        error: 'Vui lòng nhập tên đăng nhập hoặc email.',
      });
    }

    const found = sharedStore.users.find((u) => {
      const uname = String(u.username || '').trim().toLowerCase();
      const uemail = String(u.email || '').trim().toLowerCase();
      return uname === cleanInput || (uemail && uemail === cleanInput);
    });

    if (!found) {
      return res.status(404).json({
        success: false,
        code: 'USER_NOT_FOUND',
        error: 'Tên đăng nhập không tồn tại trên hệ thống.',
      });
    }

    if (found.status === 'locked') {
      return res.status(403).json({
        success: false,
        code: 'USER_LOCKED',
        error: 'Tài khoản này hiện đang bị khóa bởi Quản trị viên.',
      });
    }

    const storedPass = found.password !== undefined && found.password !== null ? String(found.password) : '';
    if (storedPass && storedPass !== rawPassword && storedPass.trim() !== rawPassword.trim()) {
      return res.status(401).json({
        success: false,
        code: 'WRONG_PASSWORD',
        error: 'Mật khẩu không chính xác.',
      });
    }

    touchUserActivity(found.id, { isLogin: true });
    appendActivityLog(found.id, 'login', 'Đăng nhập vào hệ thống');

    const normalizedUser = {
      ...found,
      status: found.status || 'active',
    };

    return res.json({
      success: true,
      user: normalizedUser,
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'Lỗi máy chủ khi đăng nhập.',
    });
  }
});

// POST /api/auth/users - Admin creates a teacher/admin account
app.post('/api/auth/users', (req: Request, res: Response) => {
  try {
    const payload = req.body?.user || req.body || {};
    const cleanUsername = sanitizeUsernameInput(payload.username || '');

    if (!cleanUsername || cleanUsername.length < 3) {
      return res.status(400).json({
        success: false,
        error: 'Tên đăng nhập phải có ít nhất 3 ký tự (chữ cái không dấu, số hoặc dấu gạch dưới).',
      });
    }

    const exists = sharedStore.users.some(
      (u) => String(u.username || '').trim().toLowerCase() === cleanUsername
    );
    if (exists) {
      return res.status(409).json({
        success: false,
        error: `Tên đăng nhập "${cleanUsername}" đã tồn tại.`,
      });
    }

    const newUser = {
      id: payload.id || `u_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      username: cleanUsername,
      name:
        String(payload.name || '').trim() ||
        (payload.role === 'admin'
          ? 'Quản trị viên mới'
          : payload.role === 'student'
          ? 'Học sinh mới'
          : 'Giáo viên mới'),
      email: String(payload.email || '').trim(),
      role: payload.role === 'admin' ? 'admin' : payload.role === 'student' ? 'student' : 'teacher',
      password: String(payload.password || '123').trim() || '123',
      subjectId: payload.subjectId || 'tinhoc',
      school: String(payload.school || '').trim() || 'Trường THPT',
      createdAt: payload.createdAt || new Date().toISOString(),
      status: payload.status === 'locked' ? 'locked' : 'active',
    };

    sharedStore.users.push(newUser);
    saveSharedStore();

    return res.json({
      success: true,
      user: newUser,
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'Không thể tạo tài khoản trên máy chủ.',
    });
  }
});

// PUT /api/auth/users/:id - Update user details, password reset, or lock/unlock
app.put('/api/auth/users/:id', (req: Request, res: Response) => {
  try {
    const userId = String(req.params.id || '').trim();
    const idx = sharedStore.users.findIndex((u) => u.id === userId);
    if (idx === -1) {
      return res.status(404).json({
        success: false,
        error: 'Không tìm thấy tài khoản trên hệ thống.',
      });
    }

    const target = sharedStore.users[idx];
    const data = req.body || {};
    const updatedUser = {
      ...target,
      name: data.name !== undefined ? String(data.name).trim() : target.name,
      email: data.email !== undefined ? String(data.email).trim() : target.email,
      subjectId: data.subjectId !== undefined ? data.subjectId : target.subjectId,
      school: data.school !== undefined ? String(data.school).trim() : target.school,
      password: data.password !== undefined && String(data.password).trim() ? String(data.password).trim() : target.password,
      status: data.status !== undefined ? (data.status === 'locked' ? 'locked' : 'active') : (target.status || 'active'),
    };

    sharedStore.users[idx] = updatedUser;
    saveSharedStore();

    return res.json({
      success: true,
      user: updatedUser,
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'Không thể cập nhật tài khoản.',
    });
  }
});

// DELETE /api/auth/users/:id - Delete a teacher account
app.delete('/api/auth/users/:id', (req: Request, res: Response) => {
  const userId = String(req.params.id || '').trim();
  if (userId === 'u_admin') {
    return res.status(400).json({
      success: false,
      error: 'Không thể xóa tài khoản Quản trị viên mặc định của hệ thống.',
    });
  }

  sharedStore.users = sharedStore.users.filter((u) => u.id !== userId);
  saveSharedStore();

  return res.json({ success: true });
});

// POST /api/auth/change-password - User changes their own password
app.post('/api/auth/change-password', (req: Request, res: Response) => {
  try {
    const { userId, currentPassword, newPassword } = req.body || {};
    const idx = sharedStore.users.findIndex((u) => u.id === userId);
    if (idx === -1) {
      return res.status(404).json({
        success: false,
        error: 'Không tìm thấy tài khoản người dùng.',
      });
    }

    const target = sharedStore.users[idx];
    if (
      target.role === 'student' ||
      target.id === 'u_hocsinh' ||
      String(target.username || '').toLowerCase() === 'hocsinh'
    ) {
      return res.status(403).json({
        success: false,
        error: 'Tài khoản học sinh đã bị khoá tính năng tự đổi mật khẩu.',
      });
    }
    const storedPass = target.password ? String(target.password) : '';
    const currPass = String(currentPassword ?? '');
    if (storedPass && storedPass !== currPass && storedPass.trim() !== currPass.trim()) {
      return res.status(401).json({
        success: false,
        error: 'Mật khẩu hiện tại không chính xác.',
      });
    }

    const cleanNewPass = String(newPassword ?? '').trim();
    if (!cleanNewPass || cleanNewPass.length < 3) {
      return res.status(400).json({
        success: false,
        error: 'Mật khẩu mới phải có ít nhất 3 ký tự.',
      });
    }

    sharedStore.users[idx] = {
      ...target,
      password: cleanNewPass,
    };
    saveSharedStore();
    appendActivityLog(target.id, 'password_change', 'Đã đổi mật khẩu tài khoản');

    return res.json({
      success: true,
      user: sharedStore.users[idx],
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'Không thể đổi mật khẩu.',
    });
  }
});

// POST /api/auth/sync - Merge locally stored accounts to server store so any browser/device can log in
app.post('/api/auth/sync', (req: Request, res: Response) => {
  try {
    const clientUsers = Array.isArray(req.body?.users) ? req.body.users : [];
    let changed = false;

    for (const cu of clientUsers) {
      if (!cu || !cu.id || !cu.username) continue;
      const cleanUname = String(cu.username).trim().toLowerCase();
      const exists = sharedStore.users.some(
        (su) => su.id === cu.id || String(su.username).trim().toLowerCase() === cleanUname
      );
      if (!exists) {
        sharedStore.users.push({
          ...cu,
          username: cleanUname,
          role: cu.role === 'admin' ? 'admin' : cu.role === 'student' ? 'student' : 'teacher',
          status: cu.status === 'locked' ? 'locked' : 'active',
        });
        changed = true;
      }
    }

    if (changed) {
      saveSharedStore();
    }

    return res.json({
      success: true,
      data: sharedStore.users,
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'Lỗi đồng bộ danh sách tài khoản.',
    });
  }
});

// POST /api/admin/activity/heartbeat - Track user presence and accumulated active duration
app.post('/api/admin/activity/heartbeat', (req: Request, res: Response) => {
  try {
    const userId = String(req.body?.userId || '').trim();
    const activeSeconds = Number(req.body?.activeSeconds || 0);
    if (!userId) {
      return res.status(400).json({ success: false, error: 'Thiếu mã tài khoản.' });
    }
    const record = touchUserActivity(userId, { addSeconds: activeSeconds });
    if (!record) {
      return res.status(404).json({ success: false, error: 'Không tìm thấy tài khoản.' });
    }
    return res.json({ success: true, activity: record });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Lỗi cập nhật hoạt động.' });
  }
});

// POST /api/admin/activity/log - Record teacher usage history event
app.post('/api/admin/activity/log', (req: Request, res: Response) => {
  try {
    const userId = String(req.body?.userId || '').trim();
    const action = String(req.body?.action || '').trim() as ActivityActionType;
    const detail = String(req.body?.detail || '').trim();
    if (!userId || !ALLOWED_ACTIVITY_ACTIONS.has(action)) {
      return res.status(400).json({ success: false, error: 'Dữ liệu nhật ký không hợp lệ.' });
    }
    const entry = appendActivityLog(userId, action, detail);
    return res.json({ success: true, entry });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Lỗi ghi nhật ký.' });
  }
});

// GET /api/admin/stats - Admin-only account activity, exam creation, and teacher usage history statistics
app.get('/api/admin/stats', (req: Request, res: Response) => {
  try {
    const requesterId = String(req.query.requesterId || '').trim();
    const requester = sharedStore.users.find((u) => u.id === requesterId);
    if (!requester || requester.role !== 'admin') {
      return res.status(403).json({
        success: false,
        error: 'Chỉ tài khoản Quản trị viên mới được xem thống kê hệ thống.',
      });
    }

    const nowMs = Date.now();
    const activityMap = sharedStore.activity || {};
    const teacherLogs = (sharedStore.activityLogs || [])
      .filter((entry) => entry && entry.role === 'teacher')
      .slice(0, 300);

    const logsCountByUser: Record<string, number> = {};
    for (const entry of teacherLogs) {
      logsCountByUser[entry.userId] = (logsCountByUser[entry.userId] || 0) + 1;
    }

    // Count saved exams by authorId on server store
    const savedByAuthor: Record<string, number> = {};
    for (const exam of sharedStore.exams || []) {
      const aid = String(exam?.authorId || '').trim();
      if (aid) {
        savedByAuthor[aid] = (savedByAuthor[aid] || 0) + 1;
      }
    }

    const accounts = sharedStore.users.map((u) => {
      const act = activityMap[u.id];
      const lastSeenMs = act?.lastSeenAt ? Date.parse(act.lastSeenAt) : 0;
      const isOnline =
        u.status !== 'locked' && lastSeenMs > 0 && nowMs - lastSeenMs <= ONLINE_THRESHOLD_MS;
      const savedExamsCount = savedByAuthor[u.id] || 0;
      const aiExamsGenerated = act?.aiExamsGenerated || 0;
      const totalExamsCreated = Math.max(savedExamsCount, aiExamsGenerated);

      return {
        id: u.id,
        username: u.username,
        name: u.name,
        email: u.email || '',
        role: u.role === 'admin' ? 'admin' : u.role === 'student' ? 'student' : 'teacher',
        status: u.status === 'locked' ? 'locked' : 'active',
        subjectId: u.subjectId || '',
        school: u.school || '',
        isOnline,
        lastLoginAt: act?.lastLoginAt || null,
        lastSeenAt: act?.lastSeenAt || null,
        totalActiveSeconds: act?.totalActiveSeconds || 0,
        sessionsCount: act?.sessionsCount || 0,
        savedExamsCount,
        aiExamsGenerated,
        totalExamsCreated,
        logsCount: logsCountByUser[u.id] || 0,
      };
    });

    const accountsTotalExams = accounts.reduce((sum, a) => sum + a.totalExamsCreated, 0);
    const totalSavedExams = (sharedStore.exams || []).length;
    const summary = {
      totalAccounts: accounts.length,
      enabledAccounts: accounts.filter((a) => a.status === 'active').length,
      lockedAccounts: accounts.filter((a) => a.status === 'locked').length,
      onlineAccounts: accounts.filter((a) => a.isOnline).length,
      totalActiveSeconds: accounts.reduce((sum, a) => sum + a.totalActiveSeconds, 0),
      totalSavedExams,
      totalAiGeneratedExams: accounts.reduce((sum, a) => sum + a.aiExamsGenerated, 0),
      totalExamsCreated: Math.max(accountsTotalExams, totalSavedExams),
      totalTeacherLogs: teacherLogs.length,
    };

    return res.json({
      success: true,
      serverTime: new Date(nowMs).toISOString(),
      onlineThresholdSeconds: Math.round(ONLINE_THRESHOLD_MS / 1000),
      summary,
      accounts,
      teacherLogs,
    });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'Không thể tải dữ liệu thống kê.',
    });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Serve frontend in production or mount Vite middleware in development
const distIndexPath = path.resolve(__dirname, 'dist', 'index.html');
const isDevRuntime =
  process.env.npm_lifecycle_event === 'dev' ||
  process.argv.includes('--dev') ||
  (process.env.npm_lifecycle_event !== 'start' && process.env.NODE_ENV !== 'production') ||
  !fs.existsSync(distIndexPath);

if (!isDevRuntime) {
  const distDir = path.resolve(__dirname, 'dist');
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(distIndexPath);
  });
} else {
  // Initialize Vite middleware concurrently with HMR/WebSocket/chokidar disabled
  // so port 3000 binds immediately without port 24678 WebSocket conflicts.
  const vitePromise = (async () => {
    const { createServer } = await import('vite');
    return createServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
  })();

  vitePromise.catch((err) => {
    console.error('Failed to initialize Vite dev middleware:', err);
  });

  app.use(async (req, res, next) => {
    try {
      const vite = await vitePromise;
      vite.middlewares(req, res, next);
    } catch (err) {
      next(err);
    }
  });

  app.use('*', async (req, res, next) => {
    let vite: any;
    try {
      vite = await vitePromise;
      const url = req.originalUrl;
      const templatePath = path.resolve(__dirname, 'index.html');
      let template = fs.readFileSync(templatePath, 'utf-8');
      template = await vite.transformIndexHtml(url, template);
      res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
    } catch (e: any) {
      if (typeof vite?.ssrFixStacktrace === 'function') {
        vite.ssrFixStacktrace(e);
      }
      next(e);
    }
  });
}

const server = app.listen(PORT, HOST, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
  console.log(`  ➜  Local:   http://localhost:${PORT}/`);
  console.log(`  ➜  Network: http://${HOST}:${PORT}/`);
});

server.on('error', (err: any) => {
  console.error(`Failed to bind server on ${HOST}:${PORT}:`, err);
  process.exit(1);
});
