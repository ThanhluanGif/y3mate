import { useEffect, useState } from 'react';
import { DownloadModal } from './components/DownloadModal';
import { GuideSection } from './components/GuideSection';
import { Header } from './components/Header';
import { SearchBar } from './components/SearchBar';
import { VideoResultPanel } from './components/VideoResultPanel';
import {
  buildQualityCatalog,
  extractYouTubeId,
  type ConvertResult,
  type DownloadHistoryItem,
  type FilenameStyle,
  type FormatType,
  type VideoCodec,
  type VideoMetadata,
} from './utils/youtube';

async function inspectVideoClientFallback(videoId: string): Promise<VideoMetadata> {
  const watchUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
  const fallbackThumb = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  const { videoPresets, audioPresets } = buildQualityCatalog();

  let title = `YouTube Video (${videoId})`;
  let author = 'YouTube';
  let authorUrl: string | undefined;
  let thumbnailUrl = fallbackThumb;

  const endpoints = [
    `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`,
    `https://noembed.com/embed?url=${encodeURIComponent(watchUrl)}`,
  ];

  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, { signal: AbortSignal.timeout(6000) });
      if (!res.ok) {
        continue;
      }
      const oembed = (await res.json()) as {
        title?: string;
        author_name?: string;
        author_url?: string;
        thumbnail_url?: string;
        error?: string;
      };
      if (oembed.error || !oembed.title) {
        continue;
      }
      title = oembed.title;
      author = oembed.author_name || 'YouTube Creator';
      authorUrl = oembed.author_url;
      thumbnailUrl = oembed.thumbnail_url || fallbackThumb;
      break;
    } catch {
      // Try next metadata provider
    }
  }

  return {
    videoId,
    title,
    author,
    authorUrl,
    thumbnailUrl,
    sourceUrl: 'https://v1.y2mate.com.se/convert/',
    y2mateWidgetUrl: `https://frame.y2meta-uk.com/wwvindex.php?videoId=${encodeURIComponent(videoId)}`,
    videoPresets,
    audioPresets,
  };
}

const DEFAULT_DEMO_URL = 'https://www.youtube.com/watch?v=jNQXAC9IVRw';

export default function App() {
  const [urlInput, setUrlInput] = useState('');
  const [isInspecting, setIsInspecting] = useState(false);
  const [inspectError, setInspectError] = useState<string | null>(null);
  const [video, setVideo] = useState<VideoMetadata | null>(null);
  const [activeTab, setActiveTab] = useState<'mp3' | 'mp4' | 'other'>('mp4');

  const [convertingId, setConvertingId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalStatus, setModalStatus] = useState<'converting' | 'ready' | 'iframe-fallback' | 'error'>('converting');
  const [requestedLabel, setRequestedLabel] = useState('');
  const [convertResult, setConvertResult] = useState<ConvertResult | null>(null);
  const [convertError, setConvertError] = useState<string | null>(null);
  const [history, setHistory] = useState<DownloadHistoryItem[]>([]);

  const inspectVideoUrl = async (targetUrl: string) => {
    const trimmed = targetUrl.trim();
    if (!trimmed) {
      setInspectError('Vui lòng dán liên kết video YouTube trước khi bắt đầu.');
      return;
    }

    const parsedId = extractYouTubeId(trimmed);
    if (!parsedId) {
      setInspectError('Liên kết chưa đúng định dạng YouTube (youtube.com, youtu.be hoặc Shorts).');
      return;
    }

    setInspectError(null);
    setIsInspecting(true);

    try {
      const response = await fetch('/api/inspect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: trimmed }),
        signal: AbortSignal.timeout(25000),
      });

      const rawText = await response.text();
      let data: (VideoMetadata & { error?: string }) | null = null;
      try {
        data = JSON.parse(rawText) as VideoMetadata & { error?: string };
      } catch {
        data = null;
      }

      if (!data) {
        if (
          response.status === 404 ||
          response.status === 405 ||
          response.status === 501 ||
          rawText.trimStart().startsWith('<') ||
          rawText.trim() === ''
        ) {
          const fallbackMeta = await inspectVideoClientFallback(parsedId);
          setVideo(fallbackMeta);
          return;
        }
        setInspectError(`Máy chủ phản hồi không hợp lệ (HTTP ${response.status}). Vui lòng thử lại.`);
        setVideo(null);
        return;
      }

      if (!response.ok || data.error) {
        setInspectError(data.error || `Không thể lấy thông tin video (HTTP ${response.status}).`);
        setVideo(null);
        return;
      }

      setVideo(data);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'TimeoutError') {
        setInspectError('Quá thời gian phản hồi từ máy chủ. Vui lòng thử lại.');
        setVideo(null);
      } else {
        const fallbackMeta = await inspectVideoClientFallback(parsedId);
        setVideo(fallbackMeta);
      }
    } finally {
      setIsInspecting(false);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramUrl = params.get('url');
    const autostart = params.get('autostart') === '1';

    if (paramUrl) {
      setUrlInput(paramUrl);
      void inspectVideoUrl(paramUrl);
    } else if (autostart) {
      setUrlInput(DEFAULT_DEMO_URL);
      void inspectVideoUrl(DEFAULT_DEMO_URL);
    }
  }, []);

  const handleQuickPaste = async () => {
    try {
      const clipboardText = await navigator.clipboard.readText();
      if (clipboardText && clipboardText.trim()) {
        setUrlInput(clipboardText.trim());
        void inspectVideoUrl(clipboardText.trim());
        return;
      }
    } catch {
      // Clipboard access may be restricted; focus the input field instead.
    }

    const inputEl = document.getElementById('youtube-url-input') as HTMLInputElement | null;
    if (inputEl) {
      inputEl.focus();
    }
  };

  const handleSelectSample = (sampleUrl: string) => {
    setUrlInput(sampleUrl);
    void inspectVideoUrl(sampleUrl);
  };

  const handleRequestConvert = async (params: {
    format: FormatType;
    videoQuality: string;
    audioBitrate: string;
    vCodec: VideoCodec;
    filenameStyle: FilenameStyle;
    label: string;
  }) => {
    if (!video) {
      return;
    }

    const activePresetId =
      params.format === 'mp4' ? `mp4-${params.videoQuality}` : `mp3-${params.audioBitrate}`;

    setConvertingId(activeTab === 'other' ? 'custom' : activePresetId);
    setRequestedLabel(params.label);
    setConvertResult(null);
    setConvertError(null);
    setModalStatus('converting');
    setModalOpen(true);

    try {
      const response = await fetch('/api/convert', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          videoId: video.videoId,
          format: params.format,
          videoQuality: params.videoQuality,
          audioBitrate: params.audioBitrate,
          vCodec: params.vCodec,
          filenameStyle: params.filenameStyle,
        }),
        signal: AbortSignal.timeout(45000),
      });

      const rawText = await response.text();
      let data: (ConvertResult & { error?: string }) | null = null;
      try {
        data = JSON.parse(rawText) as ConvertResult & { error?: string };
      } catch {
        data = null;
      }

      if (!data) {
        if (
          response.status === 404 ||
          response.status === 405 ||
          response.status === 501 ||
          rawText.trimStart().startsWith('<') ||
          rawText.trim() === ''
        ) {
          setModalStatus('iframe-fallback');
          return;
        }
        setModalStatus('error');
        setConvertError(`Máy chủ chuyển đổi phản hồi không hợp lệ (HTTP ${response.status}).`);
        return;
      }

      if (!response.ok || data.error || !data.downloadPath) {
        setModalStatus('error');
        setConvertError(data.error || 'Chuyển đổi thất bại. Vui lòng thử mức chất lượng khác.');
        return;
      }

      setConvertResult(data);
      setModalStatus('ready');
      setHistory((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          videoId: video.videoId,
          title: video.title,
          format: data.format,
          quality: data.quality,
          vCodec: data.vCodec,
          filename: data.filename,
          downloadPath: data.downloadPath,
          createdAt: Date.now(),
        },
        ...prev.slice(0, 9),
      ]);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'TimeoutError') {
        setModalStatus('error');
        setConvertError('Quá trình chuyển đổi mất quá lâu. Vui lòng thử chất lượng thấp hơn hoặc thử lại.');
      } else if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        setModalStatus('error');
        setConvertError('Thiết bị đang ngoại tuyến. Vui lòng kiểm tra kết nối mạng và thử lại.');
      } else {
        setModalStatus('iframe-fallback');
      }
    } finally {
      setConvertingId(null);
    }
  };

  return (
    <div id="top" className="min-h-screen flex flex-col bg-white text-slate-900">
      <Header onSelectTabShortcut={setActiveTab} onQuickPaste={() => void handleQuickPaste()} />

      <main className="flex-1 px-4 sm:px-6">
        <SearchBar
          urlInput={urlInput}
          onUrlChange={(value) => {
            setUrlInput(value);
            if (inspectError) {
              setInspectError(null);
            }
          }}
          onSubmit={() => void inspectVideoUrl(urlInput)}
          onSelectSample={handleSelectSample}
          isLoading={isInspecting}
          errorMessage={inspectError}
        />

        {isInspecting && (
          <section
            aria-label="Đang tải thông tin video"
            className="mx-auto mt-6 max-w-[920px] border-t border-slate-200 pt-8"
          >
            <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
              <div className="md:col-span-5 space-y-3">
                <div className="aspect-video w-full animate-pulse rounded-md bg-slate-200" />
                <div className="h-5 w-3/4 animate-pulse rounded bg-slate-200" />
                <div className="h-3.5 w-1/2 animate-pulse rounded bg-slate-100" />
              </div>
              <div className="md:col-span-7 space-y-3">
                <div className="h-10 w-64 animate-pulse rounded bg-slate-100" />
                <div className="h-64 w-full animate-pulse rounded border border-slate-200 bg-slate-50" />
              </div>
            </div>
          </section>
        )}

        {!isInspecting && video && (
          <VideoResultPanel
            video={video}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            onRequestConvert={(params) => void handleRequestConvert(params)}
            convertingId={convertingId}
          />
        )}

        <GuideSection history={history} onClearHistory={() => setHistory([])} />
      </main>

      <footer className="border-t border-slate-200 bg-slate-50/60">
        <div className="mx-auto flex max-w-[1060px] flex-col sm:flex-row items-center justify-between gap-4 px-6 py-6 text-xs text-slate-500">
          <p>
            Y3mate Downloader · Nguồn dữ liệu từ{' '}
            <a
              href="https://v1.y2mate.com.se/convert/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-slate-700 hover:text-[#C10841] underline underline-offset-2"
            >
              v1.y2mate.com.se/convert
            </a>
          </p>
          <div className="flex items-center gap-6">
            <a href="#quality-tiers" className="hover:text-slate-900 transition-colors">
              Chất lượng hỗ trợ
            </a>
            <a href="#guide" className="hover:text-slate-900 transition-colors">
              Hướng dẫn
            </a>
          </div>
        </div>
      </footer>

      <DownloadModal
        isOpen={modalOpen}
        videoId={video?.videoId || ''}
        videoTitle={video?.title || 'Tải video YouTube'}
        widgetUrl={video?.y2mateWidgetUrl || ''}
        requestedLabel={requestedLabel}
        status={modalStatus}
        result={convertResult}
        errorMessage={convertError}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
}
