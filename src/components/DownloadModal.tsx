import { useEffect, useState } from 'react';
import { CheckCircle2, Download, Loader2, X, AlertCircle } from 'lucide-react';
import type { ConvertResult } from '../utils/youtube';

interface DownloadModalProps {
  isOpen: boolean;
  videoTitle: string;
  requestedLabel: string;
  status: 'converting' | 'ready' | 'error';
  result: ConvertResult | null;
  errorMessage: string | null;
  onClose: () => void;
}

export function DownloadModal({
  isOpen,
  videoTitle,
  requestedLabel,
  status,
  result,
  errorMessage,
  onClose,
}: DownloadModalProps) {
  const [isVerifyingFile, setIsVerifyingFile] = useState(false);
  const [downloadVerifyError, setDownloadVerifyError] = useState<string | null>(null);

  useEffect(() => {
    setIsVerifyingFile(false);
    setDownloadVerifyError(null);
  }, [isOpen, result?.downloadPath]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const handleVerifiedDownload = async () => {
    if (!result || isVerifyingFile) {
      return;
    }

    setDownloadVerifyError(null);
    setIsVerifyingFile(true);

    try {
      const headRes = await fetch(result.downloadPath, { method: 'HEAD' });
      if (!headRes.ok) {
        setDownloadVerifyError('Liên kết tải tệp tạm thời bị gián đoạn hoặc hết hạn. Vui lòng thử chuyển đổi lại.');
        return;
      }

      const contentType = (headRes.headers.get('content-type') || '').toLowerCase();
      if (contentType.includes('text/html') || contentType.includes('application/json')) {
        setDownloadVerifyError('Máy chủ nguồn chưa trả về dữ liệu video hợp lệ. Vui lòng thử chất lượng khác.');
        return;
      }

      const anchor = document.createElement('a');
      anchor.href = result.downloadPath;
      anchor.download = result.filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } catch {
      setDownloadVerifyError('Không thể kiểm tra tệp tải về. Vui lòng thử lại.');
    } finally {
      setIsVerifyingFile(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="download-modal-title"
    >
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-5 py-4">
          <h3 id="download-modal-title" className="truncate text-base font-semibold text-slate-900">
            {videoTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại tải xuống"
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="px-5 py-6 text-center">
          {status === 'converting' && (
            <div className="space-y-4">
              <Loader2 className="mx-auto h-9 w-9 animate-spin text-[#5CB85C]" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Đang chuẩn bị tệp {requestedLabel}...
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Đang xác thực dữ liệu đa phương tiện từ máy chủ chuyển đổi.
                </p>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full w-2/3 animate-pulse rounded-full bg-[#5CB85C]" />
              </div>
            </div>
          )}

          {status === 'ready' && result && (
            <div className="space-y-4">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[#5CB85C]" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-slate-900">Tệp đã được kiểm tra và sẵn sàng</p>
                <p className="mt-1 break-all text-xs text-slate-600 font-mono">{result.filename}</p>
              </div>

              {downloadVerifyError && (
                <div role="alert" className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {downloadVerifyError}
                </div>
              )}

              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={isVerifyingFile}
                  onClick={() => void handleVerifiedDownload()}
                  className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded bg-[#5CB85C] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#449D44] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isVerifyingFile ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      <span>Đang khởi tạo tải...</span>
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>Tải file về ngay</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex w-full sm:w-auto items-center justify-center rounded border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          )}

          {status === 'error' && (
            <div className="space-y-4">
              <AlertCircle className="mx-auto h-10 w-10 text-red-600" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-slate-900">Không thể chuyển đổi tệp</p>
                <p className="mt-1 text-xs text-red-600">
                  {errorMessage || 'Đã xảy ra lỗi không xác định. Vui lòng thử lại.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center justify-center rounded border border-slate-200 px-5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Đóng và thử lại
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
