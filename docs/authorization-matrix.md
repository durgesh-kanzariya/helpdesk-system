# Authorization matrix

Every non-authentication API requires a valid JWT. Admin routes also have a service-level check where ticket access or workflow rules apply.

| Capability | Requester | Assignee | Admin |
| --- | --- | --- | --- |
| Register | Public; always creates Requester | Public registration cannot grant Assignee | Public registration cannot grant Admin |
| Login / current profile | Yes | Yes | Yes |
| Create ticket | Yes; requester is authenticated user | Yes; requester is authenticated user (never auto-assigned to self) | Yes; Admin is requester |
| List tickets | Own requests only | Own requests and tickets assigned to self | All active tickets |
| View ticket/history | Own requests only | Own requests or assigned tickets | Any ticket, including archived |
| Edit requester details | Own ticket while New | Own ticket while New | Any ticket |
| Work / change status / priority | No | Assigned tickets only; workflow applies (`New -> InProgress` required before `Blocked`/`Resolved`) | Any active ticket; workflow applies |
| Reopen resolved ticket | Own request only, with reason | Own request only, with reason | Any resolved ticket, with reason |
| Assign/reassign | No | No | Active Assignees only; never self or ticket creator |
| Manage users, roles, categories, managers | No | No | Yes; last active Admin cannot be demoted/deactivated |
| Manage category/subcategory | Read active options | Read active options | Full management and activation |
| Approve `WaitingForApproval` | No | No | Yes |
| Archive/restore | No | No | Yes |

Authorization is enforced on the API. Ticket list filters do not widen scope. Inactive user tokens and tokens with stale role claims are rejected against current database state. Missing or inaccessible ticket details return `404` to avoid disclosing another user's records. Workflow violations return `409`; explicit permission violations return `403`; locked accounts return `423`.
