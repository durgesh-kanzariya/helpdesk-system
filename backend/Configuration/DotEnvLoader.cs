namespace HelpDeskSystem.Configuration;

public static class DotEnvLoader
{
    public static void LoadRootDotEnv()
    {
        foreach (var start in new[] { Directory.GetCurrentDirectory(), AppContext.BaseDirectory })
        {
            for (var directory = new DirectoryInfo(start); directory is not null; directory = directory.Parent)
            {
                if (!File.Exists(Path.Combine(directory.FullName, "backend", "HelpDeskSystem.csproj")))
                    continue;

                var envPath = Path.Combine(directory.FullName, ".env");
                if (File.Exists(envPath))
                    DotNetEnv.Env.NoClobber().Load(envPath);
                return;
            }
        }
    }
}
