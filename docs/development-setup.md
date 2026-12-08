# Development setup

## Prerequisites

- .NET 10 SDK
- PostgreSQL (the workspace development configuration targets local `HelpDeskDB`)
- Node.js and npm
- EF CLI compatible with EF Core 10 (`dotnet tool update --global dotnet-ef --version 10.0.15` if necessary)

The Playwright global setup checks the configured source database is local PostgreSQL on port 5432, confirms `HelpDeskDB` exists, and creates a random `HelpDeskTest_*` database. It migrates and seeds only that temporary database, starts the API against it, and drops only that generated database after the run. It refuses to use a remote or differently named database.

## Environment

### Create the local environment file

From the repository root, copy the template and edit the copy:

```powershell
Copy-Item .env.example .env
notepad .env
```

Set `ConnectionStrings__DefaultConnection` to the PostgreSQL host, port, database, username, and password. Keep the full connection string quoted in `.env`; if its password contains a double quote, escape it according to dotenv quoting rules and Npgsql connection-string rules. Set `Jwt__SigningKey` to a fresh random value of at least 32 UTF-8 bytes (for example, generate one with `openssl rand -base64 32`), then set `Jwt__Issuer` and `Jwt__Audience` to the values for this environment. Do not leave template placeholders in `.env`.

To create the first Admin, set `HELPDESK_BOOTSTRAP_ADMIN_NAME`, `HELPDESK_BOOTSTRAP_ADMIN_EMAIL`, and `HELPDESK_BOOTSTRAP_ADMIN_PASSWORD` in `.env` before running the bootstrap command. Use a unique email and a strong password of 8–128 characters. These values are read only by the explicit bootstrap command; they are never logged. Leave them blank if an Admin already exists and bootstrap is not needed.

The application loads `.env` from the repository root before creating ASP.NET Core configuration. It uses DotNetEnv no-clobber mode: environment variables already supplied by the host or shell are preserved. ASP.NET Core's environment provider then exposes these values using double-underscore hierarchical keys such as `Jwt__SigningKey`. `.env` is optional when deployment environment variables are supplied. Missing or invalid PostgreSQL/JWT configuration stops startup with the required variable names and setup guidance, without printing values.

The `.env` file and local config overrides are ignored by Git. Commit `.env.example` only; it contains placeholders, never credentials. Do not deploy a `.env` file.

The required backend variables are:

| Variable | Required | Description |
| --- | --- | --- |
| `ConnectionStrings__DefaultConnection` | Yes | PostgreSQL connection string, including password |
| `Jwt__SigningKey` | Yes | Random secret, minimum 32 UTF-8 bytes |
| `Jwt__Issuer` | Yes | Token issuer, must match this API's validation settings |
| `Jwt__Audience` | Yes | Token audience, must match this API's validation settings |
| `Cors__AllowedOrigins__0` | For React | Browser origin, such as `http://localhost:5173` |
| `HELPDESK_BOOTSTRAP_ADMIN_NAME` | Bootstrap only | Initial Admin display name |
| `HELPDESK_BOOTSTRAP_ADMIN_EMAIL` | Bootstrap only | Initial Admin email |
| `HELPDESK_BOOTSTRAP_ADMIN_PASSWORD` | Bootstrap only | Initial Admin password (8–128 characters) |
| `Email__Enabled` | Optional | Set `true` to enable SMTP email notifications (`smtp4dev` or Gmail) |
| `Email__SmtpHost` | Optional | SMTP host (`localhost` or `smtp.gmail.com`) |
| `Email__SmtpPort` | Optional | SMTP port (`2525` for smtp4dev, `587` for Gmail) |
| `Email__UseSsl` | Optional | Enable TLS/SSL (`false` for smtp4dev, `true` for Gmail) |

Host/shell variables override `.env` for all listed values. Never commit real credentials.

## Migration and bootstrap

From the repository root, with `.env` configured:

```powershell
dotnet restore backend/HelpDeskSystem.csproj
dotnet ef database update --project backend/HelpDeskSystem.csproj --startup-project backend/HelpDeskSystem.csproj
```

After configuring the three `HELPDESK_BOOTSTRAP_ADMIN_*` values in `.env`, run:

```powershell
dotnet run --project backend/HelpDeskSystem.csproj --no-launch-profile -- --bootstrap-admin
```

Bootstrap uses ASP.NET Core `PasswordHasher<User>`, creates an Admin only when none exists, and does not log credentials. The command is safe to rerun after an Admin exists; it exits without creating another account. If credentials are missing or invalid, it prints the required variable names and exits without displaying their values.

## Run the API

```powershell
dotnet run --project backend/HelpDeskSystem.csproj --launch-profile http
```

The local HTTP profile listens at `http://localhost:5120`. OpenAPI is available in Development at `/openapi/v1.json` and Swagger UI at `/swagger`. Set the HTTPS profile and certificates for HTTPS development; the pipeline has CORS before HTTPS redirection and JWT authentication before authorization.

## Build and API tests

```powershell
dotnet build backend/HelpDeskSystem.csproj
dotnet test backend/HelpDeskSystem.Tests/HelpDeskSystem.Tests.csproj --collect:"XPlat Code Coverage"
npm.cmd ci
npm.cmd run test:api
npx playwright test
```

The API tests use random test credentials and an isolated PostgreSQL database. Their fixture data is never inserted into the configured development database. Database cleanup verifies and removes only the generated test database name.

## Add a migration

After changing EF entities/configuration:

```powershell
dotnet ef migrations add DescribeChange --project backend/HelpDeskSystem.csproj --startup-project backend/HelpDeskSystem.csproj
dotnet ef database update --project backend/HelpDeskSystem.csproj --startup-project backend/HelpDeskSystem.csproj
```

Review generated migration SQL before applying migrations outside a disposable development database.
