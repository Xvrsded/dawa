import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

const ALLOWED_HOSTS = new Set([
  "maps.app.goo.gl",
  "goo.gl",
  "www.google.com",
  "google.com",
  "maps.google.com",
]);

const parseLatLngFromUrl = (raw: string): { lat: string; lng: string } | null => {
  if (!raw) return null;
  try {
    const url = String(raw).trim();

    const atMatch = url.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (atMatch) return { lat: atMatch[1], lng: atMatch[2] };

    const qMatch = url.match(/[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (qMatch) return { lat: qMatch[1], lng: qMatch[2] };

    const searchPathMatch = url.match(
      /\/search\/([+-]?\d+(?:\.\d+)?)\s*,\s*([+-]?\d+(?:\.\d+)?)/
    );
    if (searchPathMatch) return { lat: searchPathMatch[1], lng: searchPathMatch[2] };

    const placeMatch = url.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
    if (placeMatch) return { lat: placeMatch[1], lng: placeMatch[2] };

    const coordMatch = url.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
    if (coordMatch) return { lat: coordMatch[1], lng: coordMatch[2] };
  } catch {
    // ignore
  }
  return null;
};

const isAllowedHost = (u: URL) => {
  const host = (u.host || "").toLowerCase();
  return ALLOWED_HOSTS.has(host);
};

export async function GET(req: NextRequest) {
  try {
    const urlParam = req.nextUrl.searchParams.get("url") || "";
    const input = String(urlParam).trim();
    if (!input) {
      return NextResponse.json(
        { success: false, error: "url is required" },
        { status: 400 }
      );
    }

    let initial: URL;
    try {
      initial = new URL(input);
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid URL" },
        { status: 400 }
      );
    }

    if (!isAllowedHost(initial)) {
      return NextResponse.json(
        { success: false, error: "URL host is not allowed" },
        { status: 400 }
      );
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    const res = await fetch(initial.toString(), {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "user-agent":
          "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
    }).finally(() => clearTimeout(timeout));

    const finalUrl = res.url || initial.toString();

    let finalParsed: URL | null = null;
    try {
      finalParsed = new URL(finalUrl);
    } catch {
      finalParsed = null;
    }

    if (finalParsed && !isAllowedHost(finalParsed)) {
      return NextResponse.json(
        { success: false, error: "Resolved URL host is not allowed" },
        { status: 400 }
      );
    }

    const coords = parseLatLngFromUrl(finalUrl);

    return NextResponse.json({
      success: true,
      inputUrl: initial.toString(),
      resolvedUrl: finalUrl,
      lat: coords?.lat ?? null,
      lng: coords?.lng ?? null,
    });
  } catch (e: any) {
    const message = e?.name === "AbortError" ? "Request timeout" : e?.message;
    return NextResponse.json(
      { success: false, error: message || "Failed to resolve URL" },
      { status: 500 }
    );
  }
}
