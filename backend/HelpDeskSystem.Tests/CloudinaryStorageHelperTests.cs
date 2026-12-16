using HelpDeskSystem.Configuration;
using HelpDeskSystem.Services;

namespace HelpDeskSystem.Tests;

public sealed class CloudinaryStorageHelperTests
{
    [Fact]
    public void IsConfigured_ReturnsFalse_WhenDisabledOrMissingKeys()
    {
        Assert.False(CloudinaryStorageHelper.IsConfigured(new CloudinaryOptions { Enabled = false }));
        Assert.False(CloudinaryStorageHelper.IsConfigured(new CloudinaryOptions
        {
            Enabled = true,
            CloudName = "demo",
            ApiKey = "replace-with-key",
            ApiSecret = "secret"
        }));
        Assert.True(CloudinaryStorageHelper.IsConfigured(new CloudinaryOptions
        {
            Enabled = true,
            CloudName = "demo",
            ApiKey = "123456",
            ApiSecret = "secret"
        }));
    }

    [Theory]
    [InlineData(".png", "image")]
    [InlineData(".JPG", "image")]
    [InlineData(".webp", "image")]
    [InlineData(".pdf", "raw")]
    [InlineData(".docx", "raw")]
    [InlineData(".txt", "raw")]
    public void GetResourceType_MapsImagesAndRawDocumentsCorrectly(string ext, string expected)
    {
        Assert.Equal(expected, CloudinaryStorageHelper.GetResourceType(ext));
    }
}
