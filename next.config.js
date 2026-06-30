/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // tesseract.js / pdf-parse / mammoth do filesystem + dynamic requires at
    // runtime; keep them external so Next doesn't try to bundle them for the
    // server route handler.
    serverComponentsExternalPackages: ["tesseract.js", "pdf-parse", "mammoth"],
  },
};

module.exports = nextConfig;
