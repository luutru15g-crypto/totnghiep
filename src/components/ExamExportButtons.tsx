import React, { useState } from 'react';
import { FileText, Download, Printer, Check, Loader2, Settings2, FileDown } from 'lucide-react';
import { Exam } from '../types/exam';
import { exportExamToDocx, exportExamToPdf, exportExamDataToPdf } from '../utils/examExporter';

interface ExamExportButtonsProps {
  exam: Exam;
  subjectName?: string;
  targetElementId?: string;
  variant?: 'compact' | 'full';
  hideAnswers?: boolean;
}

export const ExamExportButtons: React.FC<ExamExportButtonsProps> = ({
  exam,
  subjectName = 'TIN HỌC',
  targetElementId,
  variant = 'full',
  hideAnswers = false,
}) => {
  const [isExportingDocx, setIsExportingDocx] = useState<boolean>(false);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);
  const [includeAnswers, setIncludeAnswers] = useState<boolean>(true);
  const [includeExplanations, setIncludeExplanations] = useState<boolean>(true);
  const [includeMatrix, setIncludeMatrix] = useState<boolean>(true);
  const [includeSpecification, setIncludeSpecification] = useState<boolean>(true);
  const [showOptionsModal, setShowOptionsModal] = useState<boolean>(false);
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  // Download Word (.docx)
  const handleDownloadDocx = async () => {
    setIsExportingDocx(true);
    setExportError(null);
    try {
      await exportExamToDocx(exam, subjectName, {
        includeAnswers: hideAnswers ? false : includeAnswers,
        includeExplanations: hideAnswers ? false : includeExplanations,
        includeMatrix: hideAnswers ? false : includeMatrix,
        includeSpecification: hideAnswers ? false : includeSpecification,
        examCode: exam.code || '201',
      });
      setDownloadSuccess(
        hideAnswers
          ? 'Đã tải xuống file Word (.docx) đề thi thành công!'
          : 'Đã tải xuống file Word (.docx) kèm Ma trận & Bản đặc tả thành công!'
      );
      setTimeout(() => setDownloadSuccess(null), 3500);
    } catch (err: any) {
      console.error('Lỗi khi xuất Word:', err);
      setExportError('Không thể tạo file Word. Vui lòng thử lại!');
      setTimeout(() => setExportError(null), 4000);
    } finally {
      setIsExportingDocx(false);
    }
  };

  // Download PDF (.pdf)
  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    setExportError(null);
    try {
      const cleanTitle = (exam.title || 'De_thi')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]/g, '_');
      const filename = `${cleanTitle}_Ma${exam.code || '201'}.pdf`;

      await exportExamDataToPdf(exam, subjectName, filename, {
        includeAnswers: hideAnswers ? false : includeAnswers,
        includeExplanations: hideAnswers ? false : includeExplanations,
        includeMatrix: hideAnswers ? false : includeMatrix,
        includeSpecification: hideAnswers ? false : includeSpecification,
        examCode: exam.code || '201',
      });
      setDownloadSuccess('Đã tải xuống file PDF (.pdf) thành công!');
      setTimeout(() => setDownloadSuccess(null), 3500);
    } catch (err: any) {
      console.error('Lỗi khi xuất PDF:', err);
      setExportError('Không thể tạo file PDF. Vui lòng thử lại hoặc dùng nút In.');
      setTimeout(() => setExportError(null), 4500);
    } finally {
      setIsExportingPdf(false);
    }
  };

  if (variant === 'compact') {
    return (
      <div className="relative flex flex-col items-end gap-1">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleDownloadDocx}
            disabled={isExportingDocx}
            className="p-2 rounded-xl text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors flex items-center gap-1 text-xs font-semibold disabled:opacity-60"
            title="Tải file Microsoft Word (.docx)"
          >
            {isExportingDocx ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileText className="w-3.5 h-3.5 text-blue-600" />
            )}
            <span className="hidden sm:inline">Word</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={isExportingPdf}
            className="p-2 rounded-xl text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors flex items-center gap-1 text-xs font-semibold disabled:opacity-60"
            title="Tải file Adobe PDF (.pdf)"
          >
            {isExportingPdf ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <FileDown className="w-3.5 h-3.5 text-rose-600" />
            )}
            <span className="hidden sm:inline">PDF</span>
          </button>
        </div>

        {downloadSuccess && (
          <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md px-2 py-0.5 flex items-center gap-1 whitespace-nowrap">
            <Check className="w-3 h-3 text-emerald-600 shrink-0" />
            <span>Đã tải xong</span>
          </span>
        )}
        {exportError && (
          <span className="text-[10px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-2 py-0.5 max-w-[200px] text-right">
            {exportError}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="relative flex flex-wrap items-center gap-2">
      {/* Download Word (.docx) Button */}
      <button
        type="button"
        onClick={handleDownloadDocx}
        disabled={isExportingDocx}
        className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl font-bold text-xs sm:text-sm bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-sm shadow-blue-500/20 transition-all hover:scale-[1.01] disabled:opacity-70 disabled:cursor-not-allowed"
        title="Tải đề thi dưới dạng file Microsoft Word (.docx) chuẩn Bộ GD&ĐT"
      >
        {isExportingDocx ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Đang Xuất Word...</span>
          </>
        ) : (
          <>
            <FileText className="w-4 h-4" />
            <span>Tải File .docx</span>
          </>
        )}
      </button>

      {/* Download PDF (.pdf) Button */}
      <button
        type="button"
        onClick={handleDownloadPdf}
        disabled={isExportingPdf}
        className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl font-bold text-xs sm:text-sm bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 text-white shadow-sm shadow-rose-500/20 transition-all hover:scale-[1.01] disabled:opacity-70 disabled:cursor-not-allowed"
        title="Tải đề thi trực tiếp dưới dạng file PDF (.pdf) chất lượng cao"
      >
        {isExportingPdf ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Đang Xuất PDF...</span>
          </>
        ) : (
          <>
            <FileDown className="w-4 h-4" />
            <span>Tải File .pdf</span>
          </>
        )}
      </button>

      {/* Print / Save PDF via Browser */}
      <button
        type="button"
        onClick={() => window.print()}
        className="p-2.5 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors"
        title="In đề thi ra giấy hoặc xuất PDF qua trình duyệt"
      >
        <Printer className="w-4 h-4" />
      </button>

      {/* Settings / Options button */}
      {!hideAnswers && (
        <button
          type="button"
          onClick={() => setShowOptionsModal(!showOptionsModal)}
          className="p-2.5 rounded-xl text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 border border-slate-200 transition-colors"
          title="Tuỳ chỉnh xuất file (Kèm đáp án, lời giải)"
        >
          <Settings2 className="w-4 h-4" />
        </button>
      )}

      {/* Success Notification Pill */}
      {downloadSuccess && (
        <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200 animate-fadeIn">
          <Check className="w-3.5 h-3.5 text-emerald-600" />
          <span>{downloadSuccess}</span>
        </span>
      )}
      {exportError && (
        <span className="flex items-center gap-1.5 text-xs font-semibold text-rose-800 bg-rose-50 px-3 py-1.5 rounded-xl border border-rose-200">
          <span>{exportError}</span>
        </span>
      )}

      {/* Options Dropdown Modal */}
      {!hideAnswers && showOptionsModal && (
        <div className="absolute right-0 top-12 z-50 w-72 p-4 bg-white rounded-2xl border border-slate-200 shadow-xl space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100">
            <span className="text-xs font-bold text-slate-800 uppercase">Tuỳ Chọn Xuất File</span>
            <button
              onClick={() => setShowOptionsModal(false)}
              className="text-xs text-slate-400 hover:text-slate-600"
            >
              ✕
            </button>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-slate-700 font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={includeAnswers}
              onChange={(e) => setIncludeAnswers(e.target.checked)}
              className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4"
            />
            <span>Kèm Bảng Đáp Án Chi Tiết</span>
          </label>

          <label className="flex items-center gap-2.5 text-xs text-slate-700 font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={includeExplanations}
              onChange={(e) => setIncludeExplanations(e.target.checked)}
              className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4"
            />
            <span>Kèm Hướng Dẫn Giải Từng Câu</span>
          </label>

          <label className="flex items-center gap-2.5 text-xs text-slate-700 font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={includeMatrix}
              onChange={(e) => setIncludeMatrix(e.target.checked)}
              className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4"
            />
            <span>Kèm Ma Trận Đề Kiểm Tra (CV 7991)</span>
          </label>

          <label className="flex items-center gap-2.5 text-xs text-slate-700 font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={includeSpecification}
              onChange={(e) => setIncludeSpecification(e.target.checked)}
              className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4"
            />
            <span>Kèm Bản Đặc Tả Kĩ Thuật (CV 7991)</span>
          </label>

          <p className="text-[11px] text-slate-500 italic pt-1">
            * File .docx và PDF xuất đầy đủ Đề thi, Đáp án, Ma trận &amp; Bản đặc tả chuẩn Bộ GD&amp;ĐT (CV 7991/BGDĐT-GDTrH).
          </p>
        </div>
      )}
    </div>
  );
};
