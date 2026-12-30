import { NextRequest, NextResponse } from 'next/server';
import { createHmac, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const COOKIE = 'fcl_admin_session';
const LOCAL_CONFIG_PATH = path.join(process.cwd(), '.fcl-site-config.json');

type SiteConfig = {
  newYear2027: boolean;
  updatedAt: string;
};

let memoryConfig: SiteConfig | null = null;

function defaultConfig(): SiteConfig {
  const envDefault = process.env.NEXT_PUBLIC_NEW_YEAR_2027;
  const enabled = envDefault !== undefined ? envDefault.toLowerCase() !== 'false' : true;
  return { newYear2027: enabled, updatedAt: new Date().toISOString() };
}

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
  return !!mac && !!nonce && !extra.length && Number(expiry) > Date.now() && equal(mac, sign(expiry + '.' + nonce, secret, pin));
}

function readLocalConfig(): SiteConfig {
  if (memoryConfig) return memoryConfig;
  try {
    if (fs.existsSync(LOCAL_CONFIG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_CONFIG_PATH, 'utf-8'));
      if (typeof parsed?.newYear2027 === 'boolean') {
        memoryConfig = {
          newYear2027: parsed.newYear2027,
          updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
        };
        return memoryConfig;
      }
    }
  } catch {
    /* ignore */
  }
  memoryConfig = defaultConfig();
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
  const scriptUrl = (process.env.SITE_CONFIG_SCRIPT_URL || '').trim();
  if (scriptUrl) {
    try {
      const res = await fetch(scriptUrl, { cache: 'no-store', redirect: 'follow', signal: AbortSignal.timeout(10000) });
      if (res.ok) {
        const data = await res.json();
        if (typeof data?.newYear2027 === 'boolean') {
          const cfg: SiteConfig = {
            newYear2027: data.newYear2027,
            updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
          };
          memoryConfig = cfg;
          return NextResponse.json({ ...cfg, storage: 'apps-script' }, { headers: { 'Cache-Control': 'no-store' } });
        }
      }
    } catch {
      /* Fallback to local/memory if remote script times out */
    }
  }
  const cfg = readLocalConfig();
  return NextResponse.json({ ...cfg, storage: scriptUrl ? 'apps-script-fallback' : 'local' }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (origin && origin !== req.nextUrl.origin && origin !== `${req.nextUrl.protocol}//${req.headers.get('host')}`) {
    return NextResponse.json({ status: 'error', message: 'Invalid origin' }, { status: 403 });
  }
  if (!isValidAdmin(req)) {
    return NextResponse.json({ status: 'error', message: 'Unauthorized. Please log in to Super Admin.' }, { status: 401 });
  }

  try {
    const body = await req.json();
    if (typeof body?.newYear2027 !== 'boolean') {
      return NextResponse.json({ status: 'error', message: 'newYear2027 boolean is required' }, { status: 400 });
    }
    const cfg: SiteConfig = {
      newYear2027: body.newYear2027,
      updatedAt: new Date().toISOString(),
    };

    const scriptUrl = (process.env.SITE_CONFIG_SCRIPT_URL || '').trim();
    const secret = process.env.NEWSPAPER_WRITE_SECRET || '';
    if (scriptUrl) {
      const res = await fetch(scriptUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ ...cfg, secret }),
        cache: 'no-store',
        redirect: 'follow',
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) {
        return NextResponse.json({ status: 'error', message: `Apps Script HTTP ${res.status}` }, { status: 502 });
      }
      const data = await res.json();
      if (data?.status !== 'success') {
        return NextResponse.json({ status: 'error', message: data?.message || 'Remote save failed' }, { status: 502 });
      }
      memoryConfig = cfg;
      return NextResponse.json({ status: 'success', ...cfg, storage: 'apps-script' });
    }

    writeLocalConfig(cfg);
    return NextResponse.json({ status: 'success', ...cfg, storage: 'local' });
  } catch (e) {
    return NextResponse.json(
      { status: 'error', message: e instanceof Error ? e.message : 'Save failed' },
      { status: 500 },
    );
  }
}
