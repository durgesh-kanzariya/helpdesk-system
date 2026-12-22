using FluentValidation;
using HelpDeskSystem.Contracts;
using HelpDeskSystem.Contracts.Ai;
using HelpDeskSystem.Models;

namespace HelpDeskSystem.Validators;

public sealed class AiAssistRequestValidator : AbstractValidator<AiAssistRequest>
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

public sealed class BulkAssignRequestValidator : AbstractValidator<BulkAssignRequest>
{
    public BulkAssignRequestValidator()
    {
        RuleFor(x => x.TicketIds).NotEmpty().Must(ids => ids.Count <= 100)
            .WithMessage("Select between 1 and 100 tickets.");
    }
}

public sealed class BulkPriorityRequestValidator : AbstractValidator<BulkPriorityRequest>
{
    public BulkPriorityRequestValidator()
    {
        RuleFor(x => x.TicketIds).NotEmpty().Must(ids => ids.Count <= 100)
            .WithMessage("Select between 1 and 100 tickets.");
        RuleFor(x => x.Priority).NotEmpty().Must(p => Priorities.All.Contains(p))
            .WithMessage("Priority must be one of: Critical, High, Medium, Low.");
        RuleFor(x => x.Reason).NotEmpty().MaximumLength(1000);
    }
}

public sealed class BulkArchiveRequestValidator : AbstractValidator<BulkArchiveRequest>
{
    public BulkArchiveRequestValidator()
    {
        RuleFor(x => x.TicketIds).NotEmpty().Must(ids => ids.Count <= 100)
            .WithMessage("Select between 1 and 100 tickets.");
        RuleFor(x => x.Reason).MaximumLength(1000).When(x => x.Reason is not null);
    }
}
