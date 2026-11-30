import type { Metadata } from "next";
import AuthProvider from "@/components/providers/AuthProvider";
import PwaProvider from "@/components/pwa/PwaProvider";
import NavigationProgress from "@/components/shared/NavigationProgress";
import DbOutageNotice from "@/components/shared/DbOutageNotice";
import { Suspense } from "react";
import "./globals.css";
import { ASSOCIATION_NAME, DEFAULT_SHARE_IMAGE, SITE_NAME, organizationJsonLd, siteOrigin, websiteJsonLd } from "@/lib/seo";
import JsonLd from "@/components/shared/JsonLd";
import WebMcpTools from "@/components/shared/WebMcpTools";
import ClarityAnalytics from "@/components/shared/ClarityAnalytics";

// No web fonts: the site uses the phone's own fonts (globals.css), so nothing extra
// is downloaded before text appears on a slow connection.

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
  title: {
    default: "প্রাক্তন সবুজিয়ান পরিষদ, Sitakunda",
    template: `%s | ${SITE_NAME}`,
  },
  description:
    "প্রাক্তন সবুজিয়ান পরিষদ, the alumni association of Sabuj Shikshayatan Government High School (সবুজ শিক্ষায়তন সরকারি উচ্চ বিদ্যালয়), Sitakunda, Chattogram: batchmates, events and the Golden Jubilee 2026.",
  applicationName: SITE_NAME,
  authors: [{ name: ASSOCIATION_NAME }],
  // A 1-2 KB tab icon instead of the 32 KB logo. Search engines take the biggest listed
  // icon: Google wants a square multiple of 48 px, so the 192 px logo is listed too.
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon-32.png", type: "image/png", sizes: "32x32" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: "/icon-192.png",
  },
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: ASSOCIATION_NAME,
  },
  openGraph: {
    siteName: ASSOCIATION_NAME,
    locale: "en_BD",
    alternateLocale: ["bn_BD"],
    type: "website",
    images: [DEFAULT_SHARE_IMAGE],
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
    >
      {/* Browser extensions add attributes to <body> before React loads (seen 2026-11-30:
          __processed_<id>__); this skips the attribute check on this one tag only. */}
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        <JsonLd data={organizationJsonLd()} />
        <JsonLd data={websiteJsonLd()} />
        {/* Google Analytics has no script here: Cloudflare Zaraz reports visits from Cloudflare's servers (lib/track.ts). */}
        <ClarityAnalytics />
        <WebMcpTools />
        {/* Shows a thin bar while the next page loads; pages stay on screen meanwhile. */}
        <Suspense fallback={null}>
          <NavigationProgress />
        </Suspense>
        <AuthProvider>
          <PwaProvider>{children}</PwaProvider>
        </AuthProvider>
        {/* Only shows while the database has a problem (GET /api/health). */}
        <DbOutageNotice />
      </body>
    </html>
  );
}
