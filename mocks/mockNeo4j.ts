/**
 * Neo4j Database Mock
 * 
 * Provides mock implementations for Neo4j driver and sessions
 * for unit testing graph operations.
 */

import { vi } from 'vitest';

/**
 * Mock Neo4j record
 */
export interface MockRecord {
    get: (key: string) => any;
    toObject: () => Record<string, any>;
    keys: string[];
}

/**
 * Mock Neo4j node
 */
export interface MockNode {
    identity: { toString: () => string };
    labels: string[];
    properties: Record<string, any>;
}

/**
 * Mock Neo4j relationship
 */
export interface MockRelationship {
    identity: { toString: () => string };
    type: string;
    start: { toString: () => string };
    end: { toString: () => string };
    properties: Record<string, any>;
}

/**
 * Create a mock Neo4j node
 */
export function createMockNode(
    id: string,
    labels: string[],
    properties: Record<string, any> = {}
): MockNode {
    return {
        identity: { toString: () => id },
        labels,
        properties: {
            tenant_id: 'test-tenant',
            name: `Node ${id}`,
            ...properties,
        },
    };
}

/**
 * Create a mock Neo4j relationship
 */
export function createMockRelationship(
    id: string,
    type: string,
    startId: string,
    endId: string,
    properties: Record<string, any> = {}
): MockRelationship {
    return {
        identity: { toString: () => id },
        type,
        start: { toString: () => startId },
        end: { toString: () => endId },
        properties: {
            probability: 1.0,
            created_at: new Date().toISOString(),
            ...properties,
        },
    };
}

/**
 * Create a mock Neo4j record
 */
export function createMockRecord(data: Record<string, any>): MockRecord {
    return {
        get: (key: string) => data[key],
        toObject: () => data,
        keys: Object.keys(data),
    };
}

/**
 * Create a mock Neo4j session
 */
export function createMockSession(records: MockRecord[] = []) {
    return {
        run: vi.fn().mockResolvedValue({
            records,
            summary: {
                counters: {
                    nodesCreated: () => 0,
                    nodesDeleted: () => 0,
                    relationshipsCreated: () => 0,
                    relationshipsDeleted: () => 0,
                },
            },
        }),
        close: vi.fn().mockResolvedValue(undefined),
    };
}

/**
 * Create a mock Neo4j driver
 */
export function createMockDriver(defaultRecords: MockRecord[] = []) {
    return {
        session: vi.fn().mockReturnValue(createMockSession(defaultRecords)),
        verifyConnectivity: vi.fn().mockResolvedValue(undefined),
        close: vi.fn().mockResolvedValue(undefined),
    };
}

/**
 * Sample graph data for testing
 */
export const sampleGraphData = {
    /**
     * Create sample nodes for a tenant
     */
    createNodes: (tenantId: string, count: number = 5): MockNode[] => {
        const labels = ['Person', 'Team', 'Service', 'AIApplication', 'Customer'];
        return Array.from({ length: count }, (_, i) =>
            createMockNode(`node-${i}`, [labels[i % labels.length]], {
                tenant_id: tenantId,
                name: `${labels[i % labels.length]} ${i}`,
                created_at: new Date().toISOString(),
            })
        );
    },

    /**
     * Create sample relationships
     */
    createRelationships: (nodeIds: string[]): MockRelationship[] => {
        const types = ['MEMBER_OF', 'USES', 'OWNS', 'UTILIZES'];
        const relationships: MockRelationship[] = [];

        for (let i = 0; i < nodeIds.length - 1; i++) {
            relationships.push(
                createMockRelationship(
                    `rel-${i}`,
                    types[i % types.length],
                    nodeIds[i],
                    nodeIds[i + 1]
                )
            );
        }

        return relationships;
    },

    /**
     * Create a complete graph with nodes and relationships
     */
    createGraph: (tenantId: string = 'test-tenant') => {
        const nodes = sampleGraphData.createNodes(tenantId, 5);
        const nodeIds = nodes.map(n => n.identity.toString());
        const relationships = sampleGraphData.createRelationships(nodeIds);

        return { nodes, relationships };
    },
};

/**
 * Mock the neo4j-driver module
 * 
 * Usage:
 *   vi.mock('neo4j-driver', () => mockNeo4jModule());
 */
export function mockNeo4jModule(defaultRecords: MockRecord[] = []) {
    const mockDriver = createMockDriver(defaultRecords);

    return {
        default: {
            driver: vi.fn().mockReturnValue(mockDriver),
            auth: {
                basic: vi.fn().mockReturnValue({ principal: 'neo4j', credentials: 'test' }),
            },
            int: (value: number) => ({ toInt: () => value }),
        },
        driver: vi.fn().mockReturnValue(mockDriver),
        auth: {
            basic: vi.fn().mockReturnValue({ principal: 'neo4j', credentials: 'test' }),
        },
        int: (value: number) => ({ toInt: () => value }),
    };
}
