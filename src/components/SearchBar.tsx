import type { FormEvent } from 'react';
import { ArrowRight, Loader2, X } from 'lucide-react';

interface SearchBarProps {
  urlInput: string;
  onUrlChange: (value: string) => void;
  onSubmit: () => void;
  onSelectSample: (sampleUrl: string) => void;
  isLoading: boolean;
  errorMessage: string | null;
}

const SAMPLE_VIDEOS = [
  { label: 'Me at the zoo (Video đầu tiên trên YouTube)', url: 'https://www.youtube.com/watch?v=jNQXAC9IVRw' },
  { label: 'Big Buck Bunny 4K/HD', url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ' },
];

export function SearchBar({
  urlInput,
  onUrlChange,
  onSubmit,
  onSelectSample,
  isLoading,
  errorMessage,
}: SearchBarProps) {
  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit();
  };

  return (
    <section id="converter" className="mx-auto max-w-[820px] pt-10 pb-6 text-center">
      <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-800 text-balance">
        Y3mate - Tải Video YouTube
      </h1>
      <p className="mt-2.5 text-sm sm:text-base text-slate-500">
        Tải video MP4 từ chất lượng thấp (144p, 240p) đến cao (720p, 1080p) hoặc âm thanh MP3 từ nguồn{' '}
        <a
          href="https://v1.y2mate.com.se/convert/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#C10841] hover:underline font-medium"
        >
          v1.y2mate.com.se
        </a>
      </p>

      <form onSubmit={handleFormSubmit} className="mt-7" noValidate>
        <label htmlFor="youtube-url-input" className="sr-only">
          Dán đường dẫn video YouTube
        </label>
        <div className="flex flex-col sm:flex-row items-stretch rounded-md border-[5px] border-[#F20A51] bg-white shadow-sm overflow-hidden">
          <div className="relative flex-1 flex items-center">
            <input
              id="youtube-url-input"
              name="query"
              type="url"
              value={urlInput}
              onChange={(e) => onUrlChange(e.target.value)}
              placeholder="Dán link YouTube hoặc tìm ID video tại đây..."
              aria-invalid={Boolean(errorMessage)}
              className="w-full px-4 py-3.5 pr-10 text-base text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
            {urlInput && (
              <button
                type="button"
                onClick={() => onUrlChange('')}
                aria-label="Xóa đường dẫn đã nhập"
                className="absolute right-2.5 rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex items-center justify-center gap-2 bg-[#F20A51] px-7 py-3.5 text-base font-semibold text-white hover:bg-[#C10841] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Đang phân tích</span>
              </>
            ) : (
              <>
                <span>Bắt đầu</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </>
            )}
          </button>
        </div>

        <p className="mt-2.5 text-xs text-slate-500">
          Hỗ trợ youtube.com, youtu.be, YouTube Shorts · Không quảng cáo chuyển hướng
        </p>
      </form>

      {errorMessage && (
        <div
          role="alert"
          className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-left text-sm text-red-700"
        >
          {errorMessage}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-slate-500">
        <span>Thử nhanh:</span>
        {SAMPLE_VIDEOS.map((sample) => (
          <button
            key={sample.url}
            type="button"
            onClick={() => onSelectSample(sample.url)}
            className="text-slate-700 underline decoration-slate-300 underline-offset-4 hover:text-[#C10841] hover:decoration-[#C10841] transition-colors cursor-pointer"
          >
            {sample.label}
          </button>
        ))}
      </div>
    </section>
  );
}
