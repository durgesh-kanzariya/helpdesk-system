namespace HelpDeskSystem.Configuration;

public sealed class CloudinaryOptions
{
    public const string SectionName = "Cloudinary";

    public bool Enabled { get; set; }
    public string CloudName { get; set; } = string.Empty;
    public string ApiKey { get; set; } = string.Empty;
    public string ApiSecret { get; set; } = string.Empty;
    public string Folder { get; set; } = "helpdesk-attachments";
}
