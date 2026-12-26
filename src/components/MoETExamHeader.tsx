import React from 'react';
import { Exam } from '../types/exam';
import { formatExamCreatedAt } from '../utils/dateFormatter';

interface MoETExamHeaderProps {
  exam: Exam;
  subjectName?: string;
}

export const MoETExamHeader: React.FC<MoETExamHeaderProps> = ({ exam, subjectName = 'TIN HỌC' }) => {
  const mcCount = exam.questions.filter((q) => q.type === 'multiple_choice').length;
  const tfCount = exam.questions.filter((q) => q.type === 'true_false').length;
  const saCount = exam.questions.filter((q) => q.type === 'short_answer').length;

  const summaryParts: string[] = [];
  if (mcCount > 0) summaryParts.push(`${mcCount} câu trắc nghiệm`);
  if (tfCount > 0) summaryParts.push(`${tfCount} câu đúng sai`);
  if (saCount > 0) summaryParts.push(`${saCount} câu trả lời ngắn`);
  const summaryText =
    summaryParts.length > 0
      ? `(Đề thi gồm ${summaryParts.join(', ')})`
      : `(Đề thi gồm ${exam.questions.length} câu)`;

  return (
    <div className="border-b-2 border-slate-900 pb-5 mb-6 text-slate-900 print:text-black">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
        {/* Left header */}
        <div className="text-center sm:text-left space-y-1">
          <p className="font-bold text-xs sm:text-sm tracking-wider uppercase text-slate-800">
            BỘ GIÁO DỤC VÀ ĐÀO TẠO
          </p>
          <p className="font-extrabold text-sm sm:text-base uppercase tracking-tight text-slate-950">
            ĐỀ THI THAM KHẢO
          </p>
          <p className="text-[11px] text-slate-500 italic">{summaryText}</p>
        </div>

        {/* Right header */}
        <div className="text-center sm:text-right space-y-1">
          <p className="font-bold text-xs sm:text-sm uppercase tracking-wide text-slate-800">
            KÌ THI TỐT NGHIỆP TRUNG HỌC PHỔ THÔNG NĂM 2025
          </p>
          <p className="font-extrabold text-sm sm:text-base uppercase text-indigo-900">
            Môn: {subjectName.toUpperCase()}
          </p>
          <p className="text-xs text-slate-600 font-medium">
            Thời gian làm bài: <strong className="font-bold text-slate-900">{exam.durationMinutes} phút</strong>, không kể thời gian phát đề
          </p>
        </div>
      </div>

      {/* Custom Exam Title & Creation Timestamp Banner */}
      {(exam.title || exam.createdAt) && (
        <div className="mt-4 pt-3 border-t border-slate-200 text-center space-y-1">
          {exam.title && (
            <h3 className="text-sm sm:text-base font-extrabold uppercase tracking-wide text-slate-950">
              {exam.title}
            </h3>
          )}
          {exam.createdAt && (
            <p className="text-[11px] font-medium text-slate-500">
              Ngày tạo đề: <span className="font-semibold text-slate-700">{formatExamCreatedAt(exam.createdAt)}</span>
            </p>
          )}
        </div>
      )}

      {/* Candidate and exam code info box */}
      <div className="mt-3 pt-3 border-t border-dashed border-slate-300 grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-slate-700">
        <div>
          <span>Họ, tên thí sinh: </span>
          <span className="font-semibold text-slate-900">.........................................................................</span>
        </div>
        <div className="sm:text-center">
          <span>Số báo danh: </span>
          <span className="font-semibold text-slate-900">................................................</span>
        </div>
        <div className="sm:text-right">
          <span className="font-semibold">Mã đề thi: </span>
          <span className="px-2.5 py-0.5 rounded bg-slate-100 border border-slate-300 font-mono font-bold text-slate-950">
            {exam.code || '201'}
          </span>
        </div>
      </div>
    </div>
  );
};

interface MoETAnswerKeyTableProps {
  exam: Exam;
}

export const MoETAnswerKeyTable: React.FC<MoETAnswerKeyTableProps> = ({ exam }) => {
  const mcQuestions = exam.questions.filter((q) => q.type === 'multiple_choice');
  const tfQuestions = exam.questions.filter((q) => q.type === 'true_false');
  const saQuestions = exam.questions.filter((q) => q.type === 'short_answer');

  const mcScore = (mcQuestions.length * 0.25).toFixed(1).replace('.', ',');
  const tfScore = (tfQuestions.length * 1.0).toFixed(1).replace('.', ',');
  const saScore = (saQuestions.length * 0.5).toFixed(1).replace('.', ',');
  const totalExamScore = (mcQuestions.length * 0.25 + tfQuestions.length * 1.0 + saQuestions.length * 0.5)
    .toFixed(1)
    .replace('.', ',');

  const mcChunks: { start: number; items: typeof mcQuestions }[] = [];
  for (let i = 0; i < mcQuestions.length; i += 12) {
    mcChunks.push({ start: i, items: mcQuestions.slice(i, i + 12) });
  }

  return (
    <div className="mt-8 pt-6 border-t-2 border-slate-300 space-y-6">
      <div className="text-center space-y-1">
        <h3 className="font-extrabold text-base sm:text-lg text-slate-900 uppercase">
          BẢNG ĐÁP ÁN THAM KHẢO &amp; HƯỚNG DẪN CHẤM
        </h3>
        <p className="text-xs text-slate-500 italic">
          (Theo chuẩn biểu điểm Bộ Giáo dục và Đào tạo - Tổng điểm: {totalExamScore})
        </p>
      </div>

      {/* Part I Answers */}
      {mcQuestions.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-800">
            <span>
              PHẦN I: TRẮC NGHIỆM NHIỀU LỰA CHỌN ({mcQuestions.length} CÂU - {mcScore} ĐIỂM)
            </span>
            <span className="text-emerald-700">0,25 điểm / câu</span>
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-center text-xs">
              <tbody>
                {mcChunks.map((chunk, chunkIdx) => (
                  <React.Fragment key={chunkIdx}>
                    <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                      <th className="p-2 border-r border-slate-200">Câu</th>
                      {chunk.items.map((_, i) => (
                        <th key={i} className="p-2 border-r border-slate-200">
                          {chunk.start + i + 1}
                        </th>
                      ))}
                    </tr>
                    <tr className="border-b border-slate-200 last:border-b-0 font-bold text-emerald-800">
                      <td className="p-2 bg-slate-50 font-semibold text-slate-700 border-r border-slate-200">Đ/A</td>
                      {chunk.items.map((q, i) => (
                        <td key={i} className="p-2 border-r border-slate-200">
                          {typeof q.correctAnswer === 'number' ? String.fromCharCode(65 + q.correctAnswer) : '-'}
                        </td>
                      ))}
                    </tr>
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Part II Answers */}
      {tfQuestions.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-800">
            <span>
              PHẦN II: TRẮC NGHIỆM ĐÚNG / SAI ({tfQuestions.length} CÂU - {tfScore} ĐIỂM)
            </span>
            <span className="text-teal-700">1 ý: 0,1đ | 2 ý: 0,25đ | 3 ý: 0,5đ | 4 ý: 1,0đ</span>
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-center text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                  <th className="p-2.5 text-left border-r border-slate-200">Câu hỏi</th>
                  <th className="p-2.5 border-r border-slate-200">Ý a)</th>
                  <th className="p-2.5 border-r border-slate-200">Ý b)</th>
                  <th className="p-2.5 border-r border-slate-200">Ý c)</th>
                  <th className="p-2.5">Ý d)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tfQuestions.map((q, qIdx) => {
                  const subA = q.subQuestions?.find((s) => s.label === 'a' || s.id === 'a')?.isCorrect;
                  const subB = q.subQuestions?.find((s) => s.label === 'b' || s.id === 'b')?.isCorrect;
                  const subC = q.subQuestions?.find((s) => s.label === 'c' || s.id === 'c')?.isCorrect;
                  const subD = q.subQuestions?.find((s) => s.label === 'd' || s.id === 'd')?.isCorrect;

                  return (
                    <tr key={q.id || qIdx} className="hover:bg-slate-50">
                      <td className="p-2.5 text-left font-bold text-slate-900 border-r border-slate-200">
                        Câu {qIdx + 1}
                        <span className="text-[11px] font-normal text-slate-500 ml-2">({q.topic})</span>
                      </td>
                      <td className="p-2.5 border-r border-slate-200 font-bold">
                        <span className={subA ? 'text-emerald-700' : 'text-rose-600'}>
                          {subA ? 'Đúng' : 'Sai'}
                        </span>
                      </td>
                      <td className="p-2.5 border-r border-slate-200 font-bold">
                        <span className={subB ? 'text-emerald-700' : 'text-rose-600'}>
                          {subB ? 'Đúng' : 'Sai'}
                        </span>
                      </td>
                      <td className="p-2.5 border-r border-slate-200 font-bold">
                        <span className={subC ? 'text-emerald-700' : 'text-rose-600'}>
                          {subC ? 'Đúng' : 'Sai'}
                        </span>
                      </td>
                      <td className="p-2.5 font-bold">
                        <span className={subD ? 'text-emerald-700' : 'text-rose-600'}>
                          {subD ? 'Đúng' : 'Sai'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Part III Answers */}
      {saQuestions.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-slate-800">
            <span>
              PHẦN III: TRẢ LỜI NGẮN ({saQuestions.length} CÂU - {saScore} ĐIỂM)
            </span>
            <span className="text-amber-700">0,50 điểm / câu</span>
          </div>
          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-center text-xs">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                  <th className="p-2 border-r border-slate-200">Câu</th>
                  {saQuestions.map((_, i) => (
                    <th key={i} className="p-2 border-r border-slate-200 last:border-r-0">
                      {i + 1}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr className="font-bold text-amber-800">
                  <td className="p-2 bg-slate-50 font-semibold text-slate-700 border-r border-slate-200">Đáp án</td>
                  {saQuestions.map((q, i) => (
                    <td key={i} className="p-2 border-r border-slate-200 last:border-r-0 font-mono">
                      {q.correctAnswer !== undefined && q.correctAnswer !== null && String(q.correctAnswer).trim() !== ''
                        ? String(q.correctAnswer)
                        : '-'}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
