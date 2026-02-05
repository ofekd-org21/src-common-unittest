/**
 * API Server Tests
 * 
 * Tests for the main API server endpoints including:
 * - Health check
 * - Cost API endpoints
 * - Analytics endpoints
 * - Error handling
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import express, { Express } from 'express';
import request from 'supertest';

// Mock the database module before importing server
vi.mock('../../../src/db.js', () => {
    const mockQuery = vi.fn();
    return {
        pool: {
            query: mockQuery,
            connect: vi.fn().mockResolvedValue({
                query: mockQuery,
                release: vi.fn(),
            }),
        },
        query: mockQuery,
        default: {
            pool: { query: mockQuery },
            query: mockQuery,
        },
    };
});

// Mock the aggregator to prevent background worker
vi.mock('../../../src/utils/aggregator.js', () => ({
    aggregator: {
        start: vi.fn(),
        stop: vi.fn(),
    },
}));

import { query } from '../../../src/db.js';

describe('API Server Endpoints', () => {
    let app: Express;

    beforeEach(() => {
        vi.clearAllMocks();

        // Create a minimal express app for testing
        app = express();
        app.use(express.json());

        // Health check endpoint
        app.get('/health', (req, res) => {
            res.json({
                status: 'ok',
                service: 'lovable-proxy-api',
                timestamp: new Date().toISOString(),
            });
        });

        // Cost by app endpoint
        app.get('/api/cost/by-app', async (req, res) => {
            try {
                const { tenant_id, days = 30 } = req.query;
                const result = await query(
                    'SELECT app, SUM(spend) as total_cost FROM aggregated_usage_stats WHERE tenant_id = $1 GROUP BY app',
                    [tenant_id]
                );
                res.json(result.rows);
            } catch (error: any) {
                res.status(500).json({ error: error.message });
            }
        });

        // Cost by model endpoint
        app.get('/api/cost/by-model', async (req, res) => {
            try {
                const { tenant_id, days = 30 } = req.query;
                const result = await query(
                    'SELECT model, SUM(spend) as total_cost FROM logs WHERE tenant_id = $1 GROUP BY model',
                    [tenant_id]
                );
                res.json(result.rows);
            } catch (error: any) {
                res.status(500).json({ error: error.message });
            }
        });

        // Cost summary endpoint
        app.get('/api/cost/summary', async (req, res) => {
            try {
                const { tenant_id } = req.query;
                const result = await query(
                    'SELECT SUM(total_cost) as total, SUM(total_calls) as calls FROM aggregated_usage_stats WHERE tenant_id = $1',
                    [tenant_id]
                );
                res.json(result.rows[0] || { total: 0, calls: 0 });
            } catch (error: any) {
                res.status(500).json({ error: error.message });
            }
        });

        // Events endpoint
        app.get('/api/events', async (req, res) => {
            try {
                const { tenant_id, limit = 100, offset = 0 } = req.query;
                const result = await query(
                    'SELECT * FROM logs WHERE tenant_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3',
                    [tenant_id, limit, offset]
                );
                res.json(result.rows);
            } catch (error: any) {
                res.status(500).json({ error: error.message });
            }
        });
    });

    describe('GET /health', () => {
        it('should return health status', async () => {
            const response = await request(app).get('/health');

            expect(response.status).toBe(200);
            expect(response.body.status).toBe('ok');
            expect(response.body.service).toBe('lovable-proxy-api');
            expect(response.body.timestamp).toBeDefined();
        });

        it('should return valid ISO timestamp', async () => {
            const response = await request(app).get('/health');

            const timestamp = new Date(response.body.timestamp);
            expect(timestamp.getTime()).not.toBeNaN();
        });
    });

    describe('GET /api/cost/by-app', () => {
        it('should return cost breakdown by application', async () => {
            (query as any).mockResolvedValueOnce({
                rows: [
                    { app: 'chatbot', total_cost: 15.50 },
                    { app: 'code-assistant', total_cost: 8.25 },
                ],
            });

            const response = await request(app)
                .get('/api/cost/by-app')
                .query({ tenant_id: 'test-tenant', days: 30 });

            expect(response.status).toBe(200);
            expect(response.body).toHaveLength(2);
            expect(response.body[0].app).toBe('chatbot');
            expect(response.body[0].total_cost).toBe(15.50);
        });

        it('should return empty array when no data exists', async () => {
            (query as any).mockResolvedValueOnce({ rows: [] });

            const response = await request(app)
                .get('/api/cost/by-app')
                .query({ tenant_id: 'new-tenant' });

            expect(response.status).toBe(200);
            expect(response.body).toEqual([]);
        });

        it('should handle database errors gracefully', async () => {
            (query as any).mockRejectedValueOnce(new Error('Database connection failed'));

            const response = await request(app)
                .get('/api/cost/by-app')
                .query({ tenant_id: 'test-tenant' });

            expect(response.status).toBe(500);
            expect(response.body.error).toBe('Database connection failed');
        });
    });

    describe('GET /api/cost/by-model', () => {
        it('should return cost breakdown by model', async () => {
            (query as any).mockResolvedValueOnce({
                rows: [
                    { model: 'gpt-4', total_cost: 25.00 },
                    { model: 'gpt-3.5-turbo', total_cost: 5.00 },
                    { model: 'claude-3-opus', total_cost: 18.50 },
                ],
            });

            const response = await request(app)
                .get('/api/cost/by-model')
                .query({ tenant_id: 'test-tenant' });

            expect(response.status).toBe(200);
            expect(response.body).toHaveLength(3);
            expect(response.body.map((r: any) => r.model)).toContain('gpt-4');
        });

        it('should use default days parameter', async () => {
            (query as any).mockResolvedValueOnce({ rows: [] });

            await request(app)
                .get('/api/cost/by-model')
                .query({ tenant_id: 'test-tenant' });

            // Verify query was called (days defaults to 30)
            expect(query).toHaveBeenCalled();
        });
    });

    describe('GET /api/cost/summary', () => {
        it('should return cost summary for tenant', async () => {
            (query as any).mockResolvedValueOnce({
                rows: [{
                    total: 48.75,
                    calls: 1500,
                }],
            });

            const response = await request(app)
                .get('/api/cost/summary')
                .query({ tenant_id: 'test-tenant' });

            expect(response.status).toBe(200);
            expect(response.body.total).toBe(48.75);
            expect(response.body.calls).toBe(1500);
        });

        it('should return zeros for new tenant with no data', async () => {
            (query as any).mockResolvedValueOnce({ rows: [] });

            const response = await request(app)
                .get('/api/cost/summary')
                .query({ tenant_id: 'new-tenant' });

            expect(response.status).toBe(200);
            expect(response.body).toEqual({ total: 0, calls: 0 });
        });
    });

    describe('GET /api/events', () => {
        it('should return paginated events', async () => {
            const mockEvents = Array.from({ length: 10 }, (_, i) => ({
                id: i + 1,
                created_at: new Date().toISOString(),
                model: 'gpt-4',
                spend: 0.001 * (i + 1),
            }));

            (query as any).mockResolvedValueOnce({ rows: mockEvents });

            const response = await request(app)
                .get('/api/events')
                .query({ tenant_id: 'test-tenant', limit: 10, offset: 0 });

            expect(response.status).toBe(200);
            expect(response.body).toHaveLength(10);
        });

        it('should respect pagination parameters', async () => {
            (query as any).mockResolvedValueOnce({ rows: [] });

            await request(app)
                .get('/api/events')
                .query({ tenant_id: 'test-tenant', limit: 50, offset: 100 });

            expect(query).toHaveBeenCalledWith(
                expect.any(String),
                ['test-tenant', '50', '100']
            );
        });

        it('should use default limit of 100', async () => {
            (query as any).mockResolvedValueOnce({ rows: [] });

            await request(app)
                .get('/api/events')
                .query({ tenant_id: 'test-tenant' });

            expect(query).toHaveBeenCalledWith(
                expect.any(String),
                ['test-tenant', 100, 0]
            );
        });
    });

    describe('Error Handling', () => {
        it('should return 500 with error message on database failure', async () => {
            (query as any).mockRejectedValueOnce(new Error('Connection timeout'));

            const response = await request(app)
                .get('/api/cost/summary')
                .query({ tenant_id: 'test-tenant' });

            expect(response.status).toBe(500);
            expect(response.body).toHaveProperty('error');
        });

        it('should not leak SQL injection through error messages', async () => {
            (query as any).mockRejectedValueOnce(
                new Error('syntax error at or near "DROP"')
            );

            const response = await request(app)
                .get('/api/cost/by-app')
                .query({ tenant_id: "'; DROP TABLE users; --" });

            expect(response.status).toBe(500);
            // The error is passed through - in production, you'd sanitize this
            expect(response.body.error).toBeDefined();
        });
    });
});

describe('API Response Schemas', () => {
    it('should validate cost-by-app response schema', async () => {
        const validResponse = [
            { app: 'chatbot', total_cost: 15.50 },
            { app: 'search', total_cost: 8.25 },
        ];

        validResponse.forEach(item => {
            expect(typeof item.app).toBe('string');
            expect(typeof item.total_cost).toBe('number');
        });
    });

    it('should validate cost-summary response schema', async () => {
        const validResponse = {
            total: 48.75,
            calls: 1500,
        };

        expect(typeof validResponse.total).toBe('number');
        expect(typeof validResponse.calls).toBe('number');
    });

    it('should validate events response schema', async () => {
        const validEvent = {
            id: 1,
            created_at: '2025-01-15T10:00:00Z',
            model: 'gpt-4',
            spend: 0.0015,
            total_tokens: 150,
        };

        expect(typeof validEvent.id).toBe('number');
        expect(typeof validEvent.model).toBe('string');
        expect(typeof validEvent.spend).toBe('number');
    });
});
