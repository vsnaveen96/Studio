
import type {NextConfig} from 'next';

const nextConfig: NextConfig = {
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placehold.co',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'www.google.com', // Added to handle redirect URLs if directly used
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '**.vexels.com', // Added for potential direct image links from vexels
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'static.vecteezy.com', // Added for vecteezy images
        port: '',
        pathname: '/**',
      },
      // Add any other image hostnames you expect to use here
      // For example, if users paste direct image links from common CDNs or image hosts:
      // {
      //   protocol: 'https',
      //   hostname: 'images.unsplash.com',
      //   port: '',
      //   pathname: '/**',
      // },
    ],
  },
};

export default nextConfig;
