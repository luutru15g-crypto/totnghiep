import React from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { SubQuestionItem } from '../types/exam';
import { MathRenderer } from './MathRenderer';

interface TrueFalseExplanationListProps {
  subQuestions: SubQuestionItem[];
  compact?: boolean;
}

/**
 * Strips redundant leading "Đúng, " / "Sai: " prefixes so "Vì sao đúng: ..." /
 * "Vì sao sai: ..." never stutters while preserving formulas, LaTeX, and acronyms.
 */
export function cleanSubQuestionExplanation(
  raw: string | undefined,
  isCorrect: boolean
): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return isCorrect
      ? 'Nhận định này đúng theo nội dung kiến thức SGK Kết nối tri thức.'
      : 'Nhận định này sai; cần đối chiếu lại kiến thức SGK Kết nối tri thức (xem hướng dẫn chung).';
  }
  const cleaned = trimmed
    .replace(/^(?:AI tự động phân tích đề:\s*)?(?:Đúng|ĐÚNG|Sai|SAI)\s*[,:.\-–—]\s+/, '')
    .trim();
  return cleaned || trimmed;
}

export function getTrueFalseReasonLabel(isCorrect: boolean): string {
  return isCorrect ? 'Vì sao đúng' : 'Vì sao sai';
}

export const TrueFalseExplanationList: React.FC<TrueFalseExplanationListProps> = ({
  subQuestions,
  compact = false,
}) => {
  if (!subQuestions || subQuestions.length === 0) return null;

  return (
    <div className={compact ? 'space-y-1.5 mt-2' : 'space-y-2 mt-2.5'}>
      <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
        Giải thích từng nhận định (Đúng / Sai):
      </div>
      {subQuestions.map((sq, idx) => {
        const isTrue = Boolean(sq.isCorrect);
        const label = (sq.label || String.fromCharCode(97 + idx)).toLowerCase();
        const reasonLabel = getTrueFalseReasonLabel(isTrue);
        const reasonText = cleanSubQuestionExplanation(sq.explanation, isTrue);

        return (
          <div
            key={sq.id || label || idx}
            className={`rounded-xl border flex items-start gap-2 ${
              compact ? 'p-2 text-[11px]' : 'p-2.5 text-xs sm:text-sm'
            } ${
              isTrue
                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                : 'bg-rose-50/70 border-rose-200 text-rose-950'
            }`}
          >
            {isTrue ? (
              <CheckCircle2
                className={`${compact ? 'w-3.5 h-3.5 mt-0.5' : 'w-4 h-4 mt-0.5'} text-emerald-600 shrink-0`}
              />
            ) : (
              <XCircle
                className={`${compact ? 'w-3.5 h-3.5 mt-0.5' : 'w-4 h-4 mt-0.5'} text-rose-600 shrink-0`}
              />
            )}
            <div className="min-w-0 flex-1 leading-relaxed">
              <span
                className={`inline-flex items-center px-1.5 py-0.5 rounded font-bold mr-1.5 ${
                  compact ? 'text-[10px]' : 'text-[11px]'
                } ${
                  isTrue
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-rose-100 text-rose-800'
                }`}
              >
                Ý {label}) {isTrue ? 'ĐÚNG' : 'SAI'}
              </span>
              <span
                className={`font-semibold mr-1 ${
                  isTrue ? 'text-emerald-800' : 'text-rose-800'
                }`}
              >
                {reasonLabel}:
              </span>
              <MathRenderer content={reasonText} inline />
            </div>
          </div>
        );
      })}
    </div>
  );
};
