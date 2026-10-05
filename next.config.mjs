/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async redirects() {
    return [
      { source: '/index.html', destination: '/', permanent: false },
      { source: '/attendance.html', destination: '/attendance', permanent: false },
      { source: '/defaulters.html', destination: '/defaulters', permanent: false },
      { source: '/students.html', destination: '/students', permanent: false },
      { source: '/courses.html', destination: '/courses', permanent: false },
      { source: '/reports.html', destination: '/reports', permanent: false },
    ];
  },
};

export default nextConfig;
