/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    optimizeCss: true,
  },
  outputFileTracingRoot: __dirname,
};

module.exports = nextConfig;


