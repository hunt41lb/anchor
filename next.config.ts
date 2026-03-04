// @/next.config.ts

import type { NextConfig } from "next";

// Helper function to extract hostname from URL
function getHostnameFromUrl(url: string): string {
  try {
    const urlObj = new URL(url);
    return urlObj.hostname;
  } catch {
    return url; // Return as-is if it's not a valid URL
  }
}

// Get environment variables
const nextAuthUrl = process.env.NEXTAUTH_URL;
const appUrl = process.env.NEXT_PUBLIC_APP_URL;

// Build allowed origins array
const allowedOrigins = ['local-origin.dev', '*.local-origin.dev', 'localhost'];

// Add NEXTAUTH_URL hostname if it exists
if (nextAuthUrl) {
  const hostname = getHostnameFromUrl(nextAuthUrl);
  if (hostname && !allowedOrigins.includes(hostname)) {
    allowedOrigins.push(hostname);
  }
}

// Add NEXT_PUBLIC_APP_URL hostname if it exists and is different
if (appUrl) {
  const hostname = getHostnameFromUrl(appUrl);
  if (hostname && !allowedOrigins.includes(hostname)) {
    allowedOrigins.push(hostname);
  }
}

const nextConfig: NextConfig = {
  // Your existing configuration
  allowedDevOrigins: allowedOrigins,

  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: '**',
      },
    ],
    dangerouslyAllowSVG: true,
    contentDispositionType: 'attachment',
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
  },

  // PERFORMANCE OPTIMIZATIONS
  experimental: {
    // Compile API routes ahead of time (reduces cold start times)
    serverActions: {
      bodySizeLimit: '2mb',
      allowedOrigins: allowedOrigins,
    },
  },

  // Compiler optimizations
  compiler: {
    // Remove console logs in production
    removeConsole: process.env.NODE_ENV === 'production',
  },
};

export default nextConfig;
