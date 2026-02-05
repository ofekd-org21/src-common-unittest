/**
 * PostgreSQL Database Mock
 * 
 * Provides a mock implementation of the pg Pool for unit testing
 * without requiring a real database connection.
 */

import { vi } from 'vitest';

export interface MockQueryResult {
    rows: any[];
    rowCount: number;
    command: string;
}

export interface MockPoolClient {
    query: ReturnType<typeof vi.fn>;
    release: ReturnType<typeof vi.fn>;
}

export interface MockPool {
    query: ReturnType<typeof vi.fn>;
    connect: ReturnType<typeof vi.fn>;
    end: ReturnType<typeof vi.fn>;
}

/**
 * Create a mock database result
 */
export function createMockQueryResult(rows: any[] = []): MockQueryResult {
    return {
        rows,
        rowCount: rows.length,
        command: 'SELECT',
    };
}

/**
 * Create a mock pool client (for transactions)
 */
export function createMockPoolClient(queryResults: MockQueryResult[] = []): MockPoolClient {
    let queryIndex = 0;

    return {
        query: vi.fn().mockImplementation(() => {
            const result = queryResults[queryIndex] || createMockQueryResult([]);
            queryIndex++;
            return Promise.resolve(result);
        }),
        release: vi.fn(),
    };
}

/**
 * Create a mock database pool
 */
export function createMockPool(defaultRows: any[] = []): MockPool {
    return {
        query: vi.fn().mockResolvedValue(createMockQueryResult(defaultRows)),
        connect: vi.fn().mockResolvedValue(createMockPoolClient()),
        end: vi.fn().mockResolvedValue(undefined),
    };
}

/**
 * Mock the entire db module
 * 
 * Usage:
 *   vi.mock('../db.js', () => mockDbModule());
 */
export function mockDbModule(defaultRows: any[] = []) {
    const mockPool = createMockPool(defaultRows);

    return {
        pool: mockPool,
        query: mockPool.query,
        default: {
            pool: mockPool,
            query: mockPool.query,
        },
    };
}

/**
 * Sample test data factories for LiteLLM_SpendLogs
 */
export const sampleSpendLogs = {
    /**
     * Create a sample spend log entry
     */
    createSpendLog: (overrides: Partial<SpendLog> = {}): SpendLog => ({
        request_start_time: new Date().toISOString(),
        spend: 0.0015,
        total_tokens: 150,
        model: 'gpt-4',
        request_tags: {
            tenant_id: 'test-tenant',
            app: 'test-app',
            customer_name: 'Test Customer',
            feature: 'chat',
        },
        ...overrides,
    }),

    /**
     * Create multiple spend logs
     */
    createBatch: (count: number, baseDate = new Date()): SpendLog[] => {
        return Array.from({ length: count }, (_, i) => ({
            request_start_time: new Date(baseDate.getTime() + i * 60000).toISOString(),
            spend: Math.random() * 0.01,
            total_tokens: Math.floor(Math.random() * 500),
            model: ['gpt-4', 'gpt-3.5-turbo', 'claude-3'][i % 3],
            request_tags: {
                tenant_id: `tenant-${i % 3}`,
                app: `app-${i % 2}`,
                customer_name: `Customer ${i % 5}`,
                feature: ['chat', 'search', 'analytics'][i % 3],
            },
        }));
    },
};

interface SpendLog {
    request_start_time: string;
    spend: number;
    total_tokens: number;
    model: string;
    request_tags: Record<string, string>;
}

/**
 * Sample aggregation metadata
 */
export const sampleAggregationMetadata = {
    lastProcessed: {
        key: 'last_processed_log_timestamp',
        value_timestamp: new Date('2025-01-01').toISOString(),
    },
};
