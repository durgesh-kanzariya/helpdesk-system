namespace HelpDeskSystem.Configuration;

public sealed class AiOptions
{
    public const string SectionName = "Ai";

    public bool Enabled { get; set; } = true;
    public string Provider { get; set; } = "Groq";
    public string BaseUrl { get; set; } = "https://api.groq.com/openai/v1/chat/completions";
    public string? ApiKey { get; set; }
    public string Model { get; set; } = "openai/gpt-oss-20b";
    public int TimeoutSeconds { get; set; } = 15;
}
