# API endpoints

All bodies and responses are JSON (except multipart file uploads and binary attachment downloads). Authenticated routes use `Authorization: Bearer <token>`. List responses are `{ items, page, pageSize, total }`. Validation uses Problem Details (`FluentValidation` + DataAnnotations); common statuses are `400` validation/database rule, `401` missing/invalid token, `403` forbidden, `404` missing or inaccessible ticket, `409` conflict/workflow/duplicate name, `423` account locked, and `429` rate limit exceeded.

## Authentication

| Method and path | Access | Purpose |
| --- | --- | --- |
| `POST /api/auth/register` | Public | Register Requester (`name,email,password`) |
| `POST /api/auth/login` | Public (rate-limited) | Authenticate (`email,password`), returns access token; locks account (`423`) after 5 failed attempts |
| `GET /api/auth/me` | Authenticated | Current identity and role |

JWT logout is client-side: discard the bearer token. Deactivation and role changes immediately invalidate existing tokens.

## Users (Admin)

| Method and path | Purpose |
| --- | --- |
| `GET /api/users?page=1&pageSize=25` | Paginated user list, including active assignment count, reporting manager, and assigned categories |
| `GET /api/users/{id}` | User details (no password data) |
| `PATCH /api/users/{id}/active` | `{ "isActive": true|false }` |
| `PATCH /api/users/{id}/role` | `{ "role": "Requester"|"Assignee"|"Admin" }` |
| `PUT /api/users/{id}/categories` | `{ "categoryIds": number[] }` (Assignees only) |
| `PATCH /api/users/{id}/manager` | `{ "reportingManagerId": number|null }` |

The last active Admin cannot be demoted or deactivated.

## Tickets

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /api/tickets` | All roles | Paginated visible tickets; optional `status`, `priority`, `categoryId`, `subCategoryId`, `assigneeId`, `fromUtc`, `toUtc` |
| `GET /api/tickets/my-requests` | All roles | Requester's own tickets |
| `GET /api/tickets/assigned-to-me` | All roles | Tickets assigned to current user |
| `GET /api/tickets/archived` | Admin | Paginated archived tickets |
| `GET /api/tickets/reports` | Admin | Unassigned, pending approval, overdue SLA, and category-level volume breakdown |
| `GET /api/tickets/{id}` | Authorized user | Ticket details (`referenceCode`, `customFields`, `scheduledVisitDateUtc`, `dueAtUtc`, `isOverdue`); Admin can inspect archived |
| `POST /api/tickets` | All roles | Create `{title,description,categoryId,subCategoryId,customFields?}` (auto-assigns to category Assignee) |
| `PATCH /api/tickets/{id}/details` | Requester/assignee/Admin per workflow | `{title?,description?}` |
| `PATCH /api/tickets/{id}/assignment` | Admin | `{assignedUserId:number|null}` (must be active `Assignee` in ticket's category, never creator or self) |
| `PATCH /api/tickets/{id}/status` | Assigned Assignee/Admin; requester/Admin for reopen | `{status,blockingReason?,blockingNote?,reason?}` |
| `PATCH /api/tickets/{id}/priority` | Assigned Assignee/Admin | `{priority,reason}` (recalculates SLA deadline) |
| `PATCH /api/tickets/{id}/category` | Assigned Assignee/Admin | `{categoryId,subCategoryId}` (auto-reassigns if current Assignee is not in target category) |
| `PATCH /api/tickets/{id}/scheduled-visit` | Assigned Assignee/Admin | `{scheduledVisitDateUtc}` (when category enables scheduled visits) |
| `POST /api/tickets/{id}/approve` | Admin | Grant approval and unblock `WaitingForApproval` (self-approval blocked `403`) |
| `POST /api/tickets/{id}/reject` | Admin | Reject approval with `{reason}` and return ticket to `InProgress` (self-rejection blocked `403`) |
| `POST /api/tickets/{id}/archive` | Admin | Optional `{reason}`; soft archive |
| `POST /api/tickets/{id}/restore` | Admin | Restore archived ticket |
| `GET /api/tickets/{id}/history` | Authorized user/Admin | Ordered append-only history (`actorName`, `actorEmail`, `actorRole`) |
| `GET /api/tickets/{id}/comments` | Authorized user/Admin | Ticket comments (`isInternal` hidden from Requesters) |
| `POST /api/tickets/{id}/comments` | Authorized user/Admin | `{body,isInternal?}` (`isInternal` allowed for Assignee/Admin only) |
| `GET /api/tickets/{id}/attachments` | Authorized user/Admin | List ticket attachments |
| `POST /api/tickets/{id}/attachments` | Authorized user/Admin | Multipart `file` upload (max 5 MB, extension whitelist, stored outside web root) |
| `GET /api/tickets/{id}/attachments/{attachmentId}/download` | Authorized user/Admin | Download attachment file |

## Categories and subcategories

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /api/categories` | Authenticated | Active categories for Requester/Assignee; all for Admin |
| `GET /api/categories/{id}` | Authenticated | Category details |
| `POST /api/categories` | Admin | Create `{name,description?,supportsScheduledVisit?,fieldSchema?,slaHours?}` |
| `PUT /api/categories/{id}` | Admin | Update category settings |
| `PATCH /api/categories/{id}/active` | Admin | `{isActive}` |
| `GET /api/categories/{categoryId}/subcategories` | Authenticated | Active options for Requester/Assignee; all for Admin |
| `POST /api/categories/{categoryId}/subcategories` | Admin | Create `{name,defaultPriority?,description?}` (default `Medium`) |
| `PUT /api/subcategories/{id}` | Admin | Update `{name,defaultPriority?,description?}`; parent is immutable |
| `PATCH /api/subcategories/{id}/active` | Admin | `{isActive}` |
| `PATCH /api/subcategories/{id}/default-priority` | Admin | `{defaultPriority}` |

## Test Support (Development / Testing only)

| Method and path | Access | Purpose |
| --- | --- | --- |
| `POST /api/test/reset-seed` | Anonymous in `Development`/`Testing` (`404` otherwise) | Reset database and seed 3 roles + `Housekeeping & Maintenance` catalog |

Category names are globally unique after trim/case normalization. Subcategory names are unique within the parent category; same name in another category is allowed.
