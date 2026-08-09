import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Apple Health export.xml uploads routinely exceed the 10MB default —
    // real-world exports run 100-500MB+. Proxy buffers the body up to this
    // limit before /api/upload's SAX parser ever sees it, so a low cap here
    // silently truncates the XML mid-record (see lib/parser.ts).
    proxyClientMaxBodySize: "1gb",
  },
};

export default nextConfig;
