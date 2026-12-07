/** @type {import('next').NextConfig} */
const nextConfig = {
  // Tailwind is wired up in postcss.config.mjs. Next.js loads that file
  // automatically, in dev and when you build.
  // Review photos may be Amazon-hosted. Local photos live in public/images/reviews.
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "m.media-amazon.com",
        pathname: "/images/**",
      },
    ],
  },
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
