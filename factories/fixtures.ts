/**
 * Test Data Factories
 * 
 * Provides consistent test data generation for all tests.
 * Uses factory pattern for flexible, reusable test fixtures.
 */

import { generateValidJwt, roleTokens, tenantTokens } from '../mocks/mockJwt';
import { sampleSpendLogs } from '../mocks/mockDb';
import { sampleGraphData } from '../mocks/mockNeo4j';

/**
 * User factory
 */
export const userFactory = {
    /**
     * Create a test user
     */
    create: (overrides: Partial<TestUser> = {}): TestUser => ({
        user_id: 1,
        email: 'test@example.com',
        tenant_id: 'test-tenant',
        role: 'member',
        ...overrides,
    }),

    /**
     * Create an admin user
     */
    admin: (overrides: Partial<TestUser> = {}): TestUser => ({
        user_id: 1,
        email: 'admin@example.com',
        tenant_id: 'test-tenant',
        role: 'admin',
        ...overrides,
    }),

    /**
     * Create a super admin
     */
    superAdmin: (overrides: Partial<TestUser> = {}): TestUser => ({
        user_id: 0,
        email: 'superadmin@mapsmith.ai',
        tenant_id: 'platform',
        role: 'super_admin',
        ...overrides,
    }),

    /**
     * Create a viewer (read-only)
     */
    viewer: (overrides: Partial<TestUser> = {}): TestUser => ({
        user_id: 2,
        email: 'viewer@example.com',
        tenant_id: 'test-tenant',
        role: 'viewer',
        ...overrides,
    }),
};

interface TestUser {
    user_id: number;
    email: string;
    tenant_id: string;
    role: string;
}

/**
 * Request factory
 */
export const requestFactory = {
    /**
     * Create an authenticated request
     */
    authenticated: (user: Partial<TestUser> = {}): MockRequest => {
        const fullUser = userFactory.create(user);
        const token = generateValidJwt({
            sub: String(fullUser.user_id),
            tenant_id: fullUser.tenant_id,
            role: fullUser.role,
            email: fullUser.email,
        });

        return {
            headers: {
                authorization: `Bearer ${token}`,
            },
            query: {},
            params: {},
            body: {},
            user: fullUser,
            tenantId: fullUser.tenant_id,
            userId: String(fullUser.user_id),
            userRole: fullUser.role,
        };
    },

    /**
     * Create an unauthenticated request
     */
    unauthenticated: (): MockRequest => ({
        headers: {},
        query: {},
        params: {},
        body: {},
    }),

    /**
     * Create a request with invalid token
     */
    invalidToken: (): MockRequest => ({
        headers: {
            authorization: 'Bearer invalid-token-format',
        },
        query: {},
        params: {},
        body: {},
    }),

    /**
     * Create a cost API request
     */
    costApi: (tenantId: string, days: number = 30): MockRequest => {
        const req = requestFactory.authenticated({ tenant_id: tenantId });
        req.query = { tenant_id: tenantId, days: String(days) };
        return req;
    },

    /**
     * Create a graph API request
     */
    graphApi: (tenantId: string, params: Record<string, string> = {}): MockRequest => {
        const req = requestFactory.authenticated({ tenant_id: tenantId });
        req.query = params;
        return req;
    },
};

interface MockRequest {
    headers: Record<string, string>;
    query: Record<string, string>;
    params: Record<string, string>;
    body: any;
    user?: TestUser;
    tenantId?: string;
    userId?: string;
    userRole?: string;
}

/**
 * Response factory
 */
export const responseFactory = {
    /**
     * Create a mock response
     */
    create: (): MockResponse => {
        const res: MockResponse = {
            statusCode: 200,
            _json: null,
            _headers: {},
            status: function (code: number) {
                this.statusCode = code;
                return this;
            },
            json: function (data: any) {
                this._json = data;
                return this;
            },
            send: function (data?: any) {
                this._json = data;
                return this;
            },
            setHeader: function (key: string, value: string) {
                this._headers[key] = value;
                return this;
            },
        };
        return res;
    },
};

interface MockResponse {
    statusCode: number;
    _json: any;
    _headers: Record<string, string>;
    status: (code: number) => MockResponse;
    json: (data: any) => MockResponse;
    send: (data?: any) => MockResponse;
    setHeader: (key: string, value: string) => MockResponse;
}

/**
 * Aggregation data factory
 */
export const aggregationFactory = {
    /**
     * Create spend logs for aggregation testing
     */
    spendLogs: sampleSpendLogs,

    /**
     * Create aggregated usage stats
     */
    usageStats: (overrides: Partial<UsageStats> = {}): UsageStats => ({
        usage_date: new Date().toISOString().split('T')[0],
        tenant_id: 'test-tenant',
        customer_name: 'Test Customer',
        app_name: 'test-app',
        feature: 'chat',
        model: 'gpt-4',
        total_calls: 100,
        total_tokens: 15000,
        total_cost: 1.5,
        ...overrides,
    }),

    /**
     * Create metadata row
     */
    metadata: (key: string = 'last_processed_log_timestamp', timestamp: Date = new Date()): AggregationMetadata => ({
        key,
        value_timestamp: timestamp.toISOString(),
        updated_at: timestamp.toISOString(),
    }),
};

interface UsageStats {
    usage_date: string;
    tenant_id: string;
    customer_name: string;
    app_name: string;
    feature: string;
    model: string;
    total_calls: number;
    total_tokens: number;
    total_cost: number;
}

interface AggregationMetadata {
    key: string;
    value_timestamp: string;
    updated_at: string;
}

/**
 * Graph data factory
 */
export const graphFactory = sampleGraphData;

/**
 * Export all factories
 */
export const factories = {
    user: userFactory,
    request: requestFactory,
    response: responseFactory,
    aggregation: aggregationFactory,
    graph: graphFactory,
    tokens: {
        roles: roleTokens,
        tenants: tenantTokens,
    },
};

export default factories;
