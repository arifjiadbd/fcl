import { NextResponse } from "next/server";

export type YtSearchItem = {
  id: string;
  title: string;
  channel: string;
  duration: string;
  thumb: string;
};

function collectVideoRenderers(node: unknown, out: YtSearchItem[]) {
  if (!node || typeof node !== "object" || out.length >= 10) return;
  if (Array.isArray(node)) {
    for (const item of node) {
      if (out.length >= 10) break;
      collectVideoRenderers(item, out);
    }
    return;
  }
  const obj = node as Record<string, unknown>;
  if (obj.videoRenderer && typeof obj.videoRenderer === "object") {
    const vr = obj.videoRenderer as Record<string, unknown>;
    const id = typeof vr.videoId === "string" ? vr.videoId : "";
    const titleObj = vr.title as { runs?: { text?: string }[]; simpleText?: string } | undefined;
    const title =
      titleObj?.runs?.map((r) => r.text || "").join("") ||
      titleObj?.simpleText ||
      "";
    const ownerObj = (vr.ownerText || vr.longBylineText) as { runs?: { text?: string }[] } | undefined;
    const channel = ownerObj?.runs?.[0]?.text || "YouTube";
    const lenObj = vr.lengthText as { simpleText?: string } | undefined;
    const duration = lenObj?.simpleText || "";
    if (id && title && !out.some((x) => x.id === id)) {
      out.push({
        id,
        title: title.trim(),
        channel: channel.trim(),
        duration: duration.trim(),
        thumb: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
      });
    }
    return;
  }
  for (const val of Object.values(obj)) {
    if (out.length >= 10) break;
    if (val && typeof val === "object") collectVideoRenderers(val, out);
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") || "").trim();
  if (!q) {
    return NextResponse.json({ items: [] });
  }

  try {
    const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&hl=en`;
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9",
      },
      cache: "no-store",
    });
    if (!res.ok) {
      return NextResponse.json({ items: [], error: `YouTube returned ${res.status}` }, { status: 200 });
    }
    const html = await res.text();
    const match =
      html.match(/var ytInitialData\s*=\s*(\{[\s\S]*?\});\s*<\/script>/) ||
      html.match(/window\["ytInitialData"\]\s*=\s*(\{[\s\S]*?\});/);

    if (!match?.[1]) {
      return NextResponse.json({ items: [] });
    }
    const data = JSON.parse(match[1]);
    const items: YtSearchItem[] = [];
    collectVideoRenderers(data, items);
    return NextResponse.json({ items: items.slice(0, 8) });
  } catch (err) {
    return NextResponse.json(
      { items: [], error: err instanceof Error ? err.message : "Search failed" },
      { status: 200 }
    );
  }
}
