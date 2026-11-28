using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;

namespace JanaWishlist.Services;

public sealed class AuthService
{
    public const string SessionCookieName = "jana_admin_session";
    public const string GuestCookieName = "jana_guest_session";
    private const string DefaultPassword = "jana2026";
    private const int MaxFailedAttempts = 10;
    private const int MaxGuestFailedAttempts = 15;
    private const int MaxPublicPurchaseRequests = 30;
    private static readonly TimeSpan RateLimitWindow = TimeSpan.FromMinutes(5);
    private static readonly TimeSpan SessionLifetime = TimeSpan.FromDays(7);
    private static readonly TimeSpan GuestSessionLifetime = TimeSpan.FromDays(30);

    private readonly byte[] _passwordHash;
    private readonly byte[] _signingKey;
    private readonly ConcurrentDictionary<string, RateLimitBucket> _loginFailures = new(StringComparer.Ordinal);
    private readonly ConcurrentDictionary<string, RateLimitBucket> _guestLoginFailures = new(StringComparer.Ordinal);
    private readonly ConcurrentDictionary<string, RateLimitBucket> _publicPurchaseRequests = new(StringComparer.Ordinal);
    private readonly ILogger<AuthService> _logger;

    public AuthService(string? configuredPassword, string? configuredSessionSecret, string dataDir, ILogger<AuthService> logger)
    {
        _logger = logger;

        var effectivePassword = string.IsNullOrEmpty(configuredPassword)
            ? DefaultPassword
            : configuredPassword;

        IsDefaultPassword = string.Equals(effectivePassword, DefaultPassword, StringComparison.Ordinal);
        _passwordHash = SHA256.HashData(Encoding.UTF8.GetBytes(effectivePassword));
        _signingKey = LoadOrCreateSigningKey(configuredSessionSecret, dataDir);
    }

    public bool IsDefaultPassword { get; }

    private byte[] LoadOrCreateSigningKey(string? configuredSecret, string dataDir)
    {
        if (!string.IsNullOrWhiteSpace(configuredSecret))
        {
            return SHA256.HashData(Encoding.UTF8.GetBytes(configuredSecret));
        }

        Directory.CreateDirectory(dataDir);
        var secretPath = Path.Combine(dataDir, ".session_secret");

        if (File.Exists(secretPath))
        {
            try
            {
                var content = File.ReadAllText(secretPath).Trim();
                var decoded = Convert.FromBase64String(content);
                if (decoded.Length >= 32)
                {
                    return decoded;
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Could not load existing .session_secret; generating a fresh key");
            }
        }

        var generated = RandomNumberGenerator.GetBytes(32);
        try
        {
            var tmpPath = secretPath + ".tmp";
            File.WriteAllText(tmpPath, Convert.ToBase64String(generated));
            if (OperatingSystem.IsLinux() || OperatingSystem.IsMacOS())
            {
                File.SetUnixFileMode(tmpPath, UnixFileMode.UserRead | UnixFileMode.UserWrite);
            }
            File.Move(tmpPath, secretPath, overwrite: true);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Could not persist .session_secret to {Path}; sessions will reset on restart", secretPath);
        }

        return generated;
    }

    public bool IsRateLimited(string clientIp)
    {
        var key = NormalizeIp(clientIp);
        if (!_loginFailures.TryGetValue(key, out var bucket))
        {
            return false;
        }

        var now = DateTimeOffset.UtcNow;
        lock (bucket)
        {
            PruneOldAttempts(bucket, now);
            return bucket.Attempts.Count >= MaxFailedAttempts;
        }
    }

    public bool VerifyPassword(string? password)
    {
        if (string.IsNullOrEmpty(password))
        {
            return false;
        }

        var candidateHash = SHA256.HashData(Encoding.UTF8.GetBytes(password));
        return CryptographicOperations.FixedTimeEquals(_passwordHash, candidateHash);
    }

    public void RecordFailedAttempt(string clientIp)
    {
        var key = NormalizeIp(clientIp);
        var now = DateTimeOffset.UtcNow;

        if (_loginFailures.Count > 500)
        {
            PruneAllBuckets(now);
        }

        var bucket = _loginFailures.GetOrAdd(key, _ => new RateLimitBucket());
        lock (bucket)
        {
            PruneOldAttempts(bucket, now);
            bucket.Attempts.Enqueue(now);
        }
    }

    public void ClearFailedAttempts(string clientIp)
    {
        _loginFailures.TryRemove(NormalizeIp(clientIp), out _);
    }

    public bool TryConsumePublicPurchaseSlot(string clientIp)
    {
        var key = NormalizeIp(clientIp);
        var now = DateTimeOffset.UtcNow;

        if (_publicPurchaseRequests.Count > 500)
        {
            PruneBuckets(_publicPurchaseRequests, now);
        }

        var bucket = _publicPurchaseRequests.GetOrAdd(key, _ => new RateLimitBucket());
        lock (bucket)
        {
            PruneOldAttempts(bucket, now);
            if (bucket.Attempts.Count >= MaxPublicPurchaseRequests)
            {
                return false;
            }

            bucket.Attempts.Enqueue(now);
            return true;
        }
    }

    public string CreateSessionToken()
    {
        var expUnix = DateTimeOffset.UtcNow.Add(SessionLifetime).ToUnixTimeSeconds();
        var nonce = Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(16));
        var payload = $"{expUnix}.{nonce}";
        var sig = ComputeSignatureHex(payload);
        return $"{payload}.{sig}";
    }

    public bool ValidateSessionToken(string? token)
    {
        if (string.IsNullOrWhiteSpace(token) || token.Length > 256)
        {
            return false;
        }

        var parts = token.Split('.');
        if (parts.Length != 3)
        {
            return false;
        }

        var expPart = parts[0];
        var noncePart = parts[1];
        var sigPart = parts[2];

        if (!long.TryParse(expPart, out var expUnix))
        {
            return false;
        }

        if (expUnix <= DateTimeOffset.UtcNow.ToUnixTimeSeconds())
        {
            return false;
        }

        if (noncePart.Length != 32 || sigPart.Length != 64)
        {
            return false;
        }

        var payload = $"{expPart}.{noncePart}";
        var expectedSigHex = ComputeSignatureHex(payload);

        var actualBytes = Encoding.UTF8.GetBytes(sigPart);
        var expectedBytes = Encoding.UTF8.GetBytes(expectedSigHex);

        return CryptographicOperations.FixedTimeEquals(actualBytes, expectedBytes);
    }

    public bool IsAuthenticated(HttpContext context)
    {
        return context.Request.Cookies.TryGetValue(SessionCookieName, out var token)
            && ValidateSessionToken(token);
    }

    public void SetSessionCookie(HttpContext context)
    {
        var token = CreateSessionToken();
        context.Response.Cookies.Append(SessionCookieName, token, new CookieOptions
        {
            HttpOnly = true,
            SameSite = SameSiteMode.Lax,
            Path = "/",
            Secure = context.Request.IsHttps,
            Expires = DateTimeOffset.UtcNow.Add(SessionLifetime),
            IsEssential = true
        });
    }

    public void ClearSessionCookie(HttpContext context)
    {
        context.Response.Cookies.Delete(SessionCookieName, new CookieOptions
        {
            HttpOnly = true,
            SameSite = SameSiteMode.Lax,
            Path = "/",
            Secure = context.Request.IsHttps
        });
    }

    // ---------- Guest Access Protection ----------

    public bool IsGuestRateLimited(string clientIp)
    {
        var key = NormalizeIp(clientIp);
        if (!_guestLoginFailures.TryGetValue(key, out var bucket))
        {
            return false;
        }

        var now = DateTimeOffset.UtcNow;
        lock (bucket)
        {
            PruneOldAttempts(bucket, now);
            return bucket.Attempts.Count >= MaxGuestFailedAttempts;
        }
    }

    public void RecordGuestFailedAttempt(string clientIp)
    {
        var key = NormalizeIp(clientIp);
        var now = DateTimeOffset.UtcNow;

        if (_guestLoginFailures.Count > 500)
        {
            PruneBuckets(_guestLoginFailures, now);
        }

        var bucket = _guestLoginFailures.GetOrAdd(key, _ => new RateLimitBucket());
        lock (bucket)
        {
            PruneOldAttempts(bucket, now);
            bucket.Attempts.Enqueue(now);
        }
    }

    public void ClearGuestFailedAttempts(string clientIp)
    {
        _guestLoginFailures.TryRemove(NormalizeIp(clientIp), out _);
    }

    public bool VerifyGuestPassword(string? candidate, string expectedPassword)
    {
        if (string.IsNullOrEmpty(expectedPassword))
        {
            return true;
        }

        if (string.IsNullOrEmpty(candidate))
        {
            return false;
        }

        var expectedHash = SHA256.HashData(Encoding.UTF8.GetBytes(expectedPassword));
        var candidateHash = SHA256.HashData(Encoding.UTF8.GetBytes(candidate));
        return CryptographicOperations.FixedTimeEquals(expectedHash, candidateHash);
    }

    public bool HasGuestAccess(HttpContext context, string currentGuestPassword)
    {
        if (string.IsNullOrEmpty(currentGuestPassword))
        {
            return true;
        }

        // Logged-in parents always have access to the public page
        if (IsAuthenticated(context))
        {
            return true;
        }

        return context.Request.Cookies.TryGetValue(GuestCookieName, out var token)
            && ValidateGuestSessionToken(token, currentGuestPassword);
    }

    public void SetGuestSessionCookie(HttpContext context, string currentGuestPassword)
    {
        var expUnix = DateTimeOffset.UtcNow.Add(GuestSessionLifetime).ToUnixTimeSeconds();
        var fingerprint = ComputePasswordFingerprint(currentGuestPassword);
        var nonce = Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(16));
        var payload = $"guest.{expUnix}.{fingerprint}.{nonce}";
        var sig = ComputeSignatureHex(payload);
        var token = $"{payload}.{sig}";

        context.Response.Cookies.Append(GuestCookieName, token, new CookieOptions
        {
            HttpOnly = true,
            SameSite = SameSiteMode.Lax,
            Path = "/",
            Secure = context.Request.IsHttps,
            Expires = DateTimeOffset.UtcNow.Add(GuestSessionLifetime),
            IsEssential = true
        });
    }

    private bool ValidateGuestSessionToken(string? token, string currentGuestPassword)
    {
        if (string.IsNullOrWhiteSpace(token) || token.Length > 256)
        {
            return false;
        }

        var parts = token.Split('.');
        if (parts.Length != 5 || !string.Equals(parts[0], "guest", StringComparison.Ordinal))
        {
            return false;
        }

        var expPart = parts[1];
        var fpPart = parts[2];
        var noncePart = parts[3];
        var sigPart = parts[4];

        if (!long.TryParse(expPart, out var expUnix) || expUnix <= DateTimeOffset.UtcNow.ToUnixTimeSeconds())
        {
            return false;
        }

        if (fpPart.Length != 16 || noncePart.Length != 32 || sigPart.Length != 64)
        {
            return false;
        }

        var expectedFp = ComputePasswordFingerprint(currentGuestPassword);
        if (!CryptographicOperations.FixedTimeEquals(
                Encoding.UTF8.GetBytes(fpPart),
                Encoding.UTF8.GetBytes(expectedFp)))
        {
            return false;
        }

        var payload = $"guest.{expPart}.{fpPart}.{noncePart}";
        var expectedSigHex = ComputeSignatureHex(payload);
        return CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(sigPart),
            Encoding.UTF8.GetBytes(expectedSigHex));
    }

    private static string ComputePasswordFingerprint(string password)
    {
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(password));
        return Convert.ToHexStringLower(hash.AsSpan(0, 8));
    }

    public static string GetClientIp(HttpContext context)
    {
        return context.Connection.RemoteIpAddress?.ToString() ?? "unknown";
    }

    private string ComputeSignatureHex(string payload)
    {
        var mac = HMACSHA256.HashData(_signingKey, Encoding.UTF8.GetBytes(payload));
        return Convert.ToHexStringLower(mac);
    }

    private static string NormalizeIp(string clientIp) =>
        string.IsNullOrWhiteSpace(clientIp) ? "unknown" : clientIp.Trim();

    private static void PruneOldAttempts(RateLimitBucket bucket, DateTimeOffset now)
    {
        var cutoff = now - RateLimitWindow;
        while (bucket.Attempts.Count > 0 && bucket.Attempts.Peek() < cutoff)
        {
            bucket.Attempts.Dequeue();
        }
    }

    private void PruneAllBuckets(DateTimeOffset now)
    {
        PruneBuckets(_loginFailures, now);
    }

    private static void PruneBuckets(ConcurrentDictionary<string, RateLimitBucket> store, DateTimeOffset now)
    {
        foreach (var kvp in store)
        {
            bool isEmpty;
            lock (kvp.Value)
            {
                PruneOldAttempts(kvp.Value, now);
                isEmpty = kvp.Value.Attempts.Count == 0;
            }

            if (isEmpty)
            {
                store.TryRemove(kvp.Key, out _);
            }
        }
    }

    private sealed class RateLimitBucket
    {
        public Queue<DateTimeOffset> Attempts { get; } = new();
    }
}
