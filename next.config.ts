import type { NextConfig } from 'next';
import { networkInterfaces } from 'node:os';

// Phones on the same Wi-Fi open the dev server by its LAN address (e.g. http://192.168.1.20:3000).
// Next.js blocks dev-only requests from other origins unless they are listed here.
const lanAddresses = Object.values(networkInterfaces())
  .flat()
  .filter((n) => n && n.family === 'IPv4' && !n.internal && !n.address.startsWith('169.254.'))
  .map((n) => n!.address);

const config: NextConfig = {
  reactStrictMode: true,
  allowedDevOrigins: lanAddresses,
  devIndicators: false, // the round badge covers the buttons on phones
};

export default config;
