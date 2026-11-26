import crypto from 'node:crypto';
import path from 'node:path';
import { Readable } from 'node:stream';
import type { ReadableStream as NodeReadableStream } from 'node:stream/web';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import {
  buildQualityCatalog,
  extractYouTubeId,
  isAllowedUpstreamDownloadUrl,
  sanitizeDownloadFilename,
  validateConvertPayload,
} from './src/utils/youtube.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const Y2MATE_CONVERT_URL = 'https://v1.y2mate.com.se/convert/';
const Y2MATE_FRAME_ORIGIN = 'https://frame.y2meta-uk.com';
const Y2MATE_FRAME_REFERER = 'https://frame.y2meta-uk.com/';
const CNV_BASE_URL = 'https://cnv.cx';

interface DownloadTokenEntry {
  url: string;
  filename: string;
  expiresAt: number;
}

const downloadTokens = new Map<string, DownloadTokenEntry>();

function pruneExpiredTokens(): void {
  const now = Date.now();
  for (const [token, entry] of downloadTokens.entries()) {
    if (entry.expiresAt <= now) {
      downloadTokens.delete(token);
    }
  }
}

async function fetchY2mateWidgetSource(videoId: string): Promise<string> {
  const fallback = `${Y2MATE_FRAME_ORIGIN}/wwvindex.php?videoId=${encodeURIComponent(videoId)}`;
  try {
    const res = await fetch(Y2MATE_CONVERT_URL, {
      method: 'POST',
      headers: {
        'User-Agent': USER_AGENT,
        'Content-Type': 'application/x-www-form-urlencoded',
        Referer: 'https://v1.y2mate.com.se/searchs/',
      },
      body: new URLSearchParams({ videoId }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      return fallback;
    }
    const html = await res.text();
    const match = html.match(/src="(https:\/\/frame\.y2meta-uk\.com\/wwvindex\.php\?videoId=[^"]+)"/i);
    return match ? match[1] : fallback;
  } catch {
    return fallback;
  }
}

async function fetchYouTubeOembed(videoId: string): Promise<{
  title: string;
  author: string;
  authorUrl?: string;
  thumbnailUrl: string;
}> {
  const watchUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
  const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`;
  const res = await fetch(oembedUrl, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    throw new Error(`Video không tồn tại hoặc không công khai (HTTP ${res.status}).`);
  }

  const data = (await res.json()) as {
    title?: string;
    author_name?: string;
    author_url?: string;
    thumbnail_url?: string;
  };

  return {
    title: data.title || `YouTube Video (${videoId})`,
    author: data.author_name || 'YouTube Creator',
    authorUrl: data.author_url,
    thumbnailUrl: data.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/inspect', async (req: Request, res: Response) => {
    const rawUrl = typeof req.body?.url === 'string' ? req.body.url : '';
    const videoId = extractYouTubeId(rawUrl);

    if (!videoId) {
      res.status(400).json({
        error: 'Liên kết YouTube không hợp lệ. Hãy dán link youtube.com, youtu.be hoặc YouTube Shorts.',
      });
      return;
    }

    try {
      const [oembed, widgetUrl] = await Promise.all([
        fetchYouTubeOembed(videoId),
        fetchY2mateWidgetSource(videoId),
      ]);
      const { videoPresets, audioPresets } = buildQualityCatalog();

      res.json({
        videoId,
        title: oembed.title,
        author: oembed.author,
        authorUrl: oembed.authorUrl,
        thumbnailUrl: oembed.thumbnailUrl,
        sourceUrl: Y2MATE_CONVERT_URL,
        y2mateWidgetUrl: widgetUrl,
        videoPresets,
        audioPresets,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Không thể lấy thông tin video từ YouTube.';
      res.status(404).json({ error: message });
    }
  });

  app.post('/api/convert', async (req: Request, res: Response) => {
    const validated = validateConvertPayload(req.body ?? {});
    if (!validated.ok) {
      res.status(400).json({ error: validated.error });
      return;
    }

    const params = validated.value;

    try {
      const keyRes = await fetch(
        `${CNV_BASE_URL}/v2/sanity/key?id=${encodeURIComponent(params.videoId)}`,
        {
          method: 'GET',
          headers: {
            'User-Agent': USER_AGENT,
            Origin: Y2MATE_FRAME_ORIGIN,
            Referer: Y2MATE_FRAME_REFERER,
          },
          signal: AbortSignal.timeout(10000),
        },
      );

      if (!keyRes.ok) {
        res.status(502).json({
          error: 'Máy chủ nguồn Y2mate tạm thời không phản hồi khóa xác thực.',
        });
        return;
      }

      const keyJson = (await keyRes.json()) as { key?: string };
      if (!keyJson.key) {
        res.status(502).json({ error: 'Không nhận được khóa chuyển đổi từ nguồn Y2mate.' });
        return;
      }

      const convRes = await fetch(`${CNV_BASE_URL}/v2/converter`, {
        method: 'POST',
        headers: {
          'User-Agent': USER_AGENT,
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: '*/*',
          Origin: Y2MATE_FRAME_ORIGIN,
          Referer: Y2MATE_FRAME_REFERER,
          key: keyJson.key,
        },
        body: new URLSearchParams({
          link: `https://youtu.be/${params.videoId}`,
          format: params.format,
          audioBitrate: params.audioBitrate,
          videoQuality: params.videoQuality,
          filenameStyle: params.filenameStyle,
          vCodec: params.vCodec,
        }),
        signal: AbortSignal.timeout(30000),
      });

      const convData = (await convRes.json()) as {
        status?: string;
        url?: string;
        filename?: string;
        error?: boolean;
        errorMsg?: string;
      };

      if (!convRes.ok || convData.error || !convData.url) {
        res.status(502).json({
          error: convData.errorMsg || 'Quá trình chuyển đổi video thất bại. Vui lòng thử lại.',
        });
        return;
      }

      if (!isAllowedUpstreamDownloadUrl(convData.url)) {
        res.status(502).json({
          error: 'Liên kết tải về từ nguồn ngoài không hợp lệ.',
        });
        return;
      }

      pruneExpiredTokens();
      const token = crypto.randomBytes(24).toString('hex');
      const filename = sanitizeDownloadFilename(
        convData.filename || `y2mate-${params.videoId}.${params.format}`,
        params.format,
      );

      downloadTokens.set(token, {
        url: convData.url,
        filename,
        expiresAt: Date.now() + 15 * 60 * 1000,
      });

      res.json({
        downloadPath: `/api/download?token=${token}`,
        filename,
        format: params.format,
        quality: params.format === 'mp4' ? `${params.videoQuality}p` : `${params.audioBitrate}kbps`,
        vCodec: params.vCodec,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Lỗi kết nối tới dịch vụ chuyển đổi Y2mate.';
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/download', async (req: Request, res: Response) => {
    pruneExpiredTokens();
    const token = typeof req.query.token === 'string' ? req.query.token : '';
    if (!token || !/^[a-f0-9]{48}$/.test(token)) {
      res.status(400).json({ error: 'Mã tải xuống không hợp lệ.' });
      return;
    }

    const entry = downloadTokens.get(token);
    if (!entry) {
      res.status(404).json({ error: 'Liên kết tải xuống đã hết hạn. Vui lòng chuyển đổi lại.' });
      return;
    }

    if (!isAllowedUpstreamDownloadUrl(entry.url)) {
      res.status(403).json({ error: 'Nguồn tải xuống không được phép.' });
      return;
    }

    try {
      const upstream = await fetch(entry.url, {
        method: 'GET',
        headers: {
          'User-Agent': USER_AGENT,
          Referer: Y2MATE_FRAME_REFERER,
        },
        signal: AbortSignal.timeout(120000),
      });

      if (!upstream.ok || !upstream.body) {
        res.status(502).json({ error: `Không thể tải tệp từ nguồn (${upstream.status}).` });
        return;
      }

      const contentType =
        upstream.headers.get('content-type') ||
        (entry.filename.endsWith('.mp3') ? 'audio/mpeg' : 'video/mp4');
      const contentLength = upstream.headers.get('content-length');

      res.setHeader('Content-Type', contentType);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename*=UTF-8''${encodeURIComponent(entry.filename)}`,
      );
      if (contentLength) {
        res.setHeader('Content-Length', contentLength);
      }

      const nodeStream = Readable.fromWeb(upstream.body as unknown as NodeReadableStream);
      nodeStream.on('error', () => {
        if (!res.headersSent) {
          res.status(502).end();
        } else {
          res.end();
        }
      });
      nodeStream.pipe(res);
    } catch {
      if (!res.headersSent) {
        res.status(502).json({ error: 'Kết nối tải xuống bị gián đoạn.' });
      }
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer();
