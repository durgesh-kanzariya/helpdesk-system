# Database schema

EF Core migrations (`InitialArchitecture`, `PhaseA_ThreeRolesAndSecurity`, `PhaseB_DomainFieldsAndSla`, `PhaseC_CommentsAttachmentsAndAutomation`) create and evolve the PostgreSQL schema. Ticket and history foreign keys use restrictive deletion so retained tickets and audit events are not removed through parent deletion. Names are trimmed and uppercased invariantly by the API, then protected by unique indexes over normalized values.

```mermaid
erDiagram
    USERS ||--o{ TICKETS : creates
    USERS o|--o{ TICKETS : assigned_to
    USERS o|--o{ TICKETS : archives
    USERS o|--o{ USERS : reports_to
    USERS ||--o{ ASSIGNEE_CATEGORIES : handles
    CATEGORIES ||--o{ ASSIGNEE_CATEGORIES : staffed_by
    CATEGORIES ||--o{ SUBCATEGORIES : contains
    CATEGORIES ||--o{ TICKETS : classifies
    SUBCATEGORIES ||--o{ TICKETS : classifies
    TICKETS ||--o{ TICKET_HISTORY : records
    TICKETS ||--o{ TICKET_COMMENTS : has
    TICKETS ||--o{ TICKET_ATTACHMENTS : stores
    USERS ||--o{ TICKET_HISTORY : acts
    USERS ||--o{ TICKET_COMMENTS : writes
    USERS ||--o{ TICKET_ATTACHMENTS : uploads

    USERS {
      int Id PK
      string Name
      string Email UK
      string NormalizedEmail UK
      string PasswordHash
      string Role "Requester | Assignee | Admin"
      bool IsActive
      int FailedLoginAttempts
      timestamptz LockoutEndUtc_nullable
      int ReportingManagerId_nullable FK
      timestamptz CreatedAtUtc
      timestamptz UpdatedAtUtc
    }
    ASSIGNEE_CATEGORIES {
      int UserId PK, FK
      int CategoryId PK, FK
    }
    CATEGORIES {
      int Id PK
      string Name
      string NormalizedName UK
      string Description_nullable
      bool SupportsScheduledVisit
      jsonb FieldSchemaJson_nullable
      jsonb SlaHoursJson_nullable
      bool IsActive
      timestamptz CreatedAtUtc
      timestamptz UpdatedAtUtc
    }
    SUBCATEGORIES {
      int Id PK
      int CategoryId FK
      string Name
      string NormalizedName
      string Description_nullable
      string DefaultPriority
      bool IsActive
    }
    TICKETS {
      int Id PK
      string ReferenceCode UK
      int CreatedByUserId FK
      int AssignedUserId FK "nullable"
      int CategoryId FK
      int SubCategoryId FK "composite"
      string Status
      string Priority
      string BlockingReason_nullable
      string BlockingNote_nullable
      jsonb CustomFieldsJson_nullable
      timestamptz ScheduledVisitDateUtc_nullable
      timestamptz DueAtUtc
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
    TICKET_COMMENTS {
      bigint Id PK
      int TicketId FK
      int AuthorUserId FK
      string Body
      bool IsInternal
      timestamptz CreatedAtUtc
    }
    TICKET_ATTACHMENTS {
      bigint Id PK
      int TicketId FK
      int UploadedByUserId FK
      string OriginalFileName
      string StoredFileName
      string ContentType
      bigint SizeBytes
      timestamptz UploadedAtUtc
    }
```

The ticket's `(CategoryId, SubCategoryId)` foreign key references the matching `(CategoryId, Id)` unique key in `SubCategories`. This prevents cross-category mismatches at the database level.

## Constraints and indexes

- Unique normalized email; check `Role` is `Requester`, `Assignee`, or `Admin`.
- Unique category normalized name; unique `(CategoryId, NormalizedName)` for subcategories; unique `ReferenceCode` on tickets.
- Check values for ticket status, priority, blocking reason, subcategory default priority, blocked status reason, and paired archive metadata.
- All timestamps use UTC `DateTimeOffset` (`timestamptz` in PostgreSQL).
- History previous/new values, category field schemas, category SLA overrides, and ticket custom fields use PostgreSQL `jsonb`.

## History payload convention

Values use lower camel case JSON objects. IDs identify stable relationships; names are included where useful for timeline display.

| Event | PreviousValue | NewValue | Reason |
| --- | --- | --- | --- |
| `TicketCreated` | `null` | `{id,referenceCode,title,categoryId,subCategoryId,status,priority,dueAtUtc}` | `null` |
| `TicketAssigned` / `TicketReassigned` / `TicketUnassigned` | `{assignedUserId,assigneeName}` | `{assignedUserId,assigneeName}` | optional |
| `StatusChanged` | `{status}` | `{status}` | optional |
| `TicketBlocked` | `{status}` | `{status,reason,note}` | `null` |
| `TicketUnblocked` | `{status,reason,note}` | `{status}` | optional |
| `PriorityChanged` | `{priority}` | `{priority,dueAtUtc}` | required for manual changes |
| `CategoryChanged` / `SubCategoryChanged` | `{categoryId}` / `{subCategoryId}` | `{categoryId}` / `{subCategoryId}` | `null` |
| `ScheduledVisitUpdated` | `{scheduledVisitDateUtc}` | `{scheduledVisitDateUtc}` | `null` |
| `TicketReopened` | `{status}` | `{status,dueAtUtc}` | required |
| `TicketDetailsUpdated` | `{title,description}` | `{title,description}` | `null` |
| `ApprovalGranted` / `ApprovalRejected` | `{blockingReason}` | `{approved:true|false}` | required on reject |
| `TicketArchived` / `TicketRestored` | `{archivedAtUtc}` | `{archivedAtUtc}` | optional |
