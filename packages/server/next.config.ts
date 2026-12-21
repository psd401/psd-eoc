import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Load fontkit from node_modules at runtime instead of bundling it.
  // fontkit 3 is ESM, and its unicode-properties dependency reads its data
  // file with readFileSync(new URL('./data.trie', import.meta.url)). Inside a
  // Turbopack server bundle that URL is not a Node URL instance, so
  // readFileSync throws while Next collects page data for /records and
  // /agents. The deployed image ships packages/server with node_modules.
  serverExternalPackages: ['fontkit'],
};

export default nextConfig;
