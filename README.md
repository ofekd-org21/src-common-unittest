# src-common-unittest

[![TypeScript](https://img.shields.io/badge/typescript-5.3+-blue)](https://typescript.org)
[![Vitest](https://img.shields.io/badge/vitest-1.0+-green)](https://vitest.dev)
[![Coverage](https://img.shields.io/badge/coverage-80%25+-brightgreen)](./coverage)

Shared unit testing framework for the Mapsmith platform microservices.

> **Status**: ✅ 96 tests passing | Ready for CI integration

---

## Overview

This repository contains the centralized unit testing infrastructure for the Mapsmith platform, including:

- **Test Configuration** - Vitest setup with coverage thresholds
- **Mock Libraries** - Reusable mocks for PostgreSQL, Neo4j, JWT
- **Test Factories** - Data fixtures for consistent test data
- **Unit Tests** - Tests for middleware, services, and APIs
- **CI Workflow** - GitHub Actions for automated testing

---

## Repository Structure

```
src-common-unittest/
├── README.md                      # This file
├── package.json                   # Dependencies and scripts
├── vitest.config.ts               # Vitest configuration
├── tsconfig.json                  # TypeScript configuration
├── .gitignore                     # Git ignore patterns
│
├── mocks/                         # Reusable mock libraries
│   ├── index.ts                   # Mock exports
│   ├── mockDb.ts                  # PostgreSQL mock
│   ├── mockJwt.ts                 # JWT token mock
│   └── mockNeo4j.ts               # Neo4j driver mock
│
├── factories/                     # Test data factories
│   ├── index.ts                   # Factory exports
│   └── fixtures.ts                # User, request, response factories
│
├── setup/                         # Test setup files
│   └── testSetup.ts               # Global test configuration
│
├── tests/                         # Unit tests
│   ├── middleware/                # Middleware tests
│   │   ├── rbac.test.ts           # RBAC permission tests (21)
│   │   └── tenant-context.test.ts # Tenant isolation tests (16)
│   ├── utils/                     # Utility tests
│   │   └── aggregator.test.ts     # Aggregator service tests (27)
│   └── api/                       # API endpoint tests
│       ├── server.test.ts         # Cost API tests (17)
│       └── admin-routes.test.ts   # Admin API tests (15)
│
└── .github/
    └── workflows/
        └── test.yml               # CI workflow
```

---

## Installation

### As Standalone Repository

```bash
# Clone the repo
git clone https://github.com/your-org/src-common-unittest.git

# Install dependencies
npm install

# Run tests (requires main codebase at ../lovable-proxy)
npm test
```

### With Main Codebase

This test repo is designed to work alongside the main `lovable-proxy` codebase:

```
project-root/
├── lovable-proxy/           # Main API server
│   └── src/                 # Source code being tested
└── src-common-unittest/     # This repo
    └── tests/               # Unit tests
```

---

## Quick Start

```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Interactive watch mode
npm run test:watch

# Visual UI
npm run test:ui
```

### Running Specific Tests

```bash
# Run middleware tests only
npm test -- tests/middleware

# Run a specific test file
npm test -- tests/middleware/rbac.test.ts

# Run tests matching a pattern
npm test -- --grep "RBAC"
```

---

## Test Coverage

| Module | Tests | Coverage Target |
|--------|-------|-----------------|
| RBAC Middleware | 21 | 95% |
| Tenant Context | 16 | 95% |
| Aggregator Service | 27 | 90% |
| API Server | 17 | 85% |
| Admin Routes | 15 | 85% |
| **Total** | **96** | **80%+** |

---

## Using Mocks

### PostgreSQL Mock

```typescript
import { createMockPool, mockDbModule, sampleSpendLogs } from '../mocks';

// Mock the db module
vi.mock('@/db.js', () => mockDbModule([
    { app: 'chatbot', total_cost: 15.50 }
]));

// Use sample data
const logs = sampleSpendLogs.createBatch(10);
```

### JWT Mock

```typescript
import { generateValidJwt, roleTokens, tenantTokens } from '../mocks';

// Generate a valid JWT for testing
const token = generateValidJwt({ tenant_id: 'test-tenant', role: 'admin' });

// Use role-based tokens
const adminToken = roleTokens.admin();
const viewerToken = roleTokens.viewer();
```

### Neo4j Mock

```typescript
import { createMockDriver, sampleGraphData } from '../mocks';

// Create mock driver
const driver = createMockDriver();

// Generate sample graph data
const { nodes, relationships } = sampleGraphData.createGraph('test-tenant');
```

---

## Test Factories

```typescript
import { factories } from '../factories';

// Create test users
const user = factories.user.create({ role: 'member' });
const admin = factories.user.admin();

// Create authenticated request
const request = factories.request.authenticated({ tenant_id: 'acme-corp' });

// Create mock response
const response = factories.response.create();
```

---

## CI/CD Integration

The repository includes a GitHub Actions workflow that runs on:
- Push to `main` or `develop` branches
- Pull requests to `main` or `develop`

### Workflow Features

- ✅ TypeScript compilation check
- ✅ Unit test execution
- ✅ Coverage reporting to Codecov
- ✅ Node.js 20 support

---

## Related Repositories

| Repository | Purpose |
|------------|---------|
| `lovable-proxy` | Main API server and proxy |
| `src-common-keycloak` | Keycloak authentication |
| `src-common-neo4j` | Neo4j graph database |
| `src-common-postgres` | PostgreSQL configurations |
| `src-ingest-litellm-agg` | LiteLLM aggregator |
| `src-ui-analytics` | Analytics dashboard |

---

## License

MIT
