import type { ReplayBall, ReplayMatch } from './matchReplay';
import { isTestMatch, matchTeams } from './matchReplay';
import { ballTag, commentaryFor, type CommentaryLang } from './replayCommentary';

export type RenderVideoResult = {
  blob: Blob;
  url: string;
  mimeType: string;
  extension: 'mp4' | 'webm';
  filename: string;
};

function pickBestVideoMime(): { mimeType: string; extension: 'mp4' | 'webm' } {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('Video recording is not supported in this browser.');
  }
  const candidates: { mime: string; ext: 'mp4' | 'webm' }[] = [
    { mime: 'video/mp4;codecs=avc1.42E01E', ext: 'mp4' },
    { mime: 'video/mp4;codecs=avc1', ext: 'mp4' },
    { mime: 'video/mp4', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9', ext: 'webm' },
    { mime: 'video/webm;codecs=vp8', ext: 'webm' },
    { mime: 'video/webm', ext: 'webm' },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mime)) {
      return { mimeType: c.mime, extension: c.ext };
    }
  }
  return { mimeType: '', extension: 'webm' };
}

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const k = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number): string[] {
  const words = (text || '').split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const cand = cur ? `${cur} ${w}` : w;
    if (cur && ctx.measureText(cand).width > maxW) {
      lines.push(cur);
      cur = w;
      if (lines.length >= maxLines) break;
    } else {
      cur = cand;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines;
}

export async function renderHighlightsVideo(opts: {
  match: ReplayMatch;
  balls: ReplayBall[];
  lang: CommentaryLang;
  scorecardImageUrl?: string;
  onProgress?: (pct: number, stage: string) => void;
  signal?: AbortSignal;
}): Promise<RenderVideoResult> {
  const { match, balls, lang, scorecardImageUrl, onProgress, signal } = opts;
  const { mimeType, extension } = pickBestVideoMime();

  const W = 1280;
  const H = 720;
  const FPS = 24;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable');

  onProgress?.(3, 'Loading broadcast assets...');
  const [logoImg, stadiumImg, scorecardImg] = await Promise.all([
    loadImg('/fcl-logo.png'),
    loadImg('/fcl-summary-stadium.webp'),
    scorecardImageUrl ? loadImg(scorecardImageUrl) : Promise.resolve(null),
  ]);

  const [teamA, teamB] = matchTeams(match);
  const isTest = isTestMatch(match);

  // Pick up to 14 key highlight moments (wickets, 6s, 4s) evenly distributed across the match
  const keyAll = balls.filter((b) => !b.penaltyEvent && (b.wicket || b.runs >= 4));
  const maxMoments = 16;
  let moments: ReplayBall[] = keyAll;
  if (keyAll.length > maxMoments) {
    moments = [];
    for (let i = 0; i < maxMoments; i++) {
      const idx = Math.min(keyAll.length - 1, Math.floor((i * keyAll.length) / maxMoments));
      moments.push(keyAll[idx]);
    }
  }
  if (!moments.length && balls.length) {
    moments = balls.slice(-Math.min(6, balls.length));
  }

  const stream = canvas.captureStream(FPS);
  const recorder = new MediaRecorder(stream, {
    ...(mimeType ? { mimeType } : {}),
    videoBitsPerSecond: 4_000_000,
  });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  const stopped = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType || `video/${extension}` }));
    recorder.onerror = () => reject(new Error('Video recording error'));
  });

  recorder.start(250);

  const FONT = `"Segoe UI","Hind Siliguri","Noto Sans Bengali",Arial,sans-serif`;

  const drawBackdrop = (pulse = 0) => {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#040d21');
    bg.addColorStop(0.55, '#071a3a');
    bg.addColorStop(1, '#020814');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    if (stadiumImg) {
      const sc = Math.max(W / stadiumImg.width, H / stadiumImg.height) * (1 + pulse * 0.015);
      const iw = stadiumImg.width * sc;
      const ih = stadiumImg.height * sc;
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.drawImage(stadiumImg, (W - iw) / 2, (H - ih) / 2, iw, ih);
      ctx.restore();
    }

    const veil = ctx.createLinearGradient(0, 0, 0, H);
    veil.addColorStop(0, 'rgba(3,10,26,0.72)');
    veil.addColorStop(0.5, 'rgba(4,16,38,0.45)');
    veil.addColorStop(1, 'rgba(2,8,20,0.88)');
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, W, H);

    // Top-right Broadcast FCL SPORTS HD REPLAY Bug (clean spacing)
    ctx.save();
    const bx = W - 235;
    const by = 22;
    const orb = ctx.createRadialGradient(bx + 28, by + 20, 4, bx + 32, by + 24, 26);
    orb.addColorStop(0, '#ff7b6e');
    orb.addColorStop(0.4, '#ee1d1d');
    orb.addColorStop(1, '#7f0606');
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(bx + 32, by + 24, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = `italic 900 21px ${FONT}`;
    ctx.fillText('FCL', bx + 10, by + 31);
    ctx.font = `italic 900 18px ${FONT}`;
    ctx.fillText('SPORTS', bx + 58, by + 31);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    drawRoundedRect(ctx, bx + 148, by + 16, 28, 17, 4);
    ctx.stroke();
    ctx.font = `italic 900 11px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('HD', bx + 162, by + 28.5);
    // Red REPLAY pill
    ctx.fillStyle = '#dc2626';
    drawRoundedRect(ctx, bx + 86, by + 40, 78, 18, 5);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bx + 97, by + 49, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = `italic 900 11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('REPLAY', bx + 106, by + 53);
    ctx.restore();
  };

  const waitFrame = () => new Promise<void>((r) => window.setTimeout(r, Math.round(1000 / FPS)));

  const totalFrames = 60 + moments.length * 52 + 88;
  let renderedFrames = 0;

  const tickProgress = (label: string) => {
    renderedFrames++;
    const pct = Math.min(98, Math.round((renderedFrames / totalFrames) * 95) + 3);
    onProgress?.(pct, label);
  };

  try {
    // 1. INTRO SCENE (2.5s = 60 frames)
    for (let f = 0; f < 60; f++) {
      if (signal?.aborted) throw new Error('Render cancelled');
      const t = f / 59;
      drawBackdrop(t);

      if (logoImg) {
        const s = 112 * (0.88 + 0.12 * Math.min(1, t * 2.5));
        ctx.save();
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 24;
        ctx.drawImage(logoImg, W / 2 - s / 2, 118, s, s);
        ctx.restore();
      }

      ctx.textAlign = 'center';
      ctx.fillStyle = '#38bdf8';
      ctx.font = `800 22px ${FONT}`;
      ctx.fillText((match.seriesTitle || 'FCL OFFICIAL MATCH HIGHLIGHTS').toUpperCase(), W / 2, 278);

      ctx.fillStyle = '#ffffff';
      ctx.font = `italic 900 50px ${FONT}`;
      ctx.fillText(`${teamA.toUpperCase()}  VS  ${teamB.toUpperCase()}`, W / 2, 355);

      ctx.fillStyle = '#fde047';
      ctx.font = `800 22px ${FONT}`;
      ctx.fillText(
        `${match.format || (isTest ? 'Official Test' : 'Cricket')}  ·  ${match.date || ''}  ·  ${match.venue || 'FCL Arena'}`,
        W / 2,
        412,
      );

      if (match.result || match.status) {
        ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
        drawRoundedRect(ctx, W / 2 - 340, 456, 680, 56, 14);
        ctx.fill();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.font = `900 24px ${FONT}`;
        ctx.fillText((match.result || match.status || '').toUpperCase(), W / 2, 492);
      }

      tickProgress('Rendering Match Intro...');
      await waitFrame();
    }

    // 2. KEY MOMENTS REEL (1.5s = 36 frames per highlight)
    for (let mi = 0; mi < moments.length; mi++) {
      const b = moments[mi];
      const tag = ballTag(b);
      const comm = commentaryFor(b, lang, match, balls);
      const inn = match.innings[b.inningsIndex];
      const accent = tag === 'wicket' ? '#f43f5e' : tag === 'six' ? '#facc15' : '#38bdf8';

      for (let f = 0; f < 52; f++) {
        if (signal?.aborted) throw new Error('Render cancelled');
        const t = f / 51;
        drawBackdrop(t);

        // Top-left Moment Counter
        ctx.save();
        ctx.fillStyle = 'rgba(2, 12, 32, 0.78)';
        drawRoundedRect(ctx, 32, 26, 260, 42, 10);
        ctx.fill();
        ctx.strokeStyle = 'rgba(56,189,248,0.45)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.font = `900 15px ${FONT}`;
        ctx.textAlign = 'left';
        ctx.fillText(`HIGHLIGHT ${mi + 1} / ${moments.length}  ·  OV ${b.over}`, 48, 53);
        ctx.restore();

        // Center Big Event Burst
        const pop = Math.min(1, t * 4);
        ctx.save();
        ctx.translate(W / 2, 265);
        ctx.scale(0.82 + 0.18 * pop, 0.82 + 0.18 * pop);
        ctx.textAlign = 'center';
        ctx.shadowColor = accent;
        ctx.shadowBlur = 32;
        ctx.fillStyle = accent;
        ctx.font = `italic 900 96px ${FONT}`;
        ctx.fillText(comm.big.split('·')[0].trim(), 0, 0);
        ctx.restore();

        // Lead + Commentary Card
        ctx.save();
        ctx.fillStyle = 'rgba(4, 15, 36, 0.84)';
        drawRoundedRect(ctx, 110, 320, W - 220, 178, 18);
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#fde047';
        ctx.font = `800 22px ${FONT}`;
        ctx.fillText(`${comm.lead}  —  ${comm.headline.toUpperCase()}`, W / 2, 364);

        ctx.fillStyle = '#f8fafc';
        ctx.font = `700 22px ${FONT}`;
        const cleanCommTxt = (comm.detail || comm.humor || '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/!!(.+?)!!/g, '$1');
        const cLines = wrapText(ctx, cleanCommTxt, W - 280, 3);
        cLines.forEach((ln, idx) => {
          ctx.fillText(ln, W / 2, 408 + idx * 32);
        });
        ctx.restore();

        // Bottom Broadcast Scoreboard Bar
        ctx.save();
        ctx.fillStyle = 'rgba(6, 18, 44, 0.94)';
        drawRoundedRect(ctx, 44, H - 108, W - 88, 76, 14);
        ctx.fill();
        ctx.strokeStyle = 'rgba(56,189,248,0.6)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#ffffff';
        ctx.font = `italic 900 28px ${FONT}`;
        ctx.fillText(`${(inn?.team || teamA).toUpperCase()}  ${b.score}/${b.wickets}`, 72, H - 60);

        ctx.fillStyle = '#93c5fd';
        ctx.font = `800 20px ${FONT}`;
        ctx.fillText(`(${b.over} OV)`, 480, H - 62);

        ctx.textAlign = 'right';
        ctx.fillStyle = '#fde047';
        ctx.font = `800 20px ${FONT}`;
        ctx.fillText(`🏏 ${b.batter.replace(/\*$/, '')} ${b.batterRuns} (${b.batterBalls})   ·   ⚾ ${b.bowler}`, W - 72, H - 62);
        ctx.restore();

        tickProgress(`Rendering Highlight ${mi + 1}/${moments.length}...`);
        await waitFrame();
      }
    }

    // 3. FINAL SCORECARD OUTRO (3.1s = 76 frames)
    for (let f = 0; f < 88; f++) {
      if (signal?.aborted) throw new Error('Render cancelled');
      const t = f / 87;
      drawBackdrop(1 - t);

      if (scorecardImg) {
        // Show the crisp generated scorecard on the left + Match Summary on the right
        const targetH = H - 68;
        const scW = Math.min(540, (scorecardImg.width / scorecardImg.height) * targetH);
        const scH = (scorecardImg.height / scorecardImg.width) * scW;
        const sx = 54;
        const sy = Math.max(34, (H - scH) / 2);
        ctx.save();
        ctx.shadowColor = 'rgba(56,189,248,0.45)';
        ctx.shadowBlur = 24;
        ctx.drawImage(scorecardImg, sx, sy, scW, Math.min(targetH, scH));
        ctx.restore();

        const rx = sx + scW + 46;
        const rw = W - rx - 48;
        ctx.textAlign = 'left';
        ctx.fillStyle = '#38bdf8';
        ctx.font = `900 20px ${FONT}`;
        ctx.fillText('MATCH SUMMARY', rx, 190);

        ctx.fillStyle = '#ffffff';
        ctx.font = `italic 900 34px ${FONT}`;
        wrapText(ctx, `${teamA} vs ${teamB}`, rw, 2).forEach((ln, idx) => {
          ctx.fillText(ln, rx, 240 + idx * 42);
        });

        match.innings.forEach((inn, idx) => {
          ctx.fillStyle = idx % 2 === 0 ? '#7dd3fc' : '#fda4af';
          ctx.font = `800 23px ${FONT}`;
          ctx.fillText(`${inn.team}: ${inn.total}/${inn.wickets} (${inn.overs} Ov)`, rx, 355 + idx * 40);
        });

        ctx.fillStyle = '#fde047';
        ctx.font = `900 25px ${FONT}`;
        wrapText(ctx, (match.result || match.status || 'MATCH COMPLETE').toUpperCase(), rw, 2).forEach((ln, idx) => {
          ctx.fillText(ln, rx, 540 + idx * 34);
        });

        ctx.fillStyle = '#94a3b8';
        ctx.font = `700 16px ${FONT}`;
        ctx.fillText('© FCL ONLINE · OFFICIAL HIGHLIGHTS REEL', rx, H - 52);
      } else {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#38bdf8';
        ctx.font = `900 26px ${FONT}`;
        ctx.fillText('FINAL MATCH SUMMARY', W / 2, 160);
        match.innings.forEach((inn, idx) => {
          ctx.fillStyle = '#ffffff';
          ctx.font = `900 34px ${FONT}`;
          ctx.fillText(`${inn.team}: ${inn.total}/${inn.wickets} (${inn.overs} Ov)`, W / 2, 260 + idx * 62);
        });
        ctx.fillStyle = '#fde047';
        ctx.font = `900 32px ${FONT}`;
        ctx.fillText((match.result || match.status || 'MATCH COMPLETE').toUpperCase(), W / 2, 560);
      }

      tickProgress('Finalizing Video...');
      await waitFrame();
    }
  } finally {
    if (recorder.state !== 'inactive') {
      recorder.stop();
    }
    stream.getTracks().forEach((tr) => tr.stop());
  }

  const blob = await stopped;
  const url = URL.createObjectURL(blob);
  const safeTitle = `${teamA}-vs-${teamB}`.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 48);
  const filename = `FCL-Highlights-${safeTitle}.${extension}`;
  onProgress?.(100, 'Video Ready!');
  return { blob, url, mimeType: blob.type, extension, filename };
}
