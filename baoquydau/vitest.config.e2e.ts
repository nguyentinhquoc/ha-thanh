import { defineConfig } from 'vitest/config';

// E2E chạy trên DB riêng (DATABASE_URL_TEST trong .env), chạy tuần tự vì dùng chung DB.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    fileParallelism: false,
    setupFiles: ['./test/setup-env.ts'],
    testTimeout: 30000,
    hookTimeout: 60000,
  },
});
