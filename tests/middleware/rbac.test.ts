/**
 * RBAC Middleware Tests
 * 
 * Tests for role-based access control middleware including:
 * - Permission checking
 * - Role-based route protection
 * - Admin and super admin access
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Request, Response, NextFunction } from 'express';
import {
    Permission,
    rolePermissions,
    hasPermission,
    requireRole,
    requirePermission,
    requireAdmin,
    requireAuthenticated,
} from '../../../src/middleware/rbac';

describe('RBAC Middleware', () => {
    let mockRequest: Partial<Request>;
    let mockResponse: Partial<Response>;
    let mockNext: NextFunction;
    let responseJson: any;
    let responseStatus: number;

    beforeEach(() => {
        responseJson = null;
        responseStatus = 200;

        mockRequest = {
            user: undefined,
            userRole: undefined,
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

    describe('Permission Enum', () => {
        it('should define all expected permissions', () => {
            expect(Permission.READ_NODES).toBe('read:nodes');
            expect(Permission.WRITE_NODES).toBe('write:nodes');
            expect(Permission.DELETE_NODES).toBe('delete:nodes');
            expect(Permission.READ_GRAPH).toBe('read:graph');
            expect(Permission.WRITE_GRAPH).toBe('write:graph');
            expect(Permission.CREATE_EDGES).toBe('create:edges');
            expect(Permission.DELETE_EDGES).toBe('delete:edges');
            expect(Permission.READ_COSTS).toBe('read:costs');
            expect(Permission.READ_ANALYTICS).toBe('read:analytics');
            expect(Permission.MANAGE_USERS).toBe('manage:users');
            expect(Permission.ADMIN_ALL).toBe('admin:all');
        });
    });

    describe('Role Permissions Mapping', () => {
        it('should define viewer role with limited read permissions', () => {
            const viewerPerms = rolePermissions.viewer;

            expect(viewerPerms).toContain(Permission.READ_NODES);
            expect(viewerPerms).toContain(Permission.READ_GRAPH);
            expect(viewerPerms).toContain(Permission.READ_COSTS);
            expect(viewerPerms).toContain(Permission.READ_ANALYTICS);

            // Should NOT have write permissions
            expect(viewerPerms).not.toContain(Permission.WRITE_NODES);
            expect(viewerPerms).not.toContain(Permission.DELETE_NODES);
            expect(viewerPerms).not.toContain(Permission.MANAGE_USERS);
        });

        it('should define member role with read and limited write permissions', () => {
            const memberPerms = rolePermissions.member;

            expect(memberPerms).toContain(Permission.READ_NODES);
            expect(memberPerms).toContain(Permission.WRITE_NODES);
            expect(memberPerms).toContain(Permission.CREATE_EDGES);

            // Should NOT have delete or admin permissions
            expect(memberPerms).not.toContain(Permission.DELETE_NODES);
            expect(memberPerms).not.toContain(Permission.MANAGE_USERS);
        });

        it('should define editor role with full write but not admin permissions', () => {
            const editorPerms = rolePermissions.editor;

            expect(editorPerms).toContain(Permission.READ_NODES);
            expect(editorPerms).toContain(Permission.WRITE_NODES);
            expect(editorPerms).toContain(Permission.DELETE_NODES);
            expect(editorPerms).toContain(Permission.WRITE_GRAPH);
            expect(editorPerms).toContain(Permission.CREATE_EDGES);
            expect(editorPerms).toContain(Permission.DELETE_EDGES);

            // Should NOT have admin permissions
            expect(editorPerms).not.toContain(Permission.MANAGE_USERS);
            expect(editorPerms).not.toContain(Permission.ADMIN_ALL);
        });

        it('should define admin role with ALL permissions', () => {
            const adminPerms = rolePermissions.admin;

            // Admin should have every permission
            Object.values(Permission).forEach(perm => {
                expect(adminPerms).toContain(perm);
            });
        });
    });

    describe('hasPermission()', () => {
        it('should return true when role has the permission', () => {
            expect(hasPermission('viewer', Permission.READ_NODES)).toBe(true);
            expect(hasPermission('member', Permission.WRITE_NODES)).toBe(true);
            expect(hasPermission('admin', Permission.MANAGE_USERS)).toBe(true);
        });

        it('should return false when role lacks the permission', () => {
            expect(hasPermission('viewer', Permission.WRITE_NODES)).toBe(false);
            expect(hasPermission('viewer', Permission.DELETE_NODES)).toBe(false);
            expect(hasPermission('member', Permission.DELETE_NODES)).toBe(false);
        });

        it('should return false for unknown roles', () => {
            expect(hasPermission('unknown_role', Permission.READ_NODES)).toBe(false);
            expect(hasPermission('', Permission.READ_NODES)).toBe(false);
        });

        it('should grant all permissions to admin via ADMIN_ALL', () => {
            expect(hasPermission('admin', Permission.ADMIN_ALL)).toBe(true);
            expect(hasPermission('admin', Permission.MANAGE_USERS)).toBe(true);
        });
    });

    describe('requireRole() middleware', () => {
        it('should call next() when user has allowed role', () => {
            mockRequest.user = { role: 'admin' } as any;

            const middleware = requireRole(['admin', 'member']);
            middleware(mockRequest as Request, mockResponse as Response, mockNext);

            expect(mockNext).toHaveBeenCalled();
            expect(mockResponse.status).not.toHaveBeenCalled();
        });

        it('should accept userRole from request if user.role not present', () => {
            mockRequest.userRole = 'editor';

            const middleware = requireRole(['editor']);
            middleware(mockRequest as Request, mockResponse as Response, mockNext);

            expect(mockNext).toHaveBeenCalled();
        });

        it('should return 401 when no role is present', () => {
            mockRequest.user = undefined;
            mockRequest.userRole = undefined;

            const middleware = requireRole(['admin']);
            middleware(mockRequest as Request, mockResponse as Response, mockNext);

            expect(responseStatus).toBe(401);
            expect(responseJson).toEqual({ error: 'Authentication required' });
            expect(mockNext).not.toHaveBeenCalled();
        });

        it('should return 403 when role is not in allowed list', () => {
            mockRequest.user = { role: 'viewer' } as any;

            const middleware = requireRole(['admin', 'editor']);
            middleware(mockRequest as Request, mockResponse as Response, mockNext);

            expect(responseStatus).toBe(403);
            expect(responseJson).toMatchObject({
                error: 'Insufficient permissions',
                required_role: ['admin', 'editor'],
                your_role: 'viewer',
            });
            expect(mockNext).not.toHaveBeenCalled();
        });
    });

    describe('requirePermission() middleware', () => {
        it('should call next() when user has required permission', () => {
            mockRequest.user = { role: 'member' } as any;

            const middleware = requirePermission(Permission.READ_NODES);
            middleware(mockRequest as Request, mockResponse as Response, mockNext);

            expect(mockNext).toHaveBeenCalled();
        });

        it('should return 401 when no role is present', () => {
            mockRequest.user = undefined;

            const middleware = requirePermission(Permission.READ_NODES);
            middleware(mockRequest as Request, mockResponse as Response, mockNext);

            expect(responseStatus).toBe(401);
            expect(responseJson).toEqual({ error: 'Authentication required' });
        });

        it('should return 403 when user lacks required permission', () => {
            mockRequest.user = { role: 'viewer' } as any;

            const middleware = requirePermission(Permission.WRITE_NODES);
            middleware(mockRequest as Request, mockResponse as Response, mockNext);

            expect(responseStatus).toBe(403);
            expect(responseJson).toMatchObject({
                error: 'Insufficient permissions',
                required: Permission.WRITE_NODES,
                your_role: 'viewer',
            });
        });

        it('should allow admin to access any permission', () => {
            mockRequest.user = { role: 'admin' } as any;

            const middleware = requirePermission(Permission.MANAGE_USERS);
            middleware(mockRequest as Request, mockResponse as Response, mockNext);

            expect(mockNext).toHaveBeenCalled();
        });
    });

    describe('requireAdmin middleware', () => {
        it('should allow admin role', () => {
            mockRequest.user = { role: 'admin' } as any;

            requireAdmin(mockRequest as Request, mockResponse as Response, mockNext);

            expect(mockNext).toHaveBeenCalled();
        });

        it('should reject non-admin roles', () => {
            mockRequest.user = { role: 'member' } as any;

            requireAdmin(mockRequest as Request, mockResponse as Response, mockNext);

            expect(responseStatus).toBe(403);
            expect(mockNext).not.toHaveBeenCalled();
        });
    });

    describe('requireAuthenticated middleware', () => {
        it('should allow any authenticated role', () => {
            const roles = ['admin', 'member', 'editor', 'viewer'];

            roles.forEach(role => {
                mockRequest.user = { role } as any;
                mockNext = vi.fn();

                requireAuthenticated(mockRequest as Request, mockResponse as Response, mockNext);

                expect(mockNext).toHaveBeenCalled();
            });
        });

        it('should reject unauthenticated requests', () => {
            mockRequest.user = undefined;

            requireAuthenticated(mockRequest as Request, mockResponse as Response, mockNext);

            expect(responseStatus).toBe(401);
        });
    });
});
