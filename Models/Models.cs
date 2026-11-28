using System.Text.RegularExpressions;

namespace JanaWishlist.Models;

public sealed class WishlistData
{
    public int SchemaVersion { get; set; } = 1;
    public AppSettings Settings { get; set; } = new();
    public List<GiftItem> Gifts { get; set; } = new();
    public List<PurchaseRecord> Purchases { get; set; } = new();
}

public sealed class AppSettings
{
    public string BabyName { get; set; } = "Jana";
    public string DueDate { get; set; } = "";
    public string WelcomeCa { get; set; } =
        "Benvinguts a la llista de naixement de la Jana! Ens fa molta il·lusió compartir aquest moment tan especial amb vosaltres. Si voleu fer-li un detallet, aquí trobareu idees del que necessitarem.";
    public string WelcomeEs { get; set; } =
        "¡Bienvenidos a la lista de nacimiento de Jana! Nos hace muchísima ilusión compartir este momento tan especial con vosotros. Si queréis hacerle un detallito, aquí encontraréis ideas de lo que necesitaremos.";
    public string DefaultLang { get; set; } = "ca";
    public string ShippingAddress { get; set; } = "";
    public string GuestPassword { get; set; } = "";
    public string Contact1Name { get; set; } = "Raquel";
    public string Contact1Phone { get; set; } = "";
    public string Contact2Name { get; set; } = "Eloi";
    public string Contact2Phone { get; set; } = "";

    public AppSettings Clone() => new()
    {
        BabyName = BabyName,
        DueDate = DueDate,
        WelcomeCa = WelcomeCa,
        WelcomeEs = WelcomeEs,
        DefaultLang = DefaultLang,
        ShippingAddress = ShippingAddress,
        GuestPassword = GuestPassword,
        Contact1Name = Contact1Name,
        Contact1Phone = Contact1Phone,
        Contact2Name = Contact2Name,
        Contact2Phone = Contact2Phone
    };

    public PublicSettingsDto ToPublicDto() => new(
        BabyName: BabyName,
        DueDate: DueDate,
        WelcomeCa: WelcomeCa,
        WelcomeEs: WelcomeEs,
        DefaultLang: DefaultLang,
        ShippingAddress: ShippingAddress,
        Contact1Name: Contact1Name,
        Contact1Phone: Contact1Phone,
        Contact2Name: Contact2Name,
        Contact2Phone: Contact2Phone,
        GuestPasswordEnabled: !string.IsNullOrEmpty(GuestPassword));
}

public sealed class GiftItem
{
    public string Id { get; set; } = Guid.NewGuid().ToString("D");
    public string TitleCa { get; set; } = "";
    public string TitleEs { get; set; } = "";
    public string DescriptionCa { get; set; } = "";
    public string DescriptionEs { get; set; } = "";
    public string BuyGuideCa { get; set; } = "";
    public string BuyGuideEs { get; set; } = "";
    public string Category { get; set; } = "otros";
    public string StoreType { get; set; } = "online";
    public string StoreName { get; set; } = "";
    public string StoreUrl { get; set; } = "";
    public string StoreAddress { get; set; } = "";
    public decimal? Price { get; set; }
    public string Currency { get; set; } = "EUR";
    public string ImageUrl { get; set; } = "";
    public int Quantity { get; set; } = 1;
    public string Priority { get; set; } = "normal";
    public int SortOrder { get; set; }
    public string CreatedAt { get; set; } = DateTime.UtcNow.ToString("O");
    public string UpdatedAt { get; set; } = DateTime.UtcNow.ToString("O");

    public GiftItem Clone() => new()
    {
        Id = Id,
        TitleCa = TitleCa,
        TitleEs = TitleEs,
        DescriptionCa = DescriptionCa,
        DescriptionEs = DescriptionEs,
        BuyGuideCa = BuyGuideCa,
        BuyGuideEs = BuyGuideEs,
        Category = Category,
        StoreType = StoreType,
        StoreName = StoreName,
        StoreUrl = StoreUrl,
        StoreAddress = StoreAddress,
        Price = Price,
        Currency = Currency,
        ImageUrl = ImageUrl,
        Quantity = Quantity,
        Priority = Priority,
        SortOrder = SortOrder,
        CreatedAt = CreatedAt,
        UpdatedAt = UpdatedAt
    };
}

public sealed class PurchaseRecord
{
    public string Id { get; set; } = Guid.NewGuid().ToString("D");
    public string GiftId { get; set; } = "";
    public string BuyerName { get; set; } = "";
    public int Quantity { get; set; } = 1;
    public string Note { get; set; } = "";
    public bool IsNotePublic { get; set; }
    public string CreatedAt { get; set; } = DateTime.UtcNow.ToString("O");

    public PurchaseRecord Clone() => new()
    {
        Id = Id,
        GiftId = GiftId,
        BuyerName = BuyerName,
        Quantity = Quantity,
        Note = Note,
        IsNotePublic = IsNotePublic,
        CreatedAt = CreatedAt
    };
}

// ---------- Public DTOs ----------

public sealed record WishlistStatsDto(
    int TotalItems,
    int TotalUnits,
    int PurchasedUnits,
    int AvailableItems,
    int PublicWishesCount);

public sealed record PublicGiftDto(
    string Id,
    string TitleCa,
    string TitleEs,
    string DescriptionCa,
    string DescriptionEs,
    string BuyGuideCa,
    string BuyGuideEs,
    string Category,
    string StoreType,
    string StoreName,
    string StoreUrl,
    string StoreAddress,
    decimal? Price,
    string Currency,
    string ImageUrl,
    int Quantity,
    int PurchasedCount,
    int RemainingCount,
    bool IsCompleted,
    string Priority,
    int SortOrder,
    string CreatedAt);

public sealed record PublicWishDto(
    string Id,
    string BuyerName,
    string Note,
    string GiftTitleCa,
    string GiftTitleEs,
    string CreatedAt);

public sealed record PublicSettingsDto(
    string BabyName,
    string DueDate,
    string WelcomeCa,
    string WelcomeEs,
    string DefaultLang,
    string ShippingAddress,
    string Contact1Name,
    string Contact1Phone,
    string Contact2Name,
    string Contact2Phone,
    bool GuestPasswordEnabled);

public sealed record GuestAccessStatusDto(
    bool Locked,
    bool Unlocked,
    string BabyName,
    string DefaultLang);

public sealed record GuestUnlockRequest(string? Password);

public sealed record PublicStateResponse(
    PublicSettingsDto Settings,
    WishlistStatsDto Stats,
    List<PublicGiftDto> Gifts,
    List<PublicWishDto> PublicWishes);

public sealed record PurchaseRequest(
    string? BuyerName,
    int Quantity,
    string? Note,
    bool IsNotePublic,
    bool Confirmed);

public sealed record PurchaseResponse(
    bool Ok,
    string PurchaseId,
    int RemainingCount,
    bool IsCompleted);

// ---------- Admin DTOs ----------

public sealed record LoginRequest(string? Password);

public sealed record AdminGiftDto(
    string Id,
    string TitleCa,
    string TitleEs,
    string DescriptionCa,
    string DescriptionEs,
    string BuyGuideCa,
    string BuyGuideEs,
    string Category,
    string StoreType,
    string StoreName,
    string StoreUrl,
    string StoreAddress,
    decimal? Price,
    string Currency,
    string ImageUrl,
    int Quantity,
    int PurchasedCount,
    int RemainingCount,
    bool IsCompleted,
    string Priority,
    int SortOrder,
    string CreatedAt,
    string UpdatedAt,
    List<PurchaseRecord> Purchases);

public sealed record AdminPurchaseDto(
    string Id,
    string GiftId,
    string GiftTitleCa,
    string GiftTitleEs,
    string BuyerName,
    int Quantity,
    string Note,
    bool IsNotePublic,
    string CreatedAt);

public sealed record AdminStateResponse(
    AppSettings Settings,
    WishlistStatsDto Stats,
    bool TelegramConfigured,
    List<AdminGiftDto> Gifts,
    List<AdminPurchaseDto> Purchases);

public sealed record GiftUpsertRequest(
    string? TitleCa,
    string? TitleEs,
    string? DescriptionCa,
    string? DescriptionEs,
    string? Category,
    string? StoreType,
    string? StoreName,
    string? StoreUrl,
    string? StoreAddress,
    decimal? Price,
    string? Currency,
    string? ImageUrl,
    int? Quantity,
    string? Priority,
    string? BuyGuideCa = null,
    string? BuyGuideEs = null);

public sealed record ReorderGiftsRequest(List<string>? OrderedIds);

public sealed record TogglePurchaseNoteRequest(bool IsNotePublic);

public sealed record UpdateSettingsRequest(
    string? BabyName,
    string? DueDate,
    string? WelcomeCa,
    string? WelcomeEs,
    string? DefaultLang,
    string? ShippingAddress = null,
    string? GuestPassword = null,
    string? Contact1Name = null,
    string? Contact1Phone = null,
    string? Contact2Name = null,
    string? Contact2Phone = null);

public sealed record FetchMetadataRequest(string? Url);

public sealed record MetadataResult(
    string Title,
    string Description,
    string ImageUrl,
    string StoreName,
    decimal? Price);

// ---------- Validation ----------

public static partial class ValidationHelpers
{
    public static readonly HashSet<string> ValidCategories = new(StringComparer.Ordinal)
    {
        "paseo",
        "dormitorio",
        "ropa",
        "bano",
        "alimentacion",
        "juguetes",
        "otros"
    };

    public static readonly HashSet<string> ValidStoreTypes = new(StringComparer.Ordinal)
    {
        "online",
        "physical"
    };

    public static readonly HashSet<string> ValidPriorities = new(StringComparer.Ordinal)
    {
        "normal",
        "essential"
    };

    public static readonly HashSet<string> ValidLanguages = new(StringComparer.Ordinal)
    {
        "ca",
        "es"
    };

    [GeneratedRegex(@"^[a-f0-9]{32}\.(jpg|jpeg|png|webp|gif)$", RegexOptions.Compiled)]
    public static partial Regex UploadFilenameRegex();

    [GeneratedRegex(@"^/uploads/[a-f0-9]{32}\.(jpg|jpeg|png|webp|gif)$", RegexOptions.Compiled)]
    public static partial Regex UploadPathRegex();

    public static bool IsValidHttpUrl(string? url)
    {
        if (string.IsNullOrWhiteSpace(url))
        {
            return false;
        }

        var trimmed = url.Trim();
        if (trimmed.Length > 2048)
        {
            return false;
        }

        foreach (var ch in trimmed)
        {
            if (char.IsControl(ch))
            {
                return false;
            }
        }

        if (!Uri.TryCreate(trimmed, UriKind.Absolute, out var uri))
        {
            return false;
        }

        if (!string.Equals(uri.Scheme, Uri.UriSchemeHttp, StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(uri.Scheme, Uri.UriSchemeHttps, StringComparison.OrdinalIgnoreCase))
        {
            return false;
        }

        return !string.IsNullOrWhiteSpace(uri.Host);
    }

    public static bool IsValidImageUrl(string? url)
    {
        if (string.IsNullOrWhiteSpace(url))
        {
            return true;
        }

        var trimmed = url.Trim();
        return UploadPathRegex().IsMatch(trimmed) || IsValidHttpUrl(trimmed);
    }

    public static (bool IsValid, string? Error, GiftItem? Normalized) ValidateAndNormalizeGift(
        GiftUpsertRequest req,
        GiftItem? existing = null)
    {
        var titleCa = (req.TitleCa ?? "").Trim();
        var titleEs = (req.TitleEs ?? "").Trim();

        if (titleCa.Length == 0 && titleEs.Length == 0)
        {
            return (false, "title_required", null);
        }

        if (titleCa.Length > 160 || titleEs.Length > 160)
        {
            return (false, "title_too_long", null);
        }

        var descriptionCa = (req.DescriptionCa ?? "").Trim();
        var descriptionEs = (req.DescriptionEs ?? "").Trim();
        if (descriptionCa.Length > 2000 || descriptionEs.Length > 2000)
        {
            return (false, "description_too_long", null);
        }

        var buyGuideCa = (req.BuyGuideCa ?? "").Trim();
        var buyGuideEs = (req.BuyGuideEs ?? "").Trim();
        if (buyGuideCa.Length > 500 || buyGuideEs.Length > 500)
        {
            return (false, "buy_guide_too_long", null);
        }

        var category = string.IsNullOrWhiteSpace(req.Category) ? "otros" : req.Category.Trim().ToLowerInvariant();
        if (!ValidCategories.Contains(category))
        {
            return (false, "invalid_category", null);
        }

        var storeType = string.IsNullOrWhiteSpace(req.StoreType) ? "online" : req.StoreType.Trim().ToLowerInvariant();
        if (!ValidStoreTypes.Contains(storeType))
        {
            return (false, "invalid_store_type", null);
        }

        var priority = string.IsNullOrWhiteSpace(req.Priority) ? "normal" : req.Priority.Trim().ToLowerInvariant();
        if (!ValidPriorities.Contains(priority))
        {
            return (false, "invalid_priority", null);
        }

        var quantity = req.Quantity ?? 1;
        if (quantity < 1 || quantity > 999)
        {
            return (false, "invalid_quantity", null);
        }

        if (req.Price.HasValue && (req.Price.Value < 0m || req.Price.Value > 999999m))
        {
            return (false, "invalid_price", null);
        }

        var storeName = (req.StoreName ?? "").Trim();
        if (storeName.Length > 120)
        {
            return (false, "store_name_too_long", null);
        }

        var storeUrl = (req.StoreUrl ?? "").Trim();
        if (storeUrl.Length > 0 && !IsValidHttpUrl(storeUrl))
        {
            return (false, "invalid_store_url", null);
        }

        var storeAddress = (req.StoreAddress ?? "").Trim();
        if (storeAddress.Length > 300)
        {
            return (false, "store_address_too_long", null);
        }

        var imageUrl = (req.ImageUrl ?? "").Trim();
        if (!IsValidImageUrl(imageUrl))
        {
            return (false, "invalid_image_url", null);
        }

        var currency = string.IsNullOrWhiteSpace(req.Currency) ? "EUR" : req.Currency.Trim().ToUpperInvariant();
        if (currency.Length > 10)
        {
            return (false, "invalid_currency", null);
        }

        var now = DateTime.UtcNow.ToString("O");
        var item = new GiftItem
        {
            Id = existing?.Id ?? Guid.NewGuid().ToString("D"),
            TitleCa = titleCa,
            TitleEs = titleEs,
            DescriptionCa = descriptionCa,
            DescriptionEs = descriptionEs,
            BuyGuideCa = buyGuideCa,
            BuyGuideEs = buyGuideEs,
            Category = category,
            StoreType = storeType,
            StoreName = storeName,
            StoreUrl = storeUrl,
            StoreAddress = storeAddress,
            Price = req.Price.HasValue ? Math.Round(req.Price.Value, 2, MidpointRounding.AwayFromZero) : null,
            Currency = currency,
            ImageUrl = imageUrl,
            Quantity = quantity,
            Priority = priority,
            SortOrder = existing?.SortOrder ?? 0,
            CreatedAt = existing?.CreatedAt ?? now,
            UpdatedAt = now
        };

        return (true, null, item);
    }
}
