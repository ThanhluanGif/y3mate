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
