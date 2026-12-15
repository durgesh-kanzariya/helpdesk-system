using FluentValidation;
using HelpDeskSystem.Contracts;
using HelpDeskSystem.Contracts.Auth;
using HelpDeskSystem.Contracts.Users;
using HelpDeskSystem.Models;

namespace HelpDeskSystem.Validators;

public sealed class RegisterRequestValidator : AbstractValidator<RegisterRequest>
{
    public RegisterRequestValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(120);
        RuleFor(x => x.Email).NotEmpty().EmailAddress().MaximumLength(320);
        RuleFor(x => x.Password).NotEmpty().MinimumLength(8).MaximumLength(128);
    }
}

public sealed class LoginRequestValidator : AbstractValidator<LoginRequest>
{
    public LoginRequestValidator()
    {
        RuleFor(x => x.Email).NotEmpty().EmailAddress().MaximumLength(320);
        RuleFor(x => x.Password).NotEmpty().MaximumLength(128);
    }
}

public sealed class UpdateProfileRequestValidator : AbstractValidator<UpdateProfileRequest>
{
    public UpdateProfileRequestValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(120);
    }
}

public sealed class AiAssistRequestValidator : AbstractValidator<HelpDeskSystem.Contracts.Ai.AiAssistRequest>
{
    public AiAssistRequestValidator()
    {
        RuleFor(x => x.Message).NotEmpty().MaximumLength(2000);
    }
}

public sealed class TicketCreateRequestValidator : AbstractValidator<TicketCreateRequest>
{
    public TicketCreateRequestValidator()
    {
        RuleFor(x => x.Title).NotEmpty().MaximumLength(200);
        RuleFor(x => x.Description).NotEmpty().MaximumLength(10000);
        RuleFor(x => x.CategoryId).GreaterThan(0);
        RuleFor(x => x.SubCategoryId).GreaterThan(0);
    }
}

public sealed class TicketDetailsRequestValidator : AbstractValidator<TicketDetailsRequest>
{
    public TicketDetailsRequestValidator()
    {
        RuleFor(x => x.Title).MaximumLength(200).When(x => x.Title is not null);
        RuleFor(x => x.Description).MaximumLength(10000).When(x => x.Description is not null);
        RuleFor(x => x)
            .Must(x => !string.IsNullOrWhiteSpace(x.Title) || !string.IsNullOrWhiteSpace(x.Description))
            .WithMessage("At least one of Title or Description must be provided.");
    }
}

public sealed class TicketPriorityRequestValidator : AbstractValidator<TicketPriorityRequest>
{
    public TicketPriorityRequestValidator()
    {
        RuleFor(x => x.Priority).NotEmpty().Must(p => Priorities.All.Contains(p))
            .WithMessage("Priority must be one of: Critical, High, Medium, Low.");
        RuleFor(x => x.Reason).NotEmpty().MaximumLength(1000);
    }
}

public sealed class TicketRejectRequestValidator : AbstractValidator<TicketRejectRequest>
{
    public TicketRejectRequestValidator()
    {
        RuleFor(x => x.Reason).NotEmpty().MaximumLength(1000);
    }
}

public sealed class CreateCommentRequestValidator : AbstractValidator<CreateCommentRequest>
{
    public CreateCommentRequestValidator()
    {
        RuleFor(x => x.Body).NotEmpty().MaximumLength(5000);
    }
}

public sealed class CategoryWriteRequestValidator : AbstractValidator<CategoryWriteRequest>
{
    public CategoryWriteRequestValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(120);
        RuleFor(x => x.Description).MaximumLength(1000).When(x => x.Description is not null);
    }
}

public sealed class SubCategoryWriteRequestValidator : AbstractValidator<SubCategoryWriteRequest>
{
    public SubCategoryWriteRequestValidator()
    {
        RuleFor(x => x.Name).NotEmpty().MaximumLength(120);
        RuleFor(x => x.Description).MaximumLength(1000).When(x => x.Description is not null);
        RuleFor(x => x.DefaultPriority)
            .Must(p => p is null || Priorities.All.Contains(p))
            .WithMessage("DefaultPriority must be one of: Critical, High, Medium, Low.");
    }
}

public sealed class UpdateUserRoleRequestValidator : AbstractValidator<UpdateUserRoleRequest>
{
    public UpdateUserRoleRequestValidator()
    {
        RuleFor(x => x.Role).NotEmpty().Must(r => Roles.All.Contains(r))
            .WithMessage("Role must be one of: Requester, Assignee, Admin.");
    }
}
