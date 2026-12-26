import React, { useState } from 'react';
import { Exam } from '../types/exam';
import { generateExamMatrixAndSpecification, ExamMatrixData } from '../utils/examMatrixGenerator';
import { Table, FileSpreadsheet, Eye, ChevronRight, CheckCircle2 } from 'lucide-react';

interface MoETExamMatrixTableProps {
  exam: Exam;
  defaultView?: 'both' | 'matrix' | 'specification';
}

export const MoETExamMatrixTable: React.FC<MoETExamMatrixTableProps> = ({
  exam,
  defaultView = 'both',
}) => {
  const [activeTab, setActiveTab] = useState<'both' | 'matrix' | 'specification'>(defaultView);

  const matrixData: ExamMatrixData = generateExamMatrixAndSpecification(exam);
  const { rows, totalMC, totalTF, totalSA, summary, hasPart3, subjectName, durationMinutes } = matrixData;

  return (
    <div className="mt-10 pt-8 border-t-2 border-slate-800 space-y-8 font-sans text-slate-900 print:text-black">
      {/* Header section with MoET CV 7991 badge */}
      <div className="bg-gradient-to-r from-blue-50 via-indigo-50 to-slate-50 p-4 sm:p-5 rounded-2xl border border-indigo-200/80 shadow-sm print:border-none print:p-0 print:bg-none">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-100/90 text-blue-900 text-xs font-bold border border-blue-200 uppercase tracking-wide">
              <CheckCircle2 className="w-3.5 h-3.5 text-blue-700" />
              <span>Phụ Lục Công Văn Số 7991/BGDĐT-GDTrH (17/12/2024)</span>
            </div>
            <h2 className="text-base sm:text-xl font-extrabold text-slate-950 mt-2 uppercase tracking-tight">
              KHUNG MA TRẬN &amp; BẢN ĐẶC TẢ ĐỀ KIỂM TRA ĐỊNH KÌ
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Môn: <strong className="text-indigo-900 font-bold">{subjectName.toUpperCase()}</strong> | Thời gian làm bài: <strong className="font-bold">{durationMinutes} phút</strong> | Thang điểm: <strong className="font-bold">10,0 điểm</strong>
            </p>
          </div>

          {/* Quick tab switcher (hidden in print) */}
          <div className="print:hidden flex items-center bg-white p-1 rounded-xl border border-slate-200 shadow-sm text-xs font-semibold shrink-0">
            <button
              type="button"
              onClick={() => setActiveTab('both')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                activeTab === 'both'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-950 hover:bg-slate-50'
              }`}
            >
              Xem Cả Hai
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('matrix')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                activeTab === 'matrix'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-950 hover:bg-slate-50'
              }`}
            >
              1. Ma Trận
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('specification')}
              className={`px-3 py-1.5 rounded-lg transition-colors ${
                activeTab === 'specification'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-950 hover:bg-slate-50'
              }`}
            >
              2. Bản Đặc Tả
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* PHẦN 1: MA TRẬN ĐỀ KIỂM TRA ĐỊNH KÌ                     */}
      {/* ========================================================= */}
      {(activeTab === 'both' || activeTab === 'matrix') && (
        <section className="space-y-3">
          <div className="text-center space-y-1">
            <h3 className="text-sm sm:text-base font-extrabold text-slate-950 uppercase tracking-tight">
              1. MA TRẬN ĐỀ KIỂM TRA ĐỊNH KÌ
            </h3>
            <p className="text-xs text-slate-600 italic">
              (Kèm theo Công văn số 7991/BGDĐT-GDTrH ngày 17/12/2024 của Bộ GDĐT)
            </p>
          </div>

          <div className="overflow-x-auto border-2 border-slate-900 bg-white">
            <table className="w-full text-center text-[11px] sm:text-xs border-collapse">
              <thead>
                {/* Header row 1 */}
                <tr className="bg-slate-100 border-b border-slate-900 font-bold text-slate-900">
                  <th rowSpan={3} className="p-2 border-r border-slate-900 w-10">TT</th>
                  <th rowSpan={3} className="p-2 border-r border-slate-900 min-w-[130px] text-left">
                    Chủ đề / Chương
                  </th>
                  <th rowSpan={3} className="p-2 border-r border-slate-900 min-w-[150px] text-left">
                    Nội dung / đơn vị kiến thức
                  </th>
                  <th
                    colSpan={hasPart3 ? 9 : 6}
                    className="p-2 border-r border-slate-900 bg-slate-200/80 uppercase"
                  >
                    Mức độ đánh giá
                  </th>
                  <th colSpan={3} className="p-2 border-r border-slate-900 bg-indigo-50/70 uppercase">
                    Tổng số câu
                  </th>
                  <th rowSpan={3} className="p-2 w-14 font-bold bg-amber-50/80">
                    Tỉ lệ % điểm
                  </th>
                </tr>

                {/* Header row 2 */}
                <tr className="bg-slate-100 border-b border-slate-900 font-bold text-slate-900">
                  {/* TNKQ Nhiều lựa chọn */}
                  <th colSpan={3} className="p-1.5 border-r border-slate-900">
                    TNKQ Nhiều lựa chọn (Phần I)
                  </th>
                  {/* TNKQ Đúng - Sai */}
                  <th colSpan={3} className="p-1.5 border-r border-slate-900">
                    TNKQ Đúng - Sai (Phần II)
                  </th>
                  {/* TNKQ Trả lời ngắn (nếu có) */}
                  {hasPart3 && (
                    <th colSpan={3} className="p-1.5 border-r border-slate-900">
                      TNKQ Trả lời ngắn (Phần III)
                    </th>
                  )}
                  {/* Tổng số câu */}
                  <th rowSpan={2} className="p-1.5 border-r border-slate-900 w-12 bg-indigo-50/50">Biết</th>
                  <th rowSpan={2} className="p-1.5 border-r border-slate-900 w-12 bg-indigo-50/50">Hiểu</th>
                  <th rowSpan={2} className="p-1.5 border-r border-slate-900 w-12 bg-indigo-50/50">VD</th>
                </tr>

                {/* Header row 3 */}
                <tr className="bg-slate-100 border-b-2 border-slate-900 font-semibold text-slate-800">
                  {/* Nhiều lựa chọn */}
                  <th className="p-1 border-r border-slate-900 w-12">Biết</th>
                  <th className="p-1 border-r border-slate-900 w-12">Hiểu</th>
                  <th className="p-1 border-r border-slate-900 w-12">VD</th>
                  {/* Đúng - Sai */}
                  <th className="p-1 border-r border-slate-900 w-14">Biết</th>
                  <th className="p-1 border-r border-slate-900 w-14">Hiểu</th>
                  <th className="p-1 border-r border-slate-900 w-14">VD</th>
                  {/* Trả lời ngắn */}
                  {hasPart3 && (
                    <>
                      <th className="p-1 border-r border-slate-900 w-12">Biết</th>
                      <th className="p-1 border-r border-slate-900 w-12">Hiểu</th>
                      <th className="p-1 border-r border-slate-900 w-12">VD</th>
                    </>
                  )}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-400">
                {rows.map((r) => (
                  <tr key={r.stt} className="hover:bg-slate-50">
                    <td className="p-2 border-r border-slate-900 font-semibold">{r.stt}</td>
                    <td className="p-2 border-r border-slate-900 text-left font-bold text-slate-950">
                      {r.chapterTitle}
                    </td>
                    <td className="p-2 border-r border-slate-900 text-left font-medium text-slate-800">
                      {r.knowledgeUnit}
                    </td>

                    {/* Phần I: TNKQ Nhiều lựa chọn */}
                    <td className="p-1.5 border-r border-slate-900 font-mono text-[10px] text-blue-900">
                      {r.mcQuestions.know.join(', ') || '-'}
                    </td>
                    <td className="p-1.5 border-r border-slate-900 font-mono text-[10px] text-blue-900">
                      {r.mcQuestions.understand.join(', ') || '-'}
                    </td>
                    <td className="p-1.5 border-r border-slate-900 font-mono text-[10px] text-blue-900">
                      {r.mcQuestions.apply.join(', ') || '-'}
                    </td>

                    {/* Phần II: TNKQ Đúng - Sai */}
                    <td className="p-1.5 border-r border-slate-900 font-mono text-[10px] text-teal-900">
                      {r.tfQuestions.know.join(', ') || '-'}
                    </td>
                    <td className="p-1.5 border-r border-slate-900 font-mono text-[10px] text-teal-900">
                      {r.tfQuestions.understand.join(', ') || '-'}
                    </td>
                    <td className="p-1.5 border-r border-slate-900 font-mono text-[10px] text-teal-900">
                      {r.tfQuestions.apply.join(', ') || '-'}
                    </td>

                    {/* Phần III: TNKQ Trả lời ngắn */}
                    {hasPart3 && (
                      <>
                        <td className="p-1.5 border-r border-slate-900 font-mono text-[10px] text-amber-900">
                          {r.saQuestions.know.join(', ') || '-'}
                        </td>
                        <td className="p-1.5 border-r border-slate-900 font-mono text-[10px] text-amber-900">
                          {r.saQuestions.understand.join(', ') || '-'}
                        </td>
                        <td className="p-1.5 border-r border-slate-900 font-mono text-[10px] text-amber-900">
                          {r.saQuestions.apply.join(', ') || '-'}
                        </td>
                      </>
                    )}

                    {/* Tổng số câu theo mức độ */}
                    <td className="p-1.5 border-r border-slate-900 font-bold bg-indigo-50/30">
                      {r.totalKnow || '-'}
                    </td>
                    <td className="p-1.5 border-r border-slate-900 font-bold bg-indigo-50/30">
                      {r.totalUnderstand || '-'}
                    </td>
                    <td className="p-1.5 border-r border-slate-900 font-bold bg-indigo-50/30">
                      {r.totalApply || '-'}
                    </td>

                    {/* Tỉ lệ % điểm */}
                    <td className="p-1.5 font-bold text-slate-900 bg-amber-50/40">
                      {Math.round((r.totalPoints / (summary.totalScore || 10)) * 100)}%
                    </td>
                  </tr>
                ))}

                {/* Footer Row 1: Tổng số câu/ý */}
                <tr className="bg-slate-100 font-bold border-t-2 border-slate-900 text-slate-950">
                  <td colSpan={3} className="p-2 border-r border-slate-900 text-left">
                    Tổng số câu / ý hỏi
                  </td>
                  {/* MC */}
                  <td className="p-1.5 border-r border-slate-900">{totalMC.know}</td>
                  <td className="p-1.5 border-r border-slate-900">{totalMC.understand}</td>
                  <td className="p-1.5 border-r border-slate-900">{totalMC.apply}</td>
                  {/* TF */}
                  <td className="p-1.5 border-r border-slate-900">{totalTF.know}</td>
                  <td className="p-1.5 border-r border-slate-900">{totalTF.understand}</td>
                  <td className="p-1.5 border-r border-slate-900">{totalTF.apply}</td>
                  {/* SA */}
                  {hasPart3 && (
                    <>
                      <td className="p-1.5 border-r border-slate-900">{totalSA.know}</td>
                      <td className="p-1.5 border-r border-slate-900">{totalSA.understand}</td>
                      <td className="p-1.5 border-r border-slate-900">{totalSA.apply}</td>
                    </>
                  )}
                  {/* Tổng câu */}
                  <td className="p-1.5 border-r border-slate-900 bg-indigo-100/70">{summary.knowItems}</td>
                  <td className="p-1.5 border-r border-slate-900 bg-indigo-100/70">{summary.understandItems}</td>
                  <td className="p-1.5 border-r border-slate-900 bg-indigo-100/70">{summary.applyItems}</td>
                  <td className="p-1.5 font-extrabold bg-amber-100/80">100%</td>
                </tr>

                {/* Footer Row 2: Tổng điểm */}
                <tr className="bg-slate-50 font-bold border-t border-slate-900 text-slate-950">
                  <td colSpan={3} className="p-2 border-r border-slate-900 text-left">
                    Tổng điểm từng phần
                  </td>
                  <td colSpan={3} className="p-1.5 border-r border-slate-900 text-blue-900">
                    {totalMC.score.toFixed(2).replace('.', ',')} điểm
                  </td>
                  <td colSpan={3} className="p-1.5 border-r border-slate-900 text-teal-900">
                    {totalTF.score.toFixed(2).replace('.', ',')} điểm
                  </td>
                  {hasPart3 && (
                    <td colSpan={3} className="p-1.5 border-r border-slate-900 text-amber-900">
                      {totalSA.score.toFixed(2).replace('.', ',')} điểm
                    </td>
                  )}
                  <td className="p-1.5 border-r border-slate-900 bg-indigo-100/80">
                    {summary.knowScore.toFixed(1).replace('.', ',')}
                  </td>
                  <td className="p-1.5 border-r border-slate-900 bg-indigo-100/80">
                    {summary.understandScore.toFixed(1).replace('.', ',')}
                  </td>
                  <td className="p-1.5 border-r border-slate-900 bg-indigo-100/80">
                    {summary.applyScore.toFixed(1).replace('.', ',')}
                  </td>
                  <td className="p-1.5 font-extrabold bg-amber-200/80 text-indigo-950">
                    {summary.totalScore.toFixed(1).replace('.', ',')} đ
                  </td>
                </tr>

                {/* Footer Row 3: Tỉ lệ % tổng */}
                <tr className="bg-slate-100 font-extrabold border-t border-slate-900 text-slate-950">
                  <td colSpan={3} className="p-2 border-r border-slate-900 text-left">
                    Tỉ lệ % theo mức độ nhận thức
                  </td>
                  <td colSpan={hasPart3 ? 9 : 6} className="p-1.5 border-r border-slate-900 text-slate-600 font-semibold italic text-left pl-3">
                    Biết: {summary.knowPercent}% | Hiểu: {summary.understandPercent}% | Vận dụng: {summary.applyPercent}%
                  </td>
                  <td className="p-1.5 border-r border-slate-900 bg-indigo-200/80 text-indigo-950">
                    {summary.knowPercent}%
                  </td>
                  <td className="p-1.5 border-r border-slate-900 bg-indigo-200/80 text-indigo-950">
                    {summary.understandPercent}%
                  </td>
                  <td className="p-1.5 border-r border-slate-900 bg-indigo-200/80 text-indigo-950">
                    {summary.applyPercent}%
                  </td>
                  <td className="p-1.5 bg-amber-200 text-indigo-950">
                    100%
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Ghi chú chuẩn Công văn 7991 */}
          <div className="text-[11px] text-slate-600 space-y-1 pt-1 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <p className="font-bold text-slate-800">* Ghi chú theo Công văn số 7991/BGDĐT-GDTrH:</p>
            <p>- <strong>TNKQ nhiều lựa chọn</strong>: 0,25 điểm/câu. Kí hiệu vị trí: <code>MC(x)</code> là câu trắc nghiệm nhiều lựa chọn thứ x.</p>
            <p>- <strong>TNKQ Đúng - Sai</strong>: Mỗi câu gồm 4 lệnh hỏi a, b, c, d. Điểm: 1 ý đúng = 0,1đ; 2 ý đúng = 0,25đ; 3 ý đúng = 0,5đ; 4 ý đúng = 1,0đ. Kí hiệu vị trí: <code>Câu y (ya, yb, yc, yd)</code>.</p>
            {hasPart3 && (
              <p>- <strong>TNKQ Trả lời ngắn</strong>: 0,5 điểm/câu. Kí hiệu vị trí: <code>TLN(z)</code> là câu trả lời ngắn thứ z.</p>
            )}
            <p>- Tỉ lệ mức độ đánh giá: <strong>Nhận biết ({summary.knowPercent}%)</strong> - <strong>Thông hiểu ({summary.understandPercent}%)</strong> - <strong>Vận dụng ({summary.applyPercent}%)</strong>.</p>
          </div>
        </section>
      )}

      {/* ========================================================= */}
      {/* PHẦN 2: BẢN ĐẶC TẢ ĐỀ KIỂM TRA ĐỊNH KÌ                   */}
      {/* ========================================================= */}
      {(activeTab === 'both' || activeTab === 'specification') && (
        <section className="space-y-3 pt-6 border-t-2 border-slate-300">
          <div className="text-center space-y-1">
            <h3 className="text-sm sm:text-base font-extrabold text-slate-950 uppercase tracking-tight">
              2. BẢN ĐẶC TẢ ĐỀ KIỂM TRA ĐỊNH KÌ
            </h3>
            <p className="text-xs text-slate-600 italic">
              (Kèm theo Công văn số 7991/BGDĐT-GDTrH ngày 17/12/2024 của Bộ GDĐT)
            </p>
          </div>

          <div className="overflow-x-auto border-2 border-slate-900 bg-white">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-900 font-bold text-slate-900 text-center">
                  <th rowSpan={3} className="p-2 border-r border-slate-900 w-10">TT</th>
                  <th rowSpan={3} className="p-2 border-r border-slate-900 min-w-[130px] text-left">
                    Chủ đề / Chương
                  </th>
                  <th rowSpan={3} className="p-2 border-r border-slate-900 min-w-[140px] text-left">
                    Nội dung / đơn vị kiến thức
                  </th>
                  <th rowSpan={3} className="p-2 border-r border-slate-900 min-w-[260px] text-left">
                    Yêu cầu cần đạt
                  </th>
                  <th colSpan={hasPart3 ? 9 : 6} className="p-2 border-r border-slate-900 bg-slate-200/80 uppercase">
                    Số câu hỏi ở các mức độ nhận thức
                  </th>
                  <th rowSpan={3} className="p-2 w-14 bg-amber-50 font-bold">
                    Tổng điểm
                  </th>
                </tr>

                <tr className="bg-slate-100 border-b border-slate-900 font-bold text-slate-900 text-center">
                  <th colSpan={3} className="p-1.5 border-r border-slate-900">
                    Nhiều lựa chọn
                  </th>
                  <th colSpan={3} className="p-1.5 border-r border-slate-900">
                    Đúng - Sai
                  </th>
                  {hasPart3 && (
                    <th colSpan={3} className="p-1.5 border-r border-slate-900">
                      Trả lời ngắn
                    </th>
                  )}
                </tr>

                <tr className="bg-slate-100 border-b-2 border-slate-900 font-semibold text-slate-800 text-center">
                  {/* TNKQ Nhiều lựa chọn */}
                  <th className="p-1 border-r border-slate-900 w-12">Biết</th>
                  <th className="p-1 border-r border-slate-900 w-12">Hiểu</th>
                  <th className="p-1 border-r border-slate-900 w-12">VD</th>
                  {/* TNKQ Đúng - Sai */}
                  <th className="p-1 border-r border-slate-900 w-14">Biết</th>
                  <th className="p-1 border-r border-slate-900 w-14">Hiểu</th>
                  <th className="p-1 border-r border-slate-900 w-14">VD</th>
                  {/* Trả lời ngắn */}
                  {hasPart3 && (
                    <>
                      <th className="p-1 border-r border-slate-900 w-12">Biết</th>
                      <th className="p-1 border-r border-slate-900 w-12">Hiểu</th>
                      <th className="p-1 border-r border-slate-900 w-12">VD</th>
                    </>
                  )}
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-400">
                {rows.map((r) => (
                  <tr key={r.stt} className="hover:bg-slate-50 align-top">
                    <td className="p-2.5 border-r border-slate-900 font-semibold text-center">{r.stt}</td>
                    <td className="p-2.5 border-r border-slate-900 font-bold text-slate-950">
                      {r.chapterTitle}
                    </td>
                    <td className="p-2.5 border-r border-slate-900 font-medium text-slate-800">
                      {r.knowledgeUnit}
                    </td>

                    {/* Yêu cầu cần đạt (Biết, Hiểu, Vận dụng) */}
                    <td className="p-2.5 border-r border-slate-900 space-y-2 text-[11px] leading-relaxed text-slate-700">
                      {r.requirements.know.length > 0 && (
                        <div>
                          <span className="font-bold text-slate-900">Nhận biết:</span>
                          <ul className="list-disc list-inside pl-1 space-y-0.5">
                            {r.requirements.know.map((req, kIdx) => (
                              <li key={kIdx}>{req}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {r.requirements.understand.length > 0 && (
                        <div>
                          <span className="font-bold text-slate-900">Thông hiểu:</span>
                          <ul className="list-disc list-inside pl-1 space-y-0.5">
                            {r.requirements.understand.map((req, uIdx) => (
                              <li key={uIdx}>{req}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {r.requirements.apply.length > 0 && (
                        <div>
                          <span className="font-bold text-slate-900">Vận dụng:</span>
                          <ul className="list-disc list-inside pl-1 space-y-0.5">
                            {r.requirements.apply.map((req, aIdx) => (
                              <li key={aIdx}>{req}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </td>

                    {/* Câu hỏi Nhiều lựa chọn */}
                    <td className="p-2 border-r border-slate-900 text-center font-mono text-[10px] text-blue-900">
                      {r.mcQuestions.know.join(', ') || '-'}
                    </td>
                    <td className="p-2 border-r border-slate-900 text-center font-mono text-[10px] text-blue-900">
                      {r.mcQuestions.understand.join(', ') || '-'}
                    </td>
                    <td className="p-2 border-r border-slate-900 text-center font-mono text-[10px] text-blue-900">
                      {r.mcQuestions.apply.join(', ') || '-'}
                    </td>

                    {/* Câu hỏi Đúng - Sai */}
                    <td className="p-2 border-r border-slate-900 text-center font-mono text-[10px] text-teal-900">
                      {r.tfQuestions.know.join(', ') || '-'}
                    </td>
                    <td className="p-2 border-r border-slate-900 text-center font-mono text-[10px] text-teal-900">
                      {r.tfQuestions.understand.join(', ') || '-'}
                    </td>
                    <td className="p-2 border-r border-slate-900 text-center font-mono text-[10px] text-teal-900">
                      {r.tfQuestions.apply.join(', ') || '-'}
                    </td>

                    {/* Câu hỏi Trả lời ngắn */}
                    {hasPart3 && (
                      <>
                        <td className="p-2 border-r border-slate-900 text-center font-mono text-[10px] text-amber-900">
                          {r.saQuestions.know.join(', ') || '-'}
                        </td>
                        <td className="p-2 border-r border-slate-900 text-center font-mono text-[10px] text-amber-900">
                          {r.saQuestions.understand.join(', ') || '-'}
                        </td>
                        <td className="p-2 border-r border-slate-900 text-center font-mono text-[10px] text-amber-900">
                          {r.saQuestions.apply.join(', ') || '-'}
                        </td>
                      </>
                    )}

                    {/* Điểm của đơn vị kiến thức này */}
                    <td className="p-2 font-bold text-center text-slate-900 bg-amber-50/50">
                      {r.totalPoints.toFixed(2).replace('.', ',')}
                    </td>
                  </tr>
                ))}

                {/* Footer Tổng */}
                <tr className="bg-slate-100 font-bold border-t-2 border-slate-900 text-slate-950 text-center">
                  <td colSpan={4} className="p-2.5 border-r border-slate-900 text-left font-extrabold">
                    TỔNG CỘNG SỐ CÂU HỎI VÀ Ý ĐÁNH GIÁ
                  </td>
                  <td className="p-2 border-r border-slate-900">{totalMC.know}</td>
                  <td className="p-2 border-r border-slate-900">{totalMC.understand}</td>
                  <td className="p-2 border-r border-slate-900">{totalMC.apply}</td>
                  <td className="p-2 border-r border-slate-900">{totalTF.know}</td>
                  <td className="p-2 border-r border-slate-900">{totalTF.understand}</td>
                  <td className="p-2 border-r border-slate-900">{totalTF.apply}</td>
                  {hasPart3 && (
                    <>
                      <td className="p-2 border-r border-slate-900">{totalSA.know}</td>
                      <td className="p-2 border-r border-slate-900">{totalSA.understand}</td>
                      <td className="p-2 border-r border-slate-900">{totalSA.apply}</td>
                    </>
                  )}
                  <td className="p-2 font-extrabold bg-amber-200/90 text-indigo-950">
                    {summary.totalScore.toFixed(1).replace('.', ',')} điểm
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
