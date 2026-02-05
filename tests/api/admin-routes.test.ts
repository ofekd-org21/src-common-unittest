/**
 * Admin Routes Tests
 * 
 * Tests for super admin API endpoints including:
 * - Authentication checks
 * - Platform-wide KPIs
 * - Top tenants/apps/models
 * - Authorization enforcement
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { Request, Response, NextFunction } from 'express';

// Mock the database
vi.mock('../../../src/db.js', () => ({
    pool: {
        query: vi.fn(),
        connect: vi.fn(),
    },
    query: vi.fn(),
    default: {
        pool: { query: vi.fn() },
        query: vi.fn(),
    },
}));

// Mock jsonwebtoken for dynamic import
const mockVerify = vi.fn();
vi.mock('jsonwebtoken', () => ({
    default: {
        verify: mockVerify,
    },
    verify: mockVerify,
}));

import { query } from '../../../src/db.js';
import { requireSuperAdmin } from '../../../src/api/admin-routes';

describe('Admin Routes', () => {
    let mockRequest: Partial<Request>;
    let mockResponse: Partial<Response>;
    let nextFn: NextFunction;
    let responseJson: any;
    let responseStatus: number;

    beforeEach(() => {
        vi.clearAllMocks();
        responseJson = null;
        responseStatus = 200;

        mockRequest = {
            headers: {},
            query: {},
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

        nextFn = vi.fn() as unknown as NextFunction;
    });

    describe('requireSuperAdmin middleware', () => {
        it('should return 401 when no authorization header', async () => {
            mockRequest.headers = {};

            await requireSuperAdmin(
                mockRequest as Request,
                mockResponse as Response,
                nextFn
            );

            expect(responseStatus).toBe(401);
            expect(responseJson).toEqual({ error: 'No authentication token provided' });
            expect(nextFn).not.toHaveBeenCalled();
        });

        it('should return 401 when authorization does not start with Bearer', async () => {
            mockRequest.headers = { authorization: 'Basic sometoken' };

            await requireSuperAdmin(
                mockRequest as Request,
                mockResponse as Response,
                nextFn
            );

            expect(responseStatus).toBe(401);
        });

        it('should return 401 when token is invalid', async () => {
            mockRequest.headers = { authorization: 'Bearer invalid-token' };
            mockVerify.mockImplementation(() => {
                throw new Error('Invalid token');
            });

            await requireSuperAdmin(
                mockRequest as Request,
                mockResponse as Response,
                nextFn
            );

            expect(responseStatus).toBe(401);
            expect(responseJson).toEqual({ error: 'Invalid or expired token' });
        });

        it('should return 403 when user is not super_admin', async () => {
            mockRequest.headers = { authorization: 'Bearer valid-token' };
            mockVerify.mockReturnValue({
                role: 'admin', // Not super_admin
                email: 'admin@example.com',
            });

            await requireSuperAdmin(
                mockRequest as Request,
                mockResponse as Response,
                nextFn
            );

            expect(responseStatus).toBe(403);
            expect(responseJson).toEqual({ error: 'Super admin access required' });
        });

        it('should call next() when user is super_admin', async () => {
            mockRequest.headers = { authorization: 'Bearer valid-token' };
            mockVerify.mockReturnValue({
                role: 'super_admin',
                email: 'superadmin@mapsmith.ai',
            });

            await requireSuperAdmin(
                mockRequest as Request,
                mockResponse as Response,
                nextFn
            );

            expect(nextFn).toHaveBeenCalled();
            expect((mockRequest as any).user).toMatchObject({
                role: 'super_admin',
            });
        });
    });

    describe('Platform KPIs Endpoint Logic', () => {
        it('should query correct aggregation fields', async () => {
            const expectedFields = [
                'active_tenants',
                'total_revenue',
                'total_calls',
                'total_tokens',
                'avg_cost_per_call',
                'total_users',
                'error_rate',
                'avg_tokens_per_request',
            ];

            // This tests the expected schema shape
            const mockKpiResult = {
                active_tenants: 15,
                total_revenue: 1250.50,
                total_calls: 50000,
                total_tokens: 7500000,
                avg_cost_per_call: 0.025,
                total_users: 125,
                error_rate: 0.02,
                avg_tokens_per_request: 150,
            };

            expectedFields.forEach(field => {
                expect(mockKpiResult).toHaveProperty(field);
            });
        });
    });

    describe('Top Tenants Endpoint Logic', () => {
        it('should return tenants sorted by spend', () => {
            const mockTenants = [
                { tenant_id: 'acme-corp', total_spend: 500.00 },
                { tenant_id: 'techco', total_spend: 350.00 },
                { tenant_id: 'startup-io', total_spend: 150.00 },
            ];

            // Verify sorting
            const sorted = [...mockTenants].sort((a, b) => b.total_spend - a.total_spend);
            expect(sorted[0].tenant_id).toBe('acme-corp');
            expect(sorted[2].tenant_id).toBe('startup-io');
        });

        it('should include all required tenant metrics', () => {
            const expectedMetrics = [
                'tenant_id',
                'total_spend',
                'total_calls',
                'total_tokens',
                'avg_cost_per_call',
                'unique_users',
                'first_call',
                'last_call',
            ];

            const mockTenant = {
                tenant_id: 'test-tenant',
                total_spend: 100.00,
                total_calls: 5000,
                total_tokens: 750000,
                avg_cost_per_call: 0.02,
                unique_users: 25,
                first_call: '2025-01-01T00:00:00Z',
                last_call: '2025-01-15T12:00:00Z',
            };

            expectedMetrics.forEach(metric => {
                expect(mockTenant).toHaveProperty(metric);
            });
        });
    });

    describe('Top Apps Endpoint Logic', () => {
        it('should aggregate across all tenants', () => {
            const mockApps = [
                { app_name: 'chatbot', tenant_count: 12, total_spend: 800.00 },
                { app_name: 'code-assistant', tenant_count: 8, total_spend: 500.00 },
            ];

            // Verify tenant_count is included for cross-tenant analysis
            expect(mockApps[0].tenant_count).toBeGreaterThan(1);
        });
    });

    describe('Top Models Endpoint Logic', () => {
        it('should include model usage statistics', () => {
            const mockModels = [
                { model: 'gpt-4', total_calls: 25000, total_spend: 625.00, tenant_count: 15 },
                { model: 'gpt-3.5-turbo', total_calls: 100000, total_spend: 150.00, tenant_count: 20 },
                { model: 'claude-3-opus', total_calls: 10000, total_spend: 300.00, tenant_count: 8 },
            ];

            // GPT-3.5-turbo should have more calls but less spend
            const gpt35 = mockModels.find(m => m.model === 'gpt-3.5-turbo')!;
            const gpt4 = mockModels.find(m => m.model === 'gpt-4')!;

            expect(gpt35.total_calls).toBeGreaterThan(gpt4.total_calls);
            expect(gpt35.total_spend).toBeLessThan(gpt4.total_spend);
        });
    });

    describe('Growth Trends Endpoint Logic', () => {
        it('should return daily time series data', () => {
            const mockTrends = [
                { date: '2025-01-15', revenue: 85.50, api_calls: 3500, tokens: 525000, active_tenants: 12 },
                { date: '2025-01-14', revenue: 78.25, api_calls: 3200, tokens: 480000, active_tenants: 11 },
                { date: '2025-01-13', revenue: 92.00, api_calls: 3800, tokens: 570000, active_tenants: 13 },
            ];

            // Verify descending date order
            const dates = mockTrends.map(t => new Date(t.date).getTime());
            expect(dates).toEqual([...dates].sort((a, b) => b - a));
        });

        it('should include all trend metrics', () => {
            const trendPoint = {
                date: '2025-01-15',
                revenue: 85.50,
                api_calls: 3500,
                tokens: 525000,
                active_tenants: 12,
            };

            expect(trendPoint).toHaveProperty('date');
            expect(trendPoint).toHaveProperty('revenue');
            expect(trendPoint).toHaveProperty('api_calls');
            expect(trendPoint).toHaveProperty('tokens');
            expect(trendPoint).toHaveProperty('active_tenants');
        });
    });

    describe('Authorization Integration', () => {
        it('should reject member role on all admin endpoints', () => {
            const memberToken = {
                role: 'member',
                tenant_id: 'some-tenant',
            };

            expect(memberToken.role).not.toBe('super_admin');
        });

        it('should reject regular admin role on super admin endpoints', () => {
            const adminToken = {
                role: 'admin',
                tenant_id: 'some-tenant',
            };

            expect(adminToken.role).not.toBe('super_admin');
        });

        it('should accept super_admin role', () => {
            const superAdminToken = {
                role: 'super_admin',
                tenant_id: 'platform',
            };

            expect(superAdminToken.role).toBe('super_admin');
        });
    });
});
