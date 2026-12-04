# HelpDesk Application
## User Stories & Acceptance Criteria

**Project:** HelpDesk – Ticket Management System  
**Document Type:** User Stories  

---

## 1. Project Overview

The HelpDesk application is a centralized, enterprise ticket management system designed to help employees raise, track, and manage technical support requests.

Administrators manage ticket queues, assign requests to specialists, oversee the service catalog (categories and subcategories), manage user roles and account statuses, execute approval workflows, and inspect audit activity.

The system is built on a decoupled architecture:
- **Backend:** ASP.NET Core Web API, Entity Framework Core, PostgreSQL, JWT Authentication.
- **Frontend:** React 19, TypeScript (Strict Mode), Vite, Tailwind CSS, TanStack Query, Axios.

---

## 2. User Roles & Permission Matrix

The application enforces role-based access control (RBAC) with exactly two user roles:

| Role | Core Responsibilities |
|---|---|
| **Employee** | Create support tickets, view personal requests, inspect tasks assigned to them, update status of assigned tickets, reopen resolved requests created by them. |
| **Admin** | Global ticket queue oversight, specialist assignments, status overrides, priority updates, category reassignment, blocked ticket approvals, ticket archiving/restoration, service catalog management, and user account management. |

### Role Permissions Summary

| Feature / Action | Employee | Admin |
|---|:---:|:---:|
| Register Corporate Account (Public) | ✅ (Auto-assigned) | ❌ (Promoted by Admin or Bootstrapped) |
| Log In & Receive JWT Session | ✅ | ✅ |
| View Personal Submitted Requests (`/requests`) | ✅ | ❌ (Admin uses `/admin/tickets`) |
| View Assigned Tasks (`/assigned`) | ✅ | ❌ (Admin console tracks all queues) |
| Submit New Support Request (`/requests/new`) | ✅ | ❌ (Reserved for Employee Portal) |
| Edit Ticket Subject & Description | ✅ (Only while in `New` status) | ✅ (Always) |
| Transition Assigned Ticket Status (`InProgress`, `Blocked`, `Resolved`) | ✅ (If Assigned) | ✅ (All Tickets) |
| Reopen Resolved Ticket | ✅ (If Creator) | ✅ (All Tickets) |
| Grant Ticket Approval (`Approve`) | ❌ | ✅ |
| Change Ticket Priority | ❌ | ✅ (Requires mandatory reason) |
| Reassign Ticket Specialist | ❌ | ✅ |
| Soft-Archive & Restore Tickets | ❌ | ✅ |
| Manage Service Catalog (Categories & Subcategories) | ❌ | ✅ |
| Manage User Roles & Account Activation | ❌ | ✅ |
| Access Admin Console Routes (`/admin/*`) | ❌ (Redirected to `/403`) | ✅ |
| Access Employee Routes (`/dashboard`, `/requests/*`, `/assigned`) | ✅ | ❌ (Redirected to `/403`) |

---

## 3. Epics and User Stories

### EPIC 1 – Authentication, Session Management & RBAC

#### US-01: User Login
**As a** corporate user (Employee or Admin),  
**I want to** authenticate using my corporate email and password,  
**So that** I receive a secure JWT access token and can access my designated portal.

**Acceptance Criteria:**
- **Given** valid credentials, **When** submitted to `POST /api/auth/login`, **Then** return `200 OK` with an `accessToken` (valid for 60 minutes), expiration timestamp (`expiresAtUtc`), and user profile (`id`, `name`, `email`, `role`).
- **Given** invalid email or password, **When** submitted, **Then** return `401 Unauthorized` with `{ message: "Invalid email or password." }`.
- **Given** a deactivated account, **When** login is attempted, **Then** return `401 Unauthorized`.
- **Given** successful authentication, **Then** store the token in secure namespaced storage (`helpdesk_token`) and redirect Admins to `/admin` and Employees to `/dashboard`.
- **Given** a preserved deep-link destination (`state.from`), **When** login succeeds, **Then** redirect to that target path if permitted by role.

#### US-02: Employee Self-Registration & Automatic Onboarding
**As a** new corporate employee,  
**I want to** register for a HelpDesk account and be automatically logged in,  
**So that** I can immediately access the employee dashboard without duplicate login steps.

**Acceptance Criteria:**
- **Given** full name, corporate email, and password (minimum 6 characters), **When** submitted to `POST /api/auth/register`, **Then** create the account with role strictly forced to `Employee`.
- **Given** public registration, **Then** the UI must never display an Admin role selector.
- **Given** an email already present in the database, **When** registration is attempted, **Then** return `409 Conflict` with `{ message: "An account with this email already exists." }`.
- **Given** successful registration (`201 Created`), **Then** the frontend automatically executes `login()` in-memory with the submitted credentials, establishes the session, and navigates to `/dashboard`.
- **Given** successful registration but a subsequent login failure, **Then** display an informational message confirming account creation and provide a one-click link to the login screen.
- **Given** client-side memory cleanup, **Then** passwords must never be stored in `localStorage`, `sessionStorage`, or cookies.

#### US-03: Session Validation, Offline Recovery & Expiry
**As an** authenticated user,  
**I want** my session to persist across browser refreshes and gracefully handle expiration,  
**So that** my working context is maintained securely.

**Acceptance Criteria:**
- **Given** a stored token on application startup, **When** initialized, **Then** validate claims against `GET /api/auth/me`.
- **Given** token validation returns `401 Unauthorized`, **Then** clear the session and redirect to `/login?expired=true`.
- **Given** a temporary network failure during session validation, **Then** retain the stored token without silently granting unauthorized access; display a "Backend Service Unreachable" screen with a **Retry Connection** button.
- **Given** active navigation, **Then** an expired token returned on any authenticated API call must purge storage and dispatch a single redirect to `/login?expired=true` without infinite loops.

#### US-04: Strict Role-Based Route Protection (RBAC)
**As a** system security stakeholder,  
**I want** the frontend and backend to strictly enforce role boundaries,  
**So that** Employees cannot inspect administrative consoles and Admins are separated from Employee workspaces.

**Acceptance Criteria:**
- **Given** an unauthenticated visitor, **When** accessing any route under `/dashboard`, `/requests/*`, `/assigned`, or `/admin/*`, **Then** redirect to `/login` preserving target path.
- **Given** an authenticated Employee, **When** accessing `/admin` or any `/admin/*` sub-route, **Then** block rendering and navigate to `/403 Forbidden`.
- **Given** an authenticated Admin, **When** accessing `/dashboard`, `/requests/*`, or `/assigned`, **Then** block rendering and navigate to `/403 Forbidden`.
- **Given** an authenticated user visiting `/login`, `/register`, or `/`, **Then** redirect immediately to their respective portal (`/admin` for Admins, `/dashboard` for Employees).
- **Given** session initialization in progress (`isLoading: true`), **Then** render a loading indicator with zero flash of unauthorized UI content.

---

### EPIC 2 – Employee Support Workflows

#### US-05: View Employee Dashboard
**As an** employee,  
**I want to** view my personal dashboard overview,  
**So that** I can track my active support requests and high-level ticket metrics.

**Acceptance Criteria:**
- **Given** a logged-in employee, **Then** display a personalized greeting: `Welcome back, <User Full Name>`.
- **Given** ticket metrics, **Then** display summary counts for Total Requests, Open Requests, In Progress, and Resolved tickets.
- **Given** a newly registered employee with no tickets, **Then** display authentic zero counts (`0`) and render an honest empty state with a "Submit New Ticket" action.
- **Given** recent tickets, **Then** display a table of the 5 most recently updated requests with ID, Title, Category, Status badge, Priority badge, and Created Date.

#### US-06: Create Support Ticket with Category Inheritance
**As an** employee,  
**I want to** submit a new support request with hierarchical category selection,  
**So that** my issue is routed to the correct department with an automated baseline priority.

**Acceptance Criteria:**
- **Given** the new ticket form (`/requests/new`), **When** selecting a parent Category, **Then** dynamically filter available Subcategories belonging to that parent.
- **Given** a selected Subcategory, **Then** display an automated default priority inheritance badge (e.g. `High`, `Medium`, `Low`, `Critical`).
- **Given** mandatory validation, **Then** Title (max 200 chars), Description, Category ID, and Subcategory ID are required.
- **Given** valid submission, **Then** issue `POST /api/tickets` and create the ticket with:
  - Initial status set to `New`.
  - Baseline priority inherited from subcategory `defaultPriority`.
  - `createdByUserId` set to authenticated user's ID.
  - `assignedUserId` set to `null` (Unassigned).
  - Initial `TicketCreated` audit history entry generated.
- **Given** creation success (`201 Created`), **Then** navigate to `/requests` or the newly created ticket view.

#### US-07: View Submitted Requests ("My Requests")
**As an** employee,  
**I want to** browse all support requests submitted by my account,  
**So that** I can monitor progress, responses, and resolutions.

**Acceptance Criteria:**
- **Given** `/requests`, **Then** query `GET /api/tickets/my-requests`.
- **Given** the response, **Then** display only tickets where `createdByUserId == currentUserId`.
- **Given** ticket columns, **Then** show ID, Subject & Category, Assigned Specialist (or "Unassigned"), Status, Priority, and Created Date.
- **Given** clicking any row, **Then** navigate to `/requests/:id`.

#### US-08: View Assigned Specialist Tasks ("Assigned to Me")
**As an** employee who has been assigned a support task,  
**I want to** view tickets assigned to me,  
**So that** I can fulfill technical responsibilities and resolve issues.

**Acceptance Criteria:**
- **Given** `/assigned`, **Then** query `GET /api/tickets/assigned-to-me`.
- **Given** the response, **Then** display only active tickets where `assignedUserId == currentUserId`.
- **Given** an employee with no assigned tickets, **Then** render an empty state: "No assigned tasks".
- **Given** clicking a row, **Then** open the ticket details view.

#### US-09: Edit Ticket Details (Subject & Description)
**As an** employee (requester),  
**I want to** edit the subject or description of my ticket while it is in `New` status,  
**So that** I can correct typos or add details before work begins.

**Acceptance Criteria:**
- **Given** a ticket in status `New`, **When** the requester submits `PATCH /api/tickets/{id}/details`, **Then** update the record and record a `TicketDetailsUpdated` event in history.
- **Given** a ticket in `InProgress`, `Blocked`, or `Resolved`, **When** the original requester attempts to edit details, **Then** return `409 Conflict`.
- **Given** an Assignee or Admin, **When** editing details on an active ticket, **Then** allow the update and record the actor in history.

---

### EPIC 3 – Admin Operations & Ticket Administration

#### US-10: View Admin Operations Dashboard
**As an** administrator,  
**I want to** monitor global system queues, active ticket volumes, and status distributions,  
**So that** I have operational visibility across all corporate departments.

**Acceptance Criteria:**
- **Given** `/admin`, **Then** display high-level KPI cards: Total Active Tickets, New, In Progress, Blocked, and Resolved.
- **Given** status metrics, **Then** render a normalized visual distribution progress bar with color-coded legend (New: Blue, In Progress: Amber, Blocked: Rose, Resolved: Emerald).
- **Given** recent tickets, **Then** display global tickets logged across all employees with quick navigation to `/admin/tickets`.

#### US-11: Global Ticket Queue & Searching
**As an** administrator,  
**I want to** inspect all tickets logged across the entire organization,  
**So that** I can triage, assign, and audit workload.

**Acceptance Criteria:**
- **Given** `/admin/tickets`, **Then** query `GET /api/tickets` with pagination and optional filters (`status`, `priority`, `categoryId`, `subCategoryId`, `assigneeId`).
- **Given** any ticket in the system, **Then** display ID, Subject & Requester, Assigned Staff, Status badge, Priority badge, and Logged Date.
- **Given** clicking a row, **Then** navigate to `/admin/tickets/:id`.

#### US-12: Assign Ticket to Specialist
**As an** administrator,  
**I want to** assign a ticket to an active employee or unassign it,  
**So that** accountability for issue resolution is formally delegated.

**Acceptance Criteria:**
- **Given** `PATCH /api/tickets/{id}/assignment` with `{ assignedUserId: number | null }`, **When** executed by an Admin:
  - Validate that `assignedUserId` belongs to an active user with role `Employee`.
  - Self-assignment to Admin accounts is rejected (`400 Bad Request`).
  - If previously unassigned, generate a `TicketAssigned` history entry.
  - If reassigning to a different employee, generate a `TicketReassigned` history entry with previous and new assignee IDs.
  - If `assignedUserId` is `null`, unassign the ticket.

#### US-13: Manage Ticket Status & Lifecycle Transitions
**As an** assigned specialist or administrator,  
**I want to** transition a ticket's status through allowed lifecycle phases,  
**So that** progress is accurately tracked in compliance with business rules.

**Acceptance Criteria:**
- Supported Ticket Statuses: `New`, `InProgress`, `Blocked`, `Resolved`, `Reopened`.
- **Allowed Transitions:**
  - `New` → `InProgress` (Starting work)
  - `InProgress` → `Blocked` (Requires mandatory `blockingReason`: `WaitingForApproval`, `WaitingForInformation`, or `WaitingForThirdParty`, plus optional `blockingNote`)
  - `InProgress` → `Resolved` (Work completed)
  - `Blocked` → `InProgress` (Unblocked or info received)
  - `Resolved` → `Reopened` (Permitted by ticket Creator or Admin only)
- **Disallowed Transitions:**
  - `New` directly to `Resolved` (Rejected: must move through `InProgress`).
  - Direct transition to `Blocked` without moving to `InProgress` first.
  - Transitioning an archived ticket (Rejected: `409 Conflict`).
- **Given** any valid status update (`PATCH /api/tickets/{id}/status`), **Then** record a `StatusChanged`, `TicketBlocked`, or `TicketUnblocked` audit entry.

#### US-14: Admin Approval for Blocked Tickets
**As an** administrator,  
**I want to** formally approve tickets that are blocked waiting for approval,  
**So that** budgetary, hardware, or access requests can proceed to execution.

**Acceptance Criteria:**
- **Given** a ticket in status `Blocked` with reason `WaitingForApproval`, **When** an Admin calls `POST /api/tickets/{id}/approve`:
  - Transition status to `InProgress`.
  - Clear `blockingReason` and `blockingNote`.
  - Record an `ApprovalGranted` event in ticket history capturing the approving Admin's ID and timestamp.
- **Given** a ticket NOT blocked with `WaitingForApproval`, **When** approval is attempted, **Then** return `409 Conflict` ("Ticket is not waiting for approval").

#### US-15: Override Ticket Priority with Mandatory Reason
**As an** assigned specialist or administrator,  
**I want to** adjust ticket priority (`Critical`, `High`, `Medium`, `Low`) with an explicit reason,  
**So that** business urgency changes are documented and auditable.

**Acceptance Criteria:**
- **Given** `PATCH /api/tickets/{id}/priority`, **Then** `priority` and a non-empty `reason` string are mandatory.
- **Given** a valid request, **Then** update ticket priority and record a `PriorityChanged` event in history documenting the previous priority, new priority, and reason.

#### US-16: Soft-Archive and Restore Completed Tickets
**As an** administrator,  
**I want to** soft-archive closed or inactive tickets and restore them if necessary,  
**So that** the active queue remains uncluttered without permanently deleting data.

**Acceptance Criteria:**
- **Given** `POST /api/tickets/{id}/archive` with optional `reason`, **When** executed by an Admin:
  - Set `archivedAtUtc` timestamp.
  - Ticket is excluded from default active ticket queries.
  - Record a `TicketArchived` event in history.
- **Given** an already archived ticket, **When** archive is called again, **Then** return `409 Conflict`.
- **Given** `POST /api/tickets/{id}/restore`, **When** executed by an Admin:
  - Set `archivedAtUtc` to `null`.
  - Ticket reappears in active views.
  - Record a `TicketRestored` event in history.
- **Given** `/admin/tickets/archived`, **Then** display all tickets where `archivedAtUtc IS NOT NULL`.

---

### EPIC 4 – Service Catalog (Category & Subcategory Management)

#### US-17: View Categories & Subcategories
**As an** administrator or employee,  
**I want to** view the service catalog hierarchy,  
**So that** tickets can be categorized consistently.

**Acceptance Criteria:**
- **Given** `GET /api/categories`, **Then** return active categories for Employees, and all categories (active and inactive) for Admins.
- **Given** `GET /api/categories/{id}/subcategories`, **Then** return associated subcategories with their `defaultPriority` and `isActive` status.

#### US-18: Admin Category Management
**As an** administrator,  
**I want to** create, rename, and toggle activation of top-level categories,  
**So that** the organization's support departments are maintained.

**Acceptance Criteria:**
- **Given** `POST /api/categories` with `{ name }`:
  - Validate non-empty name.
  - Enforce case-insensitive uniqueness (`409 Conflict` on duplicates).
  - Return `201 Created` with new category ID.
- **Given** `PUT /api/categories/{id}` with `{ name }`: Update category title.
- **Given** `PATCH /api/categories/{id}/active` with `{ isActive: boolean }`:
  - Toggle active state. Deactivating a parent category prevents employees from selecting it for new tickets.

#### US-19: Admin Subcategory Management & Baseline Priority
**As an** administrator,  
**I want to** create, update, and set default priorities on subcategories,  
**So that** incoming tickets are automatically assigned proper SLA severities.

**Acceptance Criteria:**
- **Given** `POST /api/categories/{categoryId}/subcategories` with `{ name, defaultPriority? }`:
  - Create subcategory under parent category.
  - Enforce subcategory name uniqueness within the parent category.
  - Set `defaultPriority` (defaults to `Medium` if omitted).
- **Given** `PUT /api/subcategories/{id}`: Update subcategory name and default priority.
- **Given** `PATCH /api/subcategories/{id}/active` with `{ isActive: boolean }`: Toggle subcategory availability.
- **Given** `PATCH /api/subcategories/{id}/default-priority` with `{ defaultPriority }`: Update default priority.

---

### EPIC 5 – User & Identity Administration

#### US-20: View User Directory
**As an** administrator,  
**I want to** inspect registered user accounts and their operational workload,  
**So that** I can evaluate staff capacity and manage privileges.

**Acceptance Criteria:**
- **Given** `GET /api/users` with query pagination (`?page=1&pageSize=25`), **When** executed by an Admin:
  - Return `PageResponse<AdminUserResponse>` containing `id`, `name`, `email`, `role`, `isActive`, and `openAssignedTicketsCount`.
  - Passwords, password hashes, and security tokens must never be exposed.

#### US-21: Update User Role (Promotion / Demotion)
**As an** administrator,  
**I want to** promote an Employee to Admin or demote an Admin to Employee,  
**So that** system permissions reflect organizational responsibilities.

**Acceptance Criteria:**
- **Given** `PATCH /api/users/{id}/role` with `{ role: "Employee" | "Admin" }`:
  - Update user role.
  - Return `204 No Content`.
- **Given** an attempt to demote the **last active Admin** in the system, **Then** reject the request with `409 Conflict` ("Cannot demote the last remaining Administrator").

#### US-22: Toggle User Active Status (Deactivation / Reactivation)
**As an** administrator,  
**I want to** deactivate employee accounts when staff depart,  
**So that** former staff can no longer authenticate or access corporate data.

**Acceptance Criteria:**
- **Given** `PATCH /api/users/{id}/active` with `{ isActive: boolean }`:
  - Update account status.
- **Given** an attempt to deactivate the **last active Admin**, **Then** return `409 Conflict`.
- **Given** a deactivated user whose JWT is still within its 60-minute lifetime, **Then** backend `OnTokenValidated` middleware checks the database on every authenticated request and immediately rejects subsequent calls with `401 Unauthorized`.

---

### EPIC 6 – Audit Trail & Chronological History

#### US-23: Immutable Ticket Audit History
**As a** compliance stakeholder or administrator,  
**I want to** inspect the full immutable chronological event history of any ticket,  
**So that** all modifications, assignments, approvals, and status transitions are accountable.

**Acceptance Criteria:**
- **Given** `GET /api/tickets/{id}/history`, **When** accessed by the ticket Creator, Assignee, or Admin:
  - Return chronological array of `HistoryResponse` objects.
  - Each record must include `id`, `ticketId`, `actorUserId`, `actorName`, `eventType`, `previousValue` (JSON delta), `newValue` (JSON delta), `reason`, and `occurredAtUtc`.
- **Supported Audit Event Types:**
  - `TicketCreated`
  - `TicketDetailsUpdated`
  - `TicketAssigned`
  - `TicketReassigned`
  - `TicketBlocked`
  - `TicketUnblocked`
  - `StatusChanged`
  - `TicketReopened`
  - `PriorityChanged`
  - `CategoryChanged`
  - `SubCategoryChanged`
  - `ApprovalGranted`
  - `TicketArchived`
  - `TicketRestored`
- **Given** a soft-archived ticket, **Then** its history remains completely intact and retrievable upon restoration.

---

## 4. Comprehensive Business Rules

1. **Role Boundary:** Exactly two user roles exist: `Employee` and `Admin`.
2. **Public Registration:** Public registration automatically provisions `Employee` accounts. Admin privileges cannot be requested or self-assigned during registration.
3. **Admin Promotion:** Admin accounts are created via the initial startup bootstrap routine (`--bootstrap-admin`) or promoted by an existing Administrator.
4. **Last Admin Protection:** The system strictly prohibits deactivating or demoting the last active Administrator in the database.
5. **Session Expiration:** JWT tokens expire exactly 60 minutes after generation. There is no silent refresh endpoint; expired sessions require re-authentication.
6. **Active Session Invalidation:** Deactivating a user or altering their role takes effect immediately across all active JWT sessions via backend database validation on every request (`OnTokenValidated`).
7. **Category Hierarchy:** Every ticket must link to a valid parent Category and Subcategory. Subcategories must belong to their specified parent category.
8. **Automated Baseline Priority:** Initial ticket priority is inherited automatically from the selected subcategory's `defaultPriority`.
9. **Priority Override:** Changing ticket priority after creation requires Admin or Assignee privileges and a mandatory non-empty business justification `reason`.
10. **Details Immutability:** Ticket requesters can edit title and description only while the ticket remains in `New` status. Once `InProgress` or `Blocked`, only the Assignee or Admin may edit details.
11. **Specialist Assignment:** Tickets can only be assigned to active accounts holding the `Employee` role. Admins cannot be assigned tickets.
12. **Status Transition Integrity:**
    - Tickets cannot jump directly from `New` to `Resolved` without being moved to `InProgress`.
    - Blocking a ticket requires an explicit reason (`WaitingForApproval`, `WaitingForInformation`, or `WaitingForThirdParty`).
    - Tickets blocked with `WaitingForApproval` can only be transitioned back to `InProgress` via formal Admin approval (`POST /api/tickets/{id}/approve`).
13. **Reopening Rules:** Only the original ticket requester (Creator) or an Admin may reopen a `Resolved` ticket.
14. **Non-Destructive Deletion:** Tickets cannot be hard-deleted via API. Completed or stale tickets are soft-archived (`archivedAtUtc`) and can be restored.
15. **Full Auditability:** Every assignment, priority change, status change, and approval produces an immutable historical snapshot entry with actor metadata and UTC timestamp.
16. **API Response Standardization:** All validation and business exceptions follow RFC 7807 Problem Details (`{ type, title, status, detail, instance }`) or structured ASP.NET validation error dictionaries.

---

## 5. Architectural & Functional Decisions Finalized

The following decisions (formerly open questions) have been resolved and aligned with the backend implementation:

| # | Topic | Final Architectural Decision |
|---|---|---|
| **1** | Ticket Comments vs History | Replaced open commenting with an immutable, structured Audit Trail (`/api/tickets/{id}/history`) capturing structured JSON delta snapshots for every state transition and priority reason. |
| **2** | Ticket Detail Editing | Requesters can edit title/description only while the ticket is in `New` status. Once work commences, editing details is restricted to the Assignee and Admins. |
| **3** | Ticket Lifecycle | Standardized five-state machine: `New` → `InProgress` ↔ `Blocked` → `Resolved` ↔ `Reopened`. Direct `New` → `Resolved` is disallowed. |
| **4** | Specialist Work Assignment | Assignment is an administrative action. Only active users with role `Employee` can be assignees. Requesters and assignees remain distinct entities. |
| **5** | Catalog Archiving | Categories and subcategories utilize active status toggling (`isActive: boolean`). Deactivated items remain preserved for existing ticket history but are excluded from new ticket creation forms. |
| **6** | Approval Workflows | Standardized via `Blocked` with `WaitingForApproval`. Dedicated endpoint `POST /api/tickets/{id}/approve` transitions the ticket to `InProgress` and logs `ApprovalGranted`. |
| **7** | Safe Session Offline Behavior | Network failure during startup produces an explicit `isServerUnreachable` state with `user: null`, preventing unauthorized access without deleting the stored JWT token. |

---

## 6. Future Enhancements (Phase 6+)

The following capabilities are architecturally accommodated but scheduled for future milestones:
- Outbound SMTP email notifications for assignment and status changes.
- SLA expiration countdown timers and automatic escalation flags.
- Secure binary attachment uploads (e.g., screenshots, log files) stored in S3/Blob storage.
- Custom Webhook event dispatchers for Slack/Teams incident channel integration.
- Advanced CSV/Excel audit log export for compliance reporting.

---

**Aligned With:** ASP.NET Core Web API Backend (`HelpDeskSystem.csproj`) & React 19 Frontend (`helpdesk-frontend`)  
**Maintained by:** Durgesh Kanjariya
