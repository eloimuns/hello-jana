using System.Text.Json;
using JanaWishlist.Models;

namespace JanaWishlist.Services;

public sealed class DataStore : IDisposable
{
    private const int MaxBackups = 25;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        PropertyNamingPolicy = JsonNamingPolicy.CamelCase,
        PropertyNameCaseInsensitive = true,
        WriteIndented = true
    };

    private readonly SemaphoreSlim _lock = new(1, 1);
    private readonly string _dataDir;
    private readonly string _storePath;
    private readonly string _backupsDir;
    private readonly ILogger<DataStore> _logger;
    private WishlistData _data;

    public DataStore(string dataDir, ILogger<DataStore> logger)
    {
        _dataDir = Path.GetFullPath(dataDir);
        _storePath = Path.Combine(_dataDir, "store.json");
        _backupsDir = Path.Combine(_dataDir, "backups");
        _logger = logger;

        Directory.CreateDirectory(_dataDir);
        Directory.CreateDirectory(_backupsDir);
        Directory.CreateDirectory(Path.Combine(_dataDir, "uploads"));

        _data = LoadOrInitialize();
    }

    public string DataDir => _dataDir;

    private WishlistData LoadOrInitialize()
    {
        if (File.Exists(_storePath))
        {
            if (TryLoadFile(_storePath, out var loaded))
            {
                NormalizeLoadedData(loaded);
                _logger.LogInformation(
                    "Loaded wishlist store from {StorePath} ({GiftCount} gifts, {PurchaseCount} purchases)",
                    _storePath,
                    loaded.Gifts.Count,
                    loaded.Purchases.Count);
                return loaded;
            }

            _logger.LogError("Store file {StorePath} is corrupted. Attempting recovery from backups...", _storePath);
            if (TryRecoverFromBackups(out var recovered))
            {
                NormalizeLoadedData(recovered);
                PreserveCorruptStore();
                SaveSync(recovered, createBackup: false);
                return recovered;
            }

            PreserveCorruptStore();
        }

        var fresh = new WishlistData
        {
            SchemaVersion = 1,
            Settings = new AppSettings(),
            Gifts = new List<GiftItem>(),
            Purchases = new List<PurchaseRecord>()
        };

        SaveSync(fresh, createBackup: false);
        _logger.LogInformation("Initialized clean wishlist store at {StorePath}", _storePath);
        return fresh;
    }

    private bool TryLoadFile(string path, out WishlistData data)
    {
        try
        {
            var json = File.ReadAllText(path);
            var parsed = JsonSerializer.Deserialize<WishlistData>(json, JsonOptions);
            if (parsed is not null)
            {
                data = parsed;
                return true;
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to parse wishlist file {Path}", path);
        }

        data = new WishlistData();
        return false;
    }

    private bool TryRecoverFromBackups(out WishlistData data)
    {
        if (Directory.Exists(_backupsDir))
        {
            var backups = Directory.GetFiles(_backupsDir, "store-*.json")
                .OrderByDescending(f => f, StringComparer.Ordinal)
                .ToList();

            foreach (var backup in backups)
            {
                if (TryLoadFile(backup, out var candidate))
                {
                    _logger.LogWarning("Recovered wishlist store from backup {BackupPath}", backup);
                    data = candidate;
                    return true;
                }
            }
        }

        data = new WishlistData();
        return false;
    }

    private void PreserveCorruptStore()
    {
        try
        {
            if (File.Exists(_storePath))
            {
                var corruptCopy = Path.Combine(
                    _backupsDir,
                    $"store-corrupt-{DateTime.UtcNow:yyyyMMdd-HHmmss}.json");
                File.Move(_storePath, corruptCopy, overwrite: true);
                _logger.LogWarning("Moved corrupt store file to {CorruptPath}", corruptCopy);
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Could not preserve corrupt store file");
        }
    }

    private static void NormalizeLoadedData(WishlistData data)
    {
        data.Settings ??= new AppSettings();
        data.Gifts ??= new List<GiftItem>();
        data.Purchases ??= new List<PurchaseRecord>();

        if (!ValidationHelpers.ValidLanguages.Contains(data.Settings.DefaultLang))
        {
            data.Settings.DefaultLang = "ca";
        }
        data.Settings.ShippingAddress ??= "";
        data.Settings.GuestPassword ??= "";
        data.Settings.Contact1Name ??= "Raquel";
        data.Settings.Contact1Phone ??= "";
        data.Settings.Contact2Name ??= "Eloi";
        data.Settings.Contact2Phone ??= "";
        foreach (var gift in data.Gifts)
        {
            gift.BuyGuideCa ??= "";
            gift.BuyGuideEs ??= "";
        }
    }

    private void CreateBackupIfStoreExists()
    {
        if (!File.Exists(_storePath))
        {
            return;
        }

        try
        {
            Directory.CreateDirectory(_backupsDir);
            var backupName = $"store-{DateTime.UtcNow:yyyyMMdd-HHmmss-fff}.json";
            var backupPath = Path.Combine(_backupsDir, backupName);
            File.Copy(_storePath, backupPath, overwrite: true);

            var backups = Directory.GetFiles(_backupsDir, "store-*.json")
                .Where(f => !Path.GetFileName(f).StartsWith("store-corrupt-", StringComparison.Ordinal))
                .OrderByDescending(f => f, StringComparer.Ordinal)
                .ToList();

            for (var i = MaxBackups; i < backups.Count; i++)
            {
                try
                {
                    File.Delete(backups[i]);
                }
                catch
                {
                    // Best-effort cleanup of old backups
                }
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to rotate backup before saving store");
        }
    }

    private void SaveSync(WishlistData data, bool createBackup = true)
    {
        if (createBackup)
        {
            CreateBackupIfStoreExists();
        }

        var tmpPath = _storePath + ".tmp";
        var jsonBytes = JsonSerializer.SerializeToUtf8Bytes(data, JsonOptions);

        using (var fs = new FileStream(
            tmpPath,
            FileMode.Create,
            FileAccess.Write,
            FileShare.None,
            bufferSize: 16384,
            FileOptions.WriteThrough))
        {
            fs.Write(jsonBytes, 0, jsonBytes.Length);
            fs.Flush(flushToDisk: true);
        }

        File.Move(tmpPath, _storePath, overwrite: true);
    }

    private async Task SaveLockedAsync()
    {
        CreateBackupIfStoreExists();

        var tmpPath = _storePath + ".tmp";
        var jsonBytes = JsonSerializer.SerializeToUtf8Bytes(_data, JsonOptions);

        // Intentionally use CancellationToken.None so a client disconnect mid-write
        // can never abort disk persistence after in-memory _data has been mutated.
        await using (var fs = new FileStream(
            tmpPath,
            FileMode.Create,
            FileAccess.Write,
            FileShare.None,
            bufferSize: 16384,
            FileOptions.Asynchronous | FileOptions.WriteThrough))
        {
            await fs.WriteAsync(jsonBytes, CancellationToken.None);
            await fs.FlushAsync(CancellationToken.None);
            fs.Flush(flushToDisk: true);
        }

        File.Move(tmpPath, _storePath, overwrite: true);
    }

    public async Task<(string GuestPassword, string BabyName, string DefaultLang)> GetGuestAccessSnapshotAsync(
        CancellationToken ct = default)
    {
        await _lock.WaitAsync(ct);
        try
        {
            return (
                _data.Settings.GuestPassword ?? "",
                string.IsNullOrWhiteSpace(_data.Settings.BabyName) ? "Jana" : _data.Settings.BabyName,
                ValidationHelpers.ValidLanguages.Contains(_data.Settings.DefaultLang) ? _data.Settings.DefaultLang : "ca"
            );
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task<PublicStateResponse> GetPublicStateAsync(CancellationToken ct = default)
    {
        await _lock.WaitAsync(ct);
        try
        {
            var giftMap = _data.Gifts.ToDictionary(g => g.Id, StringComparer.Ordinal);
            var purchasedByGift = BuildPurchasedCounts();

            var orderedGifts = _data.Gifts
                .OrderBy(g => g.SortOrder)
                .ThenBy(g => g.CreatedAt, StringComparer.Ordinal)
                .ToList();

            var publicGifts = new List<PublicGiftDto>(orderedGifts.Count);
            var totalUnits = 0;
            var purchasedUnits = 0;
            var availableItems = 0;

            foreach (var gift in orderedGifts)
            {
                var purchased = purchasedByGift.GetValueOrDefault(gift.Id, 0);
                var remaining = Math.Max(0, gift.Quantity - purchased);
                var isCompleted = remaining == 0;

                totalUnits += gift.Quantity;
                purchasedUnits += Math.Min(gift.Quantity, purchased);
                if (!isCompleted)
                {
                    availableItems++;
                }

                publicGifts.Add(new PublicGiftDto(
                    Id: gift.Id,
                    TitleCa: gift.TitleCa,
                    TitleEs: gift.TitleEs,
                    DescriptionCa: gift.DescriptionCa,
                    DescriptionEs: gift.DescriptionEs,
                    BuyGuideCa: gift.BuyGuideCa,
                    BuyGuideEs: gift.BuyGuideEs,
                    Category: gift.Category,
                    StoreType: gift.StoreType,
                    StoreName: gift.StoreName,
                    StoreUrl: gift.StoreUrl,
                    StoreAddress: gift.StoreAddress,
                    Price: gift.Price,
                    Currency: gift.Currency,
                    ImageUrl: gift.ImageUrl,
                    Quantity: gift.Quantity,
                    PurchasedCount: purchased,
                    RemainingCount: remaining,
                    IsCompleted: isCompleted,
                    Priority: gift.Priority,
                    SortOrder: gift.SortOrder,
                    CreatedAt: gift.CreatedAt));
            }

            // CRITICAL PRIVACY: Only expose purchases where isNotePublic == true AND note is non-empty.
            var publicWishes = _data.Purchases
                .Where(p => p.IsNotePublic && !string.IsNullOrWhiteSpace(p.Note))
                .OrderByDescending(p => p.CreatedAt, StringComparer.Ordinal)
                .Select(p =>
                {
                    giftMap.TryGetValue(p.GiftId, out var gift);
                    return new PublicWishDto(
                        Id: p.Id,
                        BuyerName: p.BuyerName,
                        Note: p.Note,
                        GiftTitleCa: gift?.TitleCa ?? "",
                        GiftTitleEs: gift?.TitleEs ?? "",
                        CreatedAt: p.CreatedAt);
                })
                .ToList();

            var stats = new WishlistStatsDto(
                TotalItems: orderedGifts.Count,
                TotalUnits: totalUnits,
                PurchasedUnits: purchasedUnits,
                AvailableItems: availableItems,
                PublicWishesCount: publicWishes.Count);

            return new PublicStateResponse(
                Settings: _data.Settings.ToPublicDto(),
                Stats: stats,
                Gifts: publicGifts,
                PublicWishes: publicWishes);
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task<AdminStateResponse> GetAdminStateAsync(bool telegramConfigured, CancellationToken ct = default)
    {
        await _lock.WaitAsync(ct);
        try
        {
            var giftMap = _data.Gifts.ToDictionary(g => g.Id, StringComparer.Ordinal);
            var purchasesByGift = _data.Purchases
                .GroupBy(p => p.GiftId, StringComparer.Ordinal)
                .ToDictionary(
                    g => g.Key,
                    g => g.OrderByDescending(p => p.CreatedAt, StringComparer.Ordinal)
                          .Select(p => p.Clone())
                          .ToList(),
                    StringComparer.Ordinal);

            var orderedGifts = _data.Gifts
                .OrderBy(g => g.SortOrder)
                .ThenBy(g => g.CreatedAt, StringComparer.Ordinal)
                .ToList();

            var adminGifts = new List<AdminGiftDto>(orderedGifts.Count);
            var totalUnits = 0;
            var purchasedUnits = 0;
            var availableItems = 0;

            foreach (var gift in orderedGifts)
            {
                var giftPurchases = purchasesByGift.GetValueOrDefault(gift.Id) ?? new List<PurchaseRecord>();
                var purchased = giftPurchases.Sum(p => p.Quantity);
                var remaining = Math.Max(0, gift.Quantity - purchased);
                var isCompleted = remaining == 0;

                totalUnits += gift.Quantity;
                purchasedUnits += Math.Min(gift.Quantity, purchased);
                if (!isCompleted)
                {
                    availableItems++;
                }

                adminGifts.Add(ToAdminGiftDto(gift, giftPurchases));
            }

            var flatPurchases = _data.Purchases
                .OrderByDescending(p => p.CreatedAt, StringComparer.Ordinal)
                .Select(p =>
                {
                    giftMap.TryGetValue(p.GiftId, out var gift);
                    return new AdminPurchaseDto(
                        Id: p.Id,
                        GiftId: p.GiftId,
                        GiftTitleCa: gift?.TitleCa ?? "",
                        GiftTitleEs: gift?.TitleEs ?? "",
                        BuyerName: p.BuyerName,
                        Quantity: p.Quantity,
                        Note: p.Note,
                        IsNotePublic: p.IsNotePublic,
                        CreatedAt: p.CreatedAt);
                })
                .ToList();

            var publicWishesCount = _data.Purchases.Count(p => p.IsNotePublic && !string.IsNullOrWhiteSpace(p.Note));

            var stats = new WishlistStatsDto(
                TotalItems: orderedGifts.Count,
                TotalUnits: totalUnits,
                PurchasedUnits: purchasedUnits,
                AvailableItems: availableItems,
                PublicWishesCount: publicWishesCount);

            return new AdminStateResponse(
                Settings: _data.Settings.Clone(),
                Stats: stats,
                TelegramConfigured: telegramConfigured,
                Gifts: adminGifts,
                Purchases: flatPurchases);
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task<RecordPurchaseResult> RecordPurchaseAsync(
        string giftId,
        string buyerName,
        int quantity,
        string note,
        bool isNotePublic,
        CancellationToken ct = default)
    {
        await _lock.WaitAsync(ct);
        try
        {
            var gift = _data.Gifts.FirstOrDefault(g => string.Equals(g.Id, giftId, StringComparison.Ordinal));
            if (gift is null)
            {
                return RecordPurchaseResult.NotFound();
            }

            var existingPurchased = _data.Purchases
                .Where(p => string.Equals(p.GiftId, gift.Id, StringComparison.Ordinal))
                .Sum(p => p.Quantity);

            var remainingBefore = Math.Max(0, gift.Quantity - existingPurchased);
            if (remainingBefore < quantity)
            {
                return RecordPurchaseResult.InsufficientQuantity(remainingBefore);
            }

            var record = new PurchaseRecord
            {
                Id = Guid.NewGuid().ToString("D"),
                GiftId = gift.Id,
                BuyerName = buyerName,
                Quantity = quantity,
                Note = note,
                IsNotePublic = isNotePublic && !string.IsNullOrWhiteSpace(note),
                CreatedAt = DateTime.UtcNow.ToString("O")
            };

            _data.Purchases.Add(record);
            await SaveLockedAsync();

            var remainingAfter = Math.Max(0, gift.Quantity - (existingPurchased + quantity));
            var isCompleted = remainingAfter == 0;

            return RecordPurchaseResult.Created(
                gift.Clone(),
                record.Clone(),
                remainingAfter,
                isCompleted);
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task<AdminGiftDto> CreateGiftAsync(GiftItem normalizedGift, CancellationToken ct = default)
    {
        await _lock.WaitAsync(ct);
        try
        {
            normalizedGift.SortOrder = _data.Gifts.Count == 0
                ? 0
                : _data.Gifts.Max(g => g.SortOrder) + 1;

            _data.Gifts.Add(normalizedGift);
            await SaveLockedAsync();

            return ToAdminGiftDto(normalizedGift, new List<PurchaseRecord>());
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task<UpdateGiftResult> UpdateGiftAsync(
        string giftId,
        GiftUpsertRequest request,
        CancellationToken ct = default)
    {
        await _lock.WaitAsync(ct);
        try
        {
            var idx = _data.Gifts.FindIndex(g => string.Equals(g.Id, giftId, StringComparison.Ordinal));
            if (idx < 0)
            {
                return UpdateGiftResult.NotFound();
            }

            var existing = _data.Gifts[idx];
            var (isValid, error, normalized) = ValidationHelpers.ValidateAndNormalizeGift(request, existing);
            if (!isValid || normalized is null)
            {
                return UpdateGiftResult.ValidationError(error ?? "invalid_gift");
            }

            var giftPurchases = _data.Purchases
                .Where(p => string.Equals(p.GiftId, existing.Id, StringComparison.Ordinal))
                .OrderByDescending(p => p.CreatedAt, StringComparer.Ordinal)
                .Select(p => p.Clone())
                .ToList();

            var purchasedCount = giftPurchases.Sum(p => p.Quantity);
            if (normalized.Quantity < purchasedCount)
            {
                return UpdateGiftResult.QuantityBelowPurchased(purchasedCount);
            }

            var previousImage = existing.ImageUrl;
            _data.Gifts[idx] = normalized;
            await SaveLockedAsync();

            string? orphanedImage = null;
            if (!string.Equals(previousImage, normalized.ImageUrl, StringComparison.Ordinal) &&
                ValidationHelpers.UploadPathRegex().IsMatch(previousImage) &&
                !_data.Gifts.Any(g => string.Equals(g.ImageUrl, previousImage, StringComparison.Ordinal)))
            {
                orphanedImage = previousImage;
            }

            return UpdateGiftResult.Updated(ToAdminGiftDto(normalized, giftPurchases), orphanedImage);
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task<(bool Found, string? OrphanedImageUrl)> DeleteGiftAsync(string giftId, CancellationToken ct = default)
    {
        await _lock.WaitAsync(ct);
        try
        {
            var idx = _data.Gifts.FindIndex(g => string.Equals(g.Id, giftId, StringComparison.Ordinal));
            if (idx < 0)
            {
                return (false, null);
            }

            var removed = _data.Gifts[idx];
            _data.Gifts.RemoveAt(idx);
            _data.Purchases.RemoveAll(p => string.Equals(p.GiftId, giftId, StringComparison.Ordinal));

            await SaveLockedAsync();

            string? orphanedImage = null;
            if (ValidationHelpers.UploadPathRegex().IsMatch(removed.ImageUrl) &&
                !_data.Gifts.Any(g => string.Equals(g.ImageUrl, removed.ImageUrl, StringComparison.Ordinal)))
            {
                orphanedImage = removed.ImageUrl;
            }

            return (true, orphanedImage);
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task ReorderGiftsAsync(IReadOnlyList<string> orderedIds, CancellationToken ct = default)
    {
        await _lock.WaitAsync(ct);
        try
        {
            var orderMap = new Dictionary<string, int>(StringComparer.Ordinal);
            var next = 0;
            foreach (var id in orderedIds)
            {
                if (!string.IsNullOrWhiteSpace(id) && !orderMap.ContainsKey(id))
                {
                    orderMap[id] = next++;
                }
            }

            var existingOrdered = _data.Gifts
                .OrderBy(g => g.SortOrder)
                .ThenBy(g => g.CreatedAt, StringComparer.Ordinal)
                .ToList();

            foreach (var gift in existingOrdered)
            {
                if (orderMap.TryGetValue(gift.Id, out var assignedOrder))
                {
                    gift.SortOrder = assignedOrder;
                }
                else
                {
                    gift.SortOrder = next++;
                }
            }

            await SaveLockedAsync();
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task<bool> DeletePurchaseAsync(string purchaseId, CancellationToken ct = default)
    {
        await _lock.WaitAsync(ct);
        try
        {
            var removed = _data.Purchases.RemoveAll(p => string.Equals(p.Id, purchaseId, StringComparison.Ordinal));
            if (removed == 0)
            {
                return false;
            }

            await SaveLockedAsync();
            return true;
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task<(bool GiftFound, int RemovedCount)> ResetGiftPurchasesAsync(string giftId, CancellationToken ct = default)
    {
        await _lock.WaitAsync(ct);
        try
        {
            var exists = _data.Gifts.Any(g => string.Equals(g.Id, giftId, StringComparison.Ordinal));
            if (!exists)
            {
                return (false, 0);
            }

            var removed = _data.Purchases.RemoveAll(p => string.Equals(p.GiftId, giftId, StringComparison.Ordinal));
            if (removed > 0)
            {
                await SaveLockedAsync();
            }

            return (true, removed);
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task<(TogglePurchaseNoteStatus Status, bool IsNotePublic)> TogglePurchaseNoteAsync(
        string purchaseId,
        bool isNotePublic,
        CancellationToken ct = default)
    {
        await _lock.WaitAsync(ct);
        try
        {
            var purchase = _data.Purchases.FirstOrDefault(p => string.Equals(p.Id, purchaseId, StringComparison.Ordinal));
            if (purchase is null)
            {
                return (TogglePurchaseNoteStatus.NotFound, false);
            }

            if (isNotePublic && string.IsNullOrWhiteSpace(purchase.Note))
            {
                return (TogglePurchaseNoteStatus.EmptyNote, false);
            }

            purchase.IsNotePublic = isNotePublic;
            await SaveLockedAsync();
            return (TogglePurchaseNoteStatus.Updated, purchase.IsNotePublic);
        }
        finally
        {
            _lock.Release();
        }
    }

    public async Task<(bool IsValid, string? Error, AppSettings? Settings)> UpdateSettingsAsync(
        UpdateSettingsRequest request,
        CancellationToken ct = default)
    {
        var babyName = (request.BabyName ?? "").Trim();
        if (babyName.Length == 0 || babyName.Length > 80)
        {
            return (false, "invalid_baby_name", null);
        }

        var dueDate = (request.DueDate ?? "").Trim();
        if (dueDate.Length > 40)
        {
            return (false, "invalid_due_date", null);
        }

        var welcomeCa = (request.WelcomeCa ?? "").Trim();
        var welcomeEs = (request.WelcomeEs ?? "").Trim();
        if (welcomeCa.Length > 2000 || welcomeEs.Length > 2000)
        {
            return (false, "welcome_too_long", null);
        }

        var defaultLang = string.IsNullOrWhiteSpace(request.DefaultLang)
            ? "ca"
            : request.DefaultLang.Trim().ToLowerInvariant();
        if (!ValidationHelpers.ValidLanguages.Contains(defaultLang))
        {
            return (false, "invalid_language", null);
        }

        var shippingAddress = request.ShippingAddress is null
            ? null
            : request.ShippingAddress.Trim();
        if (shippingAddress is not null && shippingAddress.Length > 400)
        {
            return (false, "invalid_shipping_address", null);
        }

        var guestPassword = request.GuestPassword is null
            ? null
            : request.GuestPassword.Trim();
        if (guestPassword is not null && guestPassword.Length > 80)
        {
            return (false, "invalid_guest_password", null);
        }

        var contact1Name = request.Contact1Name is null ? null : request.Contact1Name.Trim();
        var contact2Name = request.Contact2Name is null ? null : request.Contact2Name.Trim();
        if ((contact1Name is not null && contact1Name.Length > 40) ||
            (contact2Name is not null && contact2Name.Length > 40))
        {
            return (false, "invalid_contact_name", null);
        }

        var contact1Phone = request.Contact1Phone is null ? null : request.Contact1Phone.Trim();
        var contact2Phone = request.Contact2Phone is null ? null : request.Contact2Phone.Trim();
        if ((contact1Phone is not null && contact1Phone.Length > 30) ||
            (contact2Phone is not null && contact2Phone.Length > 30))
        {
            return (false, "invalid_contact_phone", null);
        }

        await _lock.WaitAsync(ct);
        try
        {
            _data.Settings.BabyName = babyName;
            _data.Settings.DueDate = dueDate;
            _data.Settings.WelcomeCa = welcomeCa;
            _data.Settings.WelcomeEs = welcomeEs;
            _data.Settings.DefaultLang = defaultLang;
            if (shippingAddress is not null)
            {
                _data.Settings.ShippingAddress = shippingAddress;
            }
            if (guestPassword is not null)
            {
                _data.Settings.GuestPassword = guestPassword;
            }
            if (contact1Name is not null)
            {
                _data.Settings.Contact1Name = contact1Name;
            }
            if (contact1Phone is not null)
            {
                _data.Settings.Contact1Phone = contact1Phone;
            }
            if (contact2Name is not null)
            {
                _data.Settings.Contact2Name = contact2Name;
            }
            if (contact2Phone is not null)
            {
                _data.Settings.Contact2Phone = contact2Phone;
            }

            await SaveLockedAsync();
            return (true, null, _data.Settings.Clone());
        }
        finally
        {
            _lock.Release();
        }
    }

    private Dictionary<string, int> BuildPurchasedCounts()
    {
        var dict = new Dictionary<string, int>(StringComparer.Ordinal);
        foreach (var purchase in _data.Purchases)
        {
            dict[purchase.GiftId] = dict.GetValueOrDefault(purchase.GiftId, 0) + purchase.Quantity;
        }
        return dict;
    }

    private static AdminGiftDto ToAdminGiftDto(GiftItem gift, List<PurchaseRecord> purchases)
    {
        var purchasedCount = purchases.Sum(p => p.Quantity);
        var remainingCount = Math.Max(0, gift.Quantity - purchasedCount);
        var isCompleted = remainingCount == 0;

        return new AdminGiftDto(
            Id: gift.Id,
            TitleCa: gift.TitleCa,
            TitleEs: gift.TitleEs,
            DescriptionCa: gift.DescriptionCa,
            DescriptionEs: gift.DescriptionEs,
            BuyGuideCa: gift.BuyGuideCa,
            BuyGuideEs: gift.BuyGuideEs,
            Category: gift.Category,
            StoreType: gift.StoreType,
            StoreName: gift.StoreName,
            StoreUrl: gift.StoreUrl,
            StoreAddress: gift.StoreAddress,
            Price: gift.Price,
            Currency: gift.Currency,
            ImageUrl: gift.ImageUrl,
            Quantity: gift.Quantity,
            PurchasedCount: purchasedCount,
            RemainingCount: remainingCount,
            IsCompleted: isCompleted,
            Priority: gift.Priority,
            SortOrder: gift.SortOrder,
            CreatedAt: gift.CreatedAt,
            UpdatedAt: gift.UpdatedAt,
            Purchases: purchases);
    }

    public void Dispose()
    {
        _lock.Dispose();
    }
}

public enum RecordPurchaseStatus
{
    Created,
    NotFound,
    InsufficientQuantity
}

public sealed record RecordPurchaseResult(
    RecordPurchaseStatus Status,
    GiftItem? Gift,
    PurchaseRecord? Purchase,
    int RemainingCount,
    bool IsCompleted)
{
    public static RecordPurchaseResult NotFound() =>
        new(RecordPurchaseStatus.NotFound, null, null, 0, false);

    public static RecordPurchaseResult InsufficientQuantity(int remaining) =>
        new(RecordPurchaseStatus.InsufficientQuantity, null, null, remaining, remaining == 0);

    public static RecordPurchaseResult Created(GiftItem gift, PurchaseRecord purchase, int remaining, bool isCompleted) =>
        new(RecordPurchaseStatus.Created, gift, purchase, remaining, isCompleted);
}

public enum UpdateGiftStatus
{
    Updated,
    NotFound,
    ValidationError,
    QuantityBelowPurchased
}

public sealed record UpdateGiftResult(
    UpdateGiftStatus Status,
    AdminGiftDto? Gift,
    string? Error,
    int PurchasedCount,
    string? OrphanedImageUrl)
{
    public static UpdateGiftResult NotFound() =>
        new(UpdateGiftStatus.NotFound, null, "gift_not_found", 0, null);

    public static UpdateGiftResult ValidationError(string error) =>
        new(UpdateGiftStatus.ValidationError, null, error, 0, null);

    public static UpdateGiftResult QuantityBelowPurchased(int purchasedCount) =>
        new(UpdateGiftStatus.QuantityBelowPurchased, null, "quantity_below_purchased", purchasedCount, null);

    public static UpdateGiftResult Updated(AdminGiftDto gift, string? orphanedImageUrl) =>
        new(UpdateGiftStatus.Updated, gift, null, gift.PurchasedCount, orphanedImageUrl);
}

public enum TogglePurchaseNoteStatus
{
    Updated,
    NotFound,
    EmptyNote
}
