using HelpDeskSystem.Contracts;
using HelpDeskSystem.Contracts.Auth;
using HelpDeskSystem.Contracts.Users;
using HelpDeskSystem.Models;
using HelpDeskSystem.Services;
using HelpDeskSystem.Validators;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Moq;

namespace HelpDeskSystem.Tests;

public sealed class ValidatorAndEmailTests
{
    [Fact]
    public void RegisterValidator_RejectsShortPassword()
    {
        var validator = new RegisterRequestValidator();
        var result = validator.Validate(new RegisterRequest { Name = "User", Email = "user@test.local", Password = "short" });
        Assert.False(result.IsValid);
        Assert.Contains(result.Errors, e => e.PropertyName == nameof(RegisterRequest.Password));
    }

    [Fact]
    public void PriorityValidator_RejectsInvalidPriority()
    {
        var validator = new TicketPriorityRequestValidator();
        var result = validator.Validate(new TicketPriorityRequest("Urgent", "Because"));
        Assert.False(result.IsValid);
    }

    [Fact]
    public void RoleValidator_AcceptsThreeRolesOnly()
    {
        var validator = new UpdateUserRoleRequestValidator();
        Assert.True(validator.Validate(new UpdateUserRoleRequest { Role = Roles.Requester }).IsValid);
        Assert.True(validator.Validate(new UpdateUserRoleRequest { Role = Roles.Assignee }).IsValid);
        Assert.True(validator.Validate(new UpdateUserRoleRequest { Role = Roles.Admin }).IsValid);
        Assert.False(validator.Validate(new UpdateUserRoleRequest { Role = "Employee" }).IsValid);
    }

    [Fact]
    public async Task EmailService_LogsAndCompletesSafely_WhenSmtpDisabled()
    {
        var loggerMock = new Mock<ILogger<SmtpEmailNotificationService>>();
        var options = Options.Create(new EmailOptions { Enabled = false });
        var svc = new SmtpEmailNotificationService(options, loggerMock.Object);

        await svc.SendAsync(["user@test.local"], "Subject", "Body");

        loggerMock.Verify(
            x => x.Log(
                LogLevel.Information,
                It.IsAny<EventId>(),
                It.Is<It.IsAnyType>((v, _) => v.ToString()!.Contains("SMTP disabled")),
                null,
                It.IsAny<Func<It.IsAnyType, Exception?, string>>()),
            Times.Once);
    }
}
