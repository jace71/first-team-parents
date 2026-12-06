/** @type {import('next').NextConfig} */
const nextConfig = {
  // Tailwind is wired up in postcss.config.mjs. Next.js loads that file
  // automatically, in dev and when you build.
  async redirects() {
    return [
      {
        source: "/articles/sample-article",
        destination: "/articles",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
