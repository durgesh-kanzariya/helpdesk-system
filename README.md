# HelpDesk System (Housekeeping & Maintenance)

Full-stack HelpDesk ticketing application built with **ASP.NET Core 10**, **PostgreSQL**, **Entity Framework Core**, and **React 19 + TypeScript + Vite**. Designed for **Housekeeping & Maintenance** operations with role-based portals, SLA tracking, category-specific dynamic fields, automated workload assignment, and HTML email notifications.

---

## Architecture Overview

```text
helpdesk-system/
├── backend/                  # ASP.NET Core 10 Web API + EF Core (PostgreSQL)
│   ├── Configuration/        # .env loader, startup config validator, JwtOptions, AiOptions
│   ├── Controllers/          # Thin REST controllers (Auth, Tickets, Categories, Users, Ai, TestSupport)
│   ├── Domain/               # Constants (Roles, TicketStatuses, Priorities), ApiException, SLA & safety rules
│   ├── Extensions/           # DI registration, JWT auth & rate-limiting setup
│   ├── Middleware/           # Global ProblemDetails exception handler & security headers
│   ├── Services/             # Feature-grouped business logic (Tickets/, Auth/, Users/, Catalog/, Notifications/, Ai/)
│   ├── Validators/           # FluentValidation rules & action filter
│   ├── Models/ & Data/       # One-entity-per-file EF Core models & HelpDeskDbContext
│   ├── Migrations/           # EF Core schema migrations
│   └── HelpDeskSystem.Tests/ # xUnit + Moq unit tests with code coverage
├── frontend/                 # React 19 + Vite + TypeScript + Tailwind CSS
│   └── src/
│       ├── pages/            # Dedicated portals for Requester, Assignee, Admin, plus shared Profile & AI Assistant
│       ├── components/       # Layouts, route guards, modals, AI chat drawer, and reusable UI components
│       ├── api/ & hooks/     # Axios/Fetch clients and TanStack React Query hooks
│       └── router/           # Role-protected routes (/requester, /assignee, /admin, /assistant, /profile)
└── automation/               # Playwright API/UI/Accessibility tests & Postman/Newman suites
```

---

## Key Features

- **Three-Role Access Control (`Requester`, `Assignee`, `Admin`):**
  - Dedicated post-login portals: `/requester`, `/assignee`, and `/admin`.
  - Admin maps Assignees to specific categories and optional reporting managers.
  - Self-assignment and self-approval are blocked on both API and UI.
- **Ticket Workflow & Approvals:**
  - Enforced lifecycle: `New → InProgress → Blocked / WaitingForApproval → Resolved → Reopened → InProgress` (invalid direct transitions like `New → Resolved` return `409 Conflict`).
  - Admin **Approve** and **Reject** flows (rejection requires a reason and returns the ticket to `InProgress`).
  - Full audit trail (`TicketHistory`) recording actor name, role, email, previous/new values, and reasons.
- **Housekeeping & Maintenance Domain Features:**
  - Category-specific dynamic fields (`Building`, `Floor`, `Room`) rendered and validated only when configured on the category.
  - Assignee **Scheduled Visit Date** support per category.
  - Unique ticket reference codes (`HD-YYYY-XXXX`) and SLA deadlines (`DueAtUtc` with Overdue detection, recalculated on priority/category change and reopen).
- **Communication & Attachments:**
  - Public comments and private **Internal Notes** (hidden from Requesters).
  - File attachments on ticket creation and detail views (5 MB max, extension whitelist, stored outside web root in `App_Data/attachments`).
- **Automation & Monitoring:**
  - Workload-based **Auto-Assignment** on ticket creation and category changes (fewest open tickets in category, excluding creator).
  - Non-blocking **HTML Email Notifications** on created, assigned, status changed, resolved, reopened, approval required, and approval decision events (`smtp4dev` or Gmail SMTP).
  - Admin Operations Dashboard with Unassigned, Pending Approval, Overdue SLA, and Category breakdown reports (`/api/tickets/reports`).
- **Security, Profile & AI Assistance:**
  - JWT authentication with DB-backed active/role validation, 5-attempt account lockout (`423`), login rate limiting (`429`), security headers, `FluentValidation`, and Swagger UI (`/swagger` in Development).
  - Self-service **Profile** (`/profile`, `PATCH /api/auth/me`) across all 3 portals to update display name.
  - **AI HelpDesk Assistant** (`/assistant` + workspace floating drawer, `POST /api/ai/assist`) powered by Groq (`llama-3.1-8b-instant`) with automatic offline fallback, troubleshooting steps, and one-click ticket draft prefill (category, subcategory, subject, description, building/floor/room, safety hazard).

---

## Quick Start

### Prerequisites
- **.NET 10 SDK**
- **PostgreSQL 18** (or compatible)
- **Node.js & npm**

### 1. Configure Environment Variables
Copy `.env.example` to `.env` in the repository root (never commit `.env`):

```powershell
Copy-Item .env.example .env
```

Fill in your PostgreSQL connection string, JWT signing key (at least 32 bytes), and initial Admin bootstrap credentials.

| Variable | Description | Example |
| :--- | :--- | :--- |
| `ConnectionStrings__DefaultConnection` | PostgreSQL connection string | `Host=localhost;Port=5432;Database=HelpDeskDB;Username=postgres;Password=...` |
| `Jwt__SigningKey` | Symmetric JWT key (32+ bytes) | `replace-with-a-random-32-byte-key` |
| `Jwt__Issuer` | JWT issuer | `HelpDeskSystem` |
| `Jwt__Audience` | JWT audience | `HelpDeskSystem.Client` |
| `HELPDESK_BOOTSTRAP_ADMIN_NAME` | Initial Admin display name | `Admin User` |
| `HELPDESK_BOOTSTRAP_ADMIN_EMAIL` | Initial Admin email | `admin@example.com` |
| `HELPDESK_BOOTSTRAP_ADMIN_PASSWORD` | Initial Admin password (8–128 chars) | `StrongPass123!` |
| `Cors__AllowedOrigins__0` | Allowed frontend origin | `http://localhost:5173` |
| `Email__Enabled` | Enable SMTP email sending (`true`/`false`) | `false` |
| `Email__SmtpHost` | SMTP host (`localhost` for smtp4dev, `smtp.gmail.com` for Gmail) | `smtp.gmail.com` |
| `Email__SmtpPort` | SMTP port (`2525` for smtp4dev, `587` for Gmail) | `587` |
| `Email__UseSsl` | Enable TLS/SSL (`false` for smtp4dev, `true` for Gmail) | `true` |
| `Email__FromAddress` | Sender email address | `your.email@gmail.com` |
| `Email__FromName` | Sender display name | `HelpDesk System` |
| `Email__Username` | SMTP username (for Gmail/authenticated SMTP) | `your.email@gmail.com` |
| `Email__Password` | SMTP password or 16-char Gmail App Password | `your-app-password` |
| `Ai__Enabled` | Enable Groq AI HelpDesk Assistant (`true`/`false`) | `true` |
| `Ai__GroqApiKey` | Groq API key for AI troubleshooting & ticket prefill | `gsk_...` |
| `Ai__Model` | Groq chat model ID | `llama-3.1-8b-instant` |

### 2. Apply Migrations & Bootstrap Initial Admin
```powershell
dotnet ef database update --project backend/HelpDeskSystem.csproj --startup-project backend/HelpDeskSystem.csproj
dotnet run --project backend/HelpDeskSystem.csproj -- --bootstrap-admin
```

### 3. Start Backend & Frontend
```powershell
# Terminal 1 — Backend API (http://localhost:5120, Swagger at /swagger)
dotnet run --project backend/HelpDeskSystem.csproj --launch-profile http

# Terminal 2 — React Frontend (http://localhost:5173)
npm --prefix frontend run dev
```

*(Optional local email testing with `smtp4dev`: run `smtp4dev --smtpport 2525 --urls http://localhost:5000` — [appsettings.Development.json](backend/appsettings.Development.json) is pre-configured for `localhost:2525` when `.env` does not override `Email__*`.)*

---

## Testing & Verification

```powershell
# Backend build
dotnet build backend/HelpDeskSystem.csproj

# xUnit + Moq unit tests with coverage
dotnet test backend/HelpDeskSystem.Tests/HelpDeskSystem.Tests.csproj --collect:"XPlat Code Coverage"

# Frontend TypeScript check & Vite build
npm --prefix frontend run build

# Playwright API tests (isolated disposable PostgreSQL database)
npm run test:api

# Full Playwright QA suite (API + Chromium UI smoke + WCAG 2.2 accessibility)
npx playwright test
```

---

## Documentation
- [Architecture](docs/architecture.md)
- [Database Schema](docs/database-schema.md)
- [Ticket Workflow](docs/ticket-workflow.md)
- [Authorization Matrix](docs/authorization-matrix.md)
- [API Endpoints](docs/api-endpoints.md)
- [Development Setup](docs/development-setup.md)

---

## Known Issues & Deferred Items
- **Frontend Stack:** Built with React 19 + Vite + TypeScript (instead of Angular).
- **Deferred Features:** Safety-hazard automatic `High` priority rule and Docker Compose / `v1.0` release packaging are planned for a later iteration.
- **Postman Collection:** The Playwright API & UI suites are updated for the 3-role model; the legacy Postman collection in `automation/postman/` may still reference the earlier `Employee` role.
