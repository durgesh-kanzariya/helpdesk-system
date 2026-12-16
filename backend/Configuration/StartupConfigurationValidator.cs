using System.Text;
using HelpDeskSystem.Services;
using Npgsql;

namespace HelpDeskSystem.Configuration;

public static class StartupConfigurationValidator
{
    public static string? Validate(IConfiguration configuration)
    {
        var connectionString = PostgresConnectionStringHelper.Resolve(configuration);
        if (string.IsNullOrWhiteSpace(connectionString))
            return "Missing ConnectionStrings__DefaultConnection (or DATABASE_URL). Copy .env.example to the repository-root .env and configure the PostgreSQL connection string, or set the environment variable.";

        try
        {
            var dbSettings = new NpgsqlConnectionStringBuilder(connectionString);
            if (string.IsNullOrWhiteSpace(dbSettings.Host) ||
                string.IsNullOrWhiteSpace(dbSettings.Database) ||
                string.IsNullOrWhiteSpace(dbSettings.Username) ||
                string.IsNullOrWhiteSpace(dbSettings.Password))
            {
                return "ConnectionStrings__DefaultConnection must include PostgreSQL host, database, username, and password. Configure it in the repository-root .env or environment variables.";
            }
        }
        catch
        {
            return "ConnectionStrings__DefaultConnection must be a valid PostgreSQL connection string with host, database, username, and password. Configure it in the repository-root .env or environment variables.";
        }

        var jwt = configuration.GetSection(JwtOptions.SectionName).Get<JwtOptions>() ?? new JwtOptions();
        if (string.IsNullOrWhiteSpace(jwt.Issuer) ||
            string.IsNullOrWhiteSpace(jwt.Audience) ||
            Encoding.UTF8.GetByteCount(jwt.SigningKey) < 32)
        {
            return "JWT configuration is missing or invalid. Set Jwt__Issuer, Jwt__Audience, and Jwt__SigningKey in the repository-root .env or environment variables; the signing key must be at least 32 UTF-8 bytes.";
        }

        return null;
    }
}
