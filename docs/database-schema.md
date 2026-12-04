# Database schema

EF Core's `InitialArchitecture` migration creates the schema. Ticket and history foreign keys use restrictive deletion so retained tickets and audit events are not removed through parent deletion. Names are trimmed and uppercased invariantly by the API, then protected by unique indexes over normalized values.

```mermaid
erDiagram
    USERS ||--o{ TICKETS : creates
    USERS o|--o{ TICKETS : assigned_to
    USERS o|--o{ TICKETS : archives
    CATEGORIES ||--o{ SUBCATEGORIES : contains
    CATEGORIES ||--o{ TICKETS : classifies
    SUBCATEGORIES ||--o{ TICKETS : classifies
    TICKETS ||--o{ TICKET_HISTORY : records
    USERS ||--o{ TICKET_HISTORY : acts

    USERS {
      int Id PK
      string Name
      string Email UK
      string NormalizedEmail UK
      string PasswordHash
      string Role "Employee or Admin"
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
      string DefaultPriority
      bool IsActive
    }
    TICKETS {
      int Id PK
      int CreatedByUserId FK
      int AssignedUserId FK_nullable
      int CategoryId FK
      int SubCategoryId FK_composite
      string Status
      string Priority
      string BlockingReason_nullable
      string BlockingNote_nullable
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

The ticket's `(CategoryId, SubCategoryId)` foreign key references the matching `(CategoryId, Id)` unique key in `SubCategories`. This prevents cross-category mismatches at the database level.

## Constraints and indexes

- Unique normalized email; check `Role` is `Employee` or `Admin`.
- Unique category normalized name; unique `(CategoryId, NormalizedName)` for subcategories.
- Check values for ticket status, priority, blocking reason, subcategory default priority, blocked status reason, and paired archive metadata.
- Ticket indexes for requester/created date, assignee/created date, status/created date, priority/created date, category/subcategory, archive time.
- History indexes by ticket/time/id and actor/time.
- History previous/new values are PostgreSQL `jsonb`.

No sample application data is seeded. The Admin is created only through the explicit bootstrap command. Categories used by Playwright are fixtures in its disposable test database only.

## History payload convention

Values use lower camel case JSON objects. IDs identify stable relationships; names are included where useful for timeline display. Examples:

| Event | PreviousValue | NewValue | Reason |
| --- | --- | --- | --- |
| `TicketCreated` | `null` | `{id,title,categoryId,subCategoryId,status,priority}` | `null` |
| `TicketAssigned` / `TicketReassigned` | `{assignedUserId,assigneeName}` | `{assignedUserId,assigneeName}` | `null` |
| `StatusChanged` | `{status}` | `{status}` | optional |
| `TicketBlocked` | `{status}` | `{status,reason,note}` | `null` |
| `TicketUnblocked` | `{status,reason,note}` | `{status}` | `null` |
| `PriorityChanged` | `{priority}` | `{priority}` | required for manual changes |
| `CategoryChanged` | `{categoryId}` | `{categoryId}` | `null` |
| `SubCategoryChanged` | `{subCategoryId}` | `{subCategoryId}` | `null` |
| `TicketReopened` | `{status}` | `{status}` | required |
| `TicketDetailsUpdated` | `{title,description}` | `{title,description}` | `null` |
| `ApprovalGranted` | `{blockingReason}` | `{approved:true}` | `null` |
| `TicketArchived` / `TicketRestored` | `{archivedAtUtc}` | `{archivedAtUtc}` | optional |

Subcategory reassignment also emits `PriorityChanged` when it changes the ticket's priority.
