using HelpDeskSystem.Configuration;
using HelpDeskSystem.Data;
using HelpDeskSystem.Models;
using HelpDeskSystem.Services;
using HelpDeskSystem.Validators;
using FluentValidation;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace HelpDeskSystem.Extensions;

public static class ApplicationServiceExtensions
{
    public static IServiceCollection AddApplicationServices(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.AddControllers(options =>
        {
            options.Filters.Add<FluentValidationFilter>();
        });

        services.AddValidatorsFromAssemblyContaining<RegisterRequestValidator>();
        services.AddProblemDetails();

        var dataProtectionKeyDirectory = configuration["DataProtection:KeyDirectory"];
        if (!string.IsNullOrWhiteSpace(dataProtectionKeyDirectory))
        {
            services.AddDataProtection()
                .PersistKeysToFileSystem(new DirectoryInfo(dataProtectionKeyDirectory));
        }

        services.AddCors(options =>
        {
            options.AddPolicy("Frontend", policy =>
                policy.WithOrigins(configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [])
                    .AllowAnyHeader()
                    .AllowAnyMethod());
        });

        var connectionString = PostgresConnectionStringHelper.Resolve(configuration)!;
        services.AddDbContext<HelpDeskDbContext>(options =>
            options.UseNpgsql(connectionString));

        services.AddScoped<TicketQueryService>();
        services.AddScoped<TicketAnalyticsService>();
        services.AddScoped<TicketCommandService>();
        services.AddScoped<TicketWorkflowService>();
        services.AddScoped<TicketCommentService>();
        services.AddScoped<TicketAttachmentService>();
        services.AddScoped<TicketNotificationHelper>();
        services.AddScoped<NotificationService>();
        services.AddScoped<AutoAssignmentService>();
        services.AddScoped<IEmailNotificationService, SmtpEmailNotificationService>();
        services.Configure<EmailOptions>(configuration.GetSection(EmailOptions.SectionName));
        services.Configure<AiOptions>(configuration.GetSection(AiOptions.SectionName));
        services.Configure<CloudinaryOptions>(configuration.GetSection(CloudinaryOptions.SectionName));
        services.AddHttpClient();
        services.AddScoped<IAiAssistantService, AiAssistantService>();
        services.AddScoped<CatalogService>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IUserService, UserService>();
        services.AddScoped<AdminBootstrapService>();
        services.AddScoped<IPasswordHasher<User>, PasswordHasher<User>>();

        return services;
    }
}
