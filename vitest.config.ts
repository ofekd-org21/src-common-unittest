import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
    test: {
        // Test environment
        environment: 'node',

        // Global test setup
        globals: true,

        // Test file patterns
        include: ['tests/**/*.test.ts'],
        exclude: ['node_modules', 'dist'],

        // Coverage configuration
        coverage: {
            provider: 'v8',
            reporter: ['text', 'json', 'html', 'lcov'],
            reportsDirectory: './coverage',
            include: ['../src/**/*.ts'],
            exclude: [
                '../src/**/*.d.ts',
                '../src/**/index.ts',
                'node_modules/**',
            ],
            thresholds: {
                // Critical path coverage targets
                '../src/middleware/': {
                    statements: 95,
                    branches: 90,
                    functions: 95,
                    lines: 95,
                },
                '../src/utils/aggregator.ts': {
                    statements: 90,
                    branches: 85,
                    functions: 90,
                    lines: 90,
                },
                // Overall thresholds
                global: {
                    statements: 80,
                    branches: 75,
                    functions: 80,
                    lines: 80,
                },
            },
        },

        // Timeout for async tests
        testTimeout: 10000,

        // Reporter configuration
        reporters: ['verbose'],

        // Setup files
        setupFiles: ['./setup/testSetup.ts'],

        // Mock behavior
        mockReset: true,
        restoreMocks: true,

        // Pool configuration for parallel execution
        pool: 'threads',
        poolOptions: {
            threads: {
                singleThread: false,
            },
        },
    },

    resolve: {
        alias: {
            '@': path.resolve(__dirname, '../src'),
            '@mocks': path.resolve(__dirname, './mocks'),
            '@factories': path.resolve(__dirname, './factories'),
            '@setup': path.resolve(__dirname, './setup'),
            '@tests': path.resolve(__dirname, './tests'),
        },
    },
});
