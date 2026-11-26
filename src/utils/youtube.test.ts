import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildContentDispositionHeader,
  buildQualityCatalog,
  detectContainerFromMagicBytes,
  extractYouTubeId,
  filterPresetsByTier,
  isAllowedUpstreamDownloadUrl,
  replaceFileExtension,
  sanitizeDownloadFilename,
  validateConvertPayload,
} from './youtube';

test('extractYouTubeId parses standard, short, shorts, embed, live URLs and raw IDs', () => {
  assert.equal(extractYouTubeId('https://www.youtube.com/watch?v=jNQXAC9IVRw'), 'jNQXAC9IVRw');
  assert.equal(extractYouTubeId('https://youtu.be/dQw4w9WgXcQ?t=42'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeId('https://www.youtube.com/shorts/aqz-KE-bpKQ'), 'aqz-KE-bpKQ');
  assert.equal(extractYouTubeId('https://www.youtube.com/embed/aqz-KE-bpKQ'), 'aqz-KE-bpKQ');
  assert.equal(extractYouTubeId('https://m.youtube.com/watch?v=jNQXAC9IVRw&feature=share'), 'jNQXAC9IVRw');
  assert.equal(extractYouTubeId('youtube.com/live/jNQXAC9IVRw'), 'jNQXAC9IVRw');
  assert.equal(extractYouTubeId('  jNQXAC9IVRw  '), 'jNQXAC9IVRw');
});

test('extractYouTubeId rejects empty, invalid, and non-YouTube URLs', () => {
  assert.equal(extractYouTubeId(''), null);
  assert.equal(extractYouTubeId('   '), null);
  assert.equal(extractYouTubeId('https://vimeo.com/12345678'), null);
  assert.equal(extractYouTubeId('https://youtube.com/watch?v=too_short'), null);
  assert.equal(extractYouTubeId('not a url'), null);
});

test('buildQualityCatalog includes high, medium, and low quality tiers for video and audio', () => {
  const { videoPresets, audioPresets } = buildQualityCatalog();
  assert.deepEqual(
    videoPresets.map((p) => p.qualityValue),
    ['1080', '720', '480', '360', '240', '144'],
  );
  assert.deepEqual(
    audioPresets.map((p) => p.qualityValue),
    ['320', '256', '128', '96'],
  );
  assert.equal(filterPresetsByTier(videoPresets, 'high').length, 2);
  assert.equal(filterPresetsByTier(videoPresets, 'medium').length, 2);
  assert.equal(filterPresetsByTier(videoPresets, 'low').length, 2);
});

test('validateConvertPayload validates and normalizes mp4 and mp3 payloads', () => {
  const mp4 = validateConvertPayload({
    videoId: 'https://youtu.be/jNQXAC9IVRw',
    format: 'mp4',
    videoQuality: '144p',
    audioBitrate: '128',
    vCodec: 'vp9',
  });
  assert.equal(mp4.ok, true);
  if (mp4.ok) {
    assert.equal(mp4.value.videoId, 'jNQXAC9IVRw');
    assert.equal(mp4.value.videoQuality, '144');
    assert.equal(mp4.value.audioBitrate, '128');
    assert.equal(mp4.value.vCodec, 'vp9');
  }

  const mp3 = validateConvertPayload({
    videoId: 'jNQXAC9IVRw',
    format: 'mp3',
    videoQuality: '1080',
    audioBitrate: '320',
  });
  assert.equal(mp3.ok, true);
  if (mp3.ok) {
    assert.equal(mp3.value.videoQuality, '720');
    assert.equal(mp3.value.audioBitrate, '320');
  }

  const badBitrate = validateConvertPayload({
    videoId: 'jNQXAC9IVRw',
    format: 'mp3',
    videoQuality: '720',
    audioBitrate: '64',
  });
  assert.equal(badBitrate.ok, false);
});

test('sanitizeDownloadFilename removes unsafe path characters and preserves extension', () => {
  assert.equal(
    sanitizeDownloadFilename('Me at the zoo / jawed?.mp4', 'mp4'),
    'Me at the zoo jawed .mp4',
  );
  assert.equal(sanitizeDownloadFilename('', 'mp3'), 'youtube-video.mp3');
});

test('isAllowedUpstreamDownloadUrl only allows trusted y2mate tunnel hosts over https', () => {
  assert.equal(isAllowedUpstreamDownloadUrl('https://dl08.yt-dl.click/tunnel?id=abc'), true);
  assert.equal(isAllowedUpstreamDownloadUrl('https://conv.mp3youtube.cc/download/jNQXAC9IVRw'), true);
  assert.equal(isAllowedUpstreamDownloadUrl('http://dl08.yt-dl.click/tunnel?id=abc'), false);
  assert.equal(isAllowedUpstreamDownloadUrl('http://127.0.0.1:3000/secret'), false);
  assert.equal(isAllowedUpstreamDownloadUrl('https://evil.example.com/file.mp4'), false);
});

test('detectContainerFromMagicBytes distinguishes MP4, WebM, MP3, HTML, and JSON', () => {
  const mp4Bytes = Uint8Array.from([0x00, 0x00, 0x00, 0x24, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
  assert.equal(detectContainerFromMagicBytes(mp4Bytes).kind, 'mp4');

  const webmBytes = Uint8Array.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42]);
  assert.equal(detectContainerFromMagicBytes(webmBytes).kind, 'webm');

  const mp3Bytes = Uint8Array.from([0x49, 0x44, 0x33, 0x04, 0x00]);
  assert.equal(detectContainerFromMagicBytes(mp3Bytes).kind, 'mp3');

  const htmlBytes = new TextEncoder().encode('<!DOCTYPE html><html><body>403</body></html>');
  assert.equal(detectContainerFromMagicBytes(htmlBytes).kind, 'html');

  const jsonBytes = new TextEncoder().encode('{"error":true}');
  assert.equal(detectContainerFromMagicBytes(jsonBytes).kind, 'json');
});

test('replaceFileExtension and buildContentDispositionHeader preserve ASCII fallback and UTF-8', () => {
  assert.equal(replaceFileExtension('Video demo (vp9).mp4', 'webm'), 'Video demo (vp9).webm');
  const header = buildContentDispositionHeader('Nhạc Đêm Khuya (360p).mp4');
  assert.match(header, /^attachment; filename="Nhac Dem Khuya \(360p\)\.mp4"; filename\*=UTF-8''/);
});
