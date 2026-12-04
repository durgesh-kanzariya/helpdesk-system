# API endpoints

All bodies and responses are JSON. Authenticated routes use `Authorization: Bearer <token>`. List responses are `{ items, page, pageSize, total }`. Validation uses Problem Details; common statuses are `400` validation/database rule, `401` missing/invalid token, `403` forbidden, `404` missing or inaccessible ticket, and `409` conflict/workflow/duplicate name.

## Authentication

| Method and path | Access | Purpose |
| --- | --- | --- |
| `POST /api/auth/register` | Public | Register Employee (`name,email,password`) |
| `POST /api/auth/login` | Public | Authenticate (`email,password`), returns access token |
| `GET /api/auth/me` | Authenticated | Current identity and role |

JWT logout is client-side: discard the bearer token. Deactivation and role changes immediately invalidate existing tokens.

## Users (Admin)

| Method and path | Purpose |
| --- | --- |
| `GET /api/users?page=1&pageSize=25` | Paginated user list, including active assignment count |
| `GET /api/users/{id}` | User details (no password data) |
| `PATCH /api/users/{id}/active` | `{ "isActive": true|false }` |
| `PATCH /api/users/{id}/role` | `{ "role": "Employee"|"Admin" }` |

The last active Admin cannot be demoted or deactivated.

## Tickets

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /api/tickets` | All roles | Paginated visible tickets; optional `status`, `priority`, `categoryId`, `subCategoryId`, `assigneeId`, `fromUtc`, `toUtc` |
| `GET /api/tickets/my-requests` | All roles | Requester's own tickets |
| `GET /api/tickets/assigned-to-me` | All roles | Tickets assigned to current Employee |
| `GET /api/tickets/archived` | Admin | Paginated archived tickets |
| `GET /api/tickets/{id}` | Authorized user | Ticket details; Admin can inspect archived ticket |
| `POST /api/tickets` | All roles | Create `{title,description,categoryId,subCategoryId}` |
| `PATCH /api/tickets/{id}/details` | Requester/assignee/Admin per workflow | `{title?,description?}` |
| `PATCH /api/tickets/{id}/assignment` | Admin | `{assignedUserId:number|null}` |
| `PATCH /api/tickets/{id}/status` | Assigned Employee/Admin; requester/Admin for reopen | `{status,blockingReason?,blockingNote?,reason?}` |
| `PATCH /api/tickets/{id}/priority` | Assigned Employee/Admin | `{priority,reason}` |
| `PATCH /api/tickets/{id}/category` | Assigned Employee/Admin | `{categoryId,subCategoryId}` |
| `POST /api/tickets/{id}/approve` | Admin | Grant approval and unblock approval wait |
| `POST /api/tickets/{id}/archive` | Admin | Optional `{reason}`; soft archive |
| `POST /api/tickets/{id}/restore` | Admin | Restore archived ticket |
| `GET /api/tickets/{id}/history` | Authorized user/Admin | Ordered append-only history |

## Categories and subcategories

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /api/categories` | Authenticated | Active categories for Employees; all for Admin |
| `GET /api/categories/{id}` | Authenticated | Category details |
| `POST /api/categories` | Admin | Create `{name}` |
| `PUT /api/categories/{id}` | Admin | Rename `{name}` |
| `PATCH /api/categories/{id}/active` | Admin | `{isActive}` |
| `GET /api/categories/{categoryId}/subcategories` | Authenticated | Active options for Employees; all for Admin |
| `POST /api/categories/{categoryId}/subcategories` | Admin | Create `{name,defaultPriority?}` (default `Medium`) |
| `PUT /api/subcategories/{id}` | Admin | Update `{name,defaultPriority?}`; parent is immutable |
| `PATCH /api/subcategories/{id}/active` | Admin | `{isActive}` |
| `PATCH /api/subcategories/{id}/default-priority` | Admin | `{defaultPriority}` |

Category names are globally unique after trim/case normalization. Subcategory names are unique within the parent category; same name in another category is allowed.
