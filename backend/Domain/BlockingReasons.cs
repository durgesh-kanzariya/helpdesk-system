namespace HelpDeskSystem.Models;

public static class BlockingReasons
{
    public const string WaitingForApproval = "WaitingForApproval";
    public const string WaitingForInformation = "WaitingForInformation";
    public const string WaitingForThirdParty = "WaitingForThirdParty";
    public static readonly string[] All = [WaitingForApproval, WaitingForInformation, WaitingForThirdParty];
}
