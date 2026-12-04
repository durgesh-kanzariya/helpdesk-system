# Run the HelpDesk API collection in Postman

The current collection is `postman/collections/HelpDesk System API .NET/HelpDesk System API.postman_collection.json`. Import that file and `postman/environments/HelpDesk Local .NET.postman_environment.json` into Postman, then select **HelpDesk Local .NET**.

## Before running

1. Configure the repository-root `.env` with PostgreSQL connection details, JWT issuer/audience/signing key, and the bootstrap Admin name, email, and password. Keep `.env` private and do not export it.
2. Start PostgreSQL, then from the repository root run:

   ```powershell
   dotnet ef database update --project backend
   dotnet run --project backend -- --bootstrap-admin
   dotnet run --project backend --launch-profile http
   ```

   Run the bootstrap command once after migrations; it creates the initial Admin only when no Admin exists. Start the API in its own terminal and leave it running. The collection environment uses `http://localhost:5120`, matching the backend HTTP launch profile.
3. In Postman's **HelpDesk Local .NET** environment, set `adminPassword` to the same bootstrap password from `.env`. Keep this value in the local Postman environment and do not share/export it. The Admin email is prefilled; edit it if your bootstrap email differs.

## Run the workflow

Open the imported collection, choose **Run**, keep the requests in their listed order, and start the run. The collection logs in as Admin, registers and logs in a temporary Employee, creates a run-specific category/subcategory and ticket, tests assignment and status transitions, then archives/restores the ticket and checks its history. Tests check each expected status and save the returned IDs and bearer tokens into the selected environment automatically.

Each run creates a new Employee, category, subcategory, and ticket in the configured database. The ticket is restored at the end; generated records remain available for inspection. The generated Employee password is set automatically by the collection and is not an application or Admin password.

If login fails, verify the API is running, the environment is selected, and `adminEmail`/`adminPassword` match the bootstrap account. If the API cannot connect, verify the PostgreSQL settings in `.env` and that migrations have been applied.
