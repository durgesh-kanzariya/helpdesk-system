using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using HelpDeskSystem.Services;
using HelpDeskSystem.Validators;
using FluentValidation;
using System.Security.Claims;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;
using System.Text;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.RateLimiting;
using System.Threading.RateLimiting;

LoadRootDotEnv();
var builder = WebApplication.CreateBuilder(args);

var configurationError = ValidateStartupConfiguration(builder.Configuration);
if (configurationError is not null)
{
    Console.Error.WriteLine(configurationError);
    Environment.ExitCode = 1;
    return;
}

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")!;
var jwtOptions = builder.Configuration.GetSection(JwtOptions.SectionName).Get<JwtOptions>()!;

// Add services to the container.

builder.Services.AddControllers(options =>
{
    options.Filters.Add<FluentValidationFilter>();
});
builder.Services.AddValidatorsFromAssemblyContaining<RegisterRequestValidator>();
builder.Services.AddProblemDetails();
var dataProtectionKeyDirectory = builder.Configuration["DataProtection:KeyDirectory"];
if (!string.IsNullOrWhiteSpace(dataProtectionKeyDirectory))
    builder.Services.AddDataProtection().PersistKeysToFileSystem(new DirectoryInfo(dataProtectionKeyDirectory));
builder.Services.AddCors(options => options.AddPolicy("Frontend", policy =>
    policy.WithOrigins(builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [])
        .AllowAnyHeader().AllowAnyMethod()));

builder.Services.AddDbContext<HelpDeskDbContext>(options =>
    options.UseNpgsql(connectionString));

builder.Services.AddScoped<TicketWorkflowService>();
builder.Services.AddScoped<AutoAssignmentService>();
builder.Services.AddScoped<IEmailNotificationService, SmtpEmailNotificationService>();
builder.Services.Configure<EmailOptions>(builder.Configuration.GetSection(EmailOptions.SectionName));
builder.Services.AddScoped<CatalogService>();
builder.Services.AddScoped<IAuthService, AuthService>();
builder.Services.AddScoped<IUserService, UserService>();
builder.Services.AddScoped<AdminBootstrapService>();
builder.Services.AddScoped<IPasswordHasher<User>, PasswordHasher<User>>();

builder.Services.AddOptions<JwtOptions>()
    .BindConfiguration(JwtOptions.SectionName)
    .Validate(options => !string.IsNullOrWhiteSpace(options.Issuer), "JWT issuer is required.")
    .Validate(options => !string.IsNullOrWhiteSpace(options.Audience), "JWT audience is required.")
    .Validate(options => Encoding.UTF8.GetByteCount(options.SigningKey) >= 32,
        "JWT signing key must be at least 32 bytes.")
    .ValidateOnStart();

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwtOptions.Issuer,
            ValidateAudience = true,
            ValidAudience = jwtOptions.Audience,
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtOptions.SigningKey)),
            ValidateLifetime = true,
            ClockSkew = TimeSpan.FromSeconds(30),
            NameClaimType = System.Security.Claims.ClaimTypes.Name,
            RoleClaimType = System.Security.Claims.ClaimTypes.Role
        };
        options.Events = new JwtBearerEvents
        {
            OnTokenValidated = async context =>
            {
                var identity = context.Principal;
                if (!int.TryParse(identity?.FindFirstValue(ClaimTypes.NameIdentifier), out var userId))
                {
                    context.Fail("Token has no valid user identifier.");
                    return;
                }

                var dbContext = context.HttpContext.RequestServices.GetRequiredService<HelpDeskDbContext>();
                var currentUser = await dbContext.Users
                    .AsNoTracking()
                    .Where(user => user.Id == userId)
                    .Select(user => new { user.IsActive, user.Role })
                    .FirstOrDefaultAsync(context.HttpContext.RequestAborted);

                var tokenRole = identity!.FindFirstValue(ClaimTypes.Role);
                if (currentUser is null || !currentUser.IsActive ||
                    !string.Equals(currentUser.Role, tokenRole, StringComparison.Ordinal))
                {
                    context.Fail("Account is inactive or its role has changed.");
                }
            }
        };
    });

builder.Services.AddOpenApi();
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    var permitLimit = builder.Environment.IsDevelopment() || builder.Environment.IsEnvironment("Testing") ? 100 : 15;
    options.AddPolicy("login", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = permitLimit,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));
});

var app = builder.Build();

app.Use(async (context, next) =>
{
    try { await next(); }
    catch (ApiException exception)
    {
        context.Response.StatusCode = exception.StatusCode;
        await Results.Problem(statusCode: exception.StatusCode, title: exception.StatusCode switch
        {
            400 => "Invalid request", 403 => "Forbidden", 404 => "Not found", 409 => "Conflict", 423 => "Account locked", _ => "Request failed"
        }, detail: exception.Message, instance: context.Request.Path).ExecuteAsync(context);
    }
    catch (Microsoft.EntityFrameworkCore.DbUpdateException exception) when
        (exception.InnerException is Npgsql.PostgresException { SqlState: Npgsql.PostgresErrorCodes.UniqueViolation })
    {
        await Results.Problem(statusCode: 409, title: "Conflict", detail: "A record with the supplied unique value already exists.", instance: context.Request.Path).ExecuteAsync(context);
    }
    catch (Microsoft.EntityFrameworkCore.DbUpdateException exception) when
        (exception.InnerException is Npgsql.PostgresException { SqlState: Npgsql.PostgresErrorCodes.ForeignKeyViolation or Npgsql.PostgresErrorCodes.CheckViolation })
    {
        await Results.Problem(statusCode: 400, title: "Invalid request", detail: "The supplied values conflict with a database rule.", instance: context.Request.Path).ExecuteAsync(context);
    }
    catch (Exception exception)
    {
        app.Logger.LogError(exception, "Unhandled request error for {Path}", context.Request.Path);
        await Results.Problem(statusCode: 500, title: "An unexpected error occurred.", instance: context.Request.Path).ExecuteAsync(context);
    }
});

// Configure the HTTP request pipeline. 
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/openapi/v1.json", "HelpDesk API v1");
        options.RoutePrefix = "swagger";
    });
}

app.Use(async (context, next) =>
{
    context.Response.Headers["X-Content-Type-Options"] = "nosniff";
    context.Response.Headers["X-Frame-Options"] = "DENY";
    context.Response.Headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
    context.Response.Headers["X-XSS-Protection"] = "0";
    await next();
});

app.UseCors("Frontend");
app.UseHttpsRedirection();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();

if (args.Contains("--bootstrap-admin", StringComparer.Ordinal))
{
    try
    {
        await using var scope = app.Services.CreateAsyncScope();
        var created = await scope.ServiceProvider.GetRequiredService<AdminBootstrapService>().BootstrapAsync();
        Console.WriteLine(created ? "Initial Admin account created." : "An Admin already exists; bootstrap made no changes.");
        return;
    }
    catch (Exception)
    {
        Console.Error.WriteLine("Admin bootstrap failed. Configure HELPDESK_BOOTSTRAP_ADMIN_NAME, HELPDESK_BOOTSTRAP_ADMIN_EMAIL, and HELPDESK_BOOTSTRAP_ADMIN_PASSWORD in the repository-root .env or environment variables; also check PostgreSQL connectivity and migrations.");
        Environment.ExitCode = 1;
        return;
    }
}

app.Run();

static void LoadRootDotEnv()
{
    foreach (var start in new[] { Directory.GetCurrentDirectory(), AppContext.BaseDirectory })
    {
        for (var directory = new DirectoryInfo(start); directory is not null; directory = directory.Parent)
        {
            if (!File.Exists(Path.Combine(directory.FullName, "backend", "HelpDeskSystem.csproj")))
                continue;

            var envPath = Path.Combine(directory.FullName, ".env");
            if (File.Exists(envPath))
                DotNetEnv.Env.NoClobber().Load(envPath);
            return;
        }
    }
}

static string? ValidateStartupConfiguration(IConfiguration configuration)
{
    var connectionString = configuration.GetConnectionString("DefaultConnection");
    if (string.IsNullOrWhiteSpace(connectionString))
        return "Missing ConnectionStrings__DefaultConnection. Copy .env.example to the repository-root .env and configure the PostgreSQL connection string, or set the environment variable.";

    try
    {
        var dbSettings = new Npgsql.NpgsqlConnectionStringBuilder(connectionString);
        if (string.IsNullOrWhiteSpace(dbSettings.Host) || string.IsNullOrWhiteSpace(dbSettings.Database) ||
            string.IsNullOrWhiteSpace(dbSettings.Username) || string.IsNullOrWhiteSpace(dbSettings.Password))
            return "ConnectionStrings__DefaultConnection must include PostgreSQL host, database, username, and password. Configure it in the repository-root .env or environment variables.";
    }
    catch
    {
        return "ConnectionStrings__DefaultConnection must be a valid PostgreSQL connection string with host, database, username, and password. Configure it in the repository-root .env or environment variables.";
    }

    var jwt = configuration.GetSection(JwtOptions.SectionName).Get<JwtOptions>() ?? new JwtOptions();
    if (string.IsNullOrWhiteSpace(jwt.Issuer) || string.IsNullOrWhiteSpace(jwt.Audience) ||
        Encoding.UTF8.GetByteCount(jwt.SigningKey) < 32)
        return "JWT configuration is missing or invalid. Set Jwt__Issuer, Jwt__Audience, and Jwt__SigningKey in the repository-root .env or environment variables; the signing key must be at least 32 UTF-8 bytes.";

    return null;
}
