// Plain JavaScript, not TypeScript: a .ts config needs the native SWC compiler, which
// does not load on Hostinger servers with an older glibc (< 2.29).
import { readFileSync } from "node:fs";

// The release number (docs/RELEASING.md), shown in the admin panel footer.
const { version: appVersion } = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8"));
// The site's address (NEXT_PUBLIC_APP_URL) is https://www.<domain>. The bare domain
// sends visitors there, so sign-in cookies and the same-origin checks see one origin.
function bareDomainRedirect() {
  let url;
  try {
    url = new URL(process.env.NEXT_PUBLIC_APP_URL ?? "");
  } catch {
    return [];
  }
  if (!url.hostname.startsWith("www.")) return [];
  return [
    {
      source: "/:path*",
      has: [{ type: "host", value: url.hostname.slice(4) }],
      destination: `${url.origin}/:path*`,
      permanent: true,
    },
  ];
}

/** @type {import("next").NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  env: { NEXT_PUBLIC_APP_VERSION: appVersion },
  poweredByHeader: false,
  serverExternalPackages: ["sharp", "tesseract.js", "@prisma/client", "mariadb", "bcryptjs", "nodemailer"],
  // The standalone server on Hostinger gets only the files the build can trace. Files
  // read by path at runtime must be listed: the batch share-card fonts
  // (app/batches/[year]/opengraph-image.tsx, a 500 without them) and the email crest
  // (lib/email.ts). The assets folder is small (~400 KB).
  outputFileTracingIncludes: {
    "/*": ["./assets/**/*"],
    // The receipt reader (lib/media/ocr.ts) loads tesseract's .wasm by path; without it
    // the worker aborts with an uncaughtException on the server.
    "/api/media/ocr": ["./node_modules/tesseract.js-core/**/*", "./node_modules/tesseract.js/src/**/*"],
  },
  allowedDevOrigins: [
    "*.ngrok-free.dev",
    "*.ngrok.app",
    "localhost:3000",
    // Phones on the local network open the dev server by LAN IP (next dev -H 0.0.0.0);
    // without this the HMR socket is rejected and the page never hydrates.
    "192.168.*.*",
  ],
  experimental: {
    // Enables forbidden()/unauthorized() with app/forbidden.tsx and app/unauthorized.tsx.
    authInterrupts: true,
    // `next upgrade --agent` and the upgrade reminders use the security policy: a safe
    // release when the installed version has a published security advisory.
    agentUpgrade: "security",
    // Shared hosting reports every CPU of the machine but caps threads per account, so
    // page-data workers stay within the limit: NEXT_BUILD_CPUS, else 2 on Linux (Hostinger's
    // own rebuilds run plain `npm run build` without it).
    ...(process.env.NEXT_BUILD_CPUS
      ? { cpus: Number(process.env.NEXT_BUILD_CPUS) }
      : process.platform === "linux"
        ? { cpus: 2 }
        : {}),
  },
  images: {
    // AVIF where the browser takes it (smallest), else WebP: what matters on mobile data.
    formats: ["image/avif", "image/webp"],
    qualities: [75],
    // The optimizer serves only this site's own files and uploaded content images.
    localPatterns: [
      { pathname: "/*", search: "" },
      { pathname: "/og/**", search: "" },
      { pathname: "/sponsors/**", search: "" },
      { pathname: "/api/media/content/**", search: "" },
    ],
    // Optimized images are kept for 30 days (the default re-checks after 4 hours).
    minimumCacheTTL: 2592000,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "upload.wikimedia.org",
      },
    ],
  },
  async redirects() {
    return [
      // The gate scanner moved out of the admin console so moderators (gate volunteers) can use it.
      { source: "/admin/gate-verify", destination: "/gate", permanent: false },
      // RFC 9116: the file lives under /.well-known; the old top-level address points there.
      { source: "/security.txt", destination: "/.well-known/security.txt", permanent: true },
      ...bareDomainRedirect(),
    ];
  },
  async rewrites() {
    return {
      // AI agents that ask for Markdown get the home page as Markdown (app/index.md).
      beforeFiles: [{ source: "/", has: [{ type: "header", key: "accept", value: ".*text/markdown.*" }], destination: "/index.md" }],
    };
  },
  async headers() {
    const dev = process.env.NODE_ENV === "development";
    // Google Analytics needs no script host here: Cloudflare Zaraz serves its script from this
    // site's own address (/cdn-cgi/zaraz/) and sends visits to Google from Cloudflare.
    // Microsoft Clarity (components/shared/ClarityAnalytics.tsx): its tag script, the
    // recording uploads and Bing's pixel.
    const clarity = {
      script: "https://www.clarity.ms https://*.clarity.ms",
      connect: "https://*.clarity.ms https://c.bing.com",
      img: "https://*.clarity.ms https://c.bing.com",
    };
    // Cloudflare Turnstile robot check on the public forms (components/shared/useTurnstile.tsx):
    // its script and the challenge frame.
    const turnstile = "https://challenges.cloudflare.com";
    // Cloudflare Web Analytics: Cloudflare adds its beacon script to every page by itself,
    // and the beacon reports to cloudflareinsights.com.
    const cfInsights = { script: "https://static.cloudflareinsights.com", connect: "https://cloudflareinsights.com" };
    // Google Signals in the Zaraz Google Analytics tool: the browser itself calls doubleclick.
    const googleSignals = "https://stats.g.doubleclick.net";
    const contentSecurityPolicy = [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      // The admin verification page previews uploaded PDFs in a same-origin frame.
      "frame-ancestors 'self'",
      "form-action 'self'",
      // Next.js inlines its bootstrap scripts; without nonces 'unsafe-inline' is required.
      `script-src 'self' 'unsafe-inline' ${clarity.script} ${turnstile} ${cfInsights.script}` + (dev ? " 'unsafe-eval'" : ""),
      "style-src 'self' 'unsafe-inline'",
      // Initials avatars are inline data: SVGs (lib/avatar.ts).
      // The YouTube promo on /jubilee (components/shared/YouTubeEmbed.tsx): its thumbnail, then the player.
      `img-src 'self' blob: data: https://images.unsplash.com https://upload.wikimedia.org https://i.ytimg.com ${clarity.img}`,
      `frame-src 'self' https://www.youtube-nocookie.com ${turnstile}`,
      "font-src 'self' data:",
      // Live updates use same-origin Server-Sent Events; the dev server also needs its HMR socket.
      `connect-src 'self' ${clarity.connect} ${turnstile} ${cfInsights.connect} ${googleSignals}` + (dev ? " ws: wss:" : ""),
      "worker-src 'self' blob:",
      "manifest-src 'self'",
      ...(dev ? [] : ["upgrade-insecure-requests"]),
    ].join("; ");
    const headers = [
      { key: "Content-Security-Policy", value: contentSecurityPolicy },
      { key: "X-Frame-Options", value: "SAMEORIGIN" },
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      // Camera for this site only (the gate scanner); never for other sites or embeds. It must
      // be allowed site-wide: the policy belongs to the page first loaded, and the admin menu
      // and the sign-in redirect open /gate without a reload, so a /gate-only rule never applied.
      { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()" },
      { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
      // The old XSS auditor is removed from browsers and could be abused; "0" turns it off.
      { key: "X-XSS-Protection", value: "0" },
      { key: "X-DNS-Prefetch-Control", value: "on" },
    ];
    // HTTPS only in production. No "preload": joining the browsers' preload list is hard to undo.
    if (!dev) headers.push({ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" });
    // Site images and icons in public/ change rarely (a changed design gets a new file
    // name); a week's cache spares a slow connection a round trip per file per visit.
    const staticAsset = [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }];
    return [
      { source: "/:path*", headers },
      // "/" answers HTML or Markdown depending on Accept, so caches must keep them apart.
      { source: "/", headers: [{ key: "Vary", value: "Accept" }] },
      { source: "/:file(.*\\.(?:png|jpg|jpeg|webp|svg|ico))", headers: staticAsset },
      { source: "/og/:file*", headers: staticAsset },
    ];
  },
};

export default nextConfig;
