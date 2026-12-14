import { readFileSync } from "node:fs";
import type { NextConfig } from "next";

// The version shown at the bottom of the admin side bar. Change it in package.json only.
const { version } = JSON.parse(readFileSync("./package.json", "utf8")) as { version: string };

// Sent with every page and API reply.
// Not included: a CSP that limits scripts and styles. Next.js adds inline scripts, so that needs a
// per-request nonce and careful testing; the CSP below covers only what is safe without one.
const securityHeaders = [
  // Nobody else's site may show this app in a frame (clickjacking). The old and the new header, for all browsers.
  { key: "X-Frame-Options", value: "DENY" },
  // Also stops <base> hijacking, plugins, and forms posting to another site
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
  // Browsers must not guess a file's type, so an uploaded file can never run as a script
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Browsers only use https for this site for a year (ignored on plain http, so local development is unaffected)
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  // Other sites are told the page's address only, not the full path (table codes are in guest page addresses)
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The app uses none of these browser features, so nothing embedded can ask for them
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
];

const nextConfig: NextConfig = {
  /* config options here */
  env: { NEXT_PUBLIC_APP_VERSION: version },
  // Does not tell visitors which framework the site runs on
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
