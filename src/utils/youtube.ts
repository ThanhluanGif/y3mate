export type FormatType = 'mp4' | 'mp3';
export type VideoCodec = 'h264' | 'vp9';
export type FilenameStyle = 'pretty' | 'nerdy';
export type QualityTier = 'high' | 'medium' | 'low';

export interface QualityPreset {
  id: string;
  format: FormatType;
  qualityValue: string;
  label: string;
  formatLabel: string;
  tier: QualityTier;
  tierLabel: string;
  note: string;
  defaultCodec: VideoCodec;
  defaultAudioBitrate: string;
}

export interface VideoMetadata {
  videoId: string;
  title: string;
  author: string;
  authorUrl?: string;
  thumbnailUrl: string;
  sourceUrl: string;
  y2mateWidgetUrl: string;
  videoPresets: QualityPreset[];
  audioPresets: QualityPreset[];
}

export interface ConvertRequest {
  videoId: string;
  format: FormatType;
  videoQuality: string;
  audioBitrate: string;
  vCodec: VideoCodec;
  filenameStyle?: FilenameStyle;
}

export interface ConvertResult {
  downloadPath: string;
  filename: string;
  format: FormatType;
  quality: string;
  vCodec: VideoCodec;
}

export interface DownloadHistoryItem {
  id: string;
  videoId: string;
  title: string;
  format: FormatType;
  quality: string;
  vCodec: VideoCodec;
  filename: string;
  downloadPath: string;
  createdAt: number;
}

export const ALLOWED_VIDEO_QUALITIES = ['1080', '720', '480', '360', '240', '144'] as const;
export const ALLOWED_AUDIO_BITRATES = ['320', '256', '128', '96'] as const;
export const ALLOWED_CODECS: readonly VideoCodec[] = ['h264', 'vp9'];
export const ALLOWED_FORMATS: readonly FormatType[] = ['mp4', 'mp3'];

const VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

/**
 * Extracts an 11-character YouTube video ID from standard watch URLs,
 * youtu.be short links, shorts, embed, live URLs, or a raw ID.
 */
export function extractYouTubeId(rawInput: string): string | null {
  if (typeof rawInput !== 'string') {
    return null;
  }

  const trimmed = rawInput.trim();
  if (!trimmed) {
    return null;
  }

  if (VIDEO_ID_REGEX.test(trimmed)) {
    return trimmed;
  }

  let candidateUrl = trimmed;
  if (!/^https?:\/\//i.test(candidateUrl)) {
    if (/^(www\.|m\.|music\.)?(youtube\.com|youtu\.be|youtube-nocookie\.com)\//i.test(candidateUrl)) {
      candidateUrl = `https://${candidateUrl}`;
    } else {
      return null;
    }
  }

  try {
    const parsed = new URL(candidateUrl);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');

    if (host === 'youtu.be') {
      const seg = parsed.pathname.split('/').filter(Boolean)[0];
      return seg && VIDEO_ID_REGEX.test(seg) ? seg : null;
    }

    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const vParam = parsed.searchParams.get('v');
      if (vParam && VIDEO_ID_REGEX.test(vParam)) {
        return vParam;
      }

      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && ['shorts', 'embed', 'live', 'v', 'e'].includes(parts[0])) {
        const id = parts[1];
        return VIDEO_ID_REGEX.test(id) ? id : null;
      }
    }

    return null;
  } catch {
    return null;
  }
}

export function buildQualityCatalog(): {
  videoPresets: QualityPreset[];
  audioPresets: QualityPreset[];
} {
  const videoPresets: QualityPreset[] = [
    {
      id: 'mp4-1080',
      format: 'mp4',
      qualityValue: '1080',
      label: '1080p (.mp4)',
      formatLabel: 'Auto · Full HD',
      tier: 'high',
      tierLabel: 'Chất lượng cao',
      note: 'Sắc nét tối đa cho màn hình lớn',
      defaultCodec: 'h264',
      defaultAudioBitrate: '128',
    },
    {
      id: 'mp4-720',
      format: 'mp4',
      qualityValue: '720',
      label: '720p (.mp4)',
      formatLabel: 'Auto · HD',
      tier: 'high',
      tierLabel: 'Chất lượng cao',
      note: 'Cân bằng giữa độ nét và tốc độ tải',
      defaultCodec: 'h264',
      defaultAudioBitrate: '128',
    },
    {
      id: 'mp4-480',
      format: 'mp4',
      qualityValue: '480',
      label: '480p (.mp4)',
      formatLabel: 'Auto · SD',
      tier: 'medium',
      tierLabel: 'Trung bình',
      note: 'Phù hợp xem trên điện thoại',
      defaultCodec: 'h264',
      defaultAudioBitrate: '128',
    },
    {
      id: 'mp4-360',
      format: 'mp4',
      qualityValue: '360',
      label: '360p (.mp4)',
      formatLabel: 'Auto · SD',
      tier: 'medium',
      tierLabel: 'Trung bình',
      note: 'Nhẹ, tải nhanh trên mọi kết nối',
      defaultCodec: 'h264',
      defaultAudioBitrate: '128',
    },
    {
      id: 'mp4-240',
      format: 'mp4',
      qualityValue: '240',
      label: '240p (.mp4)',
      formatLabel: 'Auto · Nhẹ',
      tier: 'low',
      tierLabel: 'Chất lượng thấp',
      note: 'Dung lượng nhỏ, tiết kiệm 4G/5G',
      defaultCodec: 'h264',
      defaultAudioBitrate: '128',
    },
    {
      id: 'mp4-144',
      format: 'mp4',
      qualityValue: '144',
      label: '144p (.mp4)',
      formatLabel: 'Auto · Siêu nhẹ',
      tier: 'low',
      tierLabel: 'Chất lượng thấp',
      note: 'Dung lượng tối thiểu cho mạng yếu',
      defaultCodec: 'h264',
      defaultAudioBitrate: '128',
    },
  ];

  const audioPresets: QualityPreset[] = [
    {
      id: 'mp3-320',
      format: 'mp3',
      qualityValue: '320',
      label: '320kbps (.mp3)',
      formatLabel: 'Auto · Hi-Fi',
      tier: 'high',
      tierLabel: 'Chất lượng cao',
      note: 'Âm thanh chi tiết cao nhất',
      defaultCodec: 'h264',
      defaultAudioBitrate: '320',
    },
    {
      id: 'mp3-256',
      format: 'mp3',
      qualityValue: '256',
      label: '256kbps (.mp3)',
      formatLabel: 'Auto · Cao',
      tier: 'high',
      tierLabel: 'Chất lượng cao',
      note: 'Âm thanh rõ nét, dung lượng hợp lý',
      defaultCodec: 'h264',
      defaultAudioBitrate: '256',
    },
    {
      id: 'mp3-128',
      format: 'mp3',
      qualityValue: '128',
      label: '128kbps (.mp3)',
      formatLabel: 'Auto · Chuẩn',
      tier: 'medium',
      tierLabel: 'Trung bình',
      note: 'Chuẩn nghe nhạc và podcast phổ thông',
      defaultCodec: 'h264',
      defaultAudioBitrate: '128',
    },
    {
      id: 'mp3-96',
      format: 'mp3',
      qualityValue: '96',
      label: '96kbps (.mp3)',
      formatLabel: 'Auto · Nhẹ',
      tier: 'low',
      tierLabel: 'Chất lượng thấp',
      note: 'Tiết kiệm dung lượng lưu trữ',
      defaultCodec: 'h264',
      defaultAudioBitrate: '96',
    },
  ];

  return { videoPresets, audioPresets };
}

export function filterPresetsByTier(
  presets: QualityPreset[],
  tierFilter: 'all' | QualityTier,
): QualityPreset[] {
  if (tierFilter === 'all') {
    return presets;
  }
  return presets.filter((item) => item.tier === tierFilter);
}

export function validateConvertPayload(input: Partial<ConvertRequest>): {
  ok: true;
  value: Required<ConvertRequest>;
} | {
  ok: false;
  error: string;
} {
  const videoId = typeof input.videoId === 'string' ? extractYouTubeId(input.videoId) : null;
  if (!videoId) {
    return { ok: false, error: 'Mã video YouTube không hợp lệ.' };
  }

  const format = input.format;
  if (!format || !(ALLOWED_FORMATS as readonly string[]).includes(format)) {
    return { ok: false, error: 'Định dạng không được hỗ trợ (chỉ mp4 hoặc mp3).' };
  }

  const videoQuality = typeof input.videoQuality === 'string' ? input.videoQuality.replace(/p$/i, '') : '720';
  if (!(ALLOWED_VIDEO_QUALITIES as readonly string[]).includes(videoQuality)) {
    return { ok: false, error: 'Chất lượng video không hợp lệ.' };
  }

  const audioBitrate = typeof input.audioBitrate === 'string' ? input.audioBitrate.replace(/kbps$/i, '') : '128';
  if (!(ALLOWED_AUDIO_BITRATES as readonly string[]).includes(audioBitrate)) {
    return { ok: false, error: 'Chất lượng âm thanh không hợp lệ.' };
  }

  const vCodec: VideoCodec =
    input.vCodec && (ALLOWED_CODECS as readonly string[]).includes(input.vCodec)
      ? input.vCodec
      : 'h264';

  const filenameStyle: FilenameStyle = input.filenameStyle === 'nerdy' ? 'nerdy' : 'pretty';

  return {
    ok: true,
    value: {
      videoId,
      format,
      videoQuality: format === 'mp3' ? '720' : videoQuality,
      audioBitrate: format === 'mp4' ? '128' : audioBitrate,
      vCodec,
      filenameStyle,
    },
  };
}

export function sanitizeDownloadFilename(rawName: string, fallbackExt: FormatType): string {
  const cleaned = (rawName || `youtube-video.${fallbackExt}`)
    .replace(/[\r\n\0"/\\:*?<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) {
    return `youtube-video.${fallbackExt}`;
  }

  const hasExt = /\.(mp4|mp3|webm)$/i.test(cleaned);
  return hasExt ? cleaned : `${cleaned}.${fallbackExt}`;
}

export function isAllowedUpstreamDownloadUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    return (
      host === 'conv.mp3youtube.cc' ||
      host === 'yt-dl.click' ||
      host.endsWith('.yt-dl.click')
    );
  } catch {
    return false;
  }
}

export type DetectedContainer =
  | { kind: 'mp4'; ext: 'mp4'; mime: 'video/mp4' }
  | { kind: 'webm'; ext: 'webm'; mime: 'video/webm' }
  | { kind: 'mp3'; ext: 'mp3'; mime: 'audio/mpeg' }
  | { kind: 'html'; ext: null; mime: 'text/html' }
  | { kind: 'json'; ext: null; mime: 'application/json' }
  | { kind: 'unknown'; ext: null; mime: 'application/octet-stream' };

export function detectContainerFromMagicBytes(bytes: Uint8Array): DetectedContainer {
  if (!bytes || bytes.length === 0) {
    return { kind: 'unknown', ext: null, mime: 'application/octet-stream' };
  }

  // Check ISO BMFF / MP4 ('ftyp' at byte offset 4..7)
  if (
    bytes.length >= 8 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    return { kind: 'mp4', ext: 'mp4', mime: 'video/mp4' };
  }

  // Check Matroska / WebM EBML header (1A 45 DF A3)
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x1a &&
    bytes[1] === 0x45 &&
    bytes[2] === 0xdf &&
    bytes[3] === 0xa3
  ) {
    return { kind: 'webm', ext: 'webm', mime: 'video/webm' };
  }

  // Check MP3 ID3v2 header ('ID3') or MPEG ADTS/frame sync (0xFF 0xE0+)
  if (
    (bytes.length >= 3 && bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) ||
    (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0)
  ) {
    return { kind: 'mp3', ext: 'mp3', mime: 'audio/mpeg' };
  }

  // Check text/HTML or JSON error payloads
  const headText = new TextDecoder('utf-8', { fatal: false })
    .decode(bytes.subarray(0, Math.min(bytes.length, 128)))
    .trimStart()
    .toLowerCase();

  if (headText.startsWith('<!doctype') || headText.startsWith('<html') || headText.startsWith('<head')) {
    return { kind: 'html', ext: null, mime: 'text/html' };
  }

  if (headText.startsWith('{') || headText.startsWith('[')) {
    return { kind: 'json', ext: null, mime: 'application/json' };
  }

  return { kind: 'unknown', ext: null, mime: 'application/octet-stream' };
}

export function replaceFileExtension(filename: string, ext: 'mp4' | 'webm' | 'mp3'): string {
  const base = filename.replace(/\.(mp4|webm|mp3|m4a)$/i, '').trim() || 'y3mate-media';
  return `${base}.${ext}`;
}

export function toAsciiFilenameFallback(filename: string): string {
  const normalized = filename
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7e]/g, '')
    .replace(/["\\/;]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return normalized || 'y3mate-download.mp4';
}

export function buildContentDispositionHeader(filename: string): string {
  const asciiFallback = toAsciiFilenameFallback(filename);
  const utf8Encoded = encodeURIComponent(filename);
  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${utf8Encoded}`;
}
