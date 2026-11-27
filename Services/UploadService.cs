using JanaWishlist.Models;

namespace JanaWishlist.Services;

public enum UploadStatus
{
    Ok,
    MissingFile,
    FileTooLarge,
    InvalidImageType
}

public sealed record UploadResult(
    UploadStatus Status,
    string? ImageUrl,
    string? Error);

public sealed class UploadService
{
    public const long MaxFileSizeBytes = 5 * 1024 * 1024; // 5 MB

    private readonly string _uploadsDir;
    private readonly ILogger<UploadService> _logger;

    public UploadService(string dataDir, ILogger<UploadService> logger)
    {
        _uploadsDir = Path.Combine(Path.GetFullPath(dataDir), "uploads");
        _logger = logger;
        Directory.CreateDirectory(_uploadsDir);
    }

    public async Task<UploadResult> SaveImageAsync(IFormFile? file, CancellationToken ct = default)
    {
        if (file is null || file.Length == 0)
        {
            return new UploadResult(UploadStatus.MissingFile, null, "file_required");
        }

        if (file.Length > MaxFileSizeBytes)
        {
            return new UploadResult(UploadStatus.FileTooLarge, null, "file_too_large");
        }

        // Read into memory up to MaxFileSizeBytes + 1 to strictly enforce size even if Content-Length was spoofed
        using var ms = new MemoryStream((int)Math.Min(file.Length, MaxFileSizeBytes));
        await using (var stream = file.OpenReadStream())
        {
            var buffer = new byte[16384];
            long total = 0;
            int read;
            while ((read = await stream.ReadAsync(buffer, ct)) > 0)
            {
                total += read;
                if (total > MaxFileSizeBytes)
                {
                    return new UploadResult(UploadStatus.FileTooLarge, null, "file_too_large");
                }
                ms.Write(buffer, 0, read);
            }
        }

        var bytes = ms.ToArray();
        var detectedExt = DetectImageExtension(bytes);
        if (detectedExt is null)
        {
            return new UploadResult(UploadStatus.InvalidImageType, null, "invalid_image_type");
        }

        var fileName = $"{Guid.NewGuid():N}{detectedExt}";
        var fullPath = Path.Combine(_uploadsDir, fileName);
        var tmpPath = fullPath + ".tmp";

        Directory.CreateDirectory(_uploadsDir);
        await File.WriteAllBytesAsync(tmpPath, bytes, ct);
        File.Move(tmpPath, fullPath, overwrite: true);

        return new UploadResult(UploadStatus.Ok, $"/uploads/{fileName}", null);
    }

    public bool TryResolveUploadFile(string filename, out string fullPath, out string contentType)
    {
        fullPath = "";
        contentType = "";

        if (!ValidationHelpers.UploadFilenameRegex().IsMatch(filename))
        {
            return false;
        }

        var candidate = Path.Combine(_uploadsDir, filename);
        var resolvedUploads = Path.GetFullPath(_uploadsDir);
        var resolvedCandidate = Path.GetFullPath(candidate);

        if (!resolvedCandidate.StartsWith(resolvedUploads + Path.DirectorySeparatorChar, StringComparison.Ordinal))
        {
            return false;
        }

        if (!File.Exists(resolvedCandidate))
        {
            return false;
        }

        fullPath = resolvedCandidate;
        contentType = Path.GetExtension(filename).ToLowerInvariant() switch
        {
            ".jpg" or ".jpeg" => "image/jpeg",
            ".png" => "image/png",
            ".webp" => "image/webp",
            ".gif" => "image/gif",
            _ => "application/octet-stream"
        };

        return true;
    }

    public void DeleteLocalImageIfUnused(string? imageUrl)
    {
        if (string.IsNullOrWhiteSpace(imageUrl) || !ValidationHelpers.UploadPathRegex().IsMatch(imageUrl))
        {
            return;
        }

        var filename = imageUrl["/uploads/".Length..];
        if (!ValidationHelpers.UploadFilenameRegex().IsMatch(filename))
        {
            return;
        }

        var fullPath = Path.Combine(_uploadsDir, filename);
        try
        {
            if (File.Exists(fullPath))
            {
                File.Delete(fullPath);
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Could not delete orphaned upload file {FileName}", filename);
        }
    }

    private static string? DetectImageExtension(byte[] data)
    {
        // JPEG: FF D8 FF
        if (data.Length >= 3 &&
            data[0] == 0xFF && data[1] == 0xD8 && data[2] == 0xFF)
        {
            return ".jpg";
        }

        // PNG: 89 50 4E 47 0D 0A 1A 0A
        if (data.Length >= 8 &&
            data[0] == 0x89 && data[1] == 0x50 && data[2] == 0x4E && data[3] == 0x47 &&
            data[4] == 0x0D && data[5] == 0x0A && data[6] == 0x1A && data[7] == 0x0A)
        {
            return ".png";
        }

        // GIF: GIF87a or GIF89a
        if (data.Length >= 6 &&
            data[0] == 'G' && data[1] == 'I' && data[2] == 'F' && data[3] == '8' &&
            (data[4] == '7' || data[4] == '9') && data[5] == 'a')
        {
            return ".gif";
        }

        // WebP: RIFF....WEBP
        if (data.Length >= 12 &&
            data[0] == 'R' && data[1] == 'I' && data[2] == 'F' && data[3] == 'F' &&
            data[8] == 'W' && data[9] == 'E' && data[10] == 'B' && data[11] == 'P')
        {
            return ".webp";
        }

        return null;
    }
}
