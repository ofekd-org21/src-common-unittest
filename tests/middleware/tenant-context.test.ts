/**
 * Tenant Context Middleware Tests
 * 
 * Tests for JWT-based tenant extraction including:
 * - Token parsing and validation
 * - Tenant ID extraction from various claim formats
 * - Error handling for invalid/missing tokens
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { extractTenantContext, TenantRequest } from '../../../src/middleware/tenant-context';

// Mock jsonwebtoken
vi.mock('jsonwebtoken', () => ({
    default: {
        decode: vi.fn(),
        verify: vi.fn(),
    },
    decode: vi.fn(),
    verify: vi.fn(),
}));

describe('Tenant Context Middleware', () => {
    let mockRequest: Partial<TenantRequest>;
    let mockResponse: Partial<Response>;
    let mockNext: NextFunction;
    let responseJson: any;
    let responseStatus: number;

    beforeEach(() => {
        vi.clearAllMocks();
        responseJson = null;
        responseStatus = 200;

        mockRequest = {
            headers: {},
        };

        mockResponse = {
            status: vi.fn().mockImplementation((code: number) => {
                responseStatus = code;
                return mockResponse;
            }),
            json: vi.fn().mockImplementation((data: any) => {
                responseJson = data;
                return mockResponse;
            }),
        };

        mockNext = vi.fn();
    });

    describe('Token Extraction', () => {
        it('should return 401 when no authorization header is present', () => {
            mockRequest.headers = {};

            extractTenantContext(
                mockRequest as TenantRequest,
                mockResponse as Response,
                mockNext
            );

            expect(responseStatus).toBe(401);
            expect(responseJson).toMatchObject({
                error: 'Unauthorized',
                message: 'No authorization token provided',
            });
            expect(mockNext).not.toHaveBeenCalled();
        });

        it('should return 401 when authorization header does not start with Bearer', () => {
            mockRequest.headers = { authorization: 'Basic sometoken' };

            extractTenantContext(
                mockRequest as TenantRequest,
                mockResponse as Response,
                mockNext
            );

            expect(responseStatus).toBe(401);
            expect(responseJson?.message).toBe('No authorization token provided');
        });

        it('should return 401 when token cannot be decoded', () => {
            mockRequest.headers = { authorization: 'Bearer invalid-token' };
            (jwt.decode as any).mockReturnValue(null);

            extractTenantContext(
                mockRequest as TenantRequest,
                mockResponse as Response,
                mockNext
            );

            expect(responseStatus).toBe(401);
            expect(responseJson?.message).toBe('Invalid token format');
        });
    });

    describe('Tenant ID Extraction', () => {
        it('should extract tenant_id from direct claim', () => {
            mockRequest.headers = { authorization: 'Bearer valid-token' };
            (jwt.decode as any).mockReturnValue({
                sub: 'user-123',
                tenant_id: 'acme-corp',
                role: 'member',
                email: 'user@acme.com',
            });

            extractTenantContext(
                mockRequest as TenantRequest,
                mockResponse as Response,
                mockNext
            );

            expect(mockRequest.tenantId).toBe('acme-corp');
            expect(mockRequest.userId).toBe('user-123');
            expect(mockRequest.userRole).toBe('member');
            expect(mockRequest.userEmail).toBe('user@acme.com');
            expect(mockNext).toHaveBeenCalled();
        });

        it('should extract tenant_id from namespaced claim', () => {
            mockRequest.headers = { authorization: 'Bearer valid-token' };
            (jwt.decode as any).mockReturnValue({
                sub: 'user-123',
                'https://mapsmith.ai/tenant_id': 'namespaced-tenant',
                role: 'admin',
            });

            extractTenantContext(
                mockRequest as TenantRequest,
                mockResponse as Response,
                mockNext
            );

            expect(mockRequest.tenantId).toBe('namespaced-tenant');
            expect(mockNext).toHaveBeenCalled();
        });

        it('should fallback to email domain when tenant_id not in claims', () => {
            mockRequest.headers = { authorization: 'Bearer valid-token' };
            (jwt.decode as any).mockReturnValue({
                sub: 'user-123',
                preferred_username: 'user@company.com',
            });

            extractTenantContext(
                mockRequest as TenantRequest,
                mockResponse as Response,
                mockNext
            );

            expect(mockRequest.tenantId).toBe('company.com');
            expect(mockNext).toHaveBeenCalled();
        });

        it('should return 403 when no tenant_id can be extracted', () => {
            mockRequest.headers = { authorization: 'Bearer valid-token' };
            (jwt.decode as any).mockReturnValue({
                sub: 'user-123',
                email: 'user@example.com',
                // No tenant_id, no preferred_username with extractable domain
            });

            extractTenantContext(
                mockRequest as TenantRequest,
                mockResponse as Response,
                mockNext
            );

            expect(responseStatus).toBe(403);
            expect(responseJson).toMatchObject({
                error: 'Forbidden',
                message: expect.stringContaining('No tenant context'),
            });
        });
    });

    describe('User Context Extraction', () => {
        it('should extract user_id from sub claim', () => {
            mockRequest.headers = { authorization: 'Bearer valid-token' };
            (jwt.decode as any).mockReturnValue({
                sub: 'keycloak-user-uuid',
                tenant_id: 'test-tenant',
            });

            extractTenantContext(
                mockRequest as TenantRequest,
                mockResponse as Response,
                mockNext
            );

            expect(mockRequest.userId).toBe('keycloak-user-uuid');
        });

        it('should fallback to user_id claim if sub not present', () => {
            mockRequest.headers = { authorization: 'Bearer valid-token' };
            (jwt.decode as any).mockReturnValue({
                user_id: 'legacy-user-id',
                tenant_id: 'test-tenant',
            });

            extractTenantContext(
                mockRequest as TenantRequest,
                mockResponse as Response,
                mockNext
            );

            expect(mockRequest.userId).toBe('legacy-user-id');
        });

        it('should extract role from realm_access.roles', () => {
            mockRequest.headers = { authorization: 'Bearer valid-token' };
            (jwt.decode as any).mockReturnValue({
                sub: 'user-123',
                tenant_id: 'test-tenant',
                realm_access: {
                    roles: ['editor', 'member'],
                },
            });

            extractTenantContext(
                mockRequest as TenantRequest,
                mockResponse as Response,
                mockNext
            );

            expect(mockRequest.userRole).toBe('editor');
        });

        it('should fallback to direct role claim', () => {
            mockRequest.headers = { authorization: 'Bearer valid-token' };
            (jwt.decode as any).mockReturnValue({
                sub: 'user-123',
                tenant_id: 'test-tenant',
                role: 'admin',
            });

            extractTenantContext(
                mockRequest as TenantRequest,
                mockResponse as Response,
                mockNext
            );

            expect(mockRequest.userRole).toBe('admin');
        });

        it('should default to viewer role when no role specified', () => {
            mockRequest.headers = { authorization: 'Bearer valid-token' };
            (jwt.decode as any).mockReturnValue({
                sub: 'user-123',
                tenant_id: 'test-tenant',
                // No role specified
            });

            extractTenantContext(
                mockRequest as TenantRequest,
                mockResponse as Response,
                mockNext
            );

            expect(mockRequest.userRole).toBe('viewer');
        });
    });

    describe('Email Extraction', () => {
        it('should extract email from email claim', () => {
            mockRequest.headers = { authorization: 'Bearer valid-token' };
            (jwt.decode as any).mockReturnValue({
                sub: 'user-123',
                tenant_id: 'test-tenant',
                email: 'user@example.com',
            });

            extractTenantContext(
                mockRequest as TenantRequest,
                mockResponse as Response,
                mockNext
            );

            expect(mockRequest.userEmail).toBe('user@example.com');
        });

        it('should fallback to preferred_username', () => {
            mockRequest.headers = { authorization: 'Bearer valid-token' };
            (jwt.decode as any).mockReturnValue({
                sub: 'user-123',
                tenant_id: 'test-tenant',
                preferred_username: 'username@domain.com',
            });

            extractTenantContext(
                mockRequest as TenantRequest,
                mockResponse as Response,
                mockNext
            );

            expect(mockRequest.userEmail).toBe('username@domain.com');
        });
    });

    describe('Error Handling', () => {
        it('should return 401 when jwt.decode throws', () => {
            mockRequest.headers = { authorization: 'Bearer valid-token' };
            (jwt.decode as any).mockImplementation(() => {
                throw new Error('Decode error');
            });

            extractTenantContext(
                mockRequest as TenantRequest,
                mockResponse as Response,
                mockNext
            );

            expect(responseStatus).toBe(401);
            expect(responseJson).toMatchObject({
                error: 'Unauthorized',
                message: 'Failed to process authorization token',
            });
        });
    });

    describe('Security Logging', () => {
        it('should log tenant context on successful extraction', () => {
            const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => { });

            mockRequest.headers = { authorization: 'Bearer valid-token' };
            (jwt.decode as any).mockReturnValue({
                sub: 'user-123',
                tenant_id: 'logged-tenant',
                role: 'member',
            });

            extractTenantContext(
                mockRequest as TenantRequest,
                mockResponse as Response,
                mockNext
            );

            expect(consoleSpy).toHaveBeenCalledWith(
                expect.stringContaining('[Security]')
            );
            expect(consoleSpy).toHaveBeenCalledWith(
                expect.stringContaining('logged-tenant')
            );

            consoleSpy.mockRestore();
        });
    });
});
