# Graph Report - .  (2026-07-31)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 483 nodes · 758 edges · 29 communities (25 shown, 4 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 29 edges (avg confidence: 0.67)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `ae145aba`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- api.js
- invoiceController.js
- db.js
- dependencies
- tenantController.js
- devDependencies
- dependencies
- tauri.conf.json
- adminCredentialRotation.test.js
- backend/package.json
- authController.js
- scripts
- seed.js
- dashboardRoutes.js
- index.js
- backup-to-gdrive.js
- auth.js
- default.json
- prepare-admin-rotation.sh
- start-local.sh
- vercel.json

## God Nodes (most connected - your core abstractions)
1. `API` - 38 edges
2. `formatCurrency()` - 15 edges
3. `formatDate()` - 12 edges
4. `scripts` - 10 edges
5. `InvoiceDetailPage()` - 10 edges
6. `DashboardPage()` - 9 edges
7. `TenantDetailPage()` - 9 edges
8. `getInvoicePdf()` - 8 edges
9. `login()` - 8 edges
10. `TenantsPage()` - 8 edges

## Surprising Connections (you probably didn't know these)
- `RequireAuth()` --calls--> `useAuthStore`  [EXTRACTED]
  frontend/src/App.jsx → frontend/src/store/authStore.js
- `DashboardPage()` --indirect_call--> `getDashboardSummaryApi()`  [INFERRED]
  frontend/src/pages/DashboardPage.jsx → frontend/src/services/api.js
- `DashboardPage()` --indirect_call--> `getExpiringTenantsApi()`  [INFERRED]
  frontend/src/pages/DashboardPage.jsx → frontend/src/services/api.js
- `DashboardPage()` --indirect_call--> `getOccupancyChartApi()`  [INFERRED]
  frontend/src/pages/DashboardPage.jsx → frontend/src/services/api.js
- `DashboardPage()` --indirect_call--> `getRevenueChartApi()`  [INFERRED]
  frontend/src/pages/DashboardPage.jsx → frontend/src/services/api.js

## Import Cycles
- None detected.

## Communities (29 total, 4 thin omitted)

### Community 0 - "api.js"
Cohesion: 0.07
Nodes (67): App(), RequireAuth(), SkeletonCard(), SkeletonDashboard(), SkeletonDetail(), SkeletonTable(), WakeUpBanner(), AppLayout() (+59 more)

### Community 1 - "invoiceController.js"
Cohesion: 0.05
Nodes (50): bulkCreateInvoices(), { calculateTotal }, createInvoice(), deleteInvoice(), fs, getInvoice(), getInvoiceQrCodeUrl(), getInvoices() (+42 more)

### Community 2 - "db.js"
Cohesion: 0.07
Nodes (29): { PrismaClient }, exportInvoicesCsv(), prisma, createRoom(), deleteRoom(), getRoom(), getRooms(), prisma (+21 more)

### Community 3 - "dependencies"
Cohesion: 0.05
Nodes (37): axios, class-variance-authority, clsx, dependencies, axios, class-variance-authority, clsx, @hookform/resolvers (+29 more)

### Community 4 - "tenantController.js"
Cohesion: 0.11
Nodes (26): { buildTenantContactPayload }, createTenant(), deleteFile(), deleteTenant(), getTenant(), getTenantContactPayloadOrThrow(), getTenants(), moveOutTenant() (+18 more)

### Community 5 - "devDependencies"
Cohesion: 0.07
Nodes (27): autoprefixer, eslint, @eslint/js, eslint-plugin-react-hooks, eslint-plugin-react-refresh, devDependencies, autoprefixer, eslint (+19 more)

### Community 6 - "dependencies"
Cohesion: 0.07
Nodes (27): dependencies, bcryptjs, cloudinary, cors, dotenv, express, express-rate-limit, jsonwebtoken (+19 more)

### Community 7 - "tauri.conf.json"
Cohesion: 0.08
Nodes (23): debugApplicationIdSuffix, app, security, windows, build, beforeBuildCommand, beforeDevCommand, devUrl (+15 more)

### Community 8 - "adminCredentialRotation.test.js"
Cohesion: 0.14
Nodes (18): fs, os, parseCredentialPayload(), path, prepareRotationArtifact(), assert, bcrypt, fs (+10 more)

### Community 9 - "backend/package.json"
Cohesion: 0.12
Nodes (16): description, devDependencies, nodemon, prisma, main, name, prisma, seed (+8 more)

### Community 10 - "authController.js"
Cohesion: 0.21
Nodes (14): bcrypt, genAccessToken(), genRefreshToken(), getMe(), jwt, login(), logout(), prisma (+6 more)

### Community 11 - "scripts"
Cohesion: 0.13
Nodes (14): name, private, scripts, build, dev, lint, preview, tauri (+6 more)

### Community 12 - "seed.js"
Cohesion: 0.20
Nodes (11): bcrypt, getRequiredEnv(), getSeedAdminCredentials(), assert, { getSeedAdminCredentials }, test, ensureRoom(), { getSeedAdminCredentials } (+3 more)

### Community 13 - "dashboardRoutes.js"
Cohesion: 0.24
Nodes (10): getExpiring(), getOccupancyChart(), getRevenueChart(), getSummary(), getUnpaid(), prisma, express, { getSummary, getUnpaid, getExpiring, getRevenueChart, getOccupancyChart } (+2 more)

### Community 14 - "index.js"
Cohesion: 0.22
Nodes (9): allowedOrigins, app, cors, dotenv, { errorHandler, notFound }, express, rateLimit, errorHandler() (+1 more)

### Community 15 - "backup-to-gdrive.js"
Cohesion: 0.25
Nodes (8): selectAuthMethod(), assert, { selectAuthMethod }, test, { Client }, { google }, runBackup(), { selectAuthMethod }

### Community 17 - "default.json"
Cohesion: 0.25
Nodes (7): description, identifier, permissions, $schema, windows, core:default, main

## Knowledge Gaps
- **207 isolated node(s):** `name`, `version`, `description`, `main`, `start` (+202 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `dependencies` connect `dependencies` to `scripts`?**
  _High betweenness centrality (0.018) - this node is a cross-community bridge._
- **Why does `devDependencies` connect `devDependencies` to `scripts`?**
  _High betweenness centrality (0.014) - this node is a cross-community bridge._
- **Why does `dependencies` connect `dependencies` to `backend/package.json`?**
  _High betweenness centrality (0.007) - this node is a cross-community bridge._
- **What connects `name`, `version`, `description` to the rest of the system?**
  _207 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `api.js` be split into smaller, more focused modules?**
  _Cohesion score 0.0712461695607763 - nodes in this community are weakly interconnected._
- **Should `invoiceController.js` be split into smaller, more focused modules?**
  _Cohesion score 0.053246753246753244 - nodes in this community are weakly interconnected._
- **Should `db.js` be split into smaller, more focused modules?**
  _Cohesion score 0.06747638326585695 - nodes in this community are weakly interconnected._