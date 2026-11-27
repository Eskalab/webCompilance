import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        // El referrer nunca lleva ruta ni query string (p. ej. /results?id=...), ni hacia
        // terceros ni dentro del propio sitio (evita que el Pixel lo reciba en "rl").
        source: '/:path*',
        headers: [{ key: 'Referrer-Policy', value: 'strict-origin' }],
      },
    ];
  },
};

export default nextConfig;
