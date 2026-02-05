/**
 * JWT Token Mock
 * 
 * Provides utilities for generating JWT tokens in tests
 * and mocking the jsonwebtoken library.
 */

import { vi } from 'vitest';
import jwt from 'jsonwebtoken';

const TEST_JWT_SECRET = 'test-jwt-secret-for-testing-only';

/**
 * Standard JWT claims for testing
 */
export interface TestJwtClaims {
    sub: string;
    tenant_id: string;
    role: string;
    email: string;
    preferred_username?: string;
    realm_access?: {
        roles: string[];
    };
    iat?: number;
    exp?: number;
}

/**
 * Generate a real JWT token for testing
 * 
 * Unlike the mock in testSetup.ts, this creates a properly signed JWT
 * that can be verified with jsonwebtoken.verify()
 */
export function generateValidJwt(claims: Partial<TestJwtClaims> = {}): string {
    const defaultClaims: TestJwtClaims = {
        sub: 'test-user-123',
        tenant_id: 'test-tenant',
        role: 'member',
        email: 'test@example.com',
        preferred_username: 'testuser',
        realm_access: {
            roles: ['member'],
        },
    };

    return jwt.sign({ ...defaultClaims, ...claims }, TEST_JWT_SECRET, {
        expiresIn: '1h',
    });
}

/**
 * Generate an expired JWT token
 */
export function generateExpiredJwt(claims: Partial<TestJwtClaims> = {}): string {
    const payload = {
        sub: 'test-user-123',
        tenant_id: 'test-tenant',
        role: 'member',
        email: 'test@example.com',
        iat: Math.floor(Date.now() / 1000) - 7200, // 2 hours ago
        exp: Math.floor(Date.now() / 1000) - 3600, // 1 hour ago (expired)
        ...claims,
    };

    // Sign without expiry check
    return jwt.sign(payload, TEST_JWT_SECRET, { noTimestamp: true });
}

/**
 * Generate a JWT with no tenant_id claim
 */
export function generateJwtWithoutTenant(): string {
    return jwt.sign({
        sub: 'test-user-123',
        role: 'member',
        email: 'test@example.com',
    }, TEST_JWT_SECRET, { expiresIn: '1h' });
}

/**
 * Generate a super admin JWT
 */
export function generateSuperAdminJwt(): string {
    return jwt.sign({
        sub: 'super-admin-123',
        tenant_id: 'platform',
        role: 'super_admin',
        email: 'admin@mapsmith.ai',
    }, TEST_JWT_SECRET, { expiresIn: '1h' });
}

/**
 * Generate tokens for different roles
 */
export const roleTokens = {
    viewer: () => generateValidJwt({ role: 'viewer' }),
    member: () => generateValidJwt({ role: 'member' }),
    editor: () => generateValidJwt({ role: 'editor' }),
    admin: () => generateValidJwt({ role: 'admin' }),
    superAdmin: () => generateSuperAdminJwt(),
};

/**
 * Generate tokens for different tenants
 */
export const tenantTokens = {
    tenantA: () => generateValidJwt({ tenant_id: 'tenant-a' }),
    tenantB: () => generateValidJwt({ tenant_id: 'tenant-b' }),
    tenantC: () => generateValidJwt({ tenant_id: 'tenant-c' }),
};

/**
 * Create a mock jsonwebtoken module
 * 
 * Usage:
 *   vi.mock('jsonwebtoken', () => createMockJwtModule());
 */
export function createMockJwtModule(defaultClaims: Partial<TestJwtClaims> = {}) {
    return {
        default: {
            decode: vi.fn().mockImplementation((token: string) => {
                // For mock tokens, return default claims
                if (token.startsWith('mock-')) {
                    return {
                        sub: 'mock-user',
                        tenant_id: 'mock-tenant',
                        role: 'member',
                        ...defaultClaims,
                    };
                }
                // For real tokens, actually decode
                return jwt.decode(token);
            }),
            verify: vi.fn().mockImplementation((token: string, secret: string) => {
                // For mock tokens, return default claims
                if (token.startsWith('mock-')) {
                    return {
                        sub: 'mock-user',
                        tenant_id: 'mock-tenant',
                        role: 'member',
                        ...defaultClaims,
                    };
                }
                // For real tokens, verify with test secret
                return jwt.verify(token, TEST_JWT_SECRET);
            }),
            sign: jwt.sign,
        },
        decode: vi.fn().mockImplementation((token: string) => jwt.decode(token)),
        verify: vi.fn().mockImplementation((token: string) =>
            jwt.verify(token, TEST_JWT_SECRET)
        ),
        sign: jwt.sign,
    };
}

export { TEST_JWT_SECRET };
