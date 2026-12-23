/** @type {import('next').NextConfig} */
const nextConfig = {
  redirects: async () => [{ source: "/code", destination: "/", permanent: false }],
};

export default nextConfig;
