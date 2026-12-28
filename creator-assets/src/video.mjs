// Writes frames to an MP4 through ffmpeg.
import { spawn } from 'node:child_process';
import { once } from 'node:events';

const FFMPEG = process.env.FFMPEG_PATH ?? 'ffmpeg';

/** H.264 in an MP4 that every phone and Instagram accept: yuv420p, constant frame rate, moov atom first. */
export function openVideo(file, { fps }) {
  const ffmpeg = spawn(FFMPEG, [
    '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-color_range', 'tv', '-movflags', '+faststart', '-an', file,
  ], { stdio: ['pipe', 'ignore', 'pipe'] });
  let stderr = '';
  ffmpeg.stderr.on('data', (chunk) => { stderr += chunk; });
  const closed = once(ffmpeg, 'close');
  const failed = once(ffmpeg, 'error').then(([error]) => {
    throw new Error(error.code === 'ENOENT' ? `ffmpeg was not found (looked for "${FFMPEG}"). Install it or set FFMPEG_PATH.` : error.message);
  });
  ffmpeg.stdin.on('error', () => {}); // a write after ffmpeg died is reported through its exit code below

  return {
    async write(frame) {
      if (!ffmpeg.stdin.write(frame)) await Promise.race([once(ffmpeg.stdin, 'drain'), closed, failed]);
    },
    async close() {
      ffmpeg.stdin.end();
      const [code] = await Promise.race([closed, failed]);
      if (code !== 0) throw new Error(`ffmpeg failed (${code}) writing ${file}: ${stderr.trim()}`);
    },
  };
}
