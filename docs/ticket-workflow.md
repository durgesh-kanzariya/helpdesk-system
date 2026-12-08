# Ticket workflow

## States and allowed transitions

| Current | Next | Rules |
| --- | --- | --- |
| New | InProgress | Assigned Assignee or Admin |
| InProgress | Blocked | Assigned Assignee or Admin; blocking reason required |
| InProgress | Resolved | Assigned Assignee or Admin |
| Blocked | InProgress | Assigned Assignee or Admin except approval blocks; clears reason and note |
| Reopened | InProgress | Assigned Assignee or Admin |
| Resolved | Reopened | Requester (own ticket) or Admin; reason required; resets SLA deadline |

The exact status values are `New`, `InProgress`, `Blocked`, `Resolved`, and `Reopened`. Invalid direct transitions (such as `New → Resolved` or `New → Blocked`) return `409 Conflict`. Reopening preserves the current assignee and recalculates `DueAtUtc`.

## Blocking and approval

`BlockingReason` is required when entering `Blocked` and must be `WaitingForApproval`, `WaitingForInformation`, or `WaitingForThirdParty`. `BlockingNote` is optional. Leaving `Blocked` clears both fields; the previous values are retained in history.

- A `WaitingForApproval` ticket notifies active Admins and can only be unblocked through Admin `POST /approve` or `POST /reject`.
- **Approve:** Moves ticket to `InProgress`, records `ApprovalGranted` and `TicketUnblocked`, and emails Requester + Assignee.
- **Reject:** Requires a `reason`, moves ticket back to `InProgress`, records `ApprovalRejected` and `TicketUnblocked`, and emails Requester + Assignee.
- Self-approval and self-rejection are blocked (`403 Forbidden`).

## Priority, SLA deadlines, and categories

Priorities are `Critical`, `High`, `Medium`, and `Low`. New tickets inherit their selected subcategory's `DefaultPriority` and calculate `DueAtUtc` using category SLA hour overrides or defaults (`Critical = 4h`, `High = 24h`, `Medium = 72h`, `Low = 120h`).

- Manual priority changes require a `reason` and recalculate `DueAtUtc` from the current UTC time.
- Changing a ticket's category/subcategory validates both are active and correctly related, applies the new subcategory default priority, recalculates `DueAtUtc`, and triggers **auto-reassignment** if the current Assignee is not mapped to the target category (or resets to `New` + notifies Admin if none is available).
- Inactive category/subcategory names remain reserved and cannot be selected on new or reassigned tickets.

## Assignment, domain fields, and editing

- **Auto-Assignment:** On ticket creation, `AutoAssignmentService` assigns the ticket to the active `Assignee` mapped to that category with the fewest open tickets (excluding `CreatedByUserId`). If none is available, the ticket stays `New` and active Admins are notified.
- **Manual Assignment:** Admins can assign/reassign tickets only to an active `Assignee` mapped to the ticket's category (never self or the ticket creator).
- **Domain Fields:** Categories can define `FieldSchema` (e.g., `building`, `floor`, `room` for Housekeeping & Maintenance) and `SupportsScheduledVisit`.
- **Editing:** The requester can edit title and description while a ticket is `New`. The assigned Assignee and Admin can edit authorized ticket details.

## Comments, attachments, and archive

- **Comments:** Requesters and Assignees/Admins can exchange public comments (`IsInternal = false`). Assignees and Admins can also post private **Internal Notes** (`IsInternal = true`) which are filtered out for Requesters.
- **Attachments:** Authorized users can upload supporting files (max 5 MB, extension whitelist) stored outside the web root.
- **Archive & Restore:** Soft-archiving (`ArchivedAtUtc`, `ArchivedByUserId`) hides tickets from normal lists without deleting history; Admins can inspect and restore archived tickets.
