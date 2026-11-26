import { useState } from 'react';
import { Download, Film, Music, SlidersHorizontal } from 'lucide-react';
import type {
  FilenameStyle,
  FormatType,
  QualityPreset,
  QualityTier,
  VideoCodec,
  VideoMetadata,
} from '../utils/youtube';
import { filterPresetsByTier } from '../utils/youtube';

interface VideoResultPanelProps {
  video: VideoMetadata;
  activeTab: 'mp3' | 'mp4' | 'other';
  onTabChange: (tab: 'mp3' | 'mp4' | 'other') => void;
  onRequestConvert: (params: {
    format: FormatType;
    videoQuality: string;
    audioBitrate: string;
    vCodec: VideoCodec;
    filenameStyle: FilenameStyle;
    label: string;
  }) => void;
  convertingId: string | null;
}

export function VideoResultPanel({
  video,
  activeTab,
  onTabChange,
  onRequestConvert,
  convertingId,
}: VideoResultPanelProps) {
  const [tierFilter, setTierFilter] = useState<'all' | QualityTier>('all');
  const [imgFailed, setImgFailed] = useState(false);

  // Custom mode state ("Khác" tab)
  const [customFormat, setCustomFormat] = useState<FormatType>('mp4');
  const [customQuality, setCustomQuality] = useState('720');
  const [customBitrate, setCustomBitrate] = useState('320');
  const [customCodec, setCustomCodec] = useState<VideoCodec>('h264');
  const [filenameStyle, setFilenameStyle] = useState<FilenameStyle>('pretty');

  const filteredVideoPresets = filterPresetsByTier(video.videoPresets, tierFilter);
  const filteredAudioPresets = filterPresetsByTier(video.audioPresets, tierFilter);

  const renderRows = (presets: QualityPreset[]) => {
    return presets.map((preset) => {
      const isConverting = convertingId === preset.id;
      return (
        <tr key={preset.id} className="border-b border-slate-200 last:border-b-0 hover:bg-slate-50/70 transition-colors">
          <td className="px-4 py-3.5 text-sm font-medium text-slate-800 tabular-nums">
            <div className="flex items-baseline gap-2">
              <span className="whitespace-nowrap">{preset.label}</span>
              <span className="sm:hidden text-xs font-normal text-slate-500">· {preset.tierLabel}</span>
            </div>
            <div className="mt-0.5 text-xs font-normal text-slate-500">{preset.note}</div>
          </td>
          <td className="hidden sm:table-cell px-4 py-3.5 text-sm text-slate-600 whitespace-nowrap">
            <div className="font-medium text-slate-700">{preset.tierLabel}</div>
            <div className="text-xs text-slate-500">{preset.formatLabel}</div>
          </td>
          <td className="px-4 py-3.5 text-right whitespace-nowrap">
            <button
              type="button"
              disabled={Boolean(convertingId)}
              onClick={() =>
                onRequestConvert({
                  format: preset.format,
                  videoQuality: preset.format === 'mp4' ? preset.qualityValue : '720',
                  audioBitrate: preset.format === 'mp3' ? preset.qualityValue : '128',
                  vCodec: preset.defaultCodec,
                  filenameStyle: 'pretty',
                  label: preset.label,
                })
              }
              aria-label={`Tải xuống ${preset.label}`}
              className="inline-flex items-center justify-center gap-1.5 rounded bg-[#5CB85C] px-3.5 sm:px-4 py-2 text-sm font-medium text-white hover:bg-[#449D44] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#449D44]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>{isConverting ? 'Đang xử lý...' : 'Tải xuống'}</span>
            </button>
          </td>
        </tr>
      );
    });
  };

  const renderTierFilterBar = () => (
    <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/60 px-4 py-2.5">
      <span className="text-xs font-medium text-slate-500">Lọc chất lượng</span>
      <div className="flex items-center gap-1 rounded-md bg-slate-200/70 p-0.5" role="group" aria-label="Lọc mức chất lượng">
        {(
          [
            { key: 'all', label: 'Tất cả' },
            { key: 'high', label: 'Cao' },
            { key: 'medium', label: 'Vừa' },
            { key: 'low', label: 'Thấp' },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTierFilter(item.key)}
            className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tierFilter === item.key
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <section
      aria-label="Kết quả phân tích video và tùy chọn chất lượng"
      className="mx-auto mt-6 max-w-[920px] border-t border-slate-200 pt-8"
    >
      <div className="grid grid-cols-1 gap-8 md:grid-cols-12 items-start">
        {/* Left column: Thumbnail & video info matching reference */}
        <div className="md:col-span-5">
          <div className="overflow-hidden rounded-md border border-slate-200 bg-slate-100">
            {!imgFailed ? (
              <img
                src={video.thumbnailUrl}
                alt={`Ảnh thu nhỏ của ${video.title}`}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="aspect-video w-full object-cover"
              />
            ) : (
              <div className="flex aspect-video w-full flex-col items-center justify-center bg-slate-100 px-4 text-center text-slate-500">
                <Film className="h-8 w-8 mb-2 text-slate-400" aria-hidden="true" />
                <span className="text-xs font-medium">{video.title}</span>
              </div>
            )}
          </div>

          <h2 className="mt-3 text-base font-semibold text-slate-900 leading-snug">
            {video.title}
          </h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>{video.author}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">ID: {video.videoId}</span>
            <span aria-hidden="true">·</span>
            <span>Nguồn: Y2mate</span>
          </div>

          <div className="mt-4 border-t border-slate-200 pt-3 text-xs text-slate-500 space-y-1">
            <p>Chất lượng cao: 1080p Full HD, 720p HD, MP3 320kbps</p>
            <p>Chất lượng thấp tiết kiệm dung lượng: 240p, 144p, MP3 96kbps</p>
          </div>
        </div>

        {/* Right column: Tabbed format matrix matching reference */}
        <div className="md:col-span-7">
          <div role="tablist" aria-label="Chọn loại định dạng tải về" className="flex items-end">
            <button
              type="button"
              role="tab"
              id="tab-mp3"
              aria-selected={activeTab === 'mp3'}
              aria-controls="panel-mp3"
              onClick={() => onTabChange('mp3')}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold rounded-t border border-b-0 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'mp3'
                  ? 'border-slate-200 bg-slate-100 text-[#C10841] relative z-10 -mb-px pb-[11px]'
                  : 'border-transparent bg-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <Music className="h-4 w-4" aria-hidden="true" />
              <span>Âm thanh</span>
            </button>

            <button
              type="button"
              role="tab"
              id="tab-mp4"
              aria-selected={activeTab === 'mp4'}
              aria-controls="panel-mp4"
              onClick={() => onTabChange('mp4')}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold rounded-t border border-b-0 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'mp4'
                  ? 'border-slate-200 bg-slate-100 text-[#C10841] relative z-10 -mb-px pb-[11px]'
                  : 'border-transparent bg-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <Film className="h-4 w-4" aria-hidden="true" />
              <span>Video</span>
            </button>

            <button
              type="button"
              role="tab"
              id="tab-other"
              aria-selected={activeTab === 'other'}
              aria-controls="panel-other"
              onClick={() => onTabChange('other')}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold rounded-t border border-b-0 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'other'
                  ? 'border-slate-200 bg-slate-100 text-[#C10841] relative z-10 -mb-px pb-[11px]'
                  : 'border-transparent bg-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>Khác</span>
            </button>
          </div>

          {activeTab === 'mp4' && (
            <div id="panel-mp4" role="tabpanel" aria-labelledby="tab-mp4" className="border border-slate-200 rounded-b rounded-tr overflow-x-auto bg-white">
              {renderTierFilterBar()}
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-white text-xs font-medium text-slate-500">
                    <th className="px-4 py-3">Định dạng tệp</th>
                    <th className="hidden sm:table-cell px-4 py-3">Mức chất lượng</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody>{renderRows(filteredVideoPresets)}</tbody>
              </table>
            </div>
          )}

          {activeTab === 'mp3' && (
            <div id="panel-mp3" role="tabpanel" aria-labelledby="tab-mp3" className="border border-slate-200 rounded-b rounded-tr overflow-x-auto bg-white">
              {renderTierFilterBar()}
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-slate-200 bg-white text-xs font-medium text-slate-500">
                    <th className="px-4 py-3">Định dạng âm thanh</th>
                    <th className="hidden sm:table-cell px-4 py-3">Mức chất lượng</th>
                    <th className="px-4 py-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody>{renderRows(filteredAudioPresets)}</tbody>
              </table>
            </div>
          )}

          {activeTab === 'other' && (
            <div id="panel-other" role="tabpanel" aria-labelledby="tab-other" className="border border-slate-200 rounded-b rounded-tr bg-white p-5 space-y-5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Tùy chỉnh thông số chuyển đổi</h3>
                <p className="mt-1 text-xs text-slate-500">
                  Chọn bộ mã hóa video (H.264 tương thích rộng hoặc VP9 tối ưu dung lượng) và chất lượng chính xác.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="custom-format" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Định dạng đầu ra
                  </label>
                  <select
                    id="custom-format"
                    value={customFormat}
                    onChange={(e) => setCustomFormat(e.target.value as FormatType)}
                    className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#F20A51] focus:outline-none"
                  >
                    <option value="mp4">Video (.mp4)</option>
                    <option value="mp3">Âm thanh (.mp3)</option>
                  </select>
                </div>

                {customFormat === 'mp4' ? (
                  <div>
                    <label htmlFor="custom-quality" className="block text-xs font-medium text-slate-700 mb-1.5">
                      Độ phân giải video
                    </label>
                    <select
                      id="custom-quality"
                      value={customQuality}
                      onChange={(e) => setCustomQuality(e.target.value)}
                      className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#F20A51] focus:outline-none"
                    >
                      <option value="1080">1080p (Chất lượng cao - Full HD)</option>
                      <option value="720">720p (Chất lượng cao - HD)</option>
                      <option value="480">480p (Trung bình - SD)</option>
                      <option value="360">360p (Trung bình - Nhanh)</option>
                      <option value="240">240p (Chất lượng thấp - Nhẹ)</option>
                      <option value="144">144p (Chất lượng thấp nhất)</option>
                    </select>
                  </div>
                ) : (
                  <div>
                    <label htmlFor="custom-bitrate" className="block text-xs font-medium text-slate-700 mb-1.5">
                      Bitrate âm thanh
                    </label>
                    <select
                      id="custom-bitrate"
                      value={customBitrate}
                      onChange={(e) => setCustomBitrate(e.target.value)}
                      className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#F20A51] focus:outline-none"
                    >
                      <option value="320">320 kbps (Chất lượng cao nhất)</option>
                      <option value="256">256 kbps (Chất lượng cao)</option>
                      <option value="128">128 kbps (Tiêu chuẩn)</option>
                      <option value="96">96 kbps (Chất lượng thấp - Nhẹ)</option>
                    </select>
                  </div>
                )}

                {customFormat === 'mp4' && (
                  <div>
                    <label htmlFor="custom-codec" className="block text-xs font-medium text-slate-700 mb-1.5">
                      Bộ mã hóa video (Codec)
                    </label>
                    <select
                      id="custom-codec"
                      value={customCodec}
                      onChange={(e) => setCustomCodec(e.target.value as VideoCodec)}
                      className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#F20A51] focus:outline-none"
                    >
                      <option value="h264">H.264 (Tương thích mọi điện thoại & TV)</option>
                      <option value="vp9">VP9 (Nén hiệu quả hơn)</option>
                    </select>
                  </div>
                )}

                <div>
                  <label htmlFor="custom-filename-style" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Kiểu đặt tên tệp
                  </label>
                  <select
                    id="custom-filename-style"
                    value={filenameStyle}
                    onChange={(e) => setFilenameStyle(e.target.value as FilenameStyle)}
                    className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#F20A51] focus:outline-none"
                  >
                    <option value="pretty">Đẹp (Tiêu đề + Kênh)</option>
                    <option value="nerdy">Chi tiết (Kèm thông số kỹ thuật)</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end border-t border-slate-200 pt-4">
                <button
                  type="button"
                  disabled={Boolean(convertingId)}
                  onClick={() =>
                    onRequestConvert({
                      format: customFormat,
                      videoQuality: customFormat === 'mp4' ? customQuality : '720',
                      audioBitrate: customFormat === 'mp3' ? customBitrate : '128',
                      vCodec: customCodec,
                      filenameStyle,
                      label:
                        customFormat === 'mp4'
                          ? `${customQuality}p (.mp4 · ${customCodec.toUpperCase()})`
                          : `${customBitrate}kbps (.mp3)`,
                    })
                  }
                  className="inline-flex items-center gap-2 rounded bg-[#5CB85C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#449D44] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>{convertingId === 'custom' ? 'Đang chuyển đổi...' : 'Chuyển đổi & Tải xuống'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
