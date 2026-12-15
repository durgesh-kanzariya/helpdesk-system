using HelpDeskSystem.Services;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace HelpDeskSystem.Middleware;

public sealed class ExceptionHandlingMiddleware(
    RequestDelegate next,
    ILogger<ExceptionHandlingMiddleware> logger)
{
    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await next(context);
        }
        catch (ApiException exception)
        {
            context.Response.StatusCode = exception.StatusCode;
            var title = exception.StatusCode switch
            {
                400 => "Invalid request",
                403 => "Forbidden",
                404 => "Not found",
                409 => "Conflict",
                423 => "Account locked",
                _ => "Request failed"
            };

            await Results.Problem(
                statusCode: exception.StatusCode,
                title: title,
                detail: exception.Message,
                instance: context.Request.Path).ExecuteAsync(context);
        }
        catch (DbUpdateException exception) when
            (exception.InnerException is PostgresException { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            await Results.Problem(
                statusCode: 409,
                title: "Conflict",
                detail: "A record with the supplied unique value already exists.",
                instance: context.Request.Path).ExecuteAsync(context);
        }
        catch (DbUpdateException exception) when
            (exception.InnerException is PostgresException
            {
                SqlState: PostgresErrorCodes.ForeignKeyViolation or PostgresErrorCodes.CheckViolation
            })
        {
            await Results.Problem(
                statusCode: 400,
                title: "Invalid request",
                detail: "The supplied values conflict with a database rule.",
                instance: context.Request.Path).ExecuteAsync(context);
        }
        catch (Exception exception)
        {
            logger.LogError(exception, "Unhandled request error for {Path}", context.Request.Path);
            await Results.Problem(
                statusCode: 500,
                title: "An unexpected error occurred.",
                instance: context.Request.Path).ExecuteAsync(context);
        }
    }
}
