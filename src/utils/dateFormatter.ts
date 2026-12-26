/**
 * Định dạng thời gian tạo đề thi thân thiện cho người dùng Việt Nam.
 * - Chuỗi ngày (YYYY-MM-DD): "dd/MM/yyyy"
 * - Chuỗi thời gian đầy đủ (ISO timestamp): "HH:mm - dd/MM/yyyy"
 */
export function formatExamCreatedAt(createdAt?: string): string {
  if (!createdAt || !createdAt.trim()) return '';
  const trimmed = createdAt.trim();

  // Date-only format (YYYY-MM-DD)
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const [year, month, day] = trimmed.split('-');
    return `${day}/${month}/${year}`;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return trimmed;
  }

  const pad = (n: number) => String(n).padStart(2, '0');
  const hours = pad(parsed.getHours());
  const minutes = pad(parsed.getMinutes());
  const day = pad(parsed.getDate());
  const month = pad(parsed.getMonth() + 1);
  const year = parsed.getFullYear();

  return `${hours}:${minutes} - ${day}/${month}/${year}`;
}
