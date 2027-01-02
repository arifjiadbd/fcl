import { NextRequest, NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  defaultSiteConfig,
  isValidThemeId,
  normalizeSiteConfig,
  type SiteConfig,
} from '@/lib/siteThemes';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const COOKIE = 'fcl_admin_session';
const DEFAULT_SITE_CONFIG_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbxV6cm7Bn5KUvfhOtHR7m3sY2T5omfZzX8Iwrrc5VskTdRGGMBCEVCMR_1zD6mZ--tZVQ/exec';
const LOCAL_CONFIG_PATH = path.join(process.cwd(), '.fcl-site-config.json');

let memoryConfig: SiteConfig | null = null;

function equal(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

function sign(value: string, secret: string, pin: string) {
  return createHmac('sha256', secret).update('fcl-session:' + pin + ':' + value).digest('hex');
}

function isValidAdmin(req: NextRequest): boolean {
  const pin = process.env.FCL_ADMIN_PIN || '';
  const secret = process.env.NEWSPAPER_WRITE_SECRET || '';
  if (!/^\d{6}$/.test(pin) || secret.length < 32) return false;
  const token = req.cookies.get(COOKIE)?.value || '';
  const [expiry, nonce, mac, ...extra] = token.split('.');
  return (
    !!mac &&
    !!nonce &&
    !extra.length &&
    Number(expiry) > Date.now() &&
    equal(mac, sign(expiry + '.' + nonce, secret, pin))
  );
}

function readLocalConfig(): SiteConfig {
  if (memoryConfig) return memoryConfig;
  try {
    if (fs.existsSync(LOCAL_CONFIG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_CONFIG_PATH, 'utf-8'));
      memoryConfig = normalizeSiteConfig(parsed);
      return memoryConfig;
    }
  } catch {
    /* ignore */
  }
  memoryConfig = defaultSiteConfig();
  return memoryConfig;
}

function writeLocalConfig(cfg: SiteConfig) {
  memoryConfig = cfg;
  try {
    fs.writeFileSync(LOCAL_CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf-8');
  } catch {
    /* Read-only FS on Vercel serverless — memoryConfig still holds latest value */
  }
}

export async function GET() {
  const scriptUrl = (process.env.SITE_CONFIG_SCRIPT_URL || DEFAULT_SITE_CONFIG_SCRIPT_URL).trim();
  if (scriptUrl) {
    try {
      const res = await fetch(scriptUrl, {
        next: { revalidate: 60 },
        redirect: 'follow',
        signal: AbortSignal.timeout(10000),
      });
      if (res.ok) {
        const data = await res.json();
        let mergedRaw: Record<string, unknown> = data && typeof data === 'object' ? { ...data } : {};
        if (typeof data?.configJson === 'string' && data.configJson.trim()) {
          try {
            const parsed = JSON.parse(data.configJson);
            if (parsed && typeof parsed === 'object') {
              mergedRaw = { ...mergedRaw, ...parsed };
            }
          } catch {
            /* ignore malformed configJson */
          }
        }
        if (isValidThemeId(mergedRaw.activeTheme) || typeof mergedRaw.newYear2027 === 'boolean') {
          const cfg = normalizeSiteConfig(mergedRaw);
          memoryConfig = cfg;
          return NextResponse.json(
            { ...cfg, storage: 'apps-script' },
            { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=600' } }
          );
        }
      }
    } catch {
      /* Fallback to local/memory if remote script times out */
    }
  }
  const cfg = readLocalConfig();
  return NextResponse.json(
    { ...cfg, storage: scriptUrl ? 'apps-script-fallback' : 'local' },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (
    origin &&
    origin !== req.nextUrl.origin &&
    origin !== `${req.nextUrl.protocol}//${req.headers.get('host')}`
  ) {
    return NextResponse.json({ status: 'error', message: 'Invalid origin' }, { status: 403 });
  }
  if (!isValidAdmin(req)) {
    return NextResponse.json(
      { status: 'error', message: 'Unauthorized. Please log in to Super Admin.' },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const hasValidTheme = isValidThemeId(body?.activeTheme);
    const hasLegacyBool = typeof body?.newYear2027 === 'boolean';
    if (!hasValidTheme && !hasLegacyBool) {
      return NextResponse.json(
        { status: 'error', message: 'Valid activeTheme is required' },
        { status: 400 }
      );
    }

    const current = readLocalConfig();
    const cfg = normalizeSiteConfig(
      {
        ...current,
        ...body,
        updatedAt: new Date().toISOString(),
      },
      current
    );

    const scriptUrl = (process.env.SITE_CONFIG_SCRIPT_URL || DEFAULT_SITE_CONFIG_SCRIPT_URL).trim();
    const secret = process.env.NEWSPAPER_WRITE_SECRET || '';
    if (scriptUrl) {
      const res = await fetch(scriptUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ ...cfg, configJson: JSON.stringify(cfg), secret }),
        cache: 'no-store',
        redirect: 'follow',
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) {
        return NextResponse.json(
          { status: 'error', message: `Apps Script HTTP ${res.status}` },
          { status: 502 }
        );
      }
      const data = await res.json();
      if (data?.status !== 'success') {
        return NextResponse.json(
          { status: 'error', message: data?.message || 'Remote save failed' },
          { status: 502 }
        );
      }
      writeLocalConfig(cfg);
      return NextResponse.json({ status: 'success', ...cfg, storage: 'apps-script' });
    }

    writeLocalConfig(cfg);
    return NextResponse.json({ status: 'success', ...cfg, storage: 'local' });
  } catch (e) {
    return NextResponse.json(
      { status: 'error', message: e instanceof Error ? e.message : 'Save failed' },
      { status: 500 }
    );
  }
}
