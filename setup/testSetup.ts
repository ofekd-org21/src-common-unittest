/**
 * Global test setup for Vitest
 * 
 * This file runs before all tests and sets up:
 * - Environment variables
 * - Global mocks
 * - Test utilities
 */

import { vi } from 'vitest';

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-for-testing-only';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
process.env.NEO4J_URI = 'bolt://localhost:7687';
process.env.NEO4J_USER = 'neo4j';
process.env.NEO4J_PASSWORD = 'test-password';

// Mock console.log in tests to reduce noise (optional: comment out for debugging)
// vi.spyOn(console, 'log').mockImplementation(() => {});

// Mock console.error to track errors but not pollute output
const originalConsoleError = console.error;
vi.spyOn(console, 'error').mockImplementation((...args) => {
    // Only log actual errors in test output if needed
    if (process.env.DEBUG_TESTS === 'true') {
        originalConsoleError(...args);
    }
});

// Global test utilities available in all tests
declare global {
    var testUtils: {
        createMockRequest: (overrides?: Partial<MockRequest>) => MockRequest;
        createMockResponse: () => MockResponse;
        generateTestJwt: (claims?: Record<string, any>) => string;
    };
}

interface MockRequest {
    headers: Record<string, string>;
    query: Record<string, string>;
    params: Record<string, string>;
    body: any;
    user?: any;
    tenantId?: string;
    userId?: string;
    userRole?: string;
}

interface MockResponse {
    status: ReturnType<typeof vi.fn>;
    json: ReturnType<typeof vi.fn>;
    send: ReturnType<typeof vi.fn>;
    statusCode: number;
    _json: any;
}

// Initialize global test utilities
globalThis.testUtils = {
    createMockRequest: (overrides = {}) => ({
        headers: {},
        query: {},
        params: {},
        body: {},
        ...overrides,
    }),

    createMockResponse: () => {
        const res: MockResponse = {
            statusCode: 200,
            _json: null,
            status: vi.fn().mockImplementation((code: number) => {
                res.statusCode = code;
                return res;
            }),
            json: vi.fn().mockImplementation((data: any) => {
                res._json = data;
                return res;
            }),
            send: vi.fn().mockReturnThis(),
        };
        return res;
    },

    generateTestJwt: (claims = {}) => {
        // Generate a mock JWT with test claims
        const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
        const payload = Buffer.from(JSON.stringify({
            sub: 'test-user-id',
            tenant_id: 'test-tenant',
            role: 'member',
            email: 'test@example.com',
            iat: Math.floor(Date.now() / 1000),
            exp: Math.floor(Date.now() / 1000) + 3600,
            ...claims,
        })).toString('base64url');
        const signature = 'test-signature';
        return `${header}.${payload}.${signature}`;
    },
};

export { };
