import { useState } from 'react';
import { Download, Trash2 } from 'lucide-react';
import type { DownloadHistoryItem } from '../utils/youtube';

interface GuideSectionProps {
  history: DownloadHistoryItem[];
  onClearHistory: () => void;
}

export function GuideSection({ history, onClearHistory }: GuideSectionProps) {
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleHistoryDownload = async (item: DownloadHistoryItem) => {
    setHistoryError(null);
    setBusyId(item.id);
    try {
      const headRes = await fetch(item.downloadPath, { method: 'HEAD' });
      if (!headRes.ok) {
        setHistoryError(`Liên kết tải cho "${item.filename}" đã hết hạn. Vui lòng chuyển đổi lại.`);
        return;
      }
      const anchor = document.createElement('a');
      anchor.href = item.downloadPath;
      anchor.download = item.filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } catch {
      setHistoryError('Không thể tải lại tệp. Vui lòng thử chuyển đổi lại.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-[920px] space-y-12 pt-12 pb-16">
      {history.length > 0 && (
        <section aria-label="Lịch sử chuyển đổi gần đây" className="border-t border-slate-200 pt-8">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="text-lg font-semibold text-slate-900">Tệp đã chuyển đổi trong phiên</h2>
            <button
              type="button"
              onClick={onClearHistory}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-red-600 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Xóa danh sách</span>
            </button>
          </div>
          {historyError && (
            <div role="alert" className="mb-3 rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {historyError}
            </div>
          )}
          <div className="overflow-x-auto rounded border border-slate-200 bg-white">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-4 py-2.5">Tên tệp</th>
                  <th className="px-4 py-2.5">Chế độ</th>
                  <th className="px-4 py-2.5 text-right">Tải lại</th>
                </tr>
              </thead>
              <tbody>
                {history.map((item) => (
                  <tr key={item.id} className="border-b border-slate-200 last:border-b-0">
                    <td className="px-4 py-3 text-sm text-slate-800 max-w-md truncate">{item.filename}</td>
                    <td className="px-4 py-3 text-xs text-slate-500 font-mono whitespace-nowrap">
                      {item.format.toUpperCase()} · {item.quality}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleHistoryDownload(item)}
                        className="inline-flex items-center gap-1.5 rounded bg-[#5CB85C] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#449D44] disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{busyId === item.id ? 'Đang tải...' : 'Tải về'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section id="quality-tiers" className="border-t border-slate-200 pt-10">
        <h2 className="text-xl font-semibold text-slate-900">Các mức chất lượng hỗ trợ</h2>
        <div className="mt-6 grid grid-cols-1 gap-8 md:grid-cols-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">01. Chất lượng cao (1080p · 720p)</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Giữ nguyên độ sắc nét Full HD hoặc HD cùng âm thanh rõ ràng, thích hợp xem ngoại tuyến trên laptop, TV và màn hình lớn.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">02. Trung bình &amp; Thấp (480p · 360p · 240p · 144p)</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Giảm mạnh dung lượng tệp để tải nhanh hơn trên mạng di động yếu hoặc lưu nhiều video trên thiết bị bộ nhớ hạn chế.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">03. Tách âm thanh MP3 (96kbps – 320kbps)</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Trích xuất trực tiếp âm thanh chuẩn MP3 từ video YouTube với 4 mức bitrate từ nhẹ (96kbps) đến cao nhất (320kbps).
            </p>
          </div>
        </div>
      </section>

      <section id="guide" className="border-t border-slate-200 pt-10">
        <h2 className="text-xl font-semibold text-slate-900">Hướng dẫn sử dụng nhanh</h2>
        <ol className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-3 text-sm text-slate-600">
          <li>
            <span className="font-semibold text-slate-900">Bước 1:</span> Sao chép liên kết video YouTube (watch, youtu.be hoặc Shorts) và dán vào ô tìm kiếm.
          </li>
          <li>
            <span className="font-semibold text-slate-900">Bước 2:</span> Nhấn Bắt đầu để tải thông tin video, sau đó chọn tab Video, Âm thanh hoặc Khác.
          </li>
          <li>
            <span className="font-semibold text-slate-900">Bước 3:</span> Nhấn Tải xuống ở mức chất lượng mong muốn và lưu tệp trực tiếp về máy.
          </li>
        </ol>
      </section>
    </div>
  );
}
