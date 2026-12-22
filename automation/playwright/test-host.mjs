import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:net';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { config as loadDotEnv } from 'dotenv';

loadDotEnv({ path: resolve('.env') });

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const backendProject = join(root, 'backend', 'HelpDeskSystem.csproj');
const backendDll = join(root, 'backend', 'bin', 'Debug', 'net10.0', 'HelpDeskSystem.dll');
const testPort = 5121;
const developmentDatabase = 'HelpDeskDB';
const testDatabase = `HelpDeskTest_${process.pid}_${randomBytes(6).toString('hex')}`;
const dataProtectionDirectory = join(tmpdir(), `helpdesk-dp-${process.pid}-${randomBytes(6).toString('hex')}`);

let adminConnection;
let psqlPath;
let serverProcess;
let databaseCreated = false;

function redact(text) {
  return text
    .replace(/(Password\s*=\s*)[^;\s]+/gi, '$1<redacted>')
    .replace(/(PGPASSWORD\s*[=:]\s*)[^\s]+/gi, '$1<redacted>');
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    cwd: root,
    encoding: 'utf8',
    windowsHide: true,
    ...options
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    const output = redact(`${result.stdout ?? ''}${result.stderr ?? ''}`).trim();
    throw new Error(`${command} failed (${result.status}).${output ? `\n${output}` : ''}`);
  }
  return result.stdout.trim();
}

function parseConnectionString(value) {
  const values = new Map();
  for (const item of value.split(';')) {
    const separator = item.indexOf('=');
    if (separator > 0) values.set(item.slice(0, separator).trim().toLowerCase(), item.slice(separator + 1).trim());
  }
  const connection = {
    host: values.get('host') ?? values.get('server'),
    port: values.get('port') ?? '5432',
    database: values.get('database') ?? values.get('initial catalog'),
    user: values.get('username') ?? values.get('user id') ?? values.get('user'),
    password: values.get('password') ?? ''
  };
  if (!connection.host || !connection.database || !connection.user) {
    throw new Error('The local PostgreSQL connection configuration is incomplete.');
  }
  return connection;
}

function quoteIdentifier(identifier) {
  return `"${identifier.replaceAll('"', '""')}"`;
}

function assertConnectionSource() {
  const configured = process.env.ConnectionStrings__DefaultConnection;
  const settings = JSON.parse(readFileSync(join(root, 'backend', 'appsettings.json'), 'utf8'));
  const connectionString = configured || settings.ConnectionStrings?.DefaultConnection;
  if (!connectionString) throw new Error('DefaultConnection was not found in local configuration.');

  adminConnection = parseConnectionString(connectionString);
  const isLoopback = ['localhost', '127.0.0.1', '::1', '[::1]'].includes(adminConnection.host.toLowerCase());
  if (!isLoopback || adminConnection.port !== '5432' || adminConnection.database !== developmentDatabase) {
    throw new Error('Refusing to run: the configured source must be local PostgreSQL at localhost:5432 with database HelpDeskDB.');
  }
  if (testDatabase === developmentDatabase || testDatabase.startsWith(`${developmentDatabase}_`)) {
    throw new Error('Refusing to run: generated test database name could overlap the development database.');
  }

  return connectionString.replace(/((?:Database|Initial Catalog)\s*=\s*)[^;]*/i, `$1${testDatabase}`);
}

function findPsql() {
  if (process.env.HELPDESK_TEST_PSQL_PATH) return process.env.HELPDESK_TEST_PSQL_PATH;
  if (process.platform !== 'win32') return 'psql';

  const state = run('sc.exe', ['query', 'postgresql-x64-18']);
  const service = run('sc.exe', ['qc', 'postgresql-x64-18']);
  if (!/STATE\s*:\s*4\s+RUNNING/i.test(state)) {
    throw new Error('The local postgresql-x64-18 service is not running.');
  }
  const pgCtl = service.match(/BINARY_PATH_NAME\s*:\s*"?([^\r\n"]*pg_ctl\.exe)/i)?.[1];
  if (!pgCtl || !/\\PostgreSQL\\18\\bin\\pg_ctl\.exe$/i.test(pgCtl)) {
    throw new Error('The postgresql-x64-18 service does not point to the expected local PostgreSQL 18 installation.');
  }
  const path = join(dirname(pgCtl), 'psql.exe');
  if (!existsSync(path)) throw new Error('psql.exe was not found beside the PostgreSQL service executable.');
  return path;
}

function query(database, sql) {
  const env = { ...process.env };
  if (adminConnection.password) env.PGPASSWORD = adminConnection.password;
  return run(psqlPath, [
    '-X', '-w', '-v', 'ON_ERROR_STOP=1',
    '-h', adminConnection.host,
    '-p', adminConnection.port,
    '-U', adminConnection.user,
    '-d', database,
    '-A', '-t', '-F', '|', '-c', sql
  ], { env });
}

async function assertPortAvailable(port) {
  await new Promise((resolvePromise, reject) => {
    const probe = createServer();
    probe.once('error', () => reject(new Error(`Port ${port} is in use; refusing to connect tests to an existing service.`)));
    probe.listen(port, '127.0.0.1', () => probe.close(resolvePromise));
  });
}

function createTestDatabase() {
  const identity = query('postgres', "SELECT current_database(), current_user, COALESCE(inet_server_addr()::text, 'NULL'), inet_server_port(), version(), pg_is_in_recovery();");
  const [database, user, address, port, version, recovery] = identity.split('|');
  if (database !== 'postgres' || user !== adminConnection.user ||
      !['::1/128', '127.0.0.1/32'].includes(address) || port !== '5432' ||
      !version.startsWith('PostgreSQL 18.') || recovery !== 'f') {
    throw new Error('Refusing to run: live connection is not the verified local PostgreSQL 18 primary instance.');
  }
  const developmentExists = query('postgres', `SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname = '${developmentDatabase}');`);
  if (developmentExists !== 't') throw new Error('The local HelpDeskDB development database was not found.');

  query('postgres', `CREATE DATABASE ${quoteIdentifier(testDatabase)} OWNER ${quoteIdentifier(adminConnection.user)} ENCODING 'UTF8' TEMPLATE template0;`);
  databaseCreated = true;
}

function verifyDatabaseSchema() {
  const compositeFk = query(testDatabase, `SELECT count(*) FROM pg_constraint WHERE conname = 'FK_Tickets_SubCategories_CategoryId_SubCategoryId' AND contype = 'f' AND cardinality(conkey) = 2 AND cardinality(confkey) = 2;`);
  if (compositeFk !== '1') throw new Error('The ticket composite category/subcategory foreign key is missing.');

  const requiredIndexes = query(testDatabase, `SELECT count(*) FROM pg_indexes WHERE schemaname = 'public' AND indexname IN (
    'IX_Users_NormalizedEmail', 'IX_Categories_NormalizedName', 'IX_SubCategories_CategoryId_NormalizedName',
    'IX_Tickets_CreatedByUserId_CreatedAtUtc', 'IX_Tickets_AssignedUserId_CreatedAtUtc',
    'IX_TicketHistory_TicketId_OccurredAtUtc_Id');`);
  if (requiredIndexes !== '6') throw new Error('One or more required unique/query indexes are missing.');

  const adminId = query(testDatabase, `SELECT "Id" FROM public."Users" WHERE "Role" = 'Admin' AND "IsActive" LIMIT 1;`);
  if (!/^\d+$/.test(adminId)) throw new Error('The disposable database Admin fixture is missing.');

  query(testDatabase, `DO $$ BEGIN
    BEGIN
      INSERT INTO public."Tickets" ("Title", "Description", "CreatedByUserId", "CategoryId", "SubCategoryId", "Status", "Priority", "CreatedAtUtc", "UpdatedAtUtc")
      VALUES ('constraint probe', 'composite FK', ${adminId}, 1, 2, 'New', 'Medium', now(), now());
      RAISE EXCEPTION 'Composite category/subcategory constraint did not reject a mismatched pair';
    EXCEPTION WHEN foreign_key_violation THEN NULL;
    END;
    BEGIN
      INSERT INTO public."Tickets" ("Title", "Description", "CreatedByUserId", "CategoryId", "SubCategoryId", "Status", "Priority", "CreatedAtUtc", "UpdatedAtUtc")
      VALUES ('constraint probe', 'status check', ${adminId}, 1, 1, 'InvalidStatus', 'Medium', now(), now());
      RAISE EXCEPTION 'Ticket status check constraint did not reject an invalid value';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
      INSERT INTO public."Tickets" ("Title", "Description", "CreatedByUserId", "CategoryId", "SubCategoryId", "Status", "Priority", "ArchivedByUserId", "CreatedAtUtc", "UpdatedAtUtc")
      VALUES ('constraint probe', 'archive check', ${adminId}, 1, 1, 'New', 'Medium', ${adminId}, now(), now());
      RAISE EXCEPTION 'Archive metadata check constraint did not reject an inconsistent value';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
  END $$;`);

  if (query(testDatabase, `SELECT count(*) FROM public."Tickets";`) !== '0') {
    throw new Error('Database constraint probes unexpectedly left ticket rows behind.');
  }
}

async function waitForServer(url, timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (serverProcess.exitCode !== null) throw new Error(`Backend exited before readiness (${serverProcess.exitCode}).`);
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // The backend may still be starting.
    }
    await new Promise(resolvePromise => setTimeout(resolvePromise, 250));
  }
  throw new Error('Backend did not become ready within 60 seconds.');
}

async function stopBackend() {
  if (!serverProcess || serverProcess.exitCode !== null) return;
  const exited = new Promise(resolvePromise => serverProcess.once('exit', resolvePromise));
  serverProcess.kill('SIGTERM');
  const timeout = new Promise(resolvePromise => setTimeout(() => resolvePromise('timeout'), 5_000));
  if (await Promise.race([exited, timeout]) === 'timeout' && serverProcess.exitCode === null) {
    if (process.platform === 'win32') {
      run('taskkill.exe', ['/PID', String(serverProcess.pid), '/T', '/F']);
    } else {
      serverProcess.kill('SIGKILL');
    }
    await exited;
  }
}

function dropTestDatabase() {
  if (!databaseCreated) return;
  query('postgres', `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${testDatabase}' AND pid <> pg_backend_pid();`);
  query('postgres', `DROP DATABASE ${quoteIdentifier(testDatabase)};`);
  databaseCreated = false;
  if (query('postgres', `SELECT EXISTS (SELECT 1 FROM pg_database WHERE datname = '${testDatabase}');`) !== 'f') {
    throw new Error(`Test database ${testDatabase} still exists after cleanup.`);
  }
}

function removeCredentialFile() {
  const configuredPath = process.env.HELPDESK_TEST_CREDENTIALS_FILE;
  if (!configuredPath) return;
  const tempRoot = resolve(tmpdir()).toLowerCase();
  const credentialPath = resolve(configuredPath);
  if (!credentialPath.toLowerCase().startsWith(`${tempRoot}/`) &&
      !credentialPath.toLowerCase().startsWith(`${tempRoot}\\`)) {
    throw new Error('Refusing to remove a test credential file outside the OS temp directory.');
  }
  if (existsSync(credentialPath)) unlinkSync(credentialPath);
}

function removeDataProtectionDirectory() {
  const tempRoot = resolve(tmpdir()).toLowerCase();
  const target = resolve(dataProtectionDirectory);
  if (!target.toLowerCase().startsWith(`${tempRoot}/`) && !target.toLowerCase().startsWith(`${tempRoot}\\`)) {
    throw new Error('Refusing to remove a test data-protection directory outside the OS temp directory.');
  }
  rmSync(target, { recursive: true, force: true });
}

export async function startTestHost() {
  let ready = false;
  let childEnv;
  try {
    const testConnectionString = assertConnectionSource();
    psqlPath = findPsql();
    await assertPortAvailable(testPort);
    createTestDatabase();

    const credentialPath = process.env.HELPDESK_TEST_CREDENTIALS_FILE;
    if (!credentialPath) throw new Error('Playwright test credential path is missing.');
    const tempRoot = resolve(tmpdir()).toLowerCase();
    const absoluteCredentialPath = resolve(credentialPath);
    if (!absoluteCredentialPath.toLowerCase().startsWith(`${tempRoot}/`) &&
        !absoluteCredentialPath.toLowerCase().startsWith(`${tempRoot}\\`)) {
      throw new Error('Refusing to write test credentials outside the OS temp directory.');
    }

    const adminEmail = `playwright-admin-${randomBytes(12).toString('hex')}@example.invalid`;
    const adminPassword = randomBytes(32).toString('base64url');
    writeFileSync(
      absoluteCredentialPath,
      JSON.stringify({ email: adminEmail, password: adminPassword }),
      { encoding: 'utf8', mode: 0o600, flag: 'wx' }
    );

    const jwtSigningKey = randomBytes(32).toString('base64');
    childEnv = {
      ...process.env,
      ASPNETCORE_ENVIRONMENT: 'Development',
      DOTNET_ENVIRONMENT: 'Development',
      ConnectionStrings__DefaultConnection: testConnectionString,
      Jwt__SigningKey: jwtSigningKey,
      Jwt__Issuer: 'HelpDeskSystem.Playwright',
      Jwt__Audience: 'HelpDeskSystem.Playwright',
      Cors__AllowedOrigins__0: 'http://localhost:5173',
      Logging__LogLevel__Default: 'Warning',
      Logging__EventLog__LogLevel__Default: 'Critical',
      Email__Enabled: 'false',
      Cloudinary__CloudName: '',
      Cloudinary__ApiKey: '',
      Cloudinary__ApiSecret: '',
      DataProtection__KeyDirectory: dataProtectionDirectory,
      HELPDESK_BOOTSTRAP_ADMIN_NAME: 'Playwright Admin',
      HELPDESK_BOOTSTRAP_ADMIN_EMAIL: adminEmail,
      HELPDESK_BOOTSTRAP_ADMIN_PASSWORD: adminPassword
    };

    run('dotnet', ['build', backendProject, '--no-restore'], { env: childEnv });
    run('dotnet', ['ef', 'database', 'update', '--project', backendProject, '--startup-project', backendProject], { env: childEnv });

    // Catalog fixtures are inserted only into the disposable test database.
    query(testDatabase, `INSERT INTO public."Categories" ("Id", "Name", "NormalizedName", "IsActive", "CreatedAtUtc", "UpdatedAtUtc") VALUES
      (1, 'Hardware', 'HARDWARE', true, now(), now()), (2, 'Software', 'SOFTWARE', true, now(), now()), (3, 'Network', 'NETWORK', true, now(), now());
      INSERT INTO public."SubCategories" ("Id", "CategoryId", "Name", "NormalizedName", "DefaultPriority", "IsActive", "CreatedAtUtc", "UpdatedAtUtc") VALUES
      (1, 1, 'Laptop', 'LAPTOP', 'High', true, now(), now()), (2, 2, 'Application', 'APPLICATION', 'Medium', true, now(), now()), (3, 3, 'Connectivity', 'CONNECTIVITY', 'Low', true, now(), now());
      SELECT setval(pg_get_serial_sequence('public."Categories"', 'Id'), 3, true);
      SELECT setval(pg_get_serial_sequence('public."SubCategories"', 'Id'), 3, true);`);
    if (query(testDatabase, `SELECT count(*) FROM public."Categories";`) !== '3') {
      throw new Error('The disposable database did not receive the expected category fixtures.');
    }
    run('dotnet', [backendDll, '--bootstrap-admin'], { env: childEnv });
    verifyDatabaseSchema();

    serverProcess = spawn('dotnet', [backendDll, '--urls', `http://127.0.0.1:${testPort}`], {
      cwd: root,
      env: childEnv,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true
    });
    serverProcess.stdout.setEncoding('utf8');
    serverProcess.stderr.setEncoding('utf8');
    serverProcess.stdout.on('data', chunk => process.stdout.write(redact(chunk)));
    serverProcess.stderr.on('data', chunk => process.stderr.write(redact(chunk)));
    await waitForServer(`http://127.0.0.1:${testPort}/openapi/v1.json`);
    ready = true;
    process.stdout.write(`[playwright-test-host] Isolated backend ready on port ${testPort}.\n`);
  } catch (error) {
    await stopBackend().catch(() => {});
    try {
      dropTestDatabase();
    } finally {
      removeCredentialFile();
      removeDataProtectionDirectory();
    }
    throw new Error(redact(error.stack ?? error.message));
  }

  return async function stopTestHost() {
    if (!ready) return;
    let cleanupError;
    try {
      await stopBackend();
    } catch (error) {
      cleanupError = error;
    }
    try {
      dropTestDatabase();
    } catch (error) {
      cleanupError ??= error;
    }
    try {
      removeCredentialFile();
    } catch (error) {
      cleanupError ??= error;
    }
    try {
      removeDataProtectionDirectory();
    } catch (error) {
      cleanupError ??= error;
    }
    if (cleanupError) throw new Error(redact(cleanupError.stack ?? cleanupError.message));
    process.stdout.write(`[playwright-test-host] Dropped isolated test database ${testDatabase}.\n`);
  };
}
