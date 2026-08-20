# Graph Report - houserenting-webapp-dadu  (2026-08-20)

## Corpus Check
- 101 files · ~137,986 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 889 nodes · 1147 edges · 67 communities (60 shown, 7 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 30 edges (avg confidence: 0.66)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `e6e9ad8f`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- api.js
- invoiceController.js
- authController.js
- dependencies
- tenantController.js
- devDependencies
- dependencies
- tauri.conf.json
- adminCredentialRotation.test.js
- 1. Architecture Strengths
- Components
- Nhóm P3 — Cải tiến cấu trúc
- seed.js
- dashboardRoutes.js
- index.js
- backup-to-gdrive.js
- auth.js
- default.json
- prepare-admin-rotation.sh
- start-local.sh
- vercel.json
- Design Document
- Requirements
- 🌿 House Renting App (Botanic Floria Premium)
- Priority 3 — Structural Improvements
- Tenant Contact Flexibility & Zalo Notification Design
- House Renting App Project Agent (Governance & Governance System)
- Components and Interfaces
- Changelog
- Google Drive Backup Authentication Regression Design
- Future Improvements (Kế Hoạch Nâng Cấp Hệ Thống)
- Design Document — Architecture Refactoring
- Correctness Properties
- File Map
- Deployment Steps
- File Map
- Admin Credential Rotation Design
- Testing Strategy
- [1.3.1] - 2026-05-30
- Global Constraints
- Global Constraints
- Error Handling
- Implementation Plan: Architecture Refactoring
- [1.2.0] - 2026-05-29
- [1.4.0] - 2026-05-31
- [1.4.1] - 2026-05-31
- [1.4.2] - 2026-05-31
- [1.4.3] - 2026-05-31
- [1.4.4] - 2026-05-31
- [1.4.7] - 2026-07-09
- [1.5.2] - 2026-07-27
- [1.5.3] - 2026-07-27
- Data Models
- [1.1.0] - 2026-05-29
- [1.5.0] - 2026-07-10
- rules/graphify.md
- workflows/graphify.md
- task.md

## God Nodes (most connected - your core abstractions)
1. `API` - 38 edges
2. `Changelog` - 17 edges
3. `formatCurrency()` - 16 edges
4. `Components and Interfaces` - 13 edges
5. `formatDate()` - 12 edges
6. `Tenant Contact Flexibility & Zalo Notification Design` - 12 edges
7. `1. Architecture Strengths` - 12 edges
8. `scripts` - 10 edges
9. `InvoiceDetailPage()` - 10 edges
10. `Correctness Properties` - 10 edges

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

## Communities (67 total, 7 thin omitted)

### Community 0 - "api.js"
Cohesion: 0.07
Nodes (67): App(), RequireAuth(), SkeletonCard(), SkeletonDashboard(), SkeletonDetail(), SkeletonTable(), WakeUpBanner(), AppLayout() (+59 more)

### Community 1 - "invoiceController.js"
Cohesion: 0.05
Nodes (54): bulkCreateInvoices(), { calculateTotal, calculateCarryoverBalance }, createInvoice(), deleteInvoice(), fs, getInvoice(), getInvoiceQrCodeUrl(), getInvoices() (+46 more)

### Community 2 - "authController.js"
Cohesion: 0.05
Nodes (43): { PrismaClient }, bcrypt, genAccessToken(), genRefreshToken(), getMe(), jwt, login(), logout() (+35 more)

### Community 3 - "dependencies"
Cohesion: 0.05
Nodes (37): axios, class-variance-authority, clsx, dependencies, axios, class-variance-authority, clsx, @hookform/resolvers (+29 more)

### Community 4 - "tenantController.js"
Cohesion: 0.11
Nodes (26): { buildTenantContactPayload }, createTenant(), deleteFile(), deleteTenant(), getTenant(), getTenantContactPayloadOrThrow(), getTenants(), moveOutTenant() (+18 more)

### Community 5 - "devDependencies"
Cohesion: 0.05
Nodes (41): autoprefixer, eslint, @eslint/js, eslint-plugin-react-hooks, eslint-plugin-react-refresh, devDependencies, autoprefixer, eslint (+33 more)

### Community 6 - "dependencies"
Cohesion: 0.05
Nodes (43): dependencies, bcryptjs, cloudinary, cors, dotenv, express, express-rate-limit, jsonwebtoken (+35 more)

### Community 7 - "tauri.conf.json"
Cohesion: 0.08
Nodes (24): debugApplicationIdSuffix, app, security, windows, build, beforeBuildCommand, beforeDevCommand, devUrl (+16 more)

### Community 8 - "adminCredentialRotation.test.js"
Cohesion: 0.14
Nodes (18): fs, os, parseCredentialPayload(), path, prepareRotationArtifact(), assert, bcrypt, fs (+10 more)

### Community 9 - "1. Architecture Strengths"
Cohesion: 0.05
Nodes (39): 1.10 Two-Tier QR Strategy, 1.11 WakeUpBanner for Cold Start UX, 1.1 Clean Separation of Concerns, 1.2 Consistent API Contract, 1.3 Solid Authentication Architecture, 1.4 Ownership Isolation at the Data Layer, 1.5 Transactional Cascade Deletion, 1.6 Pro-Rata Billing Logic is Isolated and Tested (+31 more)

### Community 10 - "Components"
Cohesion: 0.06
Nodes (31): Brand & Accent, Buttons, Collapsing Strategy, Colors, Components, Date Picker, Elevation, Font Family (+23 more)

### Community 11 - "Nhóm P3 — Cải tiến cấu trúc"
Cohesion: 0.06
Nodes (31): Acceptance Criteria, Acceptance Criteria, Acceptance Criteria, Acceptance Criteria, Acceptance Criteria, Acceptance Criteria, Acceptance Criteria, Acceptance Criteria (+23 more)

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

### Community 29 - "Design Document"
Cohesion: 0.07
Nodes (26): 1. App Shell Layout (`AppLayout.jsx`), 1. Hệ thống Sao lưu Cơ sở dữ liệu (Auto Backup Workflow), 1. Phản hồi lỗi chuẩn hóa từ Backend, 1. Tầng ưu tiên: Ảnh QR tĩnh (Static QR Asset), 1. Ánh xạ các tiêu chí Heuristics (Heuristic Mapping), 2. Bộ truyền thông nhắc nợ Hóa đơn (Smart Notifications), 2. Chiến lược Xác thực và Đánh giá (Validation Process), 2. Cơ chế phục hồi tự động ở Frontend (+18 more)

### Community 30 - "Requirements"
Cohesion: 0.11
Nodes (17): Introduction, Requirement 1: Quản lý Phòng trọ (Room Management), Requirement 2: Quản lý Khách thuê và Tài liệu (Tenant & Document Management), Requirement 3: Quản lý Hóa đơn & Thuật toán Tính tiền tự động (Invoices & Rent Calculation), Requirement 4: Bảng điều khiển Thống kê trực quan (Dashboard & Analytics), Requirement 5: Cấu hình Nhà trọ và Thanh toán (Landlord Settings), Requirement 6: Xác thực, Bảo mật và Kiên cố hệ thống (Auth, Security & System Resilience), Requirement 7: Sao lưu Tự động & Nhắc nhở Đóng tiền (Auto Backup & Smart Notifications) (+9 more)

### Community 31 - "🌿 House Renting App (Botanic Floria Premium)"
Cohesion: 0.11
Nodes (17): 1. Khởi chạy nhanh 1 click (Dành cho Windows), 2. Khởi chạy thủ công từng phần, Backend (`backend/.env`), Backend & Database, 🗺️ Bản đồ tài nguyên & Liên kết tài liệu, 💻 Bắt đầu nhanh dưới môi trường Local, 🚀 Các tính năng vượt trội (Core Features), ⚙️ Cấu hình biến môi trường (.env) (+9 more)

### Community 32 - "Priority 3 — Structural Improvements"
Cohesion: 0.12
Nodes (16): 5. Refactoring Recommendations, Priority 1 — Fix Immediately (Correctness Issues), Priority 2 — High Value, Low Risk, Priority 3 — Structural Improvements, R10: Remove Public Login Credentials, R11: Fix `WakeUpBanner` Error Handling, R12: Remove Dead Code `ROOM_STATUS_COLORS`, R1: Fix Cloudinary Orphaned Files on Deletion (+8 more)

### Community 33 - "Tenant Contact Flexibility & Zalo Notification Design"
Cohesion: 0.12
Nodes (15): Context, Data Model Changes, Error Handling, Goals, Implementation Notes, Invoice Notification Modal, Non-Goals, Recommended Approach (+7 more)

### Community 34 - "House Renting App Project Agent (Governance & Governance System)"
Cohesion: 0.14
Nodes (13): 1. Project Summary (Tá»•ng quan dá»± Ã¡n), 1. Project Summary (Tá»•ng quan dá»± Ã¡n), 2. Current Scope & Deliverables (Pháº¡m vi & SÆ¡ Ä‘á»“ tÃ i liá»‡u), 2. Current Scope & Deliverables (Pháº¡m vi & SÆ¡ Ä‘á»“ tÃ i liá»‡u), 3. Quy táº¯c lÃ m viá»‡c cá»‘t lÃµi (Governance & System Rules), 3. Quy táº¯c lÃ m viá»‡c cá»‘t lÃµi (Governance & System Rules), 4. Hard Project Rules (Quy táº¯c thÃ©p báº¯t buá»™c), 4. Hard Project Rules (Quy táº¯c thÃ©p báº¯t buá»™c) (+5 more)

### Community 35 - "Components and Interfaces"
Cohesion: 0.15
Nodes (13): Components and Interfaces, R10 — Remove Public Login Credentials, R11 — Fix WakeUpBanner, R12 — Remove Dead Code, R1 — Cloudinary publicId Storage & Cleanup, R2 — Atomic bulkCreateInvoices, R3 — Remove Runtime DDL, R4 — Eliminate N+1 in Dashboard Charts (+5 more)

### Community 36 - "Changelog"
Cohesion: 0.18
Nodes (10): [1.0.0] - 2026-04-22, [1.4.5] - 2026-05-31, [1.5.1] - 2026-07-18, [1.6.0] - 2026-07-31, Added, Added, Added, Changed (+2 more)

### Community 37 - "Google Drive Backup Authentication Regression Design"
Cohesion: 0.18
Nodes (10): 1. Prefer OAuth2 when all OAuth2 secrets exist, 2. Add an explicit `GOOGLE_DRIVE_AUTH_MODE`, 3. Attempt Service Account upload, then retry with OAuth2, Acceptance Criteria, Considered Approaches, Google Drive Backup Authentication Regression Design, Problem, Scope (+2 more)

### Community 38 - "Future Improvements (Kế Hoạch Nâng Cấp Hệ Thống)"
Cohesion: 0.18
Nodes (10): Completed Phases (Đã Hoàn Thành), Future Improvements (Kế Hoạch Nâng Cấp Hệ Thống), Implementation & Improvement Plan, Task 11: Đánh giá & Khắc phục Vi phạm Heuristic UI/UX (Heuristic Polish), Task 12: Kiểm duyệt & Tối ưu hóa giao diện đa thiết bị (Responsive Polish), Task 13: Xây dựng Kịch bản Kiểm thử tự động (UI Automation Testing), Task 14: Cải tiến PDF & Trình biên soạn Hóa đơn phía Client (Client-Side PDF generation), Task 15: Sao lưu tự động & Nhắc nhở đóng tiền thông minh (Auto Backup & Notifications) (+2 more)

### Community 39 - "Design Document — Architecture Refactoring"
Cohesion: 0.20
Nodes (9): Architecture, Dependency Explanation, Dependency Graph, Design Document — Architecture Refactoring, High-Level Diagram — Trước và Sau, Nguyên tắc thiết kế, Overview, Phạm vi thay đổi (+1 more)

### Community 40 - "Correctness Properties"
Cohesion: 0.20
Nodes (10): Correctness Properties, Property 1: Atomicity Invariant for Bulk Invoice Creation, Property 2: Revenue Chart Model Equivalence, Property 3: Occupancy Chart Model Equivalence, Property 4: Validation Middleware Rejects All Invalid Inputs, Property 5: Validation Middleware Passes All Valid Inputs, Property 6: JWT User Data Round-Trip, Property 7: calculateTotal Non-Negative Invariant (+2 more)

### Community 41 - "File Map"
Cohesion: 0.22
Nodes (8): Execution Handoff, File Map, Self-Review, Task 1: Backend Tenant Contact Contract, Task 2: Tenant Form, List, and Detail UI, Task 3: Invoice Notification Modal Fallback Logic, Task 4: Governance Sync and Final Verification, Tenant Contact Flexibility & Zalo Notification Implementation Plan

### Community 42 - "Deployment Steps"
Cohesion: 0.25
Nodes (7): 1. Chuẩn bị trước khi deploy, 2. Thiết lập backend trên Render, 3. Thiết lập frontend trên Vercel, 4. Kiểm tra sau deploy, 5. Cập nhật sau deploy, 6. Ghi chú quan trọng, Deployment Steps

### Community 43 - "File Map"
Cohesion: 0.29
Nodes (6): File Map, Global Constraints, Google Drive Backup Authentication Fix Implementation Plan, Task 1: Authentication Selection Policy, Task 2: Backup Script Integration, Task 3: Governance and Final Verification

### Community 44 - "Admin Credential Rotation Design"
Cohesion: 0.29
Nodes (6): Admin Credential Rotation Design, Confirmed Context, Design, Failure Handling, Goal, Testing

### Community 45 - "Testing Strategy"
Cohesion: 0.29
Nodes (7): Dual Testing Approach, Example Property Test (Property 7):, Property-Based Testing Configuration, Property Test Implementation Plan, Test Framework, Test Matrix, Testing Strategy

### Community 46 - "[1.3.1] - 2026-05-30"
Cohesion: 0.33
Nodes (6): [1.3.1] - 2026-05-30, Added, Added, Changed, Changed, Verified

### Community 47 - "Global Constraints"
Cohesion: 0.33
Nodes (5): Admin Credential Rotation Implementation Plan, Global Constraints, Task 1: Validate and prepare rotation artifacts, Task 2: Prepare and apply the production rotation, Task 3: Governance and full verification

### Community 48 - "Global Constraints"
Cohesion: 0.33
Nodes (5): Global Constraints, Remove Public Login Credentials Implementation Plan, Task 1: Protect the login page, Task 2: Externalize test and seed credentials, Task 3: Sanitize current documentation and verify artifacts

### Community 49 - "Error Handling"
Cohesion: 0.33
Nodes (6): Error Handling, R1 — Cloudinary Delete Failures, R2 — Transaction Failures, R5 — Validation Errors, R6 — JWT Token Issues, R9 — Pagination Edge Cases

### Community 50 - "Implementation Plan: Architecture Refactoring"
Cohesion: 0.33
Nodes (5): Implementation Plan: Architecture Refactoring, Notes, Overview, Task Dependency Graph, Tasks

### Community 51 - "[1.2.0] - 2026-05-29"
Cohesion: 0.50
Nodes (4): [1.2.0] - 2026-05-29, Added, Added (Backend), Changed

### Community 52 - "[1.4.0] - 2026-05-31"
Cohesion: 0.50
Nodes (4): [1.4.0] - 2026-05-31, Added, Changed, Verified

### Community 53 - "[1.4.1] - 2026-05-31"
Cohesion: 0.50
Nodes (4): [1.4.1] - 2026-05-31, Added, Fixed, Verified

### Community 54 - "[1.4.2] - 2026-05-31"
Cohesion: 0.50
Nodes (4): [1.4.2] - 2026-05-31, Added, Fixed, Verified

### Community 55 - "[1.4.3] - 2026-05-31"
Cohesion: 0.50
Nodes (4): [1.4.3] - 2026-05-31, Added, Fixed, Verified

### Community 56 - "[1.4.4] - 2026-05-31"
Cohesion: 0.50
Nodes (4): [1.4.4] - 2026-05-31, Added, Fixed, Verified

### Community 57 - "[1.4.7] - 2026-07-09"
Cohesion: 0.50
Nodes (4): [1.4.7] - 2026-07-09, Added, Changed, Notes

### Community 58 - "[1.5.2] - 2026-07-27"
Cohesion: 0.50
Nodes (4): [1.5.2] - 2026-07-27, Added, Fixed, Verified

### Community 59 - "[1.5.3] - 2026-07-27"
Cohesion: 0.50
Nodes (4): [1.5.3] - 2026-07-27, Added, Security, Verified

### Community 60 - "Data Models"
Cohesion: 0.50
Nodes (4): API Contract Changes, Data Models, Migration Strategy, Prisma Schema Diff (R1)

### Community 61 - "[1.1.0] - 2026-05-29"
Cohesion: 0.67
Nodes (3): [1.1.0] - 2026-05-29, Added, Fixed

### Community 62 - "[1.5.0] - 2026-07-10"
Cohesion: 0.67
Nodes (3): [1.5.0] - 2026-07-10, Added, Changed

## Knowledge Gaps
- **489 isolated node(s):** `name`, `version`, `description`, `main`, `start` (+484 more)
  These have ≤1 connection - possible missing edges or undocumented components.
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `dependencies` connect `dependencies` to `devDependencies`?**
  _High betweenness centrality (0.005) - this node is a cross-community bridge._
- **Why does `Changelog` connect `Changelog` to `[1.3.1] - 2026-05-30`, `[1.2.0] - 2026-05-29`, `[1.4.0] - 2026-05-31`, `[1.4.1] - 2026-05-31`, `[1.4.2] - 2026-05-31`, `[1.4.3] - 2026-05-31`, `[1.4.4] - 2026-05-31`, `[1.4.7] - 2026-07-09`, `[1.5.2] - 2026-07-27`, `[1.5.3] - 2026-07-27`, `[1.1.0] - 2026-05-29`, `[1.5.0] - 2026-07-10`?**
  _High betweenness centrality (0.004) - this node is a cross-community bridge._
- **What connects `name`, `version`, `description` to the rest of the system?**
  _489 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `api.js` be split into smaller, more focused modules?**
  _Cohesion score 0.07150153217568948 - nodes in this community are weakly interconnected._
- **Should `invoiceController.js` be split into smaller, more focused modules?**
  _Cohesion score 0.05027322404371585 - nodes in this community are weakly interconnected._
- **Should `authController.js` be split into smaller, more focused modules?**
  _Cohesion score 0.05185185185185185 - nodes in this community are weakly interconnected._
- **Should `dependencies` be split into smaller, more focused modules?**
  _Cohesion score 0.05405405405405406 - nodes in this community are weakly interconnected._