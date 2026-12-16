using HelpDeskSystem.Configuration;
using HelpDeskSystem.Extensions;
using HelpDeskSystem.Middleware;
using HelpDeskSystem.Services;

DotEnvLoader.LoadRootDotEnv();

var builder = WebApplication.CreateBuilder(args);

var configurationError = StartupConfigurationValidator.Validate(builder.Configuration);
if (configurationError is not null)
{
    Console.Error.WriteLine(configurationError);
    Environment.ExitCode = 1;
    return;
}

builder.Services
    .AddApplicationServices(builder.Configuration)
    .AddJwtAuthentication(builder.Configuration)
    .AddLoginRateLimiting(builder.Environment)
    .AddOpenApi();

var app = builder.Build();

app.UseMiddleware<ExceptionHandlingMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.UseSwaggerUI(options =>
    {
        options.SwaggerEndpoint("/openapi/v1.json", "HelpDesk API v1");
        options.RoutePrefix = "swagger";
    });
}

app.UseMiddleware<SecurityHeadersMiddleware>();
app.UseCors("Frontend");
app.UseHttpsRedirection();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.MapGet("/health", () => Results.Ok(new { status = "ok" })).AllowAnonymous();

if (args.Contains("--bootstrap-admin", StringComparer.Ordinal))
{
    try
    {
        await using var scope = app.Services.CreateAsyncScope();
        var created = await scope.ServiceProvider.GetRequiredService<AdminBootstrapService>().BootstrapAsync();
        Console.WriteLine(created
            ? "Initial Admin account created."
            : "An Admin already exists; bootstrap made no changes.");
        return;
    }
    catch (Exception)
    {
        Console.Error.WriteLine(
            "Admin bootstrap failed. Configure HELPDESK_BOOTSTRAP_ADMIN_NAME, HELPDESK_BOOTSTRAP_ADMIN_EMAIL, and HELPDESK_BOOTSTRAP_ADMIN_PASSWORD in the repository-root .env or environment variables; also check PostgreSQL connectivity and migrations.");
        Environment.ExitCode = 1;
        return;
    }
}

app.Run();
