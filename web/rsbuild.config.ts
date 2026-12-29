import { defineConfig } from '@rsbuild/core';
import { pluginReact } from '@rsbuild/plugin-react';

export default defineConfig(({ command }) => ({
  plugins: [pluginReact()],
  html: {
    title: 'TDDWitter',
  },
  source: {
    define:
      command === 'build'
        ? { 'import.meta.env.PUBLIC_MOCK': JSON.stringify('false') }
        : {},
  },
  output: {
    sourceMap: command === 'build' ? { js: 'hidden-source-map' } : undefined,
  },
  dev: {
    lazyCompilation: false,
  },
  server: {
    publicDir: [
      { name: 'public' },
      { name: 'public-mock', copyOnBuild: false },
    ],
    proxy: {
      '/api': process.env.API_PROXY_TARGET ?? 'http://localhost:4000',
    },
  },
}));
