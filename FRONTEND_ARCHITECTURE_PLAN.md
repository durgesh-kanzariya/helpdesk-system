# HelpDesk Management System – Frontend Architecture Plan

> **Document Version:** 1.0.0  
> **Backend Inspection Date:** 2026-11-27  
> **Target Stack:** React 19 / TypeScript / Vite / Tailwind CSS / React Router 7 / TanStack Query  
> **Status:** Discovery & Planning Complete  

---

## Executive Summary

A comprehensive architectural inspection of the existing **HelpDesk Management System** ASP.NET Core Web API was conducted to establish a rock-solid foundation for React + TypeScript frontend development. 

This document details:
1. Complete **API Inventory** across all 5 controllers (22 distinct operations).
2. Complete **TypeScript Data Contracts** corresponding directly to backend C# models and DTOs.
3. In-depth analysis of **Authentication, JWT Lifecycle, and Authorization**.
4. Comprehensive **Business Workflows & State Transition Rules**.
5. Critical **Integration Readiness Analysis**, including potential bottlenecks and missing backend capabilities.
6. A modular, scalable **Frontend Architecture Proposal**, routing map, navigation hierarchy, component breakdown, and phased implementation sequence.

---

## 1. API Inventory

The backend exposes **22 REST endpoints** across 4 primary controllers and 1 sub-controller. All endpoints are prefixed with `/api`.

### 1.1 Authentication Controller (`/api/auth`)

| Method | Route | Purpose | Auth Required | Allowed Roles | Request Body | Response (Success) | Errors |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Register new self-service user (defaults to `Employee` role) | No | Public | `RegisterRequest`<br>`{ name, email, password }` | `201 Created`<br>`AuthUserResponse`<br>`{ id, name, email, role }` | `400 Bad Request`<br>`409 Conflict` (Duplicate email) |
| `POST` | `/api/auth/login` | Authenticate user and receive JWT bearer token | No | Public | `LoginRequest`<br>`{ email, password }` | `200 OK`<br>`LoginResponse`<br>`{ accessToken, expiresAtUtc, user: AuthUserResponse }` | `400 Bad Request`<br>`401 Unauthorized` (Invalid credentials or inactive account) |
| `GET` | `/api/auth/me` | Retrieve profile and claims of current authenticated session | Yes (Bearer) | Any (`Employee`, `Admin`) | *None* | `200 OK`<br>`AuthUserResponse`<br>`{ id, name, email, role }` | `401 Unauthorized` |

---

### 1.2 User Management Controller (`/api/users`)

*All `/api/users` endpoints require `Admin` role.*

| Method | Route | Purpose | Auth Required | Allowed Roles | Request Body / Query Params | Response (Success) | Errors |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/users` | List users with pagination and active ticket counts | Yes (Bearer) | `Admin` | Query: `?page=1&pageSize=25` (1–100) | `200 OK`<br>`PageResponse<AdminUserResponse>` | `400 Bad Request`<br>`401 Unauthorized`<br>`403 Forbidden` |
| `GET` | `/api/users/{id}` | Get user details by ID | Yes (Bearer) | `Admin` | Path: `{id: int}` | `200 OK`<br>`AdminUserResponse` | `401 Unauthorized`<br>`403 Forbidden`<br>`404 Not Found` |
| `PATCH` | `/api/users/{id}/role` | Update user role (`Employee` or `Admin`) | Yes (Bearer) | `Admin` | Path: `{id: int}`<br>Body: `UpdateUserRoleRequest`<br>`{ role: "Employee" \| "Admin" }` | `204 No Content` | `400 Bad Request`<br>`401 Unauthorized`<br>`403 Forbidden`<br>`404 Not Found`<br>`409 Conflict` (Demoting last Admin) |
| `PATCH` | `/api/users/{id}/active` | Toggle user active status (deactivate / reactivate) | Yes (Bearer) | `Admin` | Path: `{id: int}`<br>Body: `UpdateUserActiveRequest`<br>`{ isActive: boolean }` | `204 No Content` | `400 Bad Request`<br>`401 Unauthorized`<br>`403 Forbidden`<br>`404 Not Found`<br>`409 Conflict` (Deactivating last Admin) |

---

### 1.3 Category & Subcategory Catalog Controllers (`/api/categories`, `/api/subcategories`)

| Method | Route | Purpose | Auth Required | Allowed Roles | Request Body / Query Params | Response (Success) | Errors |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/categories` | List categories (Admins see all; Employees see active only) | Yes (Bearer) | Any (`Employee`, `Admin`) | *None* | `200 OK`<br>`CategoryResponse[]` | `401 Unauthorized` |
| `GET` | `/api/categories/{id}` | Get category by ID | Yes (Bearer) | Any (`Employee`, `Admin`) | Path: `{id: int}` | `200 OK`<br>`CategoryResponse` | `401 Unauthorized`<br>`404 Not Found` |
| `POST` | `/api/categories` | Create new category | Yes (Bearer) | `Admin` | Body: `CategoryWriteRequest`<br>`{ name }` | `201 Created`<br>`CategoryResponse` | `400 Bad Request`<br>`401 Unauthorized`<br>`403 Forbidden`<br>`409 Conflict` (Duplicate name) |
| `PUT` | `/api/categories/{id}` | Update category name | Yes (Bearer) | `Admin` | Path: `{id: int}`<br>Body: `CategoryWriteRequest`<br>`{ name }` | `200 OK`<br>`CategoryResponse` | `400 Bad Request`<br>`401 Unauthorized`<br>`403 Forbidden`<br>`404 Not Found`<br>`409 Conflict` |
| `PATCH` | `/api/categories/{id}/active` | Activate / deactivate category | Yes (Bearer) | `Admin` | Path: `{id: int}`<br>Body: `ActiveRequest`<br>`{ isActive: boolean }` | `204 No Content` | `401 Unauthorized`<br>`403 Forbidden`<br>`404 Not Found` |
| `GET` | `/api/categories/{categoryId}/subcategories` | List subcategories for a category | Yes (Bearer) | Any (`Employee`, `Admin`) | Path: `{categoryId: int}` | `200 OK`<br>`SubCategoryResponse[]` | `401 Unauthorized`<br>`404 Not Found` (Parent category not found) |
| `POST` | `/api/categories/{categoryId}/subcategories` | Create subcategory under category | Yes (Bearer) | `Admin` | Path: `{categoryId: int}`<br>Body: `SubCategoryWriteRequest`<br>`{ name, defaultPriority? }` | `201 Created`<br>`SubCategoryResponse` | `400 Bad Request`<br>`401 Unauthorized`<br>`403 Forbidden`<br>`404 Not Found`<br>`409 Conflict` |
| `PUT` | `/api/subcategories/{id}` | Update subcategory name & default priority | Yes (Bearer) | `Admin` | Path: `{id: int}`<br>Body: `SubCategoryWriteRequest`<br>`{ name, defaultPriority? }` | `200 OK`<br>`SubCategoryResponse` | `400 Bad Request`<br>`401 Unauthorized`<br>`403 Forbidden`<br>`404 Not Found`<br>`409 Conflict` |
| `PATCH` | `/api/subcategories/{id}/active` | Activate / deactivate subcategory | Yes (Bearer) | `Admin` | Path: `{id: int}`<br>Body: `ActiveRequest`<br>`{ isActive: boolean }` | `204 No Content` | `401 Unauthorized`<br>`403 Forbidden`<br>`404 Not Found` |
| `PATCH` | `/api/subcategories/{id}/default-priority` | Update default priority of subcategory | Yes (Bearer) | `Admin` | Path: `{id: int}`<br>Body: `DefaultPriorityRequest`<br>`{ defaultPriority }` | `204 No Content` | `400 Bad Request`<br>`401 Unauthorized`<br>`403 Forbidden`<br>`404 Not Found` |

---

### 1.4 Tickets Controller (`/api/tickets`)

| Method | Route | Purpose | Auth Required | Allowed Roles | Request Body / Query Params | Response (Success) | Errors |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/tickets` | Query paginated tickets with multi-filter (Admin sees all; Employee sees created or assigned) | Yes (Bearer) | Any (`Employee`, `Admin`) | Query: `?page=1&pageSize=25&status=...&priority=...&categoryId=...&subCategoryId=...&assigneeId=...&fromUtc=...&toUtc=...` | `200 OK`<br>`PageResponse<TicketResponse>` | `400 Bad Request`<br>`401 Unauthorized` |
| `GET` | `/api/tickets/my-requests` | List tickets submitted by current user | Yes (Bearer) | Any | Query: `?page=1&pageSize=25` | `200 OK`<br>`PageResponse<TicketResponse>` | `400 Bad Request`<br>`401 Unauthorized` |
| `GET` | `/api/tickets/assigned-to-me` | List tickets assigned to current user | Yes (Bearer) | Any | Query: `?page=1&pageSize=25` | `200 OK`<br>`PageResponse<TicketResponse>` | `400 Bad Request`<br>`401 Unauthorized` |
| `GET` | `/api/tickets/archived` | List soft-archived tickets | Yes (Bearer) | `Admin` | Query: `?page=1&pageSize=25` | `200 OK`<br>`PageResponse<TicketResponse>` | `400 Bad Request`<br>`401 Unauthorized`<br>`403 Forbidden` |
| `GET` | `/api/tickets/{id}` | Get ticket details by ID (Admin, creator, or assignee) | Yes (Bearer) | Any (Permission check) | Path: `{id: int}` | `200 OK`<br>`TicketResponse` | `401 Unauthorized`<br>`404 Not Found` |
| `POST` | `/api/tickets` | Create a new ticket (Status initialized to `New`, priority from subcategory default) | Yes (Bearer) | Any | Body: `TicketCreateRequest`<br>`{ title, description, categoryId, subCategoryId }` | `201 Created`<br>`TicketResponse` | `400 Bad Request` (Inactive catalog or invalid pairing)<br>`401 Unauthorized` |
| `PATCH` | `/api/tickets/{id}/details` | Update ticket title & description (Requester can only edit while `New`; Assignee/Admin can edit) | Yes (Bearer) | Creator / Assignee / Admin | Path: `{id: int}`<br>Body: `TicketDetailsRequest`<br>`{ title?, description? }` | `204 No Content` | `400 Bad Request`<br>`401 Unauthorized`<br>`404 Not Found`<br>`409 Conflict` (Requester editing non-New ticket or archived ticket) |
| `PATCH` | `/api/tickets/{id}/assignment` | Assign ticket to an active Employee or unassign (`null`) | Yes (Bearer) | `Admin` | Path: `{id: int}`<br>Body: `TicketAssignmentRequest`<br>`{ assignedUserId: number \| null }` | `204 No Content` | `400 Bad Request` (Assigning non-Employee or Admin self-assignment)<br>`401 Unauthorized`<br>`403 Forbidden`<br>`404 Not Found`<br>`409 Conflict` (Archived ticket) |
| `PATCH` | `/api/tickets/{id}/status` | Transition ticket status (`InProgress`, `Blocked`, `Resolved`, `Reopened`) | Yes (Bearer) | Assignee / Creator (reopen only) / Admin | Path: `{id: int}`<br>Body: `TicketStatusRequest`<br>`{ status, blockingReason?, blockingNote?, reason? }` | `204 No Content` | `400 Bad Request` (Missing reason or invalid status)<br>`401 Unauthorized`<br>`403 Forbidden`<br>`404 Not Found`<br>`409 Conflict` (Invalid transition or blocked requiring approval) |
| `PATCH` | `/api/tickets/{id}/priority` | Update ticket priority (`Critical`, `High`, `Medium`, `Low`) with mandatory reason | Yes (Bearer) | Assignee / Admin | Path: `{id: int}`<br>Body: `TicketPriorityRequest`<br>`{ priority, reason }` | `204 No Content` | `400 Bad Request`<br>`401 Unauthorized`<br>`403 Forbidden`<br>`404 Not Found`<br>`409 Conflict` |
| `PATCH` | `/api/tickets/{id}/category` | Change ticket category and subcategory | Yes (Bearer) | Assignee / Admin | Path: `{id: int}`<br>Body: `TicketCategoryRequest`<br>`{ categoryId, subCategoryId }` | `204 No Content` | `400 Bad Request`<br>`401 Unauthorized`<br>`403 Forbidden`<br>`404 Not Found`<br>`409 Conflict` |
| `POST` | `/api/tickets/{id}/approve` | Approve a ticket blocked with `WaitingForApproval` -> moves to `InProgress` | Yes (Bearer) | `Admin` | Path: `{id: int}` | `204 No Content` | `401 Unauthorized`<br>`403 Forbidden`<br>`404 Not Found`<br>`409 Conflict` (Ticket not waiting for approval) |
| `POST` | `/api/tickets/{id}/archive` | Soft-archive ticket with optional reason | Yes (Bearer) | `Admin` | Path: `{id: int}`<br>Body: `TicketReasonRequest`<br>`{ reason? }` | `204 No Content` | `401 Unauthorized`<br>`403 Forbidden`<br>`404 Not Found`<br>`409 Conflict` (Already archived) |
| `POST` | `/api/tickets/{id}/restore` | Restore soft-archived ticket | Yes (Bearer) | `Admin` | Path: `{id: int}` | `204 No Content` | `401 Unauthorized`<br>`403 Forbidden`<br>`404 Not Found`<br>`409 Conflict` (Not archived) |
| `GET` | `/api/tickets/{id}/history` | Get chronological audit history with JSON delta snapshots | Yes (Bearer) | Creator / Assignee / Admin | Path: `{id: int}` | `200 OK`<br>`HistoryResponse[]` | `401 Unauthorized`<br>`404 Not Found` |

---

## 2. TypeScript Data Contracts

These TypeScript interfaces match the backend's JSON wire format, accounting for nullable fields, date-time strings, and enum unions.

```typescript
// ==========================================
// 1. Enums & String Literal Unions
// ==========================================

export type UserRole = 'Employee' | 'Admin';

export type TicketPriority = 'Critical' | 'High' | 'Medium' | 'Low';

export type TicketStatus =
  | 'New'
  | 'InProgress'
  | 'Blocked'
  | 'Resolved'
  | 'Reopened';

export type BlockingReason =
  | 'WaitingForApproval'
  | 'WaitingForInformation'
  | 'WaitingForThirdParty';

export type TicketEventType =
  | 'TicketCreated'
  | 'TicketDetailsUpdated'
  | 'TicketAssigned'
  | 'TicketReassigned'
  | 'TicketBlocked'
  | 'TicketUnblocked'
  | 'StatusChanged'
  | 'TicketReopened'
  | 'PriorityChanged'
  | 'CategoryChanged'
  | 'SubCategoryChanged'
  | 'ApprovalGranted'
  | 'TicketArchived'
  | 'TicketRestored';

// ==========================================
// 2. Generic Pagination & API Responses
// ==========================================

export interface PageResponse<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
}

export interface ProblemDetails {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  errors?: Record<string, string[]>;
}

// ==========================================
// 3. Authentication DTOs
// ==========================================

export interface RegisterRequest {
  name: string;      // 1 - 120 chars
  email: string;     // valid email, max 320 chars
  password: string;  // 8 - 128 chars
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthUserResponse {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

export interface LoginResponse {
  accessToken: string;
  expiresAtUtc: string; // ISO 8601
  user: AuthUserResponse;
}

// ==========================================
// 4. User Management DTOs
// ==========================================

export interface AdminUserResponse {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  openAssignedTicketsCount: number;
}

export interface UpdateUserRoleRequest {
  role: UserRole;
}

export interface UpdateUserActiveRequest {
  isActive: boolean;
}

// ==========================================
// 5. Category & Subcategory DTOs
// ==========================================

export interface CategoryResponse {
  id: number;
  name: string;
  isActive: boolean;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface SubCategoryResponse {
  id: number;
  categoryId: number;
  name: string;
  defaultPriority: TicketPriority;
  isActive: boolean;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface CategoryWriteRequest {
  name: string; // 1 - 120 chars
}

export interface SubCategoryWriteRequest {
  name: string; // 1 - 120 chars
  defaultPriority?: TicketPriority;
}

export interface ActiveRequest {
  isActive: boolean;
}

export interface DefaultPriorityRequest {
  defaultPriority: TicketPriority;
}

// ==========================================
// 6. Ticket Workflow & History DTOs
// ==========================================

export interface TicketResponse {
  id: number;
  title: string;
  description: string;
  createdByUserId: number;
  createdByName: string;
  assignedUserId: number | null;
  assignedUserName: string | null;
  categoryId: number;
  categoryName: string;
  subCategoryId: number;
  subCategoryName: string;
  status: TicketStatus;
  priority: TicketPriority;
  blockingReason: BlockingReason | null;
  blockingNote: string | null;
  createdAtUtc: string;
  updatedAtUtc: string;
  archivedAtUtc: string | null;
}

export interface HistoryResponse {
  id: number;
  ticketId: number;
  actorUserId: number;
  actorName: string;
  eventType: TicketEventType | string;
  previousValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  reason: string | null;
  occurredAtUtc: string;
}

export interface TicketCreateRequest {
  title: string;       // 1 - 200 chars
  description: string; // 1 - 10000 chars
  categoryId: number;
  subCategoryId: number;
}

export interface TicketDetailsRequest {
  title?: string;
  description?: string;
}

export interface TicketAssignmentRequest {
  assignedUserId: number | null;
}

export interface TicketStatusRequest {
  status: TicketStatus;
  blockingReason?: BlockingReason | null;
  blockingNote?: string | null;
  reason?: string | null;
}

export interface TicketPriorityRequest {
  priority: TicketPriority;
  reason: string; // mandatory non-empty reason
}

export interface TicketCategoryRequest {
  categoryId: number;
  subCategoryId: number;
}

export interface TicketReasonRequest {
  reason?: string | null;
}

export interface TicketFilterParams {
  page?: number;
  pageSize?: number;
  status?: TicketStatus;
  priority?: TicketPriority;
  categoryId?: number;
  subCategoryId?: number;
  assigneeId?: number;
  fromUtc?: string;
  toUtc?: string;
}
```

---

## 3. Authentication & Security Architecture

### 3.1 Login & Token Generation
- **Endpoint:** `POST /api/auth/login`
- **Validation:** ASP.NET Identity PasswordHasher checks salt/hash against `Users` table. Inactive users (`IsActive == false`) or users without set passwords are automatically rejected.
- **Token Type:** JSON Web Token (JWT) signed using HMAC-SHA256 (`HmacSha256`) with a minimum 32-byte secret key configured via `Jwt__SigningKey`.
- **Token Lifetime:** Hardcoded in `AuthService.cs` as **60 minutes** (`TimeSpan.FromMinutes(60)`).
- **Expiration Policy:** No refresh token mechanism exists in the current backend. When the token expires, the client must prompt for re-authentication.

### 3.2 Claims & Token Structure
The JWT payload issued by the backend contains the following claims:
1. `nameid` (`ClaimTypes.NameIdentifier`): Integer string of user ID (`user.Id`).
2. `email` (`JwtRegisteredClaimNames.Email` & `ClaimTypes.Email`): User's email string.
3. `unique_name` (`ClaimTypes.Name`): User's full display name.
4. `role` (`ClaimTypes.Role`): User's role (`"Employee"` or `"Admin"`).

### 3.3 Dynamic In-Flight Token Invalidation (`OnTokenValidated`)
In `Program.cs`, the JWT middleware contains a custom `OnTokenValidated` hook:
```csharp
OnTokenValidated = async context =>
{
    // Queries the database on EVERY authenticated request!
    // Rejects the token if:
    // 1. User does not exist in DB
    // 2. User is deactivated (IsActive == false)
    // 3. User's role has been changed in the DB since the token was issued
}
```
**Frontend Implication:** If an administrator demotes or deactivates an employee while that employee is browsing, the employee's very next API request will fail immediately with `401 Unauthorized`, rather than persisting until the 60-minute JWT expires.

### 3.4 Authorization Policies & Status Codes
- `[Authorize]`: Requires a valid JWT bearer token. Missing or expired token yields `401 Unauthorized`.
- `[Authorize(Roles = "Admin")]`: Requires claim `role == "Admin"`. An employee accessing these endpoints yields `403 Forbidden`.

---

## 4. Business Workflows & State Transition Rules

### 4.1 Ticket Creation Workflow
```
[User Input] (Title, Description, CategoryId, SubCategoryId)
     │
     ▼
Validate Category & Subcategory:
     ├── Must both exist in DB
     ├── Subcategory must belong to selected Category
     └── Both Category and Subcategory must be IsActive == true
     │
     ▼
Inherit Default Priority from Subcategory
Set Status = "New"
Set AssignedUserId = null
Set CreatedByUserId = CurrentUserId
Set CreatedAtUtc / UpdatedAtUtc = UtcNow
     │
     ▼
Append TicketHistory Entry ("TicketCreated")
     │
     ▼
Return 201 Created with full TicketResponse
```

### 4.2 Ticket Status State Machine
Status updates are strictly enforced by `TicketWorkflowService.ChangeStatusAsync`:

```mermaid
stateDiagram-v2
    [*] --> New: Created by Requester
    New --> InProgress: Assigned Employee starts work
    New --> Blocked: Blocker encountered
    New --> Resolved: Direct resolution

    InProgress --> Blocked: Blocker encountered
    InProgress --> Resolved: Work complete

    Blocked --> InProgress: Unblocked (standard reasons)
    Blocked --> InProgress: Admin Approves (/approve endpoint)
    Blocked --> Resolved: Work completed while blocked

    Resolved --> Reopened: Reopened by Requester or Admin (Reason required)
    Reopened --> InProgress: Work resumed
    Reopened --> Blocked: Blocker encountered
    Reopened --> Resolved: Resolved again

    Resolved --> [*]
```

#### Detailed Transition Rules:
1. **Allowed Transitions:**
   - `New` $\rightarrow$ `InProgress`, `Blocked`, `Resolved`
   - `InProgress` $\rightarrow$ `Blocked`, `Resolved`
   - `Reopened` $\rightarrow$ `InProgress`, `Blocked`, `Resolved`
   - `Blocked` $\rightarrow$ `InProgress`, `Resolved`
   - `Resolved` $\rightarrow$ `Reopened` *(Special path, requires non-empty reason; requester or Admin only)*
   - Any other transition returns `409 Conflict` ("That ticket status transition is not allowed.").

2. **Blocking Rules:**
   - When transitioning to `Blocked`, `blockingReason` is **required** and must be one of:
     - `WaitingForApproval`
     - `WaitingForInformation`
     - `WaitingForThirdParty`
   - `blockingNote` is optional (string).
   - If a ticket is blocked with `WaitingForApproval`, attempting to call `PATCH /api/tickets/{id}/status` directly to unblock will be rejected with `409 Conflict` (Admin) or `403 Forbidden` (Employee). The **`/api/tickets/{id}/approve`** endpoint must be used instead.
   - When unblocking a ticket that was blocked for other reasons, it **must** return to `InProgress` (or `Resolved`).

3. **Reopening Rules:**
   - Only the original ticket creator (requester) or an Admin can reopen a ticket.
   - The ticket must currently be in `Resolved` status.
   - A descriptive `reason` is **required**.

4. **Editing Requester Details:**
   - A requester can only edit their ticket's title and description (`PATCH /api/tickets/{id}/details`) while the ticket status is still `New`.
   - Once work starts (`InProgress`, `Blocked`, or `Resolved`), the requester is locked out from editing details (`409 Conflict`). Only Admins or the assigned employee can edit details.

### 4.3 Ticket Assignment Workflow
- Only an `Admin` can assign or reassign tickets (`PATCH /api/tickets/{id}/assignment`).
- Can only assign to active users having the `Employee` role (`IsActive == true && Role == "Employee"`).
- Admins **cannot assign tickets to themselves** (`400 Bad Request`).
- Passing `assignedUserId: null` unassigns the ticket.
- Database execution uses a PostgreSQL transaction lock (`SELECT pg_advisory_xact_lock(723461208)`) to eliminate assignment race conditions.

### 4.4 Ticket Archiving & Restoration Workflow
- Admin-only operations.
- **Archive:** `POST /api/tickets/{id}/archive` with optional `reason`. Sets `ArchivedAtUtc = UtcNow` and `ArchivedByUserId = AdminId`.
- Archived tickets are immutable: any attempt to update details, status, priority, category, or assignment returns `409 Conflict` ("Archived tickets cannot be changed.").
- **Restore:** `POST /api/tickets/{id}/restore`. Clears `ArchivedAtUtc` and `ArchivedByUserId`.
- Archived tickets do not appear in normal ticket queries; they can only be viewed at `GET /api/tickets/archived`.

---

## 5. Integration Readiness & Backend Gap Analysis

### 5.1 Critical Findings & Misalignments

#### 1. Database Engine Mismatch
- **Observation:** The project specification mentions **SQL Server**, but the backend code is explicitly implemented for **PostgreSQL** (`UseNpgsql`, PostgreSQL connection string checks, Postgres-specific error checking `PostgresException { SqlState: PostgresErrorCodes.UniqueViolation }`, Postgres advisory locks `SELECT pg_advisory_xact_lock`, and PostgreSQL `jsonb` column types for audit history).
- **Recommendation:** Do not attempt to run against SQL Server without backend migration. Frontend developers only consume the REST API over HTTP/JSON and are isolated from this, but backend local test hosting requires a PostgreSQL instance.

#### 2. CORS Configuration Barrier
- **Observation:** In `Program.cs`:
  ```csharp
  builder.Services.AddCors(options => options.AddPolicy("Frontend", policy =>
      policy.WithOrigins(builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [])
          .AllowAnyHeader().AllowAnyMethod()));
  ```
- **Risk:** If the backend environment does not define `Cors__AllowedOrigins__0=http://localhost:5173` in `.env`, the browser will immediately block all React requests due to CORS preflight failure.
- **Recommendation:** Ensure local backend `.env` includes `Cors__AllowedOrigins__0=http://localhost:5173` (Vite's default port).

#### 3. Error Response Format Inconsistency
- **Observation:** The backend returns three different error formats depending on where the error originates:
  1. **Global `ApiException` handler:** Returns RFC 7807 `ProblemDetails`:
     `{ "type": "...", "title": "Invalid request", "status": 400, "detail": "Error message", "instance": "/api/tickets" }`
  2. **ASP.NET Core Model Validation:** Returns `HttpValidationProblemDetails`:
     `{ "title": "One or more validation errors occurred.", "status": 400, "errors": { "Title": ["The Title field is required."] } }`
  3. **`AuthController`:** Returns raw JSON object:
     `{ "message": "An account with this email already exists." }` or `{ "message": "Invalid email or password." }`
- **Frontend Impact:** The frontend HTTP client / interceptor must normalize errors across all three formats so UI components can display clean notifications without crashing.

#### 4. Anonymous Response Types in Catalog Endpoints
- **Observation:** `CatalogService.cs` returns anonymous projected objects (`new { c.Id, c.Name, ... }`) rather than sealed record DTOs.
- **Frontend Impact:** Property names will be serialized in standard camelCase (`id`, `name`, `isActive`, `createdAtUtc`, `updatedAtUtc`, `defaultPriority`). The proposed TypeScript interfaces in Section 2 accurately account for this.

---

### 5.2 Missing Backend Functionality (Before Full Production)

The following capabilities are missing from the backend and should be noted during frontend implementation:

| Missing Feature | Backend Status | Frontend Impact & Workaround |
| :--- | :--- | :--- |
| **Refresh Token Endpoint** | No `/api/auth/refresh` exists. JWT is valid for 60 min. | Frontend cannot silently refresh tokens. Interceptor must detect `401 Unauthorized`, clear local storage, and redirect user to `/login` with an expiration toast. |
| **User Profile Self-Update** | No `PUT/PATCH /api/users/profile` or password change endpoint. | Employees cannot change their display name or update their password after registration. Profile page will be read-only for now. |
| **Password Reset Flow** | No forgot password or reset token endpoints. | Login page should omit or disable "Forgot Password" link until backend adds email dispatch. |
| **Ticket Comments / Messages** | No comment entity or `/api/tickets/{id}/comments` endpoint exists. Only `TicketHistory` delta log. | HelpDesk cannot support bidirectional chatting/discussion on a ticket. Communication relies on status change reasons, blocking notes, or external tools. History log will serve as the timeline. |
| **File Attachments** | No endpoints for uploading screenshots or logs (`multipart/form-data`). | Tickets only support text in `description`. Creation and detail views must not include file upload controls. |
| **Assignee Lookup for Admins** | `/api/users` requires `Admin` role and returns paginated users. There is no dedicated `/api/users/assignable-employees` dropdown endpoint. | The Admin ticket assignment modal must fetch `/api/users?pageSize=100` and filter for `user.role === 'Employee' && user.isActive === true`. |
| **Direct Ticket Deletion** | No `DELETE /api/tickets/{id}`. | Tickets are never hard-deleted; they are soft-archived via `/api/tickets/{id}/archive`. UI must display "Archive Ticket" rather than "Delete Ticket". |

---

## 6. Frontend Architecture Proposal

### 6.1 Technology Stack & Tooling

- **Build Tool:** Vite 6
- **UI Framework:** React 19 + TypeScript (strict mode)
- **Styling:** Tailwind CSS + Lucide React icons
- **Routing:** React Router v7
- **Server State & Caching:** TanStack Query v5 (React Query)
- **Form Management & Validation:** React Hook Form + Zod
- **HTTP Client:** Axios (configured with interceptors, cancellation tokens, and error normalization)
- **Component Primitives:** Headless UI or Radix UI primitives for dialogs/dropdowns

---

### 6.2 Proposed Directory Structure

```
helpdesk-frontend/
├── public/
│   └── favicon.svg
├── src/
│   ├── api/                           # API Layer
│   │   ├── client.ts                  # Axios instance with interceptors
│   │   ├── endpoints.ts               # Endpoint constant paths
│   │   ├── authApi.ts                 # /api/auth services
│   │   ├── ticketApi.ts               # /api/tickets services
│   │   ├── catalogApi.ts              # /api/categories & /api/subcategories
│   │   └── userApi.ts                 # /api/users services
│   ├── assets/                        # Static assets (images, logos)
│   ├── components/                    # Reusable Component Library
│   │   ├── common/                    # Primitive UI widgets
│   │   │   ├── Button.tsx
│   │   │   ├── Input.tsx
│   │   │   ├── Select.tsx
│   │   │   ├── Textarea.tsx
│   │   │   ├── Modal.tsx
│   │   │   ├── Badge.tsx
│   │   │   ├── Spinner.tsx
│   │   │   ├── Alert.tsx
│   │   │   └── Pagination.tsx
│   │   ├── layout/                    # Layout wrappers
│   │   │   ├── Navbar.tsx
│   │   │   ├── Sidebar.tsx
│   │   │   ├── AppLayout.tsx
│   │   │   └── AuthLayout.tsx
│   │   └── tickets/                   # Ticket-specific widgets
│   │       ├── TicketStatusBadge.tsx
│   │       ├── TicketPriorityBadge.tsx
│   │       ├── TicketFilterBar.tsx
│   │       ├── TicketHistoryTimeline.tsx
│   │       ├── TicketAssignModal.tsx
│   │       ├── TicketStatusChangeModal.tsx
│   │       ├── TicketBlockModal.tsx
│   │       └── TicketReopenModal.tsx
│   ├── context/                       # React Contexts
│   │   ├── AuthContext.tsx            # Session state, user, login/logout
│   │   └── ToastContext.tsx           # Global notification toast system
│   ├── hooks/                         # Custom React Hooks
│   │   ├── useAuth.ts                 # Auth hook
│   │   ├── useTickets.ts              # Query hooks for tickets
│   │   ├── useCatalog.ts              # Query hooks for categories/subcategories
│   │   └── useUsers.ts                # Query hooks for admin user management
│   ├── pages/                         # Route Page Components
│   │   ├── auth/
│   │   │   ├── LoginPage.tsx
│   │   │   └── RegisterPage.tsx
│   │   ├── employee/
│   │   │   ├── MyRequestsPage.tsx
│   │   │   ├── CreateTicketPage.tsx
│   │   │   ├── AssignedTicketsPage.tsx
│   │   │   └── TicketDetailPage.tsx
│   │   ├── admin/
│   │   │   ├── AdminDashboardPage.tsx
│   │   │   ├── AllTicketsPage.tsx
│   │   │   ├── ArchivedTicketsPage.tsx
│   │   │   ├── CategoriesCatalogPage.tsx
│   │   │   └── UserManagementPage.tsx
│   │   └── errors/
│   │       ├── ForbiddenPage.tsx      # 403
│   │       └── NotFoundPage.tsx       # 404
│   ├── router/                        # Routing configuration
│   │   ├── index.tsx                  # React Router definitions
│   │   ├── ProtectedRoute.tsx         # Auth guard
│   │   └── RoleRoute.tsx              # Role guard (Admin vs Employee)
│   ├── types/                         # TypeScript interfaces (from Section 2)
│   │   ├── auth.ts
│   │   ├── user.ts
│   │   ├── catalog.ts
│   │   ├── ticket.ts
│   │   └── api.ts
│   ├── utils/                         # Helper utilities
│   │   ├── formatters.ts              # Date & text formatters
│   │   ├── errorExtractor.ts          # Normalize ProblemDetails / messages
│   │   └── tokenStorage.ts            # LocalStorage / SessionStorage wrapper
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── .env.example
├── package.json
├── tsconfig.json
├── tailwind.config.js
└── vite.config.ts
```

---

### 6.3 Routing & Navigation Map

```mermaid
flowchart TD
    Root["/ (Index)"] --> AuthCheck{"Authenticated?"}
    AuthCheck -- No --> Login["/login"]
    AuthCheck -- Yes (Employee) --> MyRequests["/requests (My Requests)"]
    AuthCheck -- Yes (Admin) --> AdminDash["/admin (Dashboard)"]

    subgraph Public Routes
        Login["/login"]
        Register["/register"]
    end

    subgraph Employee Area (Role: Employee or Admin)
        MyRequests["/requests (My Requests)"]
        NewTicket["/requests/new (Submit Ticket)"]
        RequestDetail["/requests/:id (Ticket Detail)"]
        AssignedToMe["/assigned (Assigned to Me)"]
    end

    subgraph Admin Area (Role: Admin Only)
        AdminDash["/admin (Overview)"]
        AllTickets["/admin/tickets (All Tickets)"]
        ArchivedTickets["/admin/tickets/archived (Archived)"]
        Categories["/admin/catalog (Categories & Subcategories)"]
        Users["/admin/users (User Management)"]
    end

    subgraph Error Handling
        F403["/403 (Forbidden)"]
        F404["* (Not Found)"]
    end
```

#### Navigation Bars:
- **Employee Navigation:**
  - 📋 My Requests (`/requests`)
  - ➕ New Ticket (`/requests/new`)
  - 📥 Assigned to Me (`/assigned`)
  - User Badge (Name, Email, Role: `Employee`)
  - 🚪 Logout
- **Admin Navigation:**
  - 📊 Dashboard (`/admin`)
  - 🎫 All Tickets (`/admin/tickets`)
  - 🗄️ Archived Tickets (`/admin/tickets/archived`)
  - 🏷️ Categories & Subcategories (`/admin/catalog`)
  - 👥 User Management (`/admin/users`)
  - User Badge (Name, Email, Role: `Admin`)
  - 🚪 Logout

---

### 6.4 Route Guard Architecture

```typescript
// src/router/ProtectedRoute.tsx
export const ProtectedRoute = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) return <Spinner fullScreen />;
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  return <Outlet />;
};

// src/router/RoleRoute.tsx
interface RoleRouteProps {
  allowedRoles: UserRole[];
}

export const RoleRoute = ({ allowedRoles }: RoleRouteProps) => {
  const { user, isLoading } = useAuth();

  if (isLoading) return <Spinner fullScreen />;
  if (!user || !allowedRoles.includes(user.role)) {
    return <Navigate to="/403" replace />;
  }
  return <Outlet />;
};
```

---

### 6.5 HTTP Client & Token Interceptor

```typescript
// src/api/client.ts
import axios, { AxiosError } from 'axios';
import { getToken, removeToken } from '../utils/tokenStorage';
import { normalizeError } from '../utils/errorExtractor';

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:5120',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Inject JWT Bearer Token
apiClient.interceptors.request.use((config) => {
  const token = getToken();
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response Interceptor: Handle 401 & Normalize Errors
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401) {
      removeToken();
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login?expired=true';
      }
    }
    return Promise.reject(normalizeError(error));
  }
);
```

---

## 7. Phased Implementation Sequence

To ensure stable, testable delivery without bottlenecks, frontend construction should proceed in 6 consecutive phases:

```mermaid
flowchart LR
    P1["Phase 1: Foundation"] --> P2["Phase 2: Auth Flow"]
    P2 --> P3["Phase 3: Catalog & Subcategories"]
    P3 --> P4["Phase 4: Ticket Creation & List"]
    P4 --> P5["Phase 5: Ticket Lifecycle & Workflow"]
    P5 --> P6["Phase 6: Admin Management"]
```

### Phase 1: Infrastructure & Design Foundation
1. Initialize Vite project with React 19, TypeScript, Tailwind CSS, and Lucide icons.
2. Establish folder structure, TypeScript models (`/types`), and HTTP client configuration (`/api/client.ts`).
3. Build base primitive UI components: `Button`, `Input`, `Select`, `Textarea`, `Modal`, `Badge`, `Alert`, `Pagination`, `Spinner`.
4. Configure global layout frames (`AppLayout`, `Navbar`, `Sidebar`, `AuthLayout`).

### Phase 2: Authentication & Session Management
1. Implement `AuthContext` to manage local storage persistence of token and `AuthUserResponse`.
2. Implement `LoginPage` (`POST /api/auth/login`) with form validation.
3. Implement `RegisterPage` (`POST /api/auth/register`) with role feedback (displays that account will be registered as `Employee`).
4. Set up `ProtectedRoute` and `RoleRoute` with navigation guards and 401 auto-logout.
5. Create error boundary and 403 Forbidden / 404 Not Found pages.

### Phase 3: Catalog Read & Form Selectors
1. Implement `catalogApi.ts` query hooks (`useCategories`, `useSubCategories`).
2. Build cascading dropdown component: selecting Category dynamically loads corresponding active Subcategories and populates `defaultPriority`.
3. Test catalog integration against live backend.

### Phase 4: Core Ticket Submission & Views
1. Build `CreateTicketPage`: title, description, category selector, subcategory selector.
2. Build `MyRequestsPage`: tabbed or paginated table displaying tickets created by the user with status badges, priority chips, and creation dates.
3. Build `AssignedTicketsPage`: table displaying tickets assigned to the logged-in employee.
4. Add client-side and server-side filtering (status, priority, search).

### Phase 5: Ticket Lifecycle, Actions & Audit History
1. Build `TicketDetailPage` layout:
   - Header: Ticket title, ID, status badge, priority badge, category badge.
   - Main content: Description, metadata, creator, assignee.
   - Right/Bottom pane: Chronological `TicketHistoryTimeline` showing actor names, event types, and value changes.
2. Implement contextual action buttons based on user role and ticket state:
   - Requester (status == `New`): "Edit Details" (`PATCH /api/tickets/{id}/details`).
   - Assignee (status == `New` or `Reopened`): "Start Work" (`PATCH /api/tickets/{id}/status` $\rightarrow$ `InProgress`).
   - Assignee (status == `InProgress`): "Block Ticket" modal (`Blocked` + reason/note selection) or "Resolve Ticket" (`Resolved`).
   - Assignee (status == `Blocked`): "Unblock Ticket" (returns to `InProgress`).
   - Admin (status == `Blocked` & reason == `WaitingForApproval`): "Approve Ticket" (`POST /api/tickets/{id}/approve`).
   - Requester / Admin (status == `Resolved`): "Reopen Ticket" modal (requires reason).
   - Assignee / Admin: "Change Priority" modal (requires reason).
   - Assignee / Admin: "Change Category" modal.

### Phase 6: Administration & Operations
1. Build `AllTicketsPage` with comprehensive filter bar (status, priority, category, assignee, date range).
2. Build `TicketAssignModal` for Admins (assign to active employees or unassign).
3. Build Archive & Restore flow:
   - "Archive Ticket" with reason modal on ticket detail page.
   - `ArchivedTicketsPage` (`GET /api/tickets/archived`) with "Restore" action.
4. Build `CategoriesCatalogPage`:
   - List categories and subcategories in accordion/table.
   - Add/edit category modal.
   - Toggle category active status.
   - Add/edit subcategory modal (with default priority picker).
   - Toggle subcategory active status.
5. Build `UserManagementPage`:
   - Paginated user list with open ticket counts.
   - Toggle active status modal (prevents deactivating last Admin).
   - Role change modal (`Employee` $\leftrightarrow$ `Admin`, prevents demoting last Admin).
6. Build `AdminDashboardPage`:
   - Metric cards: Open tickets, In Progress, Blocked (Waiting for Approval), Resolved.
   - Quick access to tickets requiring approval.

---

## 8. Verification & Next Steps Checklist

Before initiating React frontend coding:
- [x] Backend API inventory cataloged and cross-verified against source controllers.
- [x] All TypeScript interfaces aligned with C# DTO records and models.
- [x] Business rules and transition restrictions documented.
- [ ] Confirm PostgreSQL instance is running and seeded with at least one Admin account via `dotnet run -- --bootstrap-admin`.
- [ ] Verify `Cors:AllowedOrigins` in backend `.env` includes `http://localhost:5173`.
- [ ] Initialize frontend repository under a separate project directory (e.g. `frontend/` or sibling repo).
