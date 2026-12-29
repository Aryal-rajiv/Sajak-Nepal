import { build } from 'esbuild';

// Our own code (including @sajag/shared, which is TypeScript source) is bundled;
// everything from npm stays external and is loaded from node_modules.
await build({
  entryPoints: { server: 'src/server.ts', seedAdmin: 'src/scripts/seedAdmin.ts' },
  outdir: 'dist',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  sourcemap: true,
  plugins: [
    {
      name: 'external-npm-packages',
      setup({ onResolve }) {
        onResolve({ filter: /^[^./]/ }, ({ path, kind }) =>
          kind === 'entry-point' || path.startsWith('@sajag/') ? undefined : { path, external: true },
        );
      },
    },
  ],
});
