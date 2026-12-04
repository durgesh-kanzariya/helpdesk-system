using HelpDeskSystem.Contracts.Auth;

namespace HelpDeskSystem.Services;

public interface IAuthService
{
    Task<AuthUserResponse?> RegisterAsync(RegisterRequest request, CancellationToken cancellationToken = default);

    Task<LoginResponse?> LoginAsync(LoginRequest request, CancellationToken cancellationToken = default);
}
