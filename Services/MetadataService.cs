using System.Globalization;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using JanaWishlist.Models;

namespace JanaWishlist.Services;

public enum MetadataFetchStatus
{
    Ok,
    BlockedUrl,
    FetchFailed
}

public sealed record MetadataFetchResponse(
    MetadataFetchStatus Status,
    MetadataResult? Data);

public sealed partial class MetadataService : IDisposable
{
    private const int MaxRedirects = 3;
    private const int MaxHtmlBytes = 1024 * 1024; // 1 MB
    private static readonly TimeSpan TotalTimeout = TimeSpan.FromSeconds(8);

    private const string BrowserUserAgent =
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

    private readonly HttpClient _httpClient;
    private readonly ILogger<MetadataService> _logger;

    public MetadataService(ILogger<MetadataService> logger)
    {
        _logger = logger;

        var handler = new SocketsHttpHandler
        {
            AllowAutoRedirect = false,
            AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate | DecompressionMethods.Brotli,
            ConnectTimeout = TimeSpan.FromSeconds(5),
            PooledConnectionLifetime = TimeSpan.FromMinutes(2),
            ConnectCallback = SafeConnectAsync
        };

        _httpClient = new HttpClient(handler, disposeHandler: true)
        {
            Timeout = Timeout.InfiniteTimeSpan // Controlled per-request with linked CancellationTokenSource
        };
    }

    public async Task<MetadataFetchResponse> FetchAsync(string? rawUrl, CancellationToken cancellationToken = default)
    {
        if (!TryParseAllowedHttpUri(rawUrl, out var currentUri))
        {
            return new MetadataFetchResponse(MetadataFetchStatus.BlockedUrl, null);
        }

        using var timeoutCts = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        timeoutCts.CancelAfter(TotalTimeout);
        var ct = timeoutCts.Token;

        try
        {
            for (var hop = 0; hop <= MaxRedirects; hop++)
            {
                var safeCheck = await ValidateHostAddressesAsync(currentUri, ct);
                if (safeCheck == HostValidationResult.Blocked)
                {
                    return new MetadataFetchResponse(MetadataFetchStatus.BlockedUrl, null);
                }

                if (safeCheck == HostValidationResult.DnsFailure)
                {
                    return new MetadataFetchResponse(MetadataFetchStatus.FetchFailed, null);
                }

                using var request = new HttpRequestMessage(HttpMethod.Get, currentUri);
                request.Headers.TryAddWithoutValidation("User-Agent", BrowserUserAgent);
                request.Headers.TryAddWithoutValidation("Accept", "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8");
                request.Headers.TryAddWithoutValidation("Accept-Language", "ca,es-ES;q=0.9,es;q=0.8,en;q=0.7");

                using var response = await _httpClient.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, ct);

                if (IsRedirectStatus(response.StatusCode))
                {
                    if (hop == MaxRedirects)
                    {
                        return new MetadataFetchResponse(MetadataFetchStatus.FetchFailed, null);
                    }

                    var location = response.Headers.Location;
                    if (location is null)
                    {
                        return new MetadataFetchResponse(MetadataFetchStatus.FetchFailed, null);
                    }

                    var nextUri = location.IsAbsoluteUri ? location : new Uri(currentUri, location);
                    if (!TryParseAllowedHttpUri(nextUri.AbsoluteUri, out var validatedNext))
                    {
                        return new MetadataFetchResponse(MetadataFetchStatus.BlockedUrl, null);
                    }

                    currentUri = validatedNext;
                    continue;
                }

                if (!response.IsSuccessStatusCode)
                {
                    _logger.LogInformation("Metadata fetch returned HTTP {StatusCode} for {Host}", (int)response.StatusCode, currentUri.Host);
                    return new MetadataFetchResponse(MetadataFetchStatus.FetchFailed, null);
                }

                var html = await ReadBoundedHtmlAsync(response, ct);
                var result = ExtractMetadata(html, currentUri);
                return new MetadataFetchResponse(MetadataFetchStatus.Ok, result);
            }

            return new MetadataFetchResponse(MetadataFetchStatus.FetchFailed, null);
        }
        catch (BlockedUrlException)
        {
            return new MetadataFetchResponse(MetadataFetchStatus.BlockedUrl, null);
        }
        catch (HttpRequestException ex) when (ContainsBlockedException(ex))
        {
            return new MetadataFetchResponse(MetadataFetchStatus.BlockedUrl, null);
        }
        catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
        {
            _logger.LogInformation("Metadata fetch timed out for {Host}", currentUri.Host);
            return new MetadataFetchResponse(MetadataFetchStatus.FetchFailed, null);
        }
        catch (Exception ex)
        {
            _logger.LogInformation(ex, "Metadata fetch failed for {Host}", currentUri.Host);
            return new MetadataFetchResponse(MetadataFetchStatus.FetchFailed, null);
        }
    }

    private static bool TryParseAllowedHttpUri(string? rawUrl, out Uri uri)
    {
        uri = null!;
        if (!ValidationHelpers.IsValidHttpUrl(rawUrl))
        {
            return false;
        }

        if (!Uri.TryCreate(rawUrl!.Trim(), UriKind.Absolute, out var parsed))
        {
            return false;
        }

        // Disallow embedded credentials to avoid URL parser confusion
        if (!string.IsNullOrEmpty(parsed.UserInfo))
        {
            return false;
        }

        var host = parsed.DnsSafeHost;
        if (string.IsNullOrWhiteSpace(host) ||
            host.Equals("localhost", StringComparison.OrdinalIgnoreCase) ||
            host.EndsWith(".localhost", StringComparison.OrdinalIgnoreCase) ||
            host.EndsWith(".local", StringComparison.OrdinalIgnoreCase) ||
            host.EndsWith(".internal", StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        uri = parsed;
        return true;
    }

    private enum HostValidationResult
    {
        Safe,
        Blocked,
        DnsFailure
    }

    private static async Task<HostValidationResult> ValidateHostAddressesAsync(Uri uri, CancellationToken ct)
    {
        var host = uri.DnsSafeHost;
        if (IPAddress.TryParse(host, out var literalIp))
        {
            return IsBlockedIpAddress(literalIp) ? HostValidationResult.Blocked : HostValidationResult.Safe;
        }

        IPAddress[] addresses;
        try
        {
            addresses = await Dns.GetHostAddressesAsync(host, ct);
        }
        catch (SocketException)
        {
            return HostValidationResult.DnsFailure;
        }

        if (addresses.Length == 0)
        {
            return HostValidationResult.DnsFailure;
        }

        foreach (var address in addresses)
        {
            if (IsBlockedIpAddress(address))
            {
                return HostValidationResult.Blocked;
            }
        }

        return HostValidationResult.Safe;
    }

    private static async ValueTask<Stream> SafeConnectAsync(
        SocketsHttpConnectionContext context,
        CancellationToken cancellationToken)
    {
        var host = context.DnsEndPoint.Host;
        IPAddress[] addresses;

        if (IPAddress.TryParse(host, out var literalIp))
        {
            addresses = [literalIp];
        }
        else
        {
            addresses = await Dns.GetHostAddressesAsync(host, cancellationToken);
        }

        if (addresses.Length == 0)
        {
            throw new SocketException((int)SocketError.HostNotFound);
        }

        foreach (var address in addresses)
        {
            if (IsBlockedIpAddress(address))
            {
                throw new BlockedUrlException($"Blocked connection to private/reserved IP {address}");
            }
        }

        Exception? lastException = null;
        foreach (var address in addresses)
        {
            var socket = new Socket(address.AddressFamily, SocketType.Stream, ProtocolType.Tcp)
            {
                NoDelay = true
            };

            try
            {
                await socket.ConnectAsync(address, context.DnsEndPoint.Port, cancellationToken);
                return new NetworkStream(socket, ownsSocket: true);
            }
            catch (Exception ex)
            {
                socket.Dispose();
                lastException = ex;
            }
        }

        throw lastException ?? new SocketException((int)SocketError.HostUnreachable);
    }

    public static bool IsBlockedIpAddress(IPAddress ip)
    {
        if (ip.IsIPv4MappedToIPv6)
        {
            ip = ip.MapToIPv4();
        }

        if (IPAddress.IsLoopback(ip) ||
            ip.Equals(IPAddress.Any) ||
            ip.Equals(IPAddress.None) ||
            ip.Equals(IPAddress.Broadcast) ||
            ip.Equals(IPAddress.IPv6Any) ||
            ip.Equals(IPAddress.IPv6None) ||
            ip.Equals(IPAddress.IPv6Loopback))
        {
            return true;
        }

        if (ip.AddressFamily == AddressFamily.InterNetwork)
        {
            var b = ip.GetAddressBytes();
            return IsBlockedIpv4Bytes(b);
        }

        if (ip.AddressFamily == AddressFamily.InterNetworkV6)
        {
            if (ip.IsIPv6LinkLocal || ip.IsIPv6SiteLocal || ip.IsIPv6Multicast || ip.IsIPv6Teredo)
            {
                return true;
            }

            var b = ip.GetAddressBytes();

            // Unspecified ::
            if (b.All(x => x == 0))
            {
                return true;
            }

            // Unique Local Address (ULA) fc00::/7
            if ((b[0] & 0xFE) == 0xFC)
            {
                return true;
            }

            // Link-local fe80::/10
            if (b[0] == 0xFE && (b[1] & 0xC0) == 0x80)
            {
                return true;
            }

            // Multicast ff00::/8
            if (b[0] == 0xFF)
            {
                return true;
            }

            // Discard prefix 100::/64
            if (b[0] == 0x01 && b[1] == 0x00 && b[2] == 0 && b[3] == 0 &&
                b[4] == 0 && b[5] == 0 && b[6] == 0 && b[7] == 0)
            {
                return true;
            }

            // Documentation 2001:db8::/32
            if (b[0] == 0x20 && b[1] == 0x01 && b[2] == 0x0D && b[3] == 0xB8)
            {
                return true;
            }

            // Deprecated IPv4-compatible ::/96
            if (b[0] == 0 && b[1] == 0 && b[2] == 0 && b[3] == 0 &&
                b[4] == 0 && b[5] == 0 && b[6] == 0 && b[7] == 0 &&
                b[8] == 0 && b[9] == 0 && b[10] == 0 && b[11] == 0)
            {
                return true;
            }

            // NAT64 well-known prefix 64:ff9b::/96 -> inspect embedded IPv4
            if (b[0] == 0x00 && b[1] == 0x64 && b[2] == 0xFF && b[3] == 0x9B &&
                b[4] == 0 && b[5] == 0 && b[6] == 0 && b[7] == 0 &&
                b[8] == 0 && b[9] == 0 && b[10] == 0 && b[11] == 0)
            {
                return IsBlockedIpv4Bytes([b[12], b[13], b[14], b[15]]);
            }

            // 6to4 2002::/16 -> inspect embedded IPv4
            if (b[0] == 0x20 && b[1] == 0x02)
            {
                return IsBlockedIpv4Bytes([b[2], b[3], b[4], b[5]]);
            }

            return false;
        }

        // Block any unknown address family
        return true;
    }

    private static bool IsBlockedIpv4Bytes(byte[] b)
    {
        if (b.Length != 4)
        {
            return true;
        }

        // 0.0.0.0/8 (this network / unspecified)
        if (b[0] == 0) return true;
        // 10.0.0.0/8 (RFC1918 private)
        if (b[0] == 10) return true;
        // 100.64.0.0/10 (RFC6598 CGNAT)
        if (b[0] == 100 && (b[1] & 0xC0) == 64) return true;
        // 127.0.0.0/8 (loopback)
        if (b[0] == 127) return true;
        // 169.254.0.0/16 (link-local / cloud metadata)
        if (b[0] == 169 && b[1] == 254) return true;
        // 172.16.0.0/12 (RFC1918 private)
        if (b[0] == 172 && b[1] >= 16 && b[1] <= 31) return true;
        // 192.0.0.0/24 (IETF protocol assignments)
        if (b[0] == 192 && b[1] == 0 && b[2] == 0) return true;
        // 192.0.2.0/24 (TEST-NET-1)
        if (b[0] == 192 && b[1] == 0 && b[2] == 2) return true;
        // 192.168.0.0/16 (RFC1918 private)
        if (b[0] == 192 && b[1] == 168) return true;
        // 198.18.0.0/15 (benchmarking)
        if (b[0] == 198 && (b[1] == 18 || b[1] == 19)) return true;
        // 198.51.100.0/24 (TEST-NET-2)
        if (b[0] == 198 && b[1] == 51 && b[2] == 100) return true;
        // 203.0.113.0/24 (TEST-NET-3)
        if (b[0] == 203 && b[1] == 0 && b[2] == 113) return true;
        // 224.0.0.0/4 (multicast) and 240.0.0.0/4 (reserved + broadcast)
        if (b[0] >= 224) return true;

        return false;
    }

    private static bool IsRedirectStatus(HttpStatusCode statusCode) =>
        statusCode is HttpStatusCode.MovedPermanently
            or HttpStatusCode.Found
            or HttpStatusCode.SeeOther
            or HttpStatusCode.TemporaryRedirect
            or HttpStatusCode.PermanentRedirect;

    private static bool ContainsBlockedException(Exception ex)
    {
        for (var current = ex; current is not null; current = current.InnerException)
        {
            if (current is BlockedUrlException)
            {
                return true;
            }
        }
        return false;
    }

    private static async Task<string> ReadBoundedHtmlAsync(HttpResponseMessage response, CancellationToken ct)
    {
        await using var stream = await response.Content.ReadAsStreamAsync(ct);
        using var ms = new MemoryStream();
        var buffer = new byte[16384];
        var totalRead = 0;

        while (totalRead < MaxHtmlBytes)
        {
            var toRead = Math.Min(buffer.Length, MaxHtmlBytes - totalRead);
            var read = await stream.ReadAsync(buffer.AsMemory(0, toRead), ct);
            if (read == 0)
            {
                break;
            }

            ms.Write(buffer, 0, read);
            totalRead += read;
        }

        var encoding = Encoding.UTF8;
        var charSet = response.Content.Headers.ContentType?.CharSet;
        if (!string.IsNullOrWhiteSpace(charSet))
        {
            try
            {
                encoding = Encoding.GetEncoding(charSet.Trim().Trim('"'));
            }
            catch
            {
                encoding = Encoding.UTF8;
            }
        }

        return encoding.GetString(ms.GetBuffer(), 0, (int)ms.Length);
    }

    private static MetadataResult ExtractMetadata(string html, Uri finalUri)
    {
        var meta = ParseMetaTags(html);

        var title = FirstNonEmpty(
            meta.GetValueOrDefault("og:title"),
            meta.GetValueOrDefault("twitter:title"),
            ExtractTitleTag(html));

        var description = FirstNonEmpty(
            meta.GetValueOrDefault("og:description"),
            meta.GetValueOrDefault("twitter:description"),
            meta.GetValueOrDefault("description"));

        var rawImage = FirstNonEmpty(
            meta.GetValueOrDefault("og:image:secure_url"),
            meta.GetValueOrDefault("og:image"),
            meta.GetValueOrDefault("twitter:image"));

        var imageUrl = ResolveSafeHttpImageUrl(rawImage, finalUri);

        var storeName = FirstNonEmpty(
            meta.GetValueOrDefault("og:site_name"),
            FormatFallbackStoreName(finalUri.Host));

        var price = TryParsePrice(FirstNonEmpty(
            meta.GetValueOrDefault("product:price:amount"),
            meta.GetValueOrDefault("og:price:amount"),
            meta.GetValueOrDefault("price")));

        if (!price.HasValue)
        {
            price = ExtractPriceFromJsonLd(html);
        }

        return new MetadataResult(
            Title: Truncate(CleanText(title), 160),
            Description: Truncate(CleanText(description), 1000),
            ImageUrl: Truncate(imageUrl, 1000),
            StoreName: Truncate(CleanText(storeName), 120),
            Price: price);
    }

    private static Dictionary<string, string> ParseMetaTags(string html)
    {
        var result = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);

        try
        {
            foreach (Match tagMatch in MetaTagRegex().Matches(html))
            {
                var tag = tagMatch.Value;
                string? key = null;
                string? content = null;

                foreach (Match attrMatch in HtmlAttributeRegex().Matches(tag))
                {
                    var attrName = attrMatch.Groups["name"].Value.ToLowerInvariant();
                    var attrValue = attrMatch.Groups["val1"].Success
                        ? attrMatch.Groups["val1"].Value
                        : attrMatch.Groups["val2"].Success
                            ? attrMatch.Groups["val2"].Value
                            : attrMatch.Groups["val3"].Value;

                    if (attrName is "property" or "name" or "itemprop")
                    {
                        key ??= attrValue.Trim();
                    }
                    else if (attrName == "content")
                    {
                        content = attrValue;
                    }
                }

                if (!string.IsNullOrWhiteSpace(key) && !string.IsNullOrWhiteSpace(content))
                {
                    result.TryAdd(key, WebUtility.HtmlDecode(content));
                }
            }
        }
        catch (RegexMatchTimeoutException)
        {
            // Gracefully return whatever meta tags were parsed before timeout
        }

        return result;
    }

    private static string ExtractTitleTag(string html)
    {
        try
        {
            var match = TitleTagRegex().Match(html);
            return match.Success ? WebUtility.HtmlDecode(match.Groups[1].Value) : "";
        }
        catch (RegexMatchTimeoutException)
        {
            return "";
        }
    }

    private static string ResolveSafeHttpImageUrl(string rawImage, Uri baseUri)
    {
        if (string.IsNullOrWhiteSpace(rawImage))
        {
            return "";
        }

        var trimmed = rawImage.Trim();
        if (Uri.TryCreate(baseUri, trimmed, out var resolved) &&
            ValidationHelpers.IsValidHttpUrl(resolved.AbsoluteUri))
        {
            return resolved.AbsoluteUri;
        }

        return "";
    }

    private static string FormatFallbackStoreName(string host)
    {
        var cleaned = host.Trim().ToLowerInvariant();
        if (cleaned.StartsWith("www.", StringComparison.Ordinal))
        {
            cleaned = cleaned[4..];
        }
        return cleaned;
    }

    private static decimal? ExtractPriceFromJsonLd(string html)
    {
        try
        {
            foreach (Match match in JsonLdScriptRegex().Matches(html))
            {
                var rawJson = match.Groups[1].Value.Trim();
                if (string.IsNullOrWhiteSpace(rawJson) || rawJson.Length > 200_000)
                {
                    continue;
                }

                try
                {
                    using var doc = JsonDocument.Parse(rawJson);
                    var found = FindPriceInJsonElement(doc.RootElement, depth: 0);
                    if (found.HasValue)
                    {
                        return found.Value;
                    }
                }
                catch
                {
                    // Ignore malformed JSON-LD blocks
                }
            }
        }
        catch (RegexMatchTimeoutException)
        {
            return null;
        }

        return null;
    }

    private static decimal? FindPriceInJsonElement(JsonElement element, int depth)
    {
        if (depth > 8)
        {
            return null;
        }

        if (element.ValueKind == JsonValueKind.Array)
        {
            foreach (var item in element.EnumerateArray())
            {
                var price = FindPriceInJsonElement(item, depth + 1);
                if (price.HasValue)
                {
                    return price;
                }
            }
            return null;
        }

        if (element.ValueKind != JsonValueKind.Object)
        {
            return null;
        }

        // Direct price / lowPrice properties
        foreach (var propName in new[] { "price", "lowPrice" })
        {
            if (element.TryGetProperty(propName, out var priceProp))
            {
                if (priceProp.ValueKind == JsonValueKind.Number && priceProp.TryGetDecimal(out var decVal))
                {
                    if (decVal >= 0m && decVal <= 999999m)
                    {
                        return Math.Round(decVal, 2, MidpointRounding.AwayFromZero);
                    }
                }
                else if (priceProp.ValueKind == JsonValueKind.String)
                {
                    var parsed = TryParsePrice(priceProp.GetString());
                    if (parsed.HasValue)
                    {
                        return parsed;
                    }
                }
            }
        }

        // Recurse into offers, @graph, mainEntity, etc.
        foreach (var prop in element.EnumerateObject())
        {
            if (prop.Value.ValueKind is JsonValueKind.Object or JsonValueKind.Array)
            {
                var found = FindPriceInJsonElement(prop.Value, depth + 1);
                if (found.HasValue)
                {
                    return found;
                }
            }
        }

        return null;
    }

    private static decimal? TryParsePrice(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
        {
            return null;
        }

        Match match;
        try
        {
            match = PriceNumberRegex().Match(raw);
        }
        catch (RegexMatchTimeoutException)
        {
            return null;
        }

        if (!match.Success)
        {
            return null;
        }

        var token = match.Value.Trim();
        var lastComma = token.LastIndexOf(',');
        var lastDot = token.LastIndexOf('.');

        string normalized;
        if (lastComma > -1 && lastDot > -1)
        {
            // Whichever appears last is the decimal separator
            normalized = lastComma > lastDot
                ? token.Replace(".", "").Replace(',', '.')
                : token.Replace(",", "");
        }
        else if (lastComma > -1)
        {
            var decimals = token.Length - lastComma - 1;
            normalized = decimals is 1 or 2
                ? token.Replace(',', '.')
                : token.Replace(",", "");
        }
        else
        {
            normalized = token;
        }

        if (decimal.TryParse(normalized, NumberStyles.AllowDecimalPoint, CultureInfo.InvariantCulture, out var value) &&
            value >= 0m && value <= 999999m)
        {
            return Math.Round(value, 2, MidpointRounding.AwayFromZero);
        }

        return null;
    }

    private static string FirstNonEmpty(params string?[] candidates)
    {
        foreach (var candidate in candidates)
        {
            if (!string.IsNullOrWhiteSpace(candidate))
            {
                return candidate;
            }
        }
        return "";
    }

    private static string CleanText(string text)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            return "";
        }

        try
        {
            return WhitespaceRegex().Replace(text.Trim(), " ");
        }
        catch (RegexMatchTimeoutException)
        {
            return text.Trim();
        }
    }

    private static string Truncate(string text, int maxLength)
    {
        if (text.Length <= maxLength)
        {
            return text;
        }

        return text[..maxLength].TrimEnd();
    }

    [GeneratedRegex(@"<meta\b[^>]*>", RegexOptions.IgnoreCase | RegexOptions.Singleline, matchTimeoutMilliseconds: 1000)]
    private static partial Regex MetaTagRegex();

    [GeneratedRegex(@"(?<name>[a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:""(?<val1>[^""]*)""|'(?<val2>[^']*)'|(?<val3>[^\s""'=<>`]+))", RegexOptions.Singleline, matchTimeoutMilliseconds: 1000)]
    private static partial Regex HtmlAttributeRegex();

    [GeneratedRegex(@"<title\b[^>]*>(.*?)</title>", RegexOptions.IgnoreCase | RegexOptions.Singleline, matchTimeoutMilliseconds: 1000)]
    private static partial Regex TitleTagRegex();

    [GeneratedRegex(@"<script\b[^>]*type\s*=\s*[""']application/ld\+json[""'][^>]*>(.*?)</script>", RegexOptions.IgnoreCase | RegexOptions.Singleline, matchTimeoutMilliseconds: 1000)]
    private static partial Regex JsonLdScriptRegex();

    [GeneratedRegex(@"\d+(?:[.,]\d+)*", RegexOptions.None, matchTimeoutMilliseconds: 1000)]
    private static partial Regex PriceNumberRegex();

    [GeneratedRegex(@"\s+", RegexOptions.None, matchTimeoutMilliseconds: 1000)]
    private static partial Regex WhitespaceRegex();

    private sealed class BlockedUrlException(string message) : Exception(message);

    public void Dispose()
    {
        _httpClient.Dispose();
    }
}
