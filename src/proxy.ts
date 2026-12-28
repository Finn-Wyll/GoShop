import { NextResponse, type NextRequest } from "next/server";

/**
 * GoShop is for one family. A hosted copy asks for GOSHOP_CODE once per
 * device, typed in or as ?code= on the link. Without the variable it is open,
 * which suits your own computer, but never on Vercel.
 */
const COOKIE = "goshop-code";
const YEAR = 365 * 86_400;

export function proxy(request: NextRequest) {
  const code = process.env.GOSHOP_CODE;
  if (!code && !process.env.VERCEL) return NextResponse.next();

  const { nextUrl, cookies, headers } = request;
  // The route checks these itself: they carry GitHub's signature, not the code.
  if (nextUrl.pathname === "/api/leaflets" && request.method === "POST") return NextResponse.next();
  const cron = process.env.CRON_SECRET;
  if (cron && nextUrl.pathname === "/api/leaflets" && headers.get("authorization") === `Bearer ${cron}`) return NextResponse.next();

  const given = nextUrl.searchParams.get("code")?.trim().toLowerCase();
  if (code && given === code) {
    // Back to the plain address, so the code does not stay in the address bar.
    const home = NextResponse.redirect(new URL("/", nextUrl));
    home.cookies.set(COOKIE, code, { httpOnly: true, sameSite: "lax", secure: nextUrl.protocol === "https:", maxAge: YEAR, path: "/" });
    return home;
  }
  if (code && cookies.get(COOKIE)?.value === code) return NextResponse.next();

  if (nextUrl.pathname.startsWith("/api/")) return NextResponse.json({ error: "Open GoShop again and enter the code." }, { status: 401 });
  return NextResponse.rewrite(new URL(given ? "/code/wrong" : "/code", nextUrl), { status: 401 });
}

export const config = { matcher: "/((?!_next/|icon.svg|manifest.webmanifest).*)" };
