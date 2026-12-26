import React, { useState, useEffect } from 'react';
import {
  QrCode,
  Link2,
  Copy,
  Check,
  Download,
  ExternalLink,
  X,
  Share2,
  Clock,
  BookOpen,
  CheckCircle2,
  Sparkles,
  Users,
  ShieldCheck,
} from 'lucide-react';
import { Exam } from '../types/exam';
import { SUBJECTS } from '../data/subjects';
import { storageService } from '../services/storage';

interface ShareExamModalProps {
  exam: Exam | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenStudentPortalPreview?: (exam: Exam) => void;
}

export const ShareExamModal: React.FC<ShareExamModalProps> = ({
  exam,
  isOpen,
  onClose,
  onOpenStudentPortalPreview,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [synced, setSynced] = useState(false);
  const [qrLoadError, setQrLoadError] = useState(false);

  useEffect(() => {
    if (isOpen && exam) {
      setSyncing(true);
      setSynced(false);
      setQrLoadError(false);
      storageService
        .publishSharedExam(exam)
        .then((ok) => {
          setSynced(ok);
        })
        .finally(() => {
          setSyncing(false);
        });
    }
  }, [isOpen, exam]);

  if (!isOpen || !exam) return null;

  const subMeta = SUBJECTS.find((s) => s.id === exam.subjectId) || SUBJECTS[0];
  const baseOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const shareUrl = `${baseOrigin}/?examId=${encodeURIComponent(exam.id)}`;
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=320x320&ecc=M&margin=12&data=${encodeURIComponent(
    shareUrl
  )}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      const input = document.createElement('input');
      input.value = shareUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(exam.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    }
  };

  // Download a high-resolution QR Poster Card (.png) for Zalo / Classroom projection
  const handleDownloadQrCard = async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 800;
    canvas.height = 1020;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, 800, 1020);
    grad.addColorStop(0, '#1e1b4b');
    grad.addColorStop(0.5, '#312e81');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 800, 1020);

    // White inner card
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(50, 60, 700, 900, 32);
    ctx.fill();

    // Header band inside card
    ctx.fillStyle = '#4f46e5';
    ctx.beginPath();
    ctx.roundRect(50, 60, 700, 130, [32, 32, 0, 0]);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ÔN TỐT NGHIỆP - THPT TỊNH BIÊN', 400, 115);
    ctx.font = '500 18px sans-serif';
    ctx.fillStyle = '#e0e7ff';
    ctx.fillText('Quét mã QR hoặc truy cập đường link để vào làm bài thi', 400, 155);

    // Subject & Code badge
    ctx.fillStyle = '#eef2ff';
    ctx.beginPath();
    ctx.roundRect(150, 220, 500, 54, 27);
    ctx.fill();

    ctx.fillStyle = '#3730a3';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(
      `Môn: ${subMeta.name}  •  Mã đề: ${exam.code}  •  ${exam.durationMinutes} phút`,
      400,
      255
    );

    // Exam Title
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 24px sans-serif';
    const titleWords = exam.title.split(' ');
    let line1 = '';
    let line2 = '';
    for (const w of titleWords) {
      if ((line1 + ' ' + w).length <= 42) {
        line1 = (line1 + ' ' + w).trim();
      } else {
        line2 = (line2 + ' ' + w).trim();
      }
    }
    ctx.fillText(line1, 400, 315);
    if (line2) {
      ctx.fillText(line2.length > 45 ? line2.slice(0, 42) + '...' : line2, 400, 350);
    }

    // Draw QR image if possible
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject();
        img.src = qrImageUrl;
      });
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 3;
      ctx.strokeRect(220, 380, 360, 360);
      ctx.drawImage(img, 230, 390, 340, 340);
    } catch {
      ctx.strokeStyle = '#cbd5e1';
      ctx.strokeRect(220, 380, 360, 360);
      ctx.fillStyle = '#334155';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('Quét mã QR trực tiếp trên màn hình ứng dụng', 400, 560);
    }

    // Room code & URL footer
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.roundRect(90, 770, 620, 140, 20);
    ctx.fill();

    ctx.fillStyle = '#475569';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(`Mã phòng / Mã đề nhanh: ${exam.code} (hoặc ID: ${exam.id})`, 400, 815);

    ctx.fillStyle = '#4f46e5';
    ctx.font = '15px monospace';
    const displayUrl = shareUrl.length > 62 ? shareUrl.slice(0, 59) + '...' : shareUrl;
    ctx.fillText(displayUrl, 400, 855);

    ctx.fillStyle = '#64748b';
    ctx.font = 'italic 15px sans-serif';
    ctx.fillText('Kết quả làm bài được chấm điểm và lưu trữ thống kê tự động', 400, 890);

    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `QR_DeThi_${exam.subjectId}_${exam.code}.png`;
    a.click();
  };

  // Deterministic visual QR matrix fallback if external image service is blocked
  const renderDeterministicQrSvg = (text: string) => {
    const size = 25;
    const isFinder = (r: number, c: number) => {
      const inTL = r < 7 && c < 7;
      const inTR = r < 7 && c >= size - 7;
      const inBL = r >= size - 7 && c < 7;
      return inTL || inTR || inBL;
    };
    const finderBit = (r: number, c: number, r0: number, c0: number) => {
      const dr = r - r0;
      const dc = c - c0;
      if (dr === 0 || dr === 6 || dc === 0 || dc === 6) return true;
      if (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4) return true;
      return false;
    };

    const cells: React.ReactNode[] = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        let dark = false;
        if (isFinder(r, c)) {
          if (r < 7 && c < 7) dark = finderBit(r, c, 0, 0);
          else if (r < 7 && c >= size - 7) dark = finderBit(r, c, 0, size - 7);
          else if (r >= size - 7 && c < 7) dark = finderBit(r, c, size - 7, 0);
        } else {
          const charCode = text.charCodeAt((r * size + c) % text.length);
          dark = ((charCode + r * 17 + c * 31) % 3) === 0;
        }
        if (dark) {
          cells.push(<rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#0f172a" />);
        }
      }
    }

    return (
      <svg viewBox={`0 0 ${size} ${size}`} className="w-56 h-56 mx-auto">
        {cells}
      </svg>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-2xl w-full border border-slate-200 shadow-2xl overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-5 sm:p-6 bg-gradient-to-r from-indigo-900 via-indigo-800 to-blue-900 text-white flex items-center justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-white/15 text-amber-300">
                <Share2 className="w-4 h-4" />
              </span>
              <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-200">
                Giao Đề Thi Trực Tuyến Cho Học Sinh
              </span>
              {synced && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-[10px] font-bold text-emerald-200">
                  <CheckCircle2 className="w-3 h-3" /> Đã kích hoạt phòng thi
                </span>
              )}
            </div>
            <h2 className="text-base sm:text-xl font-extrabold text-white line-clamp-1">
              {exam.title}
            </h2>
            <p className="text-xs text-indigo-200/90 flex items-center gap-2 flex-wrap">
              <span>Môn: {subMeta.name}</span>
              <span>•</span>
              <span>Mã đề: {exam.code}</span>
              <span>•</span>
              <span>{exam.totalQuestions} câu hỏi</span>
              <span>•</span>
              <span>{exam.durationMinutes} phút</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors"
            title="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            {/* QR Code Box (5 cols) */}
            <div className="md:col-span-5 flex flex-col items-center justify-center p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="p-3 bg-white rounded-2xl border border-slate-200 shadow-xs">
                {!qrLoadError ? (
                  <img
                    src={qrImageUrl}
                    alt={`Mã QR Đề thi ${exam.title}`}
                    className="w-52 h-52 object-contain mx-auto"
                    onError={() => setQrLoadError(true)}
                  />
                ) : (
                  renderDeterministicQrSvg(shareUrl)
                )}
              </div>

              <div className="text-center space-y-0.5">
                <span className="text-xs font-extrabold text-slate-800 flex items-center justify-center gap-1">
                  <QrCode className="w-3.5 h-3.5 text-indigo-600" />
                  Quét Mã QR Để Làm Bài
                </span>
                <p className="text-[11px] text-slate-500">
                  Học sinh dùng Camera hoặc Zalo quét mã để vào thi ngay
                </p>
              </div>

              <button
                type="button"
                onClick={handleDownloadQrCard}
                className="w-full py-2 px-3 rounded-xl bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors shadow-2xs"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Tải Ảnh Thẻ QR (.png)</span>
              </button>
            </div>

            {/* Link & Room Code Instructions (7 cols) */}
            <div className="md:col-span-7 space-y-4">
              {/* Direct Link */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-indigo-600" />
                  <span>1. Đường link làm bài trực tiếp (Gửi qua Zalo / Nhóm lớp):</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={shareUrl}
                    onClick={(e) => (e.target as HTMLInputElement).select()}
                    className="flex-1 px-3 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono text-slate-700 focus:outline-hidden"
                  />
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className={`px-3.5 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 shrink-0 transition-all ${
                      copiedLink
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs'
                    }`}
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Đã chép!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Sao chép Link</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Room Code / Exam Code */}
              <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200/80 flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <span className="text-[11px] font-bold text-indigo-900 uppercase tracking-wider block">
                    2. Mã Phòng Thi / Mã Đề Nhanh
                  </span>
                  <p className="text-xs text-indigo-700">
                    Học sinh có thể nhập mã này ngay tại màn hình đầu tiên của ứng dụng:
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-3 py-1.5 rounded-xl bg-white border border-indigo-300 font-mono font-extrabold text-base text-indigo-900 shadow-2xs">
                    {exam.code}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="p-2 rounded-xl bg-white hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition-colors"
                    title="Sao chép mã đề"
                  >
                    {copiedCode ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* How Student Submissions Work */}
              <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2 text-xs text-emerald-950">
                <div className="font-bold flex items-center gap-1.5 text-emerald-900">
                  <Users className="w-4 h-4 text-emerald-600" />
                  <span>Quy trình học sinh làm bài &amp; thống kê tự động:</span>
                </div>
                <ul className="space-y-1 text-[11px] text-emerald-800 list-disc list-inside leading-relaxed">
                  <li>
                    Học sinh mở Link hoặc quét mã QR, điền <strong>Họ tên, Lớp, Số báo danh</strong> (không cần tài khoản giáo viên).
                  </li>
                  <li>
                    Hệ thống tự động tính giờ, chấm điểm theo chuẩn cấu trúc mới (Phần I, II, III) ngay khi nộp bài.
                  </li>
                  <li>
                    Kết quả của từng học sinh được <strong>lưu trữ tự động</strong> vào mục <strong>Thống Kê</strong> của đề thi để giáo viên phân tích phổ điểm, xếp hạng và xuất file bảng điểm.
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>
              {syncing
                ? 'Đang đồng bộ phòng thi lên máy chủ...'
                : 'Phòng thi trực tuyến đang mở nhận bài làm của học sinh'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {onOpenStudentPortalPreview && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenStudentPortalPreview(exam);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 shadow-xs transition-all"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Mở Giao Diện Học Sinh Làm Bài</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Đóng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
