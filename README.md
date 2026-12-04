# HelpDesk System

ASP.NET Core 10 Web API for employee support requests and administrator-managed ticket assignment, categories, approvals, and archiving. PostgreSQL is the system of record; EF Core migrations define the schema. Playwright API tests run against a disposable database.

## Quick start

Requirements: .NET 10 SDK, PostgreSQL 18 (or compatible), Node.js, and npm.

1. Copy `.env.example` to the ignored root `.env` and set the PostgreSQL connection string and JWT values.
2. Apply the schema and, when needed, configure and create the first Admin as described in [development setup](docs/development-setup.md).
3. Start the API:

   ```powershell
   dotnet run --project backend/HelpDeskSystem.csproj --launch-profile http
   ```

   The local HTTP profile listens on `http://localhost:5120`. In Development, the OpenAPI document is available at `/openapi/v1.json`.

The React app's allowed origin is configured in `Cors:AllowedOrigins` (default: `http://localhost:5173`). Existing host environment variables override `.env`. The API uses bearer JWTs in the `Authorization` header. A client logs out by discarding its token; tokens are also rejected immediately after the account is deactivated or its role changes.

## Commands

```powershell
dotnet restore backend/HelpDeskSystem.csproj
dotnet build backend/HelpDeskSystem.csproj
dotnet ef database update --project backend/HelpDeskSystem.csproj --startup-project backend/HelpDeskSystem.csproj
npm.cmd run test:api
```

See [architecture](docs/architecture.md), [schema](docs/database-schema.md), [workflow](docs/ticket-workflow.md), [authorization](docs/authorization-matrix.md), [API routes](docs/api-endpoints.md), and [development setup](docs/development-setup.md).
