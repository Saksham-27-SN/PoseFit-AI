import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist/**', 'public/wasm/**', 'playwright-report/**', 'test-results/**'] },
  ...tseslint.configs.recommended.map(config => ({ ...config, files: ['**/*.{ts,tsx}'] })),
);
