# Ticket workflow

## States and allowed transitions

| Current | Next | Rules |
| --- | --- | --- |
| New | InProgress | Assigned Employee or Admin |
| New | Blocked | Assigned Employee or Admin; blocking reason required |
| New | Resolved | Assigned Employee or Admin |
| InProgress | Blocked | Assigned Employee or Admin; blocking reason required |
| InProgress | Resolved | Assigned Employee or Admin |
| Blocked | InProgress | Assigned Employee or Admin except approval blocks; clears reason and note |
| Reopened | InProgress | Assigned Employee or Admin |
| Reopened | Blocked / Resolved | Assigned Employee or Admin |
| Resolved | Reopened | Requester or Admin; reason required |

The exact status values are `New`, `InProgress`, `Blocked`, `Resolved`, and `Reopened`. Other transitions return a conflict response. Reopening preserves the current assignee.

## Blocking and approval

`BlockingReason` is required when entering `Blocked` and must be `WaitingForApproval`, `WaitingForInformation`, or `WaitingForThirdParty`. `BlockingNote` is optional. Leaving `Blocked` clears both fields; the previous values are retained in history. A `WaitingForApproval` ticket can only be unblocked through Admin approval, which moves it to `InProgress` and creates both `ApprovalGranted` and `TicketUnblocked` events.

## Priority and categories

Priorities are `Critical`, `High`, `Medium`, and `Low`. New tickets inherit their selected subcategory's `DefaultPriority`. Editing that default affects future tickets only. A manual ticket priority change requires a reason. Changing a ticket's category/subcategory validates both are active and correctly related, then applies the new subcategory default in the same transaction; category, subcategory, and resulting priority changes are recorded separately.

Inactive category/subcategory names remain reserved. Inactive catalog entries are excluded for Employees and cannot be selected on new or reassigned tickets. Historical tickets retain their catalog relationships.

## Assignment and editing

New tickets are unassigned. Admins alone assign tickets, and only to active Employees; an Admin cannot assign a ticket to themselves. Reassignment does not happen automatically when an Employee is deactivated. The Admin user list reports each employee's count of active assignments for manual follow-up.

The requester can edit title and description while a ticket is `New`. The assigned Employee and Admin can edit authorized ticket details. No request DTO lets clients overwrite requester, status, assignment, or initial priority through ticket creation/details routes.

## Archive and restore

Archiving is soft: Admin sets `ArchivedAtUtc` and `ArchivedByUserId`, optionally with a reason. It does not delete the ticket or history. Ordinary lists exclude archived tickets; `/api/tickets/archived` is Admin-only. Admins can inspect archived details and restore them, clearing archive metadata while recording `TicketRestored`.
