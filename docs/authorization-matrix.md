# Authorization matrix

Every non-authentication API requires a valid JWT. Admin routes also have a service-level check where ticket access or workflow rules apply.

| Capability | Employee | Admin |
| --- | --- | --- |
| Register | Public; always creates Employee | Public registration cannot grant Admin |
| Login / current profile | Yes | Yes |
| Create ticket | Yes; requester is authenticated user, unassigned | Yes; Admin is requester, unassigned |
| List tickets | Own requests and tickets assigned to self only | All active tickets |
| View ticket/history | Requester or assignee only | Any ticket, including archived |
| Edit requester details | Own ticket while New | Any ticket |
| Work / change status / priority | Assigned tickets only; workflow applies | Any active ticket; workflow applies |
| Reopen resolved ticket | Own request only, with reason | Any resolved ticket, with reason |
| Assign/reassign | No | Active Employees only; never self |
| Manage users and roles | No | Yes; last active Admin cannot be demoted/deactivated |
| Manage category/subcategory | Read active options | Full management and activation |
| Approve `WaitingForApproval` | No | Yes |
| Archive/restore | No | Yes |

Authorization is enforced on the API. Employee ticket list filters do not widen scope. Inactive user tokens and tokens with stale role claims are rejected against current database state. Missing or inaccessible ticket details return `404` to avoid disclosing another employee's records. Workflow violations return `409`; explicit permission violations return `403`.
