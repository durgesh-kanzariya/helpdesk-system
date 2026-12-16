# System Architecture Specification

**Project:** HelpDesk Management System  
**Document Type:** System Architecture & Technical Design Document  
**Version:** 2.0 (Full-Stack Specification)  
**Status:** Approved  

---

## 1. Executive Summary & System Overview

The HelpDesk Management System is an enterprise-grade technical support platform designed for internal organizational operations. The application enables employees to raise, track, and manage support tickets while empowering administrators to triage, assign specialists, manage the service catalog, approve blocked workflows, and monitor operational health.

The system is architected as a **fully decoupled modern web platform**:
- **Client Tier:** Single Page Application (SPA) built with React 19, TypeScript (strict mode), Vite, and Tailwind CSS.
- **API Tier:** Stateless RESTful Web API built with .NET 10 / ASP.NET Core, secured with JWT Bearer authentication.
- **Persistence Tier:** Relational database managed with PostgreSQL and Entity Framework Core (EF Core 10 via Npgsql).

```mermaid
graph TD
    subgraph ClientTier["Client Tier (frontend)"]
        UI["React 19 SPA (Vite + Tailwind CSS)"]
        Router["React Router 7 (Route Guards)"]
        AuthCtx["AuthContext & useAuth Hook"]
        APIClient["Axios HTTP Client (Interceptors)"]
        Query["TanStack Query (Cache Layer)"]
    end

    subgraph APITier["API Tier (backend - ASP.NET Core 10)"]
        MW["Middleware Pipeline (CORS, Error, Auth, Rate Limit)"]
        Controllers["API Controllers (DTO Model Binding)"]
        Services["Domain Services (Workflow, Catalog, Auth, User)"]
        DbContext["HelpDeskDbContext (EF Core / Npgsql)"]
    end

    subgraph PersistenceTier["Persistence Tier (PostgreSQL 5432)"]
        DB[(PostgreSQL Database)]
        Tables["Users, Categories, Subcategories, Tickets, TicketHistory"]
    end

    UI --> Router
    Router --> AuthCtx
    AuthCtx --> APIClient
    UI --> Query
    Query --> APIClient

    APIClient -- "HTTPS / JWT Bearer" --> MW
    MW --> Controllers
    Controllers --> Services
    Services --> DbContext
    DbContext --> DB
    DB --- Tables
```

---

## 2. Technology Stack & Key Libraries

### Frontend (`frontend`)
| Technology | Version / Purpose |
|---|---|
| **React** | 19.x — UI component library |
| **TypeScript** | Strict Mode — Compile-time type safety across DTOs |
| **Vite** | 6.x — Modern frontend build tooling and dev server |
| **Tailwind CSS** | Utility-first CSS framework adhering to the "Clean Enterprise" design system |
| **React Router** | 7.x — Client-side declarative routing and role guards |
| **TanStack Query** | Server-state caching, automatic refetching, and background invalidation |
| **Axios** | HTTP client with centralized interceptors (Bearer token injection, 401 handling) |
| **Lucide React** | Consistent, restrained iconography |

### Backend (`backend/HelpDeskSystem.csproj`)
| Technology | Version / Purpose |
|---|---|
| **.NET / ASP.NET Core** | 10.x — High-performance RESTful Web API |
| **Entity Framework Core** | 10.x (Npgsql.EntityFrameworkCore.PostgreSQL) — Code-first ORM |
| **PostgreSQL** | Relational database (JSONB support, composite foreign keys) |
| **Microsoft.AspNetCore.Authentication.JwtBearer** | Token validation and dynamic DB claims re-verification |
| **Microsoft.AspNetCore.Identity** | `PasswordHasher<User>` (PBKDF2 with HMAC-SHA256) |
| **Microsoft.AspNetCore.OpenApi** | OpenAPI / Swagger specification generation |
| **DotNetEnv** | Root `.env` parsing across dev and production runs |

---

## 3. Frontend Architecture

### 3.1 Project Structure
```text
frontend/src/
├── api/                  # Centralized HTTP client and API services
│   ├── client.ts         # Axios instance, baseURL, request & response interceptors
│   ├── authApi.ts        # Typed API service for /api/auth endpoints
│   └── aiApi.ts          # Typed API service for /api/ai/assist endpoint
├── components/           # Reusable UI component library
│   ├── ai/               # Floating HelpDeskAssistantDrawer & chat UI
│   ├── auth/             # Route guards (ProtectedRoute, PublicRoute) & AuthShell
│   ├── catalog/          # Category/subcategory cards & modals
│   ├── common/           # Atoms (Button, Input, Badge, Alert, DataTable, SummaryCard)
│   ├── layout/           # Layout shells (RequesterLayout, AssigneeLayout, AdminLayout, Navbar, Sidebar)
│   └── tickets/          # Ticket badges, AssignTicketModal, create/ & detail/ subcomponents
├── context/              # React Contexts
│   └── AuthContext.tsx   # Global auth state, session startup hydration, auto-login
├── hooks/                # Custom React hooks
│   ├── tickets/          # Split query keys, queries, mutations, comments, attachments, admin reports
│   ├── useTickets.ts     # Barrel re-export for ticket hooks
│   ├── useCatalog.ts     # Category & subcategory hooks
│   ├── useUsers.ts       # Admin user management hooks
│   ├── useAiAssistant.ts # Groq AI chat state, localStorage persistence & draft mapping
│   └── useAuth.ts        # Typed consumer hook for AuthContext
├── pages/                # Screen views
│   ├── admin/            # Admin console views (Dashboard, Tickets, Catalog, Users)
│   ├── auth/             # Public screens (LoginPage, RegisterPage)
│   ├── employee/         # Requester & Assignee portal views (Dashboards, Requests, Assigned, CreateTicket, AssistantPage)
│   ├── shared/           # Shared views across portals (TicketDetailPage, ProfilePage)
│   └── errors/           # Error boundaries (ForbiddenPage /403, NotFoundPage /404)
├── router/               # Route declarations
│   └── index.tsx         # BrowserRouter with RBAC guards
├── types/                # Domain-split TypeScript definitions (auth, catalog, category, common, ticket, user)
└── utils/                # Utilities (tokenStorage, errorExtractor, formatters, ticketHistoryFormatter, cn)
```

### 3.2 State Management & Authentication Lifecycle
```mermaid
sequenceDiagram
    participant User as Browser
    participant Router as React Router Guard
    participant Auth as AuthContext
    participant Storage as localStorage
    participant API as Axios Client
    participant Backend as ASP.NET Core API

    Note over User,Backend: 1. Application Mount / Refresh
    User->>Auth: Mounts AuthProvider
    Auth->>Storage: getToken()
    alt Token Exists
        Auth->>API: GET /api/auth/me (Bearer Token)
        API->>Backend: Validate Token & Claims
        alt Token Valid
            Backend-->>API: 200 OK (AuthUserResponse)
            API-->>Auth: user { id, name, email, role }
            Auth->>Auth: isAuthenticated = true, isLoading = false
        else Token Expired (401)
            Backend-->>API: 401 Unauthorized
            API->>Storage: clearSession()
            API-->>User: Redirect /login?expired=true
        else Backend Offline (Network Error)
            API-->>Auth: Network Error
            Auth->>Auth: isServerUnreachable = true, user = null (Token Preserved)
            Auth-->>User: Render "Backend Unreachable" Screen (Retry Option)
        end
    else No Token
        Auth->>Auth: isAuthenticated = false, isLoading = false
    end

    Note over User,Backend: 2. Protected Route Navigation
    User->>Router: Navigate to /admin/tickets
    Router->>Auth: Inspect { isAuthenticated, user, isServerUnreachable }
    alt isServerUnreachable
        Router-->>User: Render Connection Error Screen
    else Not Authenticated
        Router-->>User: Redirect /login (State: { from: '/admin/tickets' })
    else Role Mismatch (e.g. Requester accessing /admin)
        Router-->>User: Redirect /403 Forbidden
    else Authorized
        Router-->>User: Render Target Page
    end
```

### 3.3 HTTP Client Interceptors (`src/api/client.ts`)
- **Request Interceptor**: Queries `tokenStorage.getToken()`. If present, attaches `Authorization: Bearer <token>`.
- **Response Interceptor**:
  - Automatically normalizes all backend errors using `extractErrorMessage()` and attaches `userMessage` to the error instance without destroying the `AxiosError` structure.
  - Intercepts `401 Unauthorized` responses on authenticated requests, clears `localStorage`, and triggers a single guarded redirect to `/login?expired=true`.
  - Excludes public authentication endpoints (`/api/auth/login`, `/api/auth/register`) from session clearance on 401 (e.g. invalid password attempts).
  - Explicitly leaves sessions intact on `403 Forbidden` responses.
  - Safe against redirect loops when users are already browsing on `/login` or `/register`.

### 3.4 Role-Based Access Control (RBAC) Architecture
The frontend router implements a two-gate defense model:
1. **`PublicRoute`**: Accessible to unauthenticated visitors (`/login`, `/register`, `/`). Automatically redirects authenticated users away from auth screens to their role-appropriate dashboard (`/admin` for Admins, `/assignee` for Assignees, `/requester` for Requesters).
2. **`ProtectedRoute`**: Enforces authentication and specific role whitelists:
   - **Requester Portal (`allowedRoles={['Requester']}`)**: `/requester`, `/requests`, `/requests/new`, `/requests/:id`, `/assistant`, `/profile`.
   - **Assignee Portal (`allowedRoles={['Assignee']}`)**: `/assignee`, `/assigned`, `/requests`, `/requests/new`, `/requests/:id`, `/assistant`, `/profile`.
   - **Admin Console (`allowedRoles={['Admin']}`)**: `/admin`, `/admin/tickets`, `/admin/tickets/:id`, `/admin/tickets/archived`, `/admin/catalog`, `/admin/users`, `/profile`.
   - **Cross-Role Violation**: Blocked and redirected to `/403`.

---

## 4. Backend Architecture

### 4.1 Layered Separation of Concerns
The backend adheres to a clean, multi-layered architecture:

```text
┌────────────────────────────────────────────────────────┐
│ HTTP API Layer (Controllers & Endpoints)               │
│ - Model binding, DTO validation, HTTP status codes     │
│ - [Authorize], [Authorize(Roles = "Admin")] filters    │
│ - No Entity Framework entities exposed to clients      │
├────────────────────────────────────────────────────────┤
│ Application & Domain Layer                               │
│ - Services/Auth, Users, Catalog, Notifications, Ai     │
│ - Services/Tickets: Query, Command, Workflow, Comments,│
│   Attachments, Notifications, Mapper                   │
│ - Domain/: SafetyHazardRules, SlaPolicy, Status/Roles  │
├────────────────────────────────────────────────────────┤
│ Data Access Layer (Entity Framework Core / Npgsql)     │
│ - HelpDeskDbContext: Fluent API configuration          │
│ - Composite foreign keys, unique indexes, constraints  │
│ - Database transactions commit entity + audit events   │
├────────────────────────────────────────────────────────┤
│ Database Layer (PostgreSQL)                            │
│ - Normalized tables, JSONB audit deltas, timestamptz   │
└────────────────────────────────────────────────────────┘
```

### 4.2 Middleware Pipeline Order
In `backend/Program.cs` (with setup extracted to `Configuration/`, `Extensions/`, and `Middleware/`), pipeline order is strictly enforced:
1. `DotEnvLoader.LoadRootDotEnv()` & `StartupConfigurationValidator.Validate(...)`: Loads `.env` and validates DB/JWT config.
2. `ExceptionHandlingMiddleware`: Catches `ApiException`, Postgres unique/foreign key/check violations, and unhandled errors, transforming them into RFC 7807 Problem Details.
3. `SecurityHeadersMiddleware`: Adds `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and `X-XSS-Protection`.
4. `app.UseCors("Frontend")`: Validates origin against `Cors:AllowedOrigins` (supports `http://localhost:5173`).
5. `app.UseHttpsRedirection()`: Enforces TLS encryption.
6. `app.UseRateLimiter()`: Protects `/api/auth/login` against brute-force attempts.
7. `app.UseAuthentication()`: Decodes JWT Bearer tokens and verifies `IsActive` + `Role` in PostgreSQL (`AuthenticationExtensions`).
8. `app.UseAuthorization()`: Enforces role permissions and policies.
9. `app.MapControllers()`: Maps route endpoints.

---

## 5. Database Architecture & Schema

### 5.1 Entity Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ TICKETS : "creates"
    USERS o|--o{ TICKETS : "assigned_to"
    USERS o|--o{ TICKETS : "archives"
    CATEGORIES ||--o{ SUBCATEGORIES : "contains"
    CATEGORIES ||--o{ TICKETS : "classifies"
    SUBCATEGORIES ||--o{ TICKETS : "classifies"
    TICKETS ||--o{ TICKET_HISTORY : "records"
    USERS ||--o{ TICKET_HISTORY : "acts"

    USERS {
        int Id PK
        string Name
        string Email UK
        string NormalizedEmail UK
        string PasswordHash
        string Role "Requester | Assignee | Admin"
        bool IsActive
        timestamptz CreatedAtUtc
        timestamptz UpdatedAtUtc
    }

    CATEGORIES {
        int Id PK
        string Name
        string NormalizedName UK
        bool IsActive
        timestamptz CreatedAtUtc
        timestamptz UpdatedAtUtc
    }

    SUBCATEGORIES {
        int Id PK
        int CategoryId FK
        string Name
        string NormalizedName
        string DefaultPriority "Critical | High | Medium | Low"
        bool IsActive
        timestamptz CreatedAtUtc
        timestamptz UpdatedAtUtc
    }

    TICKETS {
        int Id PK
        string Title
        string Description
        int CreatedByUserId FK
        int AssignedUserId FK "nullable"
        int CategoryId FK
        int SubCategoryId FK "composite"
        string Status "New | InProgress | Blocked | Resolved | Reopened"
        string Priority "Critical | High | Medium | Low"
        string BlockingReason_nullable "WaitingForApproval | WaitingForInformation | WaitingForThirdParty"
        string BlockingNote_nullable
        timestamptz CreatedAtUtc
        timestamptz UpdatedAtUtc
        timestamptz ArchivedAtUtc_nullable
        int ArchivedByUserId_nullable FK
    }

    TICKET_HISTORY {
        bigint Id PK
        int TicketId FK
        int ActorUserId FK
        string EventType
        jsonb PreviousValue_nullable
        jsonb NewValue_nullable
        string Reason_nullable
        timestamptz OccurredAtUtc
    }
```

### 5.2 Key Relational Constraints & Data Integrity
1. **Cross-Category Integrity (Composite Foreign Key)**:
   A ticket's `(CategoryId, SubCategoryId)` composite foreign key references `(CategoryId, Id)` in `SubCategories`. This makes it physically impossible at the database level for a ticket to belong to a Category while referencing a Subcategory belonging to a different Category.
2. **Normalized Unique Indexes**:
   - `Users`: Case-insensitive uniqueness on `NormalizedEmail`.
   - `Categories`: Case-insensitive uniqueness on `NormalizedName`.
   - `SubCategories`: Unique index on `(CategoryId, NormalizedName)`.
3. **Restrictive Cascades**:
   Foreign keys linking users to tickets and history use `DeleteBehavior.Restrict`. Deleting a user does not delete tickets or historical audit events.
4. **Append-Only Audit Guarantee**:
   `TICKET_HISTORY` records cannot be updated or deleted through the API. Every ticket mutation commits the entity update and its history row within the same database transaction (`IDbContextTransaction`).

---

## 6. Authentication & Security Architecture

### 6.1 Token Generation & Claims
- **Algorithm**: HMAC-SHA256 (`SecurityAlgorithms.HmacSha256`).
- **Signing Key**: Minimum 32 bytes (256 bits), configured via `Jwt__SigningKey`.
- **Lifetime**: Exactly 60 minutes (`TimeSpan.FromMinutes(60)`). No silent refresh endpoint exists.
- **Claims Schema**:
  - `sub` / `nameid`: User ID (`int`).
  - `email`: User corporate email.
  - `unique_name` / `name`: Full user display name.
  - `role`: Role (`Requester`, `Assignee`, or `Admin`).

### 6.2 Dynamic Active Session Invalidation (`OnTokenValidated`)
To prevent deactivated users or demoted administrators from continuing to access the system until their 60-minute JWT expires, the backend hooks `JwtBearerEvents.OnTokenValidated`:
```csharp
options.Events = new JwtBearerEvents
{
    OnTokenValidated = async context =>
    {
        var identity = context.Principal;
        if (!int.TryParse(identity?.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
        {
            context.Fail("Token has no valid user identifier.");
            return;
        }

        var dbContext = context.HttpContext.RequestServices.GetRequiredService<HelpDeskDbContext>();
        var currentUser = await dbContext.Users
            .AsNoTracking()
            .Where(user => user.Id == userId)
            .Select(user => new { user.IsActive, user.Role })
            .FirstOrDefaultAsync(context.HttpContext.RequestAborted);

        var tokenRole = identity!.FindFirstValue(ClaimTypes.Role);
        if (currentUser is null || !currentUser.IsActive ||
            !string.Equals(currentUser.Role, tokenRole, StringComparison.Ordinal))
        {
            context.Fail("Account is inactive or its role has changed.");
        }
    }
};
```
**Security Outcome:** The moment an administrator demotes or deactivates an employee via the Admin Console, that user's very next API request fails immediately with `401 Unauthorized`.

### 6.3 Password Hashing
Passwords are salted and hashed using ASP.NET Core's `PasswordHasher<User>`, which utilizes PBKDF2 with HMAC-SHA256, a 128-bit salt, and 100,000 iterations. Cleartext passwords never touch the database or persistent client storage.

### 6.4 Last Admin Protection
The `UserService` enforces a system invariant:
- Demoting (`PATCH /api/users/{id}/role`) or deactivating (`PATCH /api/users/{id}/active`) the last active Admin account in the database throws an `ApiException(409, "Cannot demote/deactivate the last remaining Administrator")`.

---

## 7. Ticket Lifecycle & Workflow State Machine

```mermaid
stateDiagram-v2
    [*] --> New : Created by Requester/Assignee (Priority Inherited, Auto-Assigned)
    
    New --> InProgress : Assigned Assignee or Admin begins work
    
    InProgress --> Blocked : Blocked (WaitingForApproval, WaitingForInformation, WaitingForThirdParty)
    Blocked --> InProgress : Unblocked (Information/ThirdParty resolved)
    Blocked --> InProgress : Approved or Rejected by Admin (ApprovalGranted / ApprovalRejected)
    
    InProgress --> Resolved : Work Completed
    
    Resolved --> Reopened : Reopened by Creator or Admin (Reason Required)
    Reopened --> InProgress : Work Resumed
    
    Resolved --> [*] : Archival (Soft-archived to /tickets/archived)
```

### Transition Integrity Rules:
1. **`New` → `InProgress`**: Permitted by assigned specialist or Admin.
2. **`InProgress` → `Blocked`**: Requires non-empty `blockingReason` (`WaitingForApproval`, `WaitingForInformation`, or `WaitingForThirdParty`) and optional `blockingNote`.
3. **`Blocked` → `InProgress`**:
   - If blocked with `WaitingForInformation` or `WaitingForThirdParty`, unblocking can be performed by the Assignee or Admin.
   - If blocked with `WaitingForApproval`, the ticket **can only be unblocked via `POST /api/tickets/{id}/approve` or `POST /api/tickets/{id}/reject`** executed by an Admin.
4. **`InProgress` → `Resolved`**: Permitted by the Assignee or Admin upon task completion. Direct transition from `New` to `Resolved` is disallowed.
5. **`Resolved` → `Reopened`**: Permitted by the original ticket requester (Creator) or an Admin; requires a non-empty `reason`.
6. **Soft Archival**: Soft-archiving (`POST /api/tickets/{id}/archive`) is restricted to Admins. It sets `ArchivedAtUtc` and excludes the ticket from active views while preserving its full record and audit trail.

---

## 8. Audit Trail & History Payload Structure

Every state change commits a `TICKET_HISTORY` record containing JSONB delta snapshots.

| Event Type | `PreviousValue` JSONB | `NewValue` JSONB | `Reason` Field |
|---|---|---|---|
| `TicketCreated` | `null` | `{ id, title, categoryId, subCategoryId, status, priority }` | `null` |
| `TicketDetailsUpdated`| `{ title, description }` | `{ title, description }` | `null` |
| `TicketAssigned` | `{ assignedUserId: null }` | `{ assignedUserId, assigneeName }` | `null` |
| `TicketReassigned` | `{ assignedUserId, assigneeName }` | `{ assignedUserId, assigneeName }` | `null` |
| `StatusChanged` | `{ status }` | `{ status }` | Optional |
| `TicketBlocked` | `{ status }` | `{ status, reason, note }` | `null` |
| `TicketUnblocked` | `{ status, reason, note }` | `{ status }` | `null` |
| `ApprovalGranted` | `{ blockingReason }` | `{ approved: true }` | `null` |
| `PriorityChanged` | `{ priority }` | `{ priority }` | **Mandatory** |
| `CategoryChanged` | `{ categoryId }` | `{ categoryId }` | `null` |
| `SubCategoryChanged` | `{ subCategoryId }` | `{ subCategoryId }` | `null` |
| `TicketReopened` | `{ status }` | `{ status }` | **Mandatory** |
| `TicketArchived` | `null` | `{ archivedAtUtc }` | Optional |
| `TicketRestored` | `{ archivedAtUtc }` | `null` | `null` |

---

## 9. Error Handling & API Responses

The application enforces standard error responses across all tiers:

### 9.1 RFC 7807 Problem Details
Business and validation errors return standard RFC 7807 payloads:
```json
{
  "type": "https://tools.ietf.org/html/rfc7807",
  "title": "Conflict",
  "status": 409,
  "detail": "An account with this email already exists.",
  "instance": "/api/auth/register"
}
```

### 9.2 ASP.NET Core Model Validation Errors
Field validation failures return structured error dictionaries:
```json
{
  "title": "One or more validation errors occurred.",
  "status": 400,
  "errors": {
    "Email": ["The Email field is required."],
    "Password": ["The Password field must be at least 6 characters."]
  }
}
```

### 9.3 Frontend Normalization (`errorExtractor.ts`)
The frontend client passes all caught exceptions through `extractErrorMessage(error)`:
1. Checks for ASP.NET model validation dictionaries (`data.errors`).
2. Checks for custom controller messages (`data.message`).
3. Checks for RFC 7807 `detail` or `title`.
4. Checks for network connectivity drops (`error.request` or `ERR_NETWORK`).
5. Falls back to clean HTTP status code translations (never leaking stack traces).

---

## 10. Environment & Deployment Configuration

### Root Environment Configuration (`.env`)
```env
# API Binding
BASE_URL=https://localhost:7089

# Database Connection
ConnectionStrings__DefaultConnection="Host=localhost;Port=5432;Database=HelpDeskDB;Username=postgres;Password=123"

# JWT Token Configuration
Jwt__Issuer=HelpDeskSystem
Jwt__Audience=HelpDeskSystem.Client
Jwt__SigningKey=jgWd7ZjQwuz90deLENsRhhWKRx0EQ292o/49jPkquR8=

# CORS Configuration
Cors__AllowedOrigins__0=http://localhost:5173

# Bootstrap Admin Account
HELPDESK_BOOTSTRAP_ADMIN_NAME="Durgesh Kanzariya"
HELPDESK_BOOTSTRAP_ADMIN_EMAIL="durgesh.j.kanzariya@gmail.com"
HELPDESK_BOOTSTRAP_ADMIN_PASSWORD="CPJUUBGXSlT7AVUP6UxhdAV4n0A2B5NwiAlezqicM18"
```

### Frontend Configuration (`frontend/.env`)
```env
VITE_API_BASE_URL=https://localhost:7089
```

---

**Document Revision History:**
- `v1.0 (Nov 2026)`: Initial backend architecture and database schema.
- `v2.0 (Nov 2026)`: Comprehensive full-stack specification including React 19 architecture, RBAC route protection, state machines, and authentication resilience.
