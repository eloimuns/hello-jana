using System.Net;
using System.Net.Http.Json;
using System.Text;
using JanaWishlist.Models;

namespace JanaWishlist.Services;

public sealed class TelegramService : IDisposable
{
    private readonly string _botToken;
    private readonly List<string> _chatIds;
    private readonly string _publicUrl;
    private readonly HttpClient _httpClient;
    private readonly ILogger<TelegramService> _logger;

    public TelegramService(string? botToken, string? chatId, string? publicUrl, ILogger<TelegramService> logger)
    {
        _botToken = (botToken ?? "").Trim();
        _chatIds = (chatId ?? "")
            .Split([',', ';', ' ', '\t', '\r', '\n'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Distinct(StringComparer.Ordinal)
            .ToList();
        _publicUrl = ValidationHelpers.IsValidHttpUrl(publicUrl)
            ? publicUrl!.Trim().TrimEnd('/')
            : "";
        _logger = logger;

        _httpClient = new HttpClient
        {
            Timeout = TimeSpan.FromSeconds(10)
        };
    }

    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(_botToken) && _chatIds.Count > 0;

    public async Task NotifyPurchaseAsync(
        GiftItem gift,
        PurchaseRecord purchase,
        int remainingCount,
        bool isCompleted)
    {
        if (!IsConfigured)
        {
            return;
        }

        try
        {
            var title = !string.IsNullOrWhiteSpace(gift.TitleCa) ? gift.TitleCa : gift.TitleEs;
            var sb = new StringBuilder();
            sb.AppendLine("🎁 <b>Nou regal per a la Jana! / ¡Nuevo regalo para Jana!</b>");
            sb.AppendLine();
            sb.Append("🧸 <b>Regal:</b> ").AppendLine(WebUtility.HtmlEncode(title));
            sb.Append("👤 <b>De part de:</b> ").AppendLine(WebUtility.HtmlEncode(purchase.BuyerName));
            sb.Append("🔢 <b>Quantitat:</b> ").Append(purchase.Quantity);

            if (isCompleted)
            {
                sb.AppendLine(" (✅ Completat!)");
            }
            else
            {
                sb.Append(" (queden ").Append(remainingCount).AppendLine(")");
            }

            if (!string.IsNullOrWhiteSpace(purchase.Note))
            {
                var visibility = purchase.IsNotePublic ? "pública" : "privada";
                sb.AppendLine();
                sb.Append("💌 <b>Nota (").Append(visibility).AppendLine("):</b>");
                sb.Append("<i>").Append(WebUtility.HtmlEncode(purchase.Note)).AppendLine("</i>");
            }

            if (!string.IsNullOrEmpty(_publicUrl))
            {
                sb.AppendLine();
                sb.Append("🔗 <a href=\"").Append(WebUtility.HtmlEncode($"{_publicUrl}/admin")).AppendLine("\">Obrir panell admin</a>");
            }

            var (ok, error) = await SendMessageAsync(sb.ToString(), CancellationToken.None);
            if (!ok)
            {
                _logger.LogWarning("Telegram purchase notification failed: {Error}", error);
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Unexpected error while sending Telegram purchase notification");
        }
    }

    public async Task<(bool Ok, string? Error)> SendTestNotificationAsync(CancellationToken ct = default)
    {
        if (!IsConfigured)
        {
            return (false, "telegram_not_configured");
        }

        var text = new StringBuilder();
        text.AppendLine("👶 <b>Jana Wishlist</b>");
        text.Append("✅ Notificacions de Telegram configurades correctament!");

        if (!string.IsNullOrEmpty(_publicUrl))
        {
            text.AppendLine();
            text.Append("🔗 <a href=\"").Append(WebUtility.HtmlEncode(_publicUrl)).Append("\">Veure la llista</a>");
        }

        return await SendMessageAsync(text.ToString(), ct);
    }

    private async Task<(bool Ok, string? Error)> SendMessageAsync(string htmlText, CancellationToken ct)
    {
        var endpoint = $"https://api.telegram.org/bot{_botToken}/sendMessage";
        var errors = new List<string>();

        foreach (var chatId in _chatIds)
        {
            var payload = new
            {
                chat_id = chatId,
                text = htmlText,
                parse_mode = "HTML",
                disable_web_page_preview = true
            };

            try
            {
                using var response = await _httpClient.PostAsJsonAsync(endpoint, payload, ct);
                if (!response.IsSuccessStatusCode)
                {
                    var body = await response.Content.ReadAsStringAsync(ct);
                    var trimmed = body.Length > 200 ? body[..200] : body;
                    errors.Add($"chat {chatId}: telegram_http_{(int)response.StatusCode}: {trimmed}");
                }
            }
            catch (Exception ex)
            {
                errors.Add($"chat {chatId}: telegram_network_error: {ex.Message}");
            }
        }

        if (errors.Count == 0)
        {
            return (true, null);
        }

        return (false, string.Join(" | ", errors));
    }

    public void Dispose()
    {
        _httpClient.Dispose();
    }
}
