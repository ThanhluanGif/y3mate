import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import {
  buildContentDispositionHeader,
  buildQualityCatalog,
  detectContainerFromMagicBytes,
  extractYouTubeId,
  isAllowedUpstreamDownloadUrl,
  replaceFileExtension,
  sanitizeDownloadFilename,
  validateConvertPayload,
  type ConvertRequest,
  type DetectedContainer,
  type FormatType,
} from './src/utils/youtube.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const TOKEN_SECRET = process.env.DOWNLOAD_TOKEN_SECRET || crypto.randomBytes(32).toString('hex');
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const Y2MATE_CONVERT_URL = 'https://v1.y2mate.com.se/convert/';
const Y2MATE_FRAME_ORIGIN = 'https://frame.y2meta-uk.com';
const Y2MATE_FRAME_REFERER = 'https://frame.y2meta-uk.com/';
const CNV_BASE_URL = 'https://cnv.cx';

interface DownloadTokenPayload {
  url: string;
  filename: string;
  params: Required<ConvertRequest>;
  exp: number;
}

const downloadTokens = new Map<string, DownloadTokenPayload>();

function pruneExpiredTokens(): void {
  const now = Date.now();
  for (const [token, entry] of downloadTokens.entries()) {
    if (entry.exp <= now) {
      downloadTokens.delete(token);
    }
  }
}

function createSignedToken(payload: DownloadTokenPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySignedToken(rawToken: string): DownloadTokenPayload | null {
  const cached = downloadTokens.get(rawToken);
  if (cached && cached.exp > Date.now()) {
    return cached;
  }

  const parts = rawToken.split('.');
  if (parts.length !== 2) {
    return null;
  }

  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as DownloadTokenPayload;
    if (!parsed || typeof parsed.url !== 'string' || typeof parsed.exp !== 'number') {
      return null;
    }
    if (parsed.exp <= Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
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
  const fallbackThumb = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  const sources = [
    `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`,
    `https://noembed.com/embed?url=${encodeURIComponent(watchUrl)}`,
  ];

  for (const endpoint of sources) {
    try {
      const res = await fetch(endpoint, {
        headers: { 'User-Agent': USER_AGENT },
        signal: AbortSignal.timeout(7000),
      });
      if (!res.ok) {
        continue;
      }
      const data = (await res.json()) as {
        title?: string;
        author_name?: string;
        author_url?: string;
        thumbnail_url?: string;
        error?: string;
      };
      if (data.error || !data.title) {
        continue;
      }
      return {
        title: data.title,
        author: data.author_name || 'YouTube Creator',
        authorUrl: data.author_url,
        thumbnailUrl: data.thumbnail_url || fallbackThumb,
      };
    } catch {
      // Try next metadata source
    }
  }

  return {
    title: `YouTube Video (${videoId})`,
    author: 'YouTube',
    thumbnailUrl: fallbackThumb,
  };
}

async function requestUpstreamConversion(params: Required<ConvertRequest>): Promise<{
  url: string;
  filename: string;
}> {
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
    throw new Error('Máy chủ nguồn Y2mate tạm thời không phản hồi khóa xác thực.');
  }

  const keyJson = (await keyRes.json()) as { key?: string };
  if (!keyJson.key) {
    throw new Error('Không nhận được khóa chuyển đổi từ nguồn Y2mate.');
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
    throw new Error(
      convData.errorMsg || 'Quá trình chuyển đổi video thất bại. Vui lòng thử lại.',
    );
  }

  if (!isAllowedUpstreamDownloadUrl(convData.url)) {
    throw new Error('Liên kết tải về từ nguồn ngoài không hợp lệ.');
  }

  const filename = sanitizeDownloadFilename(
    convData.filename || `y3mate-${params.videoId}.${params.format}`,
    params.format,
  );

  return { url: convData.url, filename };
}

interface ValidatedUpstreamStream {
  firstChunk: Uint8Array;
  reader: ReadableStreamDefaultReader<Uint8Array>;
  container: DetectedContainer;
  contentLength: string | null;
  abortController: AbortController;
}

async function openValidatedUpstreamStream(
  url: string,
  expectedFormat: FormatType,
): Promise<ValidatedUpstreamStream> {
  if (!isAllowedUpstreamDownloadUrl(url)) {
    throw new Error('Nguồn tải xuống không được phép.');
  }

  const abortController = new AbortController();
  const connectTimer = setTimeout(() => abortController.abort(), 25000);

  try {
    const upstream = await fetch(url, {
      method: 'GET',
      headers: {
        'User-Agent': USER_AGENT,
        Referer: Y2MATE_FRAME_REFERER,
      },
      signal: abortController.signal,
    });

    if (!upstream.ok || !upstream.body) {
      throw new Error(`Máy chủ tải tệp phản hồi lỗi (HTTP ${upstream.status}).`);
    }

    const headerCt = (upstream.headers.get('content-type') || '').toLowerCase();
    if (headerCt.includes('text/html') || headerCt.includes('application/json')) {
      abortController.abort();
      throw new Error('Nguồn tải trả về trang lỗi thay vì dữ liệu video/âm thanh.');
    }

    const reader = upstream.body.getReader();
    const { done, value } = await reader.read();
    if (done || !value || value.length === 0) {
      abortController.abort();
      throw new Error('Tệp tải về từ nguồn bị rỗng.');
    }

    // Clear the connect timeout once the first media bytes arrive so large 1080p streams do not cut off mid-transfer.
    clearTimeout(connectTimer);

    const container = detectContainerFromMagicBytes(value);
    if (container.kind === 'html' || container.kind === 'json') {
      await reader.cancel().catch(() => {});
      abortController.abort();
      throw new Error('Dữ liệu nhận được từ nguồn không phải tệp đa phương tiện hợp lệ.');
    }

    if (container.kind === 'unknown' && expectedFormat === 'mp4') {
      // Allow unknown only if non-empty and not HTML/JSON, otherwise prefer known media MIME
    }

    return {
      firstChunk: value,
      reader,
      container,
      contentLength: upstream.headers.get('content-length'),
      abortController,
    };
  } catch (err) {
    clearTimeout(connectTimer);
    abortController.abort();
    throw err;
  }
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
      const converted = await requestUpstreamConversion(params);
      const probe = await openValidatedUpstreamStream(converted.url, params.format);
      const verifiedExt = probe.container.ext || params.format;
      const verifiedFilename = replaceFileExtension(converted.filename, verifiedExt);

      await probe.reader.cancel().catch(() => {});
      probe.abortController.abort();

      pruneExpiredTokens();
      const payload: DownloadTokenPayload = {
        url: converted.url,
        filename: verifiedFilename,
        params,
        exp: Date.now() + 20 * 60 * 1000,
      };
      const token = createSignedToken(payload);
      downloadTokens.set(token, payload);

      res.json({
        downloadPath: `/api/download?token=${encodeURIComponent(token)}`,
        filename: verifiedFilename,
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

  const handleDownload = async (req: Request, res: Response, isHeadOnly: boolean) => {
    pruneExpiredTokens();
    const rawToken = typeof req.query.token === 'string' ? req.query.token : '';
    const entry = rawToken ? verifySignedToken(rawToken) : null;

    if (!entry) {
      res.status(404).json({ error: 'Liên kết tải xuống đã hết hạn hoặc không hợp lệ. Vui lòng chuyển đổi lại.' });
      return;
    }

    let stream: ValidatedUpstreamStream;
    let activeFilename = entry.filename;

    try {
      stream = await openValidatedUpstreamStream(entry.url, entry.params.format);
    } catch {
      // Tunnel URL may have expired or returned 403/HTML; transparently refresh once.
      try {
        const refreshed = await requestUpstreamConversion(entry.params);
        entry.url = refreshed.url;
        activeFilename = refreshed.filename;
        stream = await openValidatedUpstreamStream(refreshed.url, entry.params.format);
      } catch (retryErr) {
        const msg =
          retryErr instanceof Error
            ? retryErr.message
            : 'Không thể tải tệp hợp lệ từ nguồn Y2mate. Vui lòng thử lại.';
        res.status(502).json({ error: msg });
        return;
      }
    }

    const finalExt = stream.container.ext || entry.params.format;
    const finalFilename = replaceFileExtension(activeFilename, finalExt);
    const contentType =
      stream.container.ext !== null
        ? stream.container.mime
        : entry.params.format === 'mp3'
          ? 'audio/mpeg'
          : 'video/mp4';

    res.status(200);
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', buildContentDispositionHeader(finalFilename));
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (stream.contentLength) {
      res.setHeader('Content-Length', stream.contentLength);
    }

    if (isHeadOnly) {
      await stream.reader.cancel().catch(() => {});
      stream.abortController.abort();
      res.end();
      return;
    }

    let clientClosed = false;
    req.on('close', () => {
      clientClosed = true;
      void stream.reader.cancel().catch(() => {});
      stream.abortController.abort();
    });

    try {
      res.write(Buffer.from(stream.firstChunk));
      while (!clientClosed) {
        const { done, value } = await stream.reader.read();
        if (done) {
          break;
        }
        if (value && value.length > 0) {
          const canContinue = res.write(Buffer.from(value));
          if (!canContinue) {
            await new Promise<void>((resolve) => res.once('drain', resolve));
          }
        }
      }
      if (!clientClosed) {
        res.end();
      }
    } catch (err) {
      // Destroy the response socket rather than calling res.end(), so browsers never treat a broken stream as complete.
      if (!clientClosed) {
        res.destroy(err instanceof Error ? err : undefined);
      }
    }
  };

  app.head('/api/download', (req: Request, res: Response) => {
    void handleDownload(req, res, true);
  });

  app.get('/api/download', (req: Request, res: Response) => {
    void handleDownload(req, res, false);
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint không tồn tại.' });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Lỗi nội bộ máy chủ.';
    if (!res.headersSent) {
      res.status(500).json({ error: message });
    }
  });

  const distPath = path.resolve(process.cwd(), 'dist');
  const isProduction =
    process.env.NODE_ENV === 'production' ||
    (process.env.npm_lifecycle_event === 'start' && fs.existsSync(distPath));

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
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
