using System.Net;
using System.Text.Json;
using JanaWishlist.Models;
using JanaWishlist.Services;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.AspNetCore.HttpOverrides;

var builder = WebApplication.CreateBuilder(args);

// Configuration from environment variables
var portRaw = Environment.GetEnvironmentVariable("PORT");
var port = int.TryParse(portRaw, out var parsedPort) && parsedPort is >= 1 and <= 65535
    ? parsedPort
    : 8080;

var dataDir = Environment.GetEnvironmentVariable("DATA_DIR");
if (string.IsNullOrWhiteSpace(dataDir))
{
    dataDir = "./data";
}

var adminPassword = Environment.GetEnvironmentVariable("ADMIN_PASSWORD");
var sessionSecret = Environment.GetEnvironmentVariable("SESSION_SECRET");
var trustProxyRaw = Environment.GetEnvironmentVariable("TRUST_PROXY_HEADERS");
var trustProxyHeaders = string.IsNullOrWhiteSpace(trustProxyRaw) ||
    !bool.TryParse(trustProxyRaw, out var parsedTrust) ||
    parsedTrust;

var telegramBotToken = Environment.GetEnvironmentVariable("TELEGRAM_BOT_TOKEN");
var telegramChatId = Environment.GetEnvironmentVariable("TELEGRAM_CHAT_ID");
var publicUrl = Environment.GetEnvironmentVariable("PUBLIC_URL");

// Listen on configured PORT unless ASPNETCORE_URLS was explicitly provided without PORT
if (!string.IsNullOrWhiteSpace(portRaw) || string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("ASPNETCORE_URLS")))
{
    builder.WebHost.UseUrls($"http://0.0.0.0:{port}");
}

builder.WebHost.ConfigureKestrel(options =>
{
    options.AddServerHeader = false;
    options.Limits.MaxRequestBodySize = 6 * 1024 * 1024; // 6 MB (5 MB image + multipart overhead)
});

builder.Services.Configure<FormOptions>(options =>
{
    options.MultipartBodyLengthLimit = 6 * 1024 * 1024;
});

builder.Services.ConfigureHttpJsonOptions(options =>
{
    options.SerializerOptions.PropertyNamingPolicy = JsonNamingPolicy.CamelCase;
    options.SerializerOptions.PropertyNameCaseInsensitive = true;
});

if (trustProxyHeaders)
{
    builder.Services.Configure<ForwardedHeadersOptions>(options =>
    {
        options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
        options.ForwardLimit = 1;
        options.KnownIPNetworks.Clear();
        options.KnownProxies.Clear();

        // Trust only standard loopback / private LAN / Docker proxy networks (e.g., NPMplus)
        options.KnownIPNetworks.Add(System.Net.IPNetwork.Parse("127.0.0.0/8"));
        options.KnownIPNetworks.Add(System.Net.IPNetwork.Parse("10.0.0.0/8"));
        options.KnownIPNetworks.Add(System.Net.IPNetwork.Parse("172.16.0.0/12"));
        options.KnownIPNetworks.Add(System.Net.IPNetwork.Parse("192.168.0.0/16"));
        options.KnownIPNetworks.Add(System.Net.IPNetwork.Parse("::1/128"));
        options.KnownIPNetworks.Add(System.Net.IPNetwork.Parse("fc00::/7"));
    });
}

builder.Services.AddSingleton(sp =>
    new DataStore(dataDir, sp.GetRequiredService<ILogger<DataStore>>()));

builder.Services.AddSingleton(sp =>
    new AuthService(adminPassword, sessionSecret, dataDir, sp.GetRequiredService<ILogger<AuthService>>()));

builder.Services.AddSingleton(sp =>
    new UploadService(dataDir, sp.GetRequiredService<ILogger<UploadService>>()));

builder.Services.AddSingleton<MetadataService>();

builder.Services.AddSingleton(sp =>
    new TelegramService(telegramBotToken, telegramChatId, publicUrl, sp.GetRequiredService<ILogger<TelegramService>>()));

var app = builder.Build();

var startupLogger = app.Services.GetRequiredService<ILoggerFactory>().CreateLogger("JanaWishlist.Startup");
var authServiceStartup = app.Services.GetRequiredService<AuthService>();
var telegramServiceStartup = app.Services.GetRequiredService<TelegramService>();
var dataStoreStartup = app.Services.GetRequiredService<DataStore>();

startupLogger.LogInformation(
    "Starting Jana Wishlist on port {Port} | DataDir={DataDir} | TrustProxy={TrustProxy} | Telegram={Telegram}",
    port,
    dataStoreStartup.DataDir,
    trustProxyHeaders,
    telegramServiceStartup.IsConfigured ? "enabled" : "disabled");

if (authServiceStartup.IsDefaultPassword)
{
    startupLogger.LogWarning(
        "SECURITY WARNING: Using default ADMIN_PASSWORD ('jana2026'). Set ADMIN_PASSWORD in your environment before exposing publicly!");
}

if (trustProxyHeaders)
{
    app.UseForwardedHeaders();
}

// Global security headers + clean handling of malformed JSON requests
app.Use(async (context, next) =>
{
    context.Response.OnStarting(() =>
    {
        var headers = context.Response.Headers;
        headers["X-Content-Type-Options"] = "nosniff";
        headers["X-Frame-Options"] = "SAMEORIGIN";
        headers["Referrer-Policy"] = "strict-origin-when-cross-origin";
        headers["Content-Security-Policy"] =
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' https: http: data:; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'self'";

        if (context.Request.Path.StartsWithSegments("/api", StringComparison.OrdinalIgnoreCase))
        {
            headers["Cache-Control"] = "no-store";
        }

        return Task.CompletedTask;
    });

    try
    {
        await next();
    }
    catch (BadHttpRequestException ex)
    {
        if (!context.Response.HasStarted)
        {
            if (ex.StatusCode == StatusCodes.Status413PayloadTooLarge)
            {
                context.Response.StatusCode = StatusCodes.Status413PayloadTooLarge;
                await context.Response.WriteAsJsonAsync(new { error = "file_too_large" });
            }
            else
            {
                context.Response.StatusCode = StatusCodes.Status400BadRequest;
                await context.Response.WriteAsJsonAsync(new { error = "invalid_request" });
            }
        }
    }
});

// Static assets from wwwroot (with no-cache on HTML)
app.UseStaticFiles(new StaticFileOptions
{
    OnPrepareResponse = ctx =>
    {
        if (ctx.File.Name.EndsWith(".html", StringComparison.OrdinalIgnoreCase))
        {
            ctx.Context.Response.Headers["Cache-Control"] = "no-cache";
        }
    }
});

// Helper to serve HTML files from wwwroot
static IResult ServeWwwRootHtml(IWebHostEnvironment env, HttpContext context, string fileName)
{
    var webRoot = string.IsNullOrEmpty(env.WebRootPath)
        ? Path.Combine(env.ContentRootPath, "wwwroot")
        : env.WebRootPath;

    var fullPath = Path.Combine(webRoot, fileName);
    if (!File.Exists(fullPath))
    {
        return Results.NotFound();
    }

    context.Response.Headers["Cache-Control"] = "no-cache";
    return Results.File(fullPath, "text/html; charset=utf-8");
}

app.MapGet("/", (IWebHostEnvironment env, HttpContext ctx) => ServeWwwRootHtml(env, ctx, "index.html"));
app.MapGet("/admin", (IWebHostEnvironment env, HttpContext ctx) => ServeWwwRootHtml(env, ctx, "admin.html"));
app.MapGet("/admin.html", (IWebHostEnvironment env, HttpContext ctx) => ServeWwwRootHtml(env, ctx, "admin.html"));

// ---------- Health ----------

app.MapGet("/api/health", () => Results.Ok(new { status = "ok", app = "Jana" }));

// ---------- Uploaded Images ----------

app.MapGet("/uploads/{filename}", async (string filename, UploadService uploads, DataStore store, AuthService auth, HttpContext context, CancellationToken ct) =>
{
    var (guestPassword, _, _) = await store.GetGuestAccessSnapshotAsync(ct);
    if (!auth.HasGuestAccess(context, guestPassword))
    {
        return Results.Json(new { error = "guest_auth_required" }, statusCode: StatusCodes.Status401Unauthorized);
    }

    if (!ValidationHelpers.UploadFilenameRegex().IsMatch(filename))
    {
        return Results.BadRequest(new { error = "invalid_filename" });
    }

    if (!uploads.TryResolveUploadFile(filename, out var fullPath, out var contentType))
    {
        return Results.NotFound();
    }

    context.Response.Headers["X-Content-Type-Options"] = "nosniff";
    context.Response.Headers["Cache-Control"] = string.IsNullOrEmpty(guestPassword)
        ? "public, max-age=604800"
        : "private, max-age=3600";
    return Results.File(fullPath, contentType);
});

// ---------- Public Wishlist Access & API ----------

app.MapGet("/api/public/access", async (DataStore store, AuthService auth, HttpContext context, CancellationToken ct) =>
{
    var (guestPassword, babyName, defaultLang) = await store.GetGuestAccessSnapshotAsync(ct);
    var locked = !string.IsNullOrEmpty(guestPassword);
    var unlocked = !locked || auth.HasGuestAccess(context, guestPassword);
    return Results.Ok(new GuestAccessStatusDto(locked, unlocked, babyName, defaultLang));
});

app.MapPost("/api/public/unlock", async (GuestUnlockRequest? body, DataStore store, AuthService auth, HttpContext context, CancellationToken ct) =>
{
    var clientIp = AuthService.GetClientIp(context);
    if (auth.IsGuestRateLimited(clientIp))
    {
        return Results.Json(new { error = "too_many_attempts" }, statusCode: StatusCodes.Status429TooManyRequests);
    }

    var (guestPassword, _, _) = await store.GetGuestAccessSnapshotAsync(ct);
    if (string.IsNullOrEmpty(guestPassword))
    {
        return Results.Ok(new { ok = true });
    }

    if (body is null || !auth.VerifyGuestPassword(body.Password, guestPassword))
    {
        auth.RecordGuestFailedAttempt(clientIp);
        return Results.Json(new { error = "invalid_password" }, statusCode: StatusCodes.Status401Unauthorized);
    }

    auth.ClearGuestFailedAttempts(clientIp);
    auth.SetGuestSessionCookie(context, guestPassword);
    return Results.Ok(new { ok = true });
});

app.MapGet("/api/public/state", async (DataStore store, AuthService auth, HttpContext context, CancellationToken ct) =>
{
    var (guestPassword, babyName, defaultLang) = await store.GetGuestAccessSnapshotAsync(ct);
    if (!auth.HasGuestAccess(context, guestPassword))
    {
        return Results.Json(
            new { error = "guest_auth_required", babyName, defaultLang },
            statusCode: StatusCodes.Status401Unauthorized);
    }

    var state = await store.GetPublicStateAsync(ct);
    return Results.Ok(state);
});

app.MapPost("/api/public/gifts/{id}/purchase", async (
    string id,
    PurchaseRequest? body,
    HttpContext context,
    AuthService auth,
    DataStore store,
    TelegramService telegram,
    ILoggerFactory loggerFactory,
    CancellationToken ct) =>
{
    var (guestPassword, _, _) = await store.GetGuestAccessSnapshotAsync(ct);
    if (!auth.HasGuestAccess(context, guestPassword))
    {
        return Results.Json(new { error = "guest_auth_required" }, statusCode: StatusCodes.Status401Unauthorized);
    }

    var clientIp = AuthService.GetClientIp(context);
    if (!auth.TryConsumePublicPurchaseSlot(clientIp))
    {
        return Results.Json(new { error = "too_many_attempts" }, statusCode: StatusCodes.Status429TooManyRequests);
    }

    if (body is null)
    {
        return Results.BadRequest(new { error = "invalid_request" });
    }

    if (!body.Confirmed)
    {
        return Results.BadRequest(new { error = "confirmation_required" });
    }

    var buyerName = (body.BuyerName ?? "").Trim();
    if (buyerName.Length < 1 || buyerName.Length > 100)
    {
        return Results.BadRequest(new { error = "invalid_buyer_name" });
    }

    if (body.Quantity < 1 || body.Quantity > 999)
    {
        return Results.BadRequest(new { error = "invalid_quantity" });
    }

    var note = (body.Note ?? "").Trim();
    if (note.Length > 1000)
    {
        return Results.BadRequest(new { error = "note_too_long" });
    }

    var result = await store.RecordPurchaseAsync(id, buyerName, body.Quantity, note, body.IsNotePublic, ct);

    if (result.Status == RecordPurchaseStatus.NotFound)
    {
        return Results.NotFound(new { error = "gift_not_found" });
    }

    if (result.Status == RecordPurchaseStatus.InsufficientQuantity)
    {
        return Results.Conflict(new { error = "insufficient_quantity", remainingCount = result.RemainingCount });
    }

    if (result.Gift is not null && result.Purchase is not null)
    {
        var giftSnapshot = result.Gift;
        var purchaseSnapshot = result.Purchase;
        var remainingSnapshot = result.RemainingCount;
        var completedSnapshot = result.IsCompleted;
        var bgLogger = loggerFactory.CreateLogger("JanaWishlist.TelegramBackground");

        _ = Task.Run(async () =>
        {
            try
            {
                await telegram.NotifyPurchaseAsync(giftSnapshot, purchaseSnapshot, remainingSnapshot, completedSnapshot);
            }
            catch (Exception ex)
            {
                bgLogger.LogWarning(ex, "Unhandled exception during background Telegram notification");
            }
        });
    }

    var response = new PurchaseResponse(
        Ok: true,
        PurchaseId: result.Purchase!.Id,
        RemainingCount: result.RemainingCount,
        IsCompleted: result.IsCompleted);

    return Results.Json(response, statusCode: StatusCodes.Status201Created);
});

// ---------- Admin Auth Endpoints ----------

app.MapGet("/api/admin/me", (HttpContext context, AuthService auth) =>
{
    if (auth.IsAuthenticated(context))
    {
        return Results.Ok(new { authenticated = true });
    }

    return Results.Json(new { authenticated = false }, statusCode: StatusCodes.Status401Unauthorized);
});

app.MapPost("/api/admin/login", (LoginRequest? body, HttpContext context, AuthService auth) =>
{
    var clientIp = AuthService.GetClientIp(context);
    if (auth.IsRateLimited(clientIp))
    {
        return Results.Json(new { error = "too_many_attempts" }, statusCode: StatusCodes.Status429TooManyRequests);
    }

    if (body is null || !auth.VerifyPassword(body.Password))
    {
        auth.RecordFailedAttempt(clientIp);
        return Results.Json(new { error = "invalid_password" }, statusCode: StatusCodes.Status401Unauthorized);
    }

    auth.ClearFailedAttempts(clientIp);
    auth.SetSessionCookie(context);
    return Results.Ok(new { ok = true });
});

app.MapPost("/api/admin/logout", (HttpContext context, AuthService auth) =>
{
    auth.ClearSessionCookie(context);
    return Results.Ok(new { ok = true });
});

// ---------- Protected Admin Endpoints ----------

var adminApi = app.MapGroup("/api/admin")
    .AddEndpointFilter(async (filterContext, next) =>
    {
        var auth = filterContext.HttpContext.RequestServices.GetRequiredService<AuthService>();
        if (!auth.IsAuthenticated(filterContext.HttpContext))
        {
            return Results.Json(new { error = "unauthorized" }, statusCode: StatusCodes.Status401Unauthorized);
        }

        return await next(filterContext);
    });

adminApi.MapGet("/state", async (DataStore store, TelegramService telegram, CancellationToken ct) =>
{
    var state = await store.GetAdminStateAsync(telegram.IsConfigured, ct);
    return Results.Ok(state);
});

adminApi.MapPost("/gifts", async (GiftUpsertRequest? body, DataStore store, CancellationToken ct) =>
{
    if (body is null)
    {
        return Results.BadRequest(new { error = "invalid_request" });
    }

    var (isValid, error, normalized) = ValidationHelpers.ValidateAndNormalizeGift(body);
    if (!isValid || normalized is null)
    {
        return Results.BadRequest(new { error = error ?? "invalid_gift" });
    }

    var created = await store.CreateGiftAsync(normalized, ct);
    return Results.Json(created, statusCode: StatusCodes.Status201Created);
});

adminApi.MapPut("/gifts/{id}", async (
    string id,
    GiftUpsertRequest? body,
    DataStore store,
    UploadService uploads,
    CancellationToken ct) =>
{
    if (body is null)
    {
        return Results.BadRequest(new { error = "invalid_request" });
    }

    var result = await store.UpdateGiftAsync(id, body, ct);

    if (result.Status == UpdateGiftStatus.NotFound)
    {
        return Results.NotFound(new { error = "gift_not_found" });
    }

    if (result.Status == UpdateGiftStatus.QuantityBelowPurchased)
    {
        return Results.BadRequest(new { error = "quantity_below_purchased", purchasedCount = result.PurchasedCount });
    }

    if (result.Status == UpdateGiftStatus.ValidationError || result.Gift is null)
    {
        return Results.BadRequest(new { error = result.Error ?? "invalid_gift" });
    }

    if (!string.IsNullOrEmpty(result.OrphanedImageUrl))
    {
        uploads.DeleteLocalImageIfUnused(result.OrphanedImageUrl);
    }

    return Results.Ok(result.Gift);
});

adminApi.MapDelete("/gifts/{id}", async (string id, DataStore store, UploadService uploads, CancellationToken ct) =>
{
    var (found, orphanedImageUrl) = await store.DeleteGiftAsync(id, ct);
    if (!found)
    {
        return Results.NotFound(new { error = "gift_not_found" });
    }

    if (!string.IsNullOrEmpty(orphanedImageUrl))
    {
        uploads.DeleteLocalImageIfUnused(orphanedImageUrl);
    }

    return Results.Ok(new { ok = true });
});

adminApi.MapDelete("/gifts/{id}/purchases", async (string id, DataStore store, CancellationToken ct) =>
{
    var (giftFound, removedCount) = await store.ResetGiftPurchasesAsync(id, ct);
    if (!giftFound)
    {
        return Results.NotFound(new { error = "gift_not_found" });
    }

    return Results.Ok(new { ok = true, removedCount });
});

adminApi.MapPost("/gifts/reorder", async (ReorderGiftsRequest? body, DataStore store, CancellationToken ct) =>
{
    if (body?.OrderedIds is null)
    {
        return Results.BadRequest(new { error = "invalid_request" });
    }

    await store.ReorderGiftsAsync(body.OrderedIds, ct);
    return Results.Ok(new { ok = true });
});

adminApi.MapDelete("/purchases/{purchaseId}", async (string purchaseId, DataStore store, CancellationToken ct) =>
{
    var deleted = await store.DeletePurchaseAsync(purchaseId, ct);
    if (!deleted)
    {
        return Results.NotFound(new { error = "purchase_not_found" });
    }

    return Results.Ok(new { ok = true });
});

adminApi.MapPatch("/purchases/{purchaseId}", async (
    string purchaseId,
    TogglePurchaseNoteRequest? body,
    DataStore store,
    CancellationToken ct) =>
{
    if (body is null)
    {
        return Results.BadRequest(new { error = "invalid_request" });
    }

    var (status, isNotePublic) = await store.TogglePurchaseNoteAsync(purchaseId, body.IsNotePublic, ct);
    if (status == TogglePurchaseNoteStatus.NotFound)
    {
        return Results.NotFound(new { error = "purchase_not_found" });
    }

    if (status == TogglePurchaseNoteStatus.EmptyNote)
    {
        return Results.BadRequest(new { error = "empty_note" });
    }

    return Results.Ok(new { ok = true, isNotePublic });
});

adminApi.MapPut("/settings", async (UpdateSettingsRequest? body, DataStore store, CancellationToken ct) =>
{
    if (body is null)
    {
        return Results.BadRequest(new { error = "invalid_request" });
    }

    var (isValid, error, updated) = await store.UpdateSettingsAsync(body, ct);
    if (!isValid || updated is null)
    {
        return Results.BadRequest(new { error = error ?? "invalid_settings" });
    }

    return Results.Ok(updated);
});

adminApi.MapPost("/upload", async (HttpRequest request, UploadService uploads, CancellationToken ct) =>
{
    if (!request.HasFormContentType)
    {
        return Results.BadRequest(new { error = "multipart_required" });
    }

    IFormCollection form;
    try
    {
        form = await request.ReadFormAsync(ct);
    }
    catch (InvalidDataException)
    {
        return Results.BadRequest(new { error = "file_too_large" });
    }

    var file = form.Files.GetFile("file") ?? form.Files.FirstOrDefault();
    var result = await uploads.SaveImageAsync(file, ct);

    if (result.Status != UploadStatus.Ok || result.ImageUrl is null)
    {
        return Results.BadRequest(new { error = result.Error ?? "upload_failed" });
    }

    return Results.Json(new { imageUrl = result.ImageUrl }, statusCode: StatusCodes.Status201Created);
});

adminApi.MapPost("/fetch-metadata", async (FetchMetadataRequest? body, MetadataService metadata, CancellationToken ct) =>
{
    if (body is null || string.IsNullOrWhiteSpace(body.Url))
    {
        return Results.BadRequest(new { error = "blocked_url" });
    }

    var result = await metadata.FetchAsync(body.Url, ct);

    return result.Status switch
    {
        MetadataFetchStatus.Ok when result.Data is not null => Results.Ok(result.Data),
        MetadataFetchStatus.BlockedUrl => Results.BadRequest(new { error = "blocked_url" }),
        _ => Results.Json(new { error = "fetch_failed" }, statusCode: StatusCodes.Status502BadGateway)
    };
});

adminApi.MapPost("/telegram/test", async (TelegramService telegram, CancellationToken ct) =>
{
    var (ok, error) = await telegram.SendTestNotificationAsync(ct);
    if (ok)
    {
        return Results.Ok(new { ok = true });
    }

    return Results.BadRequest(new { ok = false, error = error ?? "telegram_error" });
});

app.Run();
