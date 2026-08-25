import { defineConfig } from 'vitest/config';

// Run test files sequentially so the Volt pack's CSS transform doesn't compete
// with other files for CPU and hit the timeout under load.
export default defineConfig({
  test: {
    fileParallelism: false,
    testTimeout: 30_000,
  },
});
