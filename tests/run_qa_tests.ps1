#Requires -Version 5.1
<#
.SYNOPSIS
    Comprehensive automated QA & Security test suite for the Jana baby gift registry.
.DESCRIPTION
    Builds JanaWishlist.csproj into an isolated temp directory (without polluting the project),
    runs static i18n parity checks, launches the compiled server on an isolated port with a
    temporary DATA_DIR and DOTNET_SYSTEM_GLOBALIZATION_INVARIANT=1 (matching Dockerfile),
    executes 35+ live HTTP functional, privacy, concurrency, SSRF, upload, auth, persistence,
    and rate-limiting assertions, and always stops the server and cleans up temp data.
#>

[CmdletBinding()]
param(
    [int]$Port = 18421
)

$ErrorActionPreference = "Stop"

$ProjectDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$BaseUrl    = "http://127.0.0.1:$Port"
$RunId      = [Guid]::NewGuid().ToString("N").Substring(0, 8)
$WorkRoot   = Join-Path $env:TEMP "jana_qa_$RunId"
$BuildDir   = Join-Path $WorkRoot "publish"
$BinDir     = Join-Path $WorkRoot "bin"
$ObjDir     = Join-Path $WorkRoot "obj"
$DataDir    = Join-Path $WorkRoot "data"
$StdoutLog  = Join-Path $WorkRoot "server_stdout.log"
$StderrLog  = Join-Path $WorkRoot "server_stderr.log"
$AdminPass  = "TestPass_Jana_QA_2026!"

# Windows sandbox-safe .NET environment variables
$env:APPDATA = $env:TEMP
$env:LOCALAPPDATA = $env:TEMP
$env:DOTNET_CLI_HOME = $env:TEMP
$env:DOTNET_SKIP_FIRST_TIME_EXPERIENCE = "1"
$env:DOTNET_CLI_TELEMETRY_OPTOUT = "1"
$env:NUGET_PACKAGES = Join-Path $env:TEMP "nuget"

New-Item -ItemType Directory -Path $WorkRoot, $BuildDir, $BinDir, $ObjDir, $DataDir -Force | Out-Null

$script:Passed = 0
$script:Failed = 0
$script:Findings = [System.Collections.Generic.List[string]]::new()
$script:ServerProc = $null

function Assert-Test {
    param(
        [string]$Name,
        [bool]$Condition,
        [string]$Detail = ""
    )
    if ($Condition) {
        $script:Passed++
        Write-Host "  [PASS] $Name" -ForegroundColor Green
    } else {
        $script:Failed++
        $msg = if ($Detail) { "$Name -- $Detail" } else { $Name }
        Write-Host "  [FAIL] $msg" -ForegroundColor Red
        $script:Findings.Add("FAIL: $msg")
    }
}

# Use System.Net.Http.HttpClient for exact status codes, headers, cookies, raw bytes, and parallel tasks
Add-Type -AssemblyName System.Net.Http

function New-HttpClient {
    param([switch]$UseCookies)
    $handler = New-Object System.Net.Http.HttpClientHandler
    $handler.UseCookies = [bool]$UseCookies
    $handler.AllowAutoRedirect = $false
    if ($UseCookies) {
        $handler.CookieContainer = New-Object System.Net.CookieContainer
    }
    $client = New-Object System.Net.Http.HttpClient($handler)
    $client.Timeout = [TimeSpan]::FromSeconds(15)
    return @{ Client = $client; Handler = $handler }
}

function Invoke-Api {
    param(
        [System.Net.Http.HttpClient]$Client,
        [string]$Method,
        [string]$Path,
        $JsonBody = $null,
        $RawBody = $null,
        [string]$ContentType = "application/json",
        [hashtable]$Headers = @{}
    )
    $req = New-Object System.Net.Http.HttpRequestMessage((New-Object System.Net.Http.HttpMethod($Method)), "$BaseUrl$Path")
    foreach ($k in $Headers.Keys) {
        $null = $req.Headers.TryAddWithoutValidation($k, [string]$Headers[$k])
    }
    if ($null -ne $JsonBody) {
        $json = $JsonBody | ConvertTo-Json -Depth 10 -Compress
        $req.Content = New-Object System.Net.Http.StringContent($json, [System.Text.Encoding]::UTF8, "application/json")
    } elseif ($null -ne $RawBody) {
        $req.Content = New-Object System.Net.Http.StringContent([string]$RawBody, [System.Text.Encoding]::UTF8, $ContentType)
    }

    $resp = $Client.SendAsync($req).GetAwaiter().GetResult()
    $bodyText = $resp.Content.ReadAsStringAsync().GetAwaiter().GetResult()
    $parsed = $null
    if ($bodyText -and ($bodyText.TrimStart().StartsWith("{") -or $bodyText.TrimStart().StartsWith("["))) {
        try { $parsed = $bodyText | ConvertFrom-Json } catch {}
    }

    $allHeaders = @{}
    foreach ($h in $resp.Headers) {
        $allHeaders[$h.Key.ToLowerInvariant()] = ($h.Value -join ", ")
    }
    foreach ($h in $resp.Content.Headers) {
        $allHeaders[$h.Key.ToLowerInvariant()] = ($h.Value -join ", ")
    }

    $req.Dispose()
    $status = [int]$resp.StatusCode
    $resp.Dispose()

    return [PSCustomObject]@{
        Status  = $status
        Text    = $bodyText
        Json    = $parsed
        Headers = $allHeaders
    }
}

function Invoke-FileUpload {
    param(
        [System.Net.Http.HttpClient]$Client,
        [string]$Path,
        [string]$FileName,
        [byte[]]$Bytes,
        [string]$MimeType = "application/octet-stream"
    )
    $req = New-Object System.Net.Http.HttpRequestMessage([System.Net.Http.HttpMethod]::Post, "$BaseUrl$Path")
    $multipart = New-Object System.Net.Http.MultipartFormDataContent
    $fileContent = New-Object System.Net.Http.ByteArrayContent(,$Bytes)
    $fileContent.Headers.ContentType = [System.Net.Http.Headers.MediaTypeHeaderValue]::Parse($MimeType)
    $multipart.Add($fileContent, "file", $FileName)
    $req.Content = $multipart

    $resp = $Client.SendAsync($req).GetAwaiter().GetResult()
    $bodyText = $resp.Content.ReadAsStringAsync().GetAwaiter().GetResult()
    $parsed = $null
    try { $parsed = $bodyText | ConvertFrom-Json } catch {}
    $status = [int]$resp.StatusCode

    $req.Dispose()
    $resp.Dispose()

    return [PSCustomObject]@{
        Status = $status
        Text   = $bodyText
        Json   = $parsed
    }
}

function Start-JanaServer {
    param(
        [string]$DllPath,
        [string]$DataDirectory,
        [string]$Password,
        [int]$ListenPort,
        [string]$TrustProxy = "true"
    )
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = "dotnet"
    $psi.Arguments = "`"$DllPath`""
    $psi.WorkingDirectory = $BuildDir
    $psi.UseShellExecute = $false
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.EnvironmentVariables["PORT"] = "$ListenPort"
    $psi.EnvironmentVariables["DATA_DIR"] = $DataDirectory
    $psi.EnvironmentVariables["ADMIN_PASSWORD"] = $Password
    $psi.EnvironmentVariables["TRUST_PROXY_HEADERS"] = $TrustProxy
    $psi.EnvironmentVariables["DOTNET_SYSTEM_GLOBALIZATION_INVARIANT"] = "1"
    $psi.EnvironmentVariables["ASPNETCORE_ENVIRONMENT"] = "Production"
    # Ensure SESSION_SECRET is unset so we also test .session_secret persistence across restart
    $psi.EnvironmentVariables.Remove("SESSION_SECRET")
    $psi.EnvironmentVariables.Remove("ASPNETCORE_URLS")

    $proc = New-Object System.Diagnostics.Process
    $proc.StartInfo = $psi
    $null = $proc.Start()

    # Wait for /api/health
    $probe = (New-HttpClient).Client
    $ready = $false
    for ($i = 0; $i -lt 50; $i++) {
        if ($proc.HasExited) { break }
        try {
            $r = $probe.GetAsync("http://127.0.0.1:$ListenPort/api/health").GetAwaiter().GetResult()
            if ([int]$r.StatusCode -eq 200) {
                $r.Dispose()
                $ready = $true
                break
            }
            $r.Dispose()
        } catch {}
        Start-Sleep -Milliseconds 150
    }
    $probe.Dispose()

    if (-not $ready) {
        $errOut = ""
        if ($proc.HasExited) {
            $errOut = $proc.StandardError.ReadToEnd() + "`n" + $proc.StandardOutput.ReadToEnd()
        } else {
            try { $proc.Kill() } catch {}
        }
        throw "Jana server failed to become ready on port $ListenPort. Output: $errOut"
    }

    return $proc
}

function Stop-JanaServer {
    param($Proc)
    if ($null -ne $Proc) {
        try {
            if (-not $Proc.HasExited) {
                $Proc.Kill()
                $null = $Proc.WaitForExit(5000)
            }
        } catch {}
        try { $Proc.Dispose() } catch {}
    }
}

try {
    Write-Host "==========================================================" -ForegroundColor Cyan
    Write-Host "  Jana Baby Registry — Automated QA & Security Test Suite" -ForegroundColor Cyan
    Write-Host "==========================================================" -ForegroundColor Cyan

    # ------------------------------------------------------------------
    # PHASE 0: Static i18n Key Parity & Reference Completeness Check
    # ------------------------------------------------------------------
    Write-Host "`n[Suite 0] Static i18n Parity & Reference Completeness" -ForegroundColor Yellow

    $i18nPath = Join-Path $ProjectDir "wwwroot\js\i18n.js"
    $i18nContent = Get-Content -Path $i18nPath -Raw -Encoding UTF8

    $caMatch = [regex]::Match($i18nContent, '(?s)\bca:\s*\{(.*?)\n\s*\},\s*\n\s*es:\s*\{')
    $esMatch = [regex]::Match($i18nContent, '(?s)\bes:\s*\{(.*?)\n\s*\}\s*\n\s*\};')
    Assert-Test "Parsed ca and es dictionaries from i18n.js" ($caMatch.Success -and $esMatch.Success)

    $caDict = @{}
    $esDict = @{}
    foreach ($m in [regex]::Matches($caMatch.Groups[1].Value, "(?m)^\s*([a-zA-Z0-9_]+)\s*:\s*'((?:\\'|[^'])*)'")) {
        $caDict[$m.Groups[1].Value] = $m.Groups[2].Value
    }
    foreach ($m in [regex]::Matches($esMatch.Groups[1].Value, "(?m)^\s*([a-zA-Z0-9_]+)\s*:\s*'((?:\\'|[^'])*)'")) {
        $esDict[$m.Groups[1].Value] = $m.Groups[2].Value
    }

    $onlyInCa = @($caDict.Keys | Where-Object { -not $esDict.ContainsKey($_) })
    $onlyInEs = @($esDict.Keys | Where-Object { -not $caDict.ContainsKey($_) })
    Assert-Test "i18n dictionary key parity (ca=$($caDict.Count), es=$($esDict.Count))" ($onlyInCa.Count -eq 0 -and $onlyInEs.Count -eq 0 -and $caDict.Count -gt 100) `
        "onlyInCa=[$($onlyInCa -join ',')] onlyInEs=[$($onlyInEs -join ',')]"

    # Placeholder parity check ({name}, {count}, etc.)
    $placeholderMismatches = @()
    foreach ($k in $caDict.Keys) {
        if ($esDict.ContainsKey($k)) {
            $caPh = @([regex]::Matches($caDict[$k], '\{(\w+)\}') | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique) -join ","
            $esPh = @([regex]::Matches($esDict[$k], '\{(\w+)\}') | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique) -join ","
            if ($caPh -ne $esPh) {
                $placeholderMismatches += "${k}(ca:$caPh vs es:$esPh)"
            }
        }
    }
    Assert-Test "i18n placeholder parity between ca and es" ($placeholderMismatches.Count -eq 0) ($placeholderMismatches -join "; ")

    # Scan HTML data-i18n* attributes AND verify 0 untranslated aria-label attributes remain
    $htmlFiles = @(
        (Join-Path $ProjectDir "wwwroot\index.html"),
        (Join-Path $ProjectDir "wwwroot\admin.html")
    )
    $referencedKeys = [System.Collections.Generic.HashSet[string]]::new()
    $ariaKeys = [System.Collections.Generic.HashSet[string]]::new()
    $untranslatedAria = @()
    foreach ($hf in $htmlFiles) {
        $html = Get-Content -Path $hf -Raw -Encoding UTF8
        $fname = Split-Path -Leaf $hf
        foreach ($m in [regex]::Matches($html, 'data-i18n(?:-[a-z]+)?="([a-zA-Z0-9_]+)"')) {
            $null = $referencedKeys.Add($m.Groups[1].Value)
        }
        foreach ($m in [regex]::Matches($html, 'data-i18n-aria="([a-zA-Z0-9_]+)"')) {
            $null = $ariaKeys.Add($m.Groups[1].Value)
        }
        # Every HTML tag containing aria-label="..." must also have data-i18n-aria="..."
        foreach ($tagMatch in [regex]::Matches($html, '<[^>]*\baria-label="[^"]*"[^>]*>')) {
            if ($tagMatch.Value -notmatch '\bdata-i18n-aria="[a-zA-Z0-9_]+"') {
                $untranslatedAria += "${fname}: $($tagMatch.Value)"
            }
        }
    }

    $missingAriaCa = @($ariaKeys | Where-Object { -not $caDict.ContainsKey($_) })
    $missingAriaEs = @($ariaKeys | Where-Object { -not $esDict.ContainsKey($_) })
    Assert-Test "All $($ariaKeys.Count) data-i18n-aria keys exist in ca & es and 0 untranslated aria-labels remain" `
        ($ariaKeys.Count -gt 0 -and $missingAriaCa.Count -eq 0 -and $missingAriaEs.Count -eq 0 -and $untranslatedAria.Count -eq 0) `
        "missingCa=[$($missingAriaCa -join ',')] missingEs=[$($missingAriaEs -join ',')] untranslated=[$($untranslatedAria -join '; ')]"

    # Also verify all API_ERROR_MAP target keys exist in ca & es
    $apiMapMatch = [regex]::Match($i18nContent, '(?s)const API_ERROR_MAP\s*=\s*\{(.*?)\};')
    if ($apiMapMatch.Success) {
        foreach ($m in [regex]::Matches($apiMapMatch.Groups[1].Value, ":\s*'([a-zA-Z0-9_]+)'")) {
            $null = $referencedKeys.Add($m.Groups[1].Value)
        }
    }

    # Scan JS t('...') calls (including ternary expressions)
    $jsFiles = @(
        (Join-Path $ProjectDir "wwwroot\js\app.js"),
        (Join-Path $ProjectDir "wwwroot\js\admin.js")
    )
    foreach ($jf in $jsFiles) {
        $js = Get-Content -Path $jf -Raw -Encoding UTF8
        # Direct t('key') or t('key', {...}) — exclude string concatenation like 'cat_' + ...
        foreach ($m in [regex]::Matches($js, "(?<![a-zA-Z0-9_])t\(\s*'([a-zA-Z0-9_]+)'(?=\s*[,)])")) {
            $null = $referencedKeys.Add($m.Groups[1].Value)
        }
        # Ternary t(cond ? 'key1' : 'key2'...)
        foreach ($m in [regex]::Matches($js, "(?<![a-zA-Z0-9_])t\([^)]*\?\s*'([a-zA-Z0-9_]+)'\s*:\s*'([a-zA-Z0-9_]+)'")) {
            $null = $referencedKeys.Add($m.Groups[1].Value)
            $null = $referencedKeys.Add($m.Groups[2].Value)
        }
    }
    # Dynamic category keys
    foreach ($cat in @('all','paseo','dormitorio','ropa','bano','alimentacion','juguetes','otros')) {
        $null = $referencedKeys.Add("cat_$cat")
    }

    $missingCa = @($referencedKeys | Where-Object { -not $caDict.ContainsKey($_) })
    $missingEs = @($referencedKeys | Where-Object { -not $esDict.ContainsKey($_) })
    Assert-Test "All $($referencedKeys.Count) referenced HTML/JS i18n keys exist in ca & es" ($missingCa.Count -eq 0 -and $missingEs.Count -eq 0) `
        "missingCa=[$($missingCa -join ',')] missingEs=[$($missingEs -join ',')]"

    # Generic buyer placeholder check (no personal family names)
    $indexHtmlText = Get-Content -Path (Join-Path $ProjectDir "wwwroot\index.html") -Raw -Encoding UTF8
    $hasPersonalPlaceholder = ($i18nContent -match 'Tieta Marta|Avi Joan|Tía Marta|Abuelo Juan|família López|familia López') -or
                              ($indexHtmlText -match 'Tieta Marta|Avi Joan|Tía Marta|Abuelo Juan')
    Assert-Test "Buyer placeholders use generic family terms (no specific personal names)" (-not $hasPersonalPlaceholder)
    Assert-Test "Footer no longer contains footer-admin-link" ($indexHtmlText -notmatch 'footer-admin-link')

    # ------------------------------------------------------------------
    # PHASE 1: Publish & Start Server (matching Dockerfile publish + Invariant Globalization)
    # ------------------------------------------------------------------
    Write-Host "`n[Suite 1] Publish & Server Startup (Invariant Globalization Mode)" -ForegroundColor Yellow

    $csproj = Join-Path $ProjectDir "JanaWishlist.csproj"
    $buildOutput = & dotnet publish $csproj -c Release -o $BuildDir "-p:BaseOutputPath=$BinDir\" "-p:BaseIntermediateOutputPath=$ObjDir\" "-p:UseAppHost=false" --nologo 2>&1
    $buildExit = $LASTEXITCODE
    Assert-Test "dotnet publish succeeds cleanly (matches Dockerfile)" ($buildExit -eq 0) ($buildOutput -join "`n")
    if ($buildExit -ne 0) { throw "Publish failed; aborting live tests." }

    # Allow Windows Defender / App Control scan to settle on freshly published DLL
    Start-Sleep -Seconds 2

    $dllPath = Join-Path $BuildDir "JanaWishlist.dll"
    $script:ServerProc = Start-JanaServer -DllPath $dllPath -DataDirectory $DataDir -Password $AdminPass -ListenPort $Port
    Assert-Test "Server started and responded healthy on port $Port" $true

    $pubObj = New-HttpClient
    $pub = $pubObj.Client
    $admObj = New-HttpClient -UseCookies
    $adm = $admObj.Client

    # ------------------------------------------------------------------
    # SUITE 2: Health, Static Assets & Security Headers
    # ------------------------------------------------------------------
    Write-Host "`n[Suite 2] Health, Static Assets & Security Headers" -ForegroundColor Yellow

    $rHealth = Invoke-Api -Client $pub -Method "GET" -Path "/api/health"
    Assert-Test "GET /api/health returns 200 and status=ok" ($rHealth.Status -eq 200 -and $rHealth.Json.status -eq "ok" -and $rHealth.Json.app -eq "Jana") "status=$($rHealth.Status)"
    Assert-Test "API response sets Cache-Control: no-store" ($rHealth.Headers["cache-control"] -eq "no-store") "got=$($rHealth.Headers['cache-control'])"
    Assert-Test "Server header suppressed (AddServerHeader=false)" (-not $rHealth.Headers.ContainsKey("server")) "got=$($rHealth.Headers['server'])"

    foreach ($asset in @("/", "/admin", "/admin.html", "/css/styles.css", "/js/i18n.js", "/js/app.js", "/js/admin.js")) {
        $ra = Invoke-Api -Client $pub -Method "GET" -Path $asset
        $csp = $ra.Headers["content-security-policy"]
        $secOk = ($ra.Headers["x-content-type-options"] -eq "nosniff") -and
                 ($ra.Headers["x-frame-options"] -eq "SAMEORIGIN") -and
                 ($ra.Headers["referrer-policy"] -eq "strict-origin-when-cross-origin") -and
                 ($csp -match "default-src 'self'") -and
                 ($csp -match "script-src 'self'")
        Assert-Test "GET $asset returns 200 with security headers + CSP" ($ra.Status -eq 200 -and $secOk) "status=$($ra.Status) secOk=$secOk csp=$csp"
    }

    # ------------------------------------------------------------------
    # SUITE 3: Unauthenticated Protection & Auth Flow
    # ------------------------------------------------------------------
    Write-Host "`n[Suite 3] Authentication & Route Protection" -ForegroundColor Yellow

    $unauthChecks = @(
        @{ M = "GET";    P = "/api/admin/me" },
        @{ M = "GET";    P = "/api/admin/state" },
        @{ M = "POST";   P = "/api/admin/gifts";          B = @{ titleCa = "Hack" } },
        @{ M = "PUT";    P = "/api/admin/gifts/fake";     B = @{ titleCa = "Hack" } },
        @{ M = "DELETE"; P = "/api/admin/gifts/fake" },
        @{ M = "DELETE"; P = "/api/admin/gifts/fake/purchases" },
        @{ M = "POST";   P = "/api/admin/gifts/reorder";  B = @{ orderedIds = @() } },
        @{ M = "DELETE"; P = "/api/admin/purchases/fake" },
        @{ M = "PATCH";  P = "/api/admin/purchases/fake"; B = @{ isNotePublic = $true } },
        @{ M = "PUT";    P = "/api/admin/settings";       B = @{ babyName = "Hack" } },
        @{ M = "POST";   P = "/api/admin/upload" },
        @{ M = "POST";   P = "/api/admin/fetch-metadata"; B = @{ url = "https://example.com" } },
        @{ M = "POST";   P = "/api/admin/telegram/test" }
    )
    $allUnauth401 = $true
    $unauthDetail = ""
    foreach ($u in $unauthChecks) {
        $ru = Invoke-Api -Client $pub -Method $u.M -Path $u.P -JsonBody $u.B
        if ($ru.Status -ne 401) {
            $allUnauth401 = $false
            $unauthDetail += "$($u.M) $($u.P)=>$($ru.Status); "
        }
    }
    Assert-Test "All 13 protected /api/admin/* routes reject unauthenticated requests with 401" $allUnauth401 $unauthDetail

    # Tampered cookie rejected
    $rTamper = Invoke-Api -Client $pub -Method "GET" -Path "/api/admin/state" -Headers @{ Cookie = "jana_admin_session=9999999999.0123456789abcdef0123456789abcdef.0000000000000000000000000000000000000000000000000000000000000000" }
    Assert-Test "Tampered session cookie rejected with 401" ($rTamper.Status -eq 401) "status=$($rTamper.Status)"

    # Wrong password rejected
    $rWrong = Invoke-Api -Client $adm -Method "POST" -Path "/api/admin/login" -JsonBody @{ password = "wrong-password" }
    Assert-Test "Login with wrong password returns 401" ($rWrong.Status -eq 401) "status=$($rWrong.Status)"

    # Correct password succeeds & sets HttpOnly SameSite=Lax cookie
    $rLogin = Invoke-Api -Client $adm -Method "POST" -Path "/api/admin/login" -JsonBody @{ password = $AdminPass }
    $setCookie = $rLogin.Headers["set-cookie"]
    Assert-Test "Login with valid password returns 200 + HttpOnly SameSite=Lax cookie" `
        ($rLogin.Status -eq 200 -and $setCookie -match "jana_admin_session=" -and $setCookie -match "(?i)httponly" -and $setCookie -match "(?i)samesite=lax") `
        "status=$($rLogin.Status) set-cookie=$setCookie"

    $rMe = Invoke-Api -Client $adm -Method "GET" -Path "/api/admin/me"
    Assert-Test "GET /api/admin/me returns 200 authenticated=true after login" ($rMe.Status -eq 200 -and $rMe.Json.authenticated -eq $true) "status=$($rMe.Status)"

    # ------------------------------------------------------------------
    # SUITE 4: Gift CRUD & Input Validation (XSS / URL Schemes / Limits)
    # ------------------------------------------------------------------
    Write-Host "`n[Suite 4] Gift CRUD & Input Validation" -ForegroundColor Yellow

    # Reject javascript: in storeUrl
    $rBadStoreUrl = Invoke-Api -Client $adm -Method "POST" -Path "/api/admin/gifts" -JsonBody @{
        titleCa = "Bad URL"; storeType = "online"; storeUrl = "javascript:alert(1)"
    }
    Assert-Test "Reject javascript: scheme in storeUrl (400)" ($rBadStoreUrl.Status -eq 400 -and $rBadStoreUrl.Json.error -eq "invalid_store_url") "status=$($rBadStoreUrl.Status) body=$($rBadStoreUrl.Text)"

    # Reject javascript: and data: in imageUrl
    $rBadImgUrl = Invoke-Api -Client $adm -Method "POST" -Path "/api/admin/gifts" -JsonBody @{
        titleCa = "Bad Img"; imageUrl = "javascript:alert(1)"
    }
    $rBadDataImg = Invoke-Api -Client $adm -Method "POST" -Path "/api/admin/gifts" -JsonBody @{
        titleCa = "Bad Data Img"; imageUrl = "data:image/svg+xml,<svg onload=alert(1)>"
    }
    Assert-Test "Reject javascript: and data: schemes in imageUrl (400)" ($rBadImgUrl.Status -eq 400 -and $rBadDataImg.Status -eq 400) "js=$($rBadImgUrl.Status) data=$($rBadDataImg.Status)"

    # Reject empty titles, negative price, invalid category, malformed JSON
    $rEmptyTitle = Invoke-Api -Client $adm -Method "POST" -Path "/api/admin/gifts" -JsonBody @{ titleCa = "  "; titleEs = "" }
    $rNegPrice   = Invoke-Api -Client $adm -Method "POST" -Path "/api/admin/gifts" -JsonBody @{ titleCa = "Neg"; price = -5 }
    $rBadCat     = Invoke-Api -Client $adm -Method "POST" -Path "/api/admin/gifts" -JsonBody @{ titleCa = "Cat"; category = "hacked" }
    $rBadJson    = Invoke-Api -Client $adm -Method "POST" -Path "/api/admin/gifts" -RawBody "{not valid json"
    Assert-Test "Reject empty title, negative price, invalid category, malformed JSON (400)" `
        ($rEmptyTitle.Status -eq 400 -and $rNegPrice.Status -eq 400 -and $rBadCat.Status -eq 400 -and $rBadJson.Status -eq 400) `
        "title=$($rEmptyTitle.Status) price=$($rNegPrice.Status) cat=$($rBadCat.Status) json=$($rBadJson.Status)"

    # Create Online Gift (quantity=3) & Physical Gift (quantity=1)
    $rGift1 = Invoke-Api -Client $adm -Method "POST" -Path "/api/admin/gifts" -JsonBody @{
        titleCa = "Manta de cotó orgànic"
        titleEs = "Manta de algodón orgánico"
        descriptionCa = "Color verd sàlvia"
        descriptionEs = "Color verde salvia"
        category = "dormitorio"
        storeType = "online"
        storeName = "Tutete"
        storeUrl = "https://www.tutete.com/manta-organica"
        price = 34.95
        quantity = 3
        priority = "essential"
    }
    Assert-Test "Create online gift (qty=3) returns 201" ($rGift1.Status -eq 201 -and $rGift1.Json.id -and $rGift1.Json.remainingCount -eq 3) "status=$($rGift1.Status)"
    $gift1Id = $rGift1.Json.id

    $rGift2 = Invoke-Api -Client $adm -Method "POST" -Path "/api/admin/gifts" -JsonBody @{
        titleCa = "Cadira de passeig"
        titleEs = ""
        category = "paseo"
        storeType = "physical"
        storeName = "Botiga Petit Món"
        storeAddress = "C/ Major 14, Girona"
        price = 299
        quantity = 1
        priority = "normal"
    }
    Assert-Test "Create physical gift (single language) returns 201" ($rGift2.Status -eq 201 -and $rGift2.Json.storeType -eq "physical") "status=$($rGift2.Status)"
    $gift2Id = $rGift2.Json.id

    # ------------------------------------------------------------------
    # SUITE 5: Image Upload Security (Magic Bytes, Serving, Traversal, Size)
    # ------------------------------------------------------------------
    Write-Host "`n[Suite 5] Image Upload & Path Traversal Security" -ForegroundColor Yellow

    # Real 1x1 PNG magic bytes
    [byte[]]$validPng = @(0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A,0x00,0x00,0x00,0x0D,0x49,0x48,0x44,0x52,0x00,0x00,0x00,0x01,0x00,0x00,0x00,0x01,0x08,0x06,0x00,0x00,0x00,0x1F,0x15,0xC4,0x89,0x00,0x00,0x00,0x0A,0x49,0x44,0x41,0x54,0x78,0x9C,0x63,0x00,0x01,0x00,0x00,0x05,0x00,0x01,0x0D,0x0A,0x2D,0xB4,0x00,0x00,0x00,0x00,0x49,0x45,0x4E,0x44,0xAE,0x42,0x60,0x82)
    $rUpPng = Invoke-FileUpload -Client $adm -Path "/api/admin/upload" -FileName "photo.png" -Bytes $validPng -MimeType "image/png"
    Assert-Test "Upload valid PNG returns 201 with /uploads/<hex>.png" ($rUpPng.Status -eq 201 -and $rUpPng.Json.imageUrl -match '^/uploads/[a-f0-9]{32}\.png$') "status=$($rUpPng.Status) body=$($rUpPng.Text)"

    $uploadedUrl = $rUpPng.Json.imageUrl
    $rGetImg = Invoke-Api -Client $pub -Method "GET" -Path $uploadedUrl
    Assert-Test "GET uploaded PNG returns 200, image/png, and nosniff" `
        ($rGetImg.Status -eq 200 -and $rGetImg.Headers["content-type"] -eq "image/png" -and $rGetImg.Headers["x-content-type-options"] -eq "nosniff") `
        "status=$($rGetImg.Status) ct=$($rGetImg.Headers['content-type'])"

    # Fake .jpg containing XSS script
    [byte[]]$fakeJpg = [System.Text.Encoding]::UTF8.GetBytes("<script>alert(1)</script>")
    $rFakeJpg = Invoke-FileUpload -Client $adm -Path "/api/admin/upload" -FileName "evil.jpg" -Bytes $fakeJpg -MimeType "image/jpeg"
    Assert-Test "Reject fake .jpg with <script> bytes (400)" ($rFakeJpg.Status -eq 400 -and $rFakeJpg.Json.error -eq "invalid_image_type") "status=$($rFakeJpg.Status) body=$($rFakeJpg.Text)"

    # Fake SVG upload
    [byte[]]$svgBytes = [System.Text.Encoding]::UTF8.GetBytes('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>')
    $rSvg = Invoke-FileUpload -Client $adm -Path "/api/admin/upload" -FileName "xss.svg" -Bytes $svgBytes -MimeType "image/svg+xml"
    Assert-Test "Reject SVG upload (400)" ($rSvg.Status -eq 400) "status=$($rSvg.Status)"

    # Oversized payload (>5MB)
    $bigBytes = New-Object byte[] (5 * 1024 * 1024 + 1024)
    $bigBytes[0] = 0xFF; $bigBytes[1] = 0xD8; $bigBytes[2] = 0xFF
    $rBig = Invoke-FileUpload -Client $adm -Path "/api/admin/upload" -FileName "huge.jpg" -Bytes $bigBytes -MimeType "image/jpeg"
    Assert-Test "Reject >5MB image upload (400/413)" ($rBig.Status -in @(400, 413)) "status=$($rBig.Status)"

    # Path traversal on /uploads/
    $rTrav1 = Invoke-Api -Client $pub -Method "GET" -Path "/uploads/../../store.json"
    $rTrav2 = Invoke-Api -Client $pub -Method "GET" -Path "/uploads/%2e%2e%2fstore.json"
    $rTrav3 = Invoke-Api -Client $pub -Method "GET" -Path "/uploads/..%5cstore.json"
    Assert-Test "Reject path traversal attempts on /uploads/ (400/404)" `
        ($rTrav1.Status -in @(400, 404) -and $rTrav2.Status -in @(400, 404) -and $rTrav3.Status -in @(400, 404)) `
        "t1=$($rTrav1.Status) t2=$($rTrav2.Status) t3=$($rTrav3.Status)"

    # ------------------------------------------------------------------
    # SUITE 6: SSRF Protection on /api/admin/fetch-metadata
    # ------------------------------------------------------------------
    Write-Host "`n[Suite 6] SSRF Protection on /api/admin/fetch-metadata" -ForegroundColor Yellow

    $ssrfUrls = @(
        "http://127.0.0.1:$Port/api/health",
        "http://localhost/test",
        "http://localhost./test",
        "http://sub.localhost/test",
        "http://192.168.1.1/",
        "http://10.0.0.1/",
        "http://172.16.0.1/",
        "http://169.254.169.254/latest/meta-data/",
        "http://0.0.0.0/",
        "http://2130706433/",
        "http://[::1]/",
        "http://[::ffff:127.0.0.1]/",
        "file:///etc/passwd",
        "javascript:alert(1)",
        "http://admin:secret@example.com/"
    )
    $allSsrfBlocked = $true
    $ssrfFailures = ""
    foreach ($u in $ssrfUrls) {
        $rs = Invoke-Api -Client $adm -Method "POST" -Path "/api/admin/fetch-metadata" -JsonBody @{ url = $u }
        if ($rs.Status -ne 400 -or $rs.Json.error -ne "blocked_url") {
            $allSsrfBlocked = $false
            $ssrfFailures += "$u => $($rs.Status):$($rs.Text); "
        }
    }
    Assert-Test "All $($ssrfUrls.Count) SSRF & invalid-scheme targets rejected with 400 blocked_url" $allSsrfBlocked $ssrfFailures

    # ------------------------------------------------------------------
    # SUITE 7: 2-Step Purchase Confirmation, Privacy & Wishes Wall
    # ------------------------------------------------------------------
    Write-Host "`n[Suite 7] Purchase Confirmation, Privacy Isolation & Wishes Wall" -ForegroundColor Yellow

    # Without confirmed=true -> 400
    $rNoConfirm = Invoke-Api -Client $pub -Method "POST" -Path "/api/public/gifts/$gift1Id/purchase" -JsonBody @{
        buyerName = "Tia Marta"; quantity = 1; note = "Hola"; isNotePublic = $false; confirmed = $false
    }
    Assert-Test "Purchase without confirmed=true rejected (400 confirmation_required)" `
        ($rNoConfirm.Status -eq 400 -and $rNoConfirm.Json.error -eq "confirmation_required") "status=$($rNoConfirm.Status) body=$($rNoConfirm.Text)"

    # Empty buyerName -> 400
    $rNoBuyer = Invoke-Api -Client $pub -Method "POST" -Path "/api/public/gifts/$gift1Id/purchase" -JsonBody @{
        buyerName = "   "; quantity = 1; note = ""; isNotePublic = $false; confirmed = $true
    }
    Assert-Test "Purchase with empty buyerName rejected (400)" ($rNoBuyer.Status -eq 400) "status=$($rNoBuyer.Status)"

    # Quantity > remaining -> 409
    $rTooMany = Invoke-Api -Client $pub -Method "POST" -Path "/api/public/gifts/$gift1Id/purchase" -JsonBody @{
        buyerName = "Avi Joan"; quantity = 5; note = ""; isNotePublic = $false; confirmed = $true
    }
    Assert-Test "Purchase with quantity > remaining rejected (409)" ($rTooMany.Status -eq 409 -and $rTooMany.Json.remainingCount -eq 3) "status=$($rTooMany.Status)"

    # Purchase 1: PRIVATE note
    $secretBuyer = "SECRET_BUYER_PRIV_9911"
    $secretNote  = "TOP_SECRET_PRIVATE_NOTE_8822"
    $rPriv = Invoke-Api -Client $pub -Method "POST" -Path "/api/public/gifts/$gift1Id/purchase" -JsonBody @{
        buyerName = $secretBuyer
        quantity = 1
        note = $secretNote
        isNotePublic = $false
        confirmed = $true
    }
    Assert-Test "Private purchase returns 201 and decrements remainingCount to 2" `
        ($rPriv.Status -eq 201 -and $rPriv.Json.remainingCount -eq 2 -and $rPriv.Json.isCompleted -eq $false) "status=$($rPriv.Status) body=$($rPriv.Text)"
    $privPurchaseId = $rPriv.Json.purchaseId

    # CRITICAL PRIVACY CHECK on /api/public/state raw JSON
    $rPubState1 = Invoke-Api -Client $pub -Method "GET" -Path "/api/public/state"
    $rawPubJson = $rPubState1.Text
    $noLeak = (-not $rawPubJson.Contains($secretNote)) -and (-not $rawPubJson.Contains($secretBuyer))
    $g1Pub = $rPubState1.Json.gifts | Where-Object { $_.id -eq $gift1Id }
    Assert-Test "CRITICAL PRIVACY: Private note & buyer absent from /api/public/state raw JSON" `
        ($noLeak -and $g1Pub.purchasedCount -eq 1 -and $g1Pub.remainingCount -eq 2 -and $rPubState1.Json.publicWishes.Count -eq 0) `
        "noLeak=$noLeak purchased=$($g1Pub.purchasedCount) wishes=$($rPubState1.Json.publicWishes.Count)"

    # Admin state DOES see private purchase
    $rAdmState1 = Invoke-Api -Client $adm -Method "GET" -Path "/api/admin/state"
    Assert-Test "Admin state DOES contain private note & buyer" `
        ($rAdmState1.Text.Contains($secretNote) -and $rAdmState1.Text.Contains($secretBuyer))

    # Purchase 2: PUBLIC flag with EMPTY note -> must NOT create blank wish or leak buyer
    $emptyPubBuyer = "EMPTY_NOTE_BUYER_7733"
    $rEmptyPub = Invoke-Api -Client $pub -Method "POST" -Path "/api/public/gifts/$gift1Id/purchase" -JsonBody @{
        buyerName = $emptyPubBuyer
        quantity = 1
        note = "   "
        isNotePublic = $true
        confirmed = $true
    }
    $rPubState2 = Invoke-Api -Client $pub -Method "GET" -Path "/api/public/state"
    Assert-Test "Public flag with blank note creates NO blank wish and does NOT leak buyer" `
        ($rEmptyPub.Status -eq 201 -and $rPubState2.Json.publicWishes.Count -eq 0 -and (-not $rPubState2.Text.Contains($emptyPubBuyer)))
    $emptyNotePurchaseId = $rEmptyPub.Json.purchaseId

    # PATCH empty-note purchase to isNotePublic=true must return 400 { error: "empty_note" }
    $rPatchEmpty = Invoke-Api -Client $adm -Method "PATCH" -Path "/api/admin/purchases/$emptyNotePurchaseId" -JsonBody @{ isNotePublic = $true }
    Assert-Test "PATCH empty-note purchase to public rejected with 400 empty_note" `
        ($rPatchEmpty.Status -eq 400 -and $rPatchEmpty.Json.error -eq "empty_note") "status=$($rPatchEmpty.Status) body=$($rPatchEmpty.Text)"

    # Purchase 3: PUBLIC note -> completes gift1 (3/3) and appears on Wishes Wall
    $publicBuyer = "Tieta Laura"
    $publicNote  = "Benvinguda al món, petita Jana!"
    $rPubPurch = Invoke-Api -Client $pub -Method "POST" -Path "/api/public/gifts/$gift1Id/purchase" -JsonBody @{
        buyerName = $publicBuyer
        quantity = 1
        note = $publicNote
        isNotePublic = $true
        confirmed = $true
    }
    Assert-Test "Final unit purchase marks gift isCompleted=true (remaining=0)" `
        ($rPubPurch.Status -eq 201 -and $rPubPurch.Json.remainingCount -eq 0 -and $rPubPurch.Json.isCompleted -eq $true)
    $pubPurchaseId = $rPubPurch.Json.purchaseId

    $rPubState3 = Invoke-Api -Client $pub -Method "GET" -Path "/api/public/state"
    Assert-Test "Public wish appears in /api/public/state publicWishes while private stays hidden" `
        ($rPubState3.Json.publicWishes.Count -eq 1 -and
         $rPubState3.Json.publicWishes[0].buyerName -eq $publicBuyer -and
         $rPubState3.Json.publicWishes[0].note -eq $publicNote -and
         (-not $rPubState3.Text.Contains($secretNote)) -and
         (-not $rPubState3.Text.Contains($secretBuyer)))

    # ------------------------------------------------------------------
    # SUITE 8: Concurrency Race Test (8 parallel buyers on qty=1 gift)
    # ------------------------------------------------------------------
    Write-Host "`n[Suite 8] Concurrency Race Test (8 simultaneous buyers for last unit)" -ForegroundColor Yellow

    $tasks = [System.Collections.Generic.List[System.Threading.Tasks.Task[System.Net.Http.HttpResponseMessage]]]::new()
    for ($i = 1; $i -le 8; $i++) {
        $payload = (@{
            buyerName = "ConcurrentBuyer_$i"
            quantity = 1
            note = "Race $i"
            isNotePublic = $false
            confirmed = $true
        } | ConvertTo-Json -Compress)
        $req = New-Object System.Net.Http.HttpRequestMessage([System.Net.Http.HttpMethod]::Post, "$BaseUrl/api/public/gifts/$gift2Id/purchase")
        $req.Content = New-Object System.Net.Http.StringContent($payload, [System.Text.Encoding]::UTF8, "application/json")
        $tasks.Add($pub.SendAsync($req))
    }
    [System.Threading.Tasks.Task]::WaitAll($tasks.ToArray())
    $statuses = @($tasks | ForEach-Object { [int]$_.Result.StatusCode })
    foreach ($t in $tasks) { $t.Result.Dispose() }

    $createdCount = @($statuses | Where-Object { $_ -eq 201 }).Count
    $conflictCount = @($statuses | Where-Object { $_ -eq 409 }).Count
    $rPubAfterRace = Invoke-Api -Client $pub -Method "GET" -Path "/api/public/state"
    $g2AfterRace = $rPubAfterRace.Json.gifts | Where-Object { $_.id -eq $gift2Id }

    Assert-Test "Concurrency race: exactly 1 succeeds (201), 7 conflict (409), purchasedCount==1" `
        ($createdCount -eq 1 -and $conflictCount -eq 7 -and $g2AfterRace.purchasedCount -eq 1 -and $g2AfterRace.remainingCount -eq 0) `
        "201=$createdCount 409=$conflictCount all=[$($statuses -join ',')] purchased=$($g2AfterRace.purchasedCount)"

    # ------------------------------------------------------------------
    # SUITE 9: Admin Moderation, Undo, Reorder, Settings, Orphan Cleanup
    # ------------------------------------------------------------------
    Write-Host "`n[Suite 9] Admin Moderation, Undo, Reorder, Settings & Orphan Cleanup" -ForegroundColor Yellow

    # Edit gift1 quantity below purchasedCount (3) -> 400
    $rQtyLow = Invoke-Api -Client $adm -Method "PUT" -Path "/api/admin/gifts/$gift1Id" -JsonBody @{
        titleCa = "Manta de cotó orgànic"; quantity = 2
    }
    Assert-Test "Reject editing gift quantity below purchasedCount (400)" `
        ($rQtyLow.Status -eq 400 -and $rQtyLow.Json.error -eq "quantity_below_purchased" -and $rQtyLow.Json.purchasedCount -eq 3) `
        "status=$($rQtyLow.Status) body=$($rQtyLow.Text)"

    # Toggle private note -> public -> verify on public wall -> toggle back to private
    $rMakePub = Invoke-Api -Client $adm -Method "PATCH" -Path "/api/admin/purchases/$privPurchaseId" -JsonBody @{ isNotePublic = $true }
    $rPubAfterToggle1 = Invoke-Api -Client $pub -Method "GET" -Path "/api/public/state"
    $rMakePriv = Invoke-Api -Client $adm -Method "PATCH" -Path "/api/admin/purchases/$privPurchaseId" -JsonBody @{ isNotePublic = $false }
    $rPubAfterToggle2 = Invoke-Api -Client $pub -Method "GET" -Path "/api/public/state"
    Assert-Test "PATCH /api/admin/purchases/{id} toggles note visibility live on /api/public/state" `
        ($rMakePub.Status -eq 200 -and $rPubAfterToggle1.Text.Contains($secretNote) -and
         $rMakePriv.Status -eq 200 -and (-not $rPubAfterToggle2.Text.Contains($secretNote)))

    # Undo purchase restores remainingCount
    $rUndo = Invoke-Api -Client $adm -Method "DELETE" -Path "/api/admin/purchases/$pubPurchaseId"
    $rPubAfterUndo = Invoke-Api -Client $pub -Method "GET" -Path "/api/public/state"
    $g1AfterUndo = $rPubAfterUndo.Json.gifts | Where-Object { $_.id -eq $gift1Id }
    Assert-Test "DELETE /api/admin/purchases/{id} restores remainingCount & removes public wish" `
        ($rUndo.Status -eq 200 -and $g1AfterUndo.remainingCount -eq 1 -and $g1AfterUndo.isCompleted -eq $false -and $rPubAfterUndo.Json.publicWishes.Count -eq 0)

    # Reorder gifts: put gift2 first, gift1 second
    $rReorder = Invoke-Api -Client $adm -Method "POST" -Path "/api/admin/gifts/reorder" -JsonBody @{ orderedIds = @($gift2Id, $gift1Id) }
    $rPubOrder = Invoke-Api -Client $pub -Method "GET" -Path "/api/public/state"
    Assert-Test "POST /api/admin/gifts/reorder persists new gift order" `
        ($rReorder.Status -eq 200 -and $rPubOrder.Json.gifts[0].id -eq $gift2Id -and $rPubOrder.Json.gifts[1].id -eq $gift1Id)

    # Settings update + dueDate & shippingAddress length validation
    $rBadDue = Invoke-Api -Client $adm -Method "PUT" -Path "/api/admin/settings" -JsonBody @{
        babyName = "Jana"; dueDate = ("X" * 45); welcomeCa = "Hola"; welcomeEs = "Hola"; defaultLang = "ca"; shippingAddress = ""
    }
    $rBadShip = Invoke-Api -Client $adm -Method "PUT" -Path "/api/admin/settings" -JsonBody @{
        babyName = "Jana"; dueDate = "Juny 2026"; welcomeCa = "Hola"; welcomeEs = "Hola"; defaultLang = "ca"; shippingAddress = ("A" * 420)
    }
    $testAddress = "Raquel i Eloi`nC/ Exemple 12, 2n 1a`n08001 Barcelona"
    $rSetOk = Invoke-Api -Client $adm -Method "PUT" -Path "/api/admin/settings" -JsonBody @{
        babyName = "Jana Maria"; dueDate = "Juny 2026"; welcomeCa = "Benvinguts!"; welcomeEs = "¡Bienvenidos!"; defaultLang = "es"; shippingAddress = $testAddress; contact1Name = "Raquel"; contact1Phone = "+34 611 222 333"; contact2Name = "Eloi"; contact2Phone = "+34 644 555 666"
    }
    $rPubShip = Invoke-Api -Client $pub -Method "GET" -Path "/api/public/state"
    Assert-Test "PUT /api/admin/settings validates dueDate<=40 & shippingAddress<=400 and persists contacts + address to public state" `
        ($rBadDue.Status -eq 400 -and $rBadShip.Status -eq 400 -and $rBadShip.Json.error -eq "invalid_shipping_address" -and
         $rSetOk.Status -eq 200 -and $rSetOk.Json.babyName -eq "Jana Maria" -and $rSetOk.Json.defaultLang -eq "es" -and
         $rPubShip.Json.settings.shippingAddress -eq $testAddress -and
         $rPubShip.Json.settings.contact1Phone -eq "+34 611 222 333" -and
         $rPubShip.Json.settings.contact2Phone -eq "+34 644 555 666")

    # Guest password protection test (lock -> reject unauth -> unlock -> never leak password -> rotate invalidates old cookie -> clear restores open)
    $guestSecret1 = "GUEST_PASS_JANA_111"
    $guestSecret2 = "GUEST_PASS_JANA_222"
    $rSetGuestPwd = Invoke-Api -Client $adm -Method "PUT" -Path "/api/admin/settings" -JsonBody @{
        babyName = "Jana Maria"; dueDate = "Juny 2026"; welcomeCa = "Benvinguts!"; welcomeEs = "¡Bienvenidos!"; defaultLang = "es"; guestPassword = $guestSecret1
    }
    $guestObj = New-HttpClient -UseCookies
    $guestClient = $guestObj.Client
    $rLockedState  = Invoke-Api -Client $guestClient -Method "GET" -Path "/api/public/state"
    $rLockedUpload = Invoke-Api -Client $guestClient -Method "GET" -Path $uploadedUrl
    $rLockedBuy    = Invoke-Api -Client $guestClient -Method "POST" -Path "/api/public/gifts/$gift2Id/purchase" -JsonBody @{ buyerName = "Anon"; quantity = 1; confirmed = $true }
    $rWrongUnlock  = Invoke-Api -Client $guestClient -Method "POST" -Path "/api/public/unlock" -JsonBody @{ password = "nope" }
    $rGoodUnlock   = Invoke-Api -Client $guestClient -Method "POST" -Path "/api/public/unlock" -JsonBody @{ password = $guestSecret1 }
    $rUnlockedState = Invoke-Api -Client $guestClient -Method "GET" -Path "/api/public/state"
    $noPwdLeak = (-not $rUnlockedState.Text.Contains($guestSecret1)) -and ($rUnlockedState.Json.settings.guestPasswordEnabled -eq $true)
    # Rotate password -> old guest cookie must immediately be rejected with 401
    $null = Invoke-Api -Client $adm -Method "PUT" -Path "/api/admin/settings" -JsonBody @{
        babyName = "Jana Maria"; dueDate = "Juny 2026"; welcomeCa = "Benvinguts!"; welcomeEs = "¡Bienvenidos!"; defaultLang = "es"; guestPassword = $guestSecret2
    }
    $rAfterRotate = Invoke-Api -Client $guestClient -Method "GET" -Path "/api/public/state"
    # Clear guest password back to open for subsequent tests
    $null = Invoke-Api -Client $adm -Method "PUT" -Path "/api/admin/settings" -JsonBody @{
        babyName = "Jana Maria"; dueDate = "Juny 2026"; welcomeCa = "Benvinguts!"; welcomeEs = "¡Bienvenidos!"; defaultLang = "es"; guestPassword = ""
    }
    $guestClient.Dispose()
    Assert-Test "Guest password locks public state/purchase/uploads, unlocks with HttpOnly cookie, never leaks password, and invalidates on rotation" `
        ($rSetGuestPwd.Status -eq 200 -and $rLockedState.Status -eq 401 -and $rLockedUpload.Status -eq 401 -and $rLockedBuy.Status -eq 401 -and
         $rWrongUnlock.Status -eq 401 -and $rGoodUnlock.Status -eq 200 -and $rUnlockedState.Status -eq 200 -and $noPwdLeak -and $rAfterRotate.Status -eq 401) `
        "locked=$($rLockedState.Status)/$($rLockedUpload.Status)/$($rLockedBuy.Status) unlock=$($rGoodUnlock.Status) state=$($rUnlockedState.Status) noLeak=$noPwdLeak rotate=$($rAfterRotate.Status)"

    # Reset all purchases for a gift (mark purchased gift back as not purchased)
    $rResetGift2 = Invoke-Api -Client $adm -Method "DELETE" -Path "/api/admin/gifts/$gift2Id/purchases"
    $rPubAfterReset = Invoke-Api -Client $pub -Method "GET" -Path "/api/public/state"
    $g2AfterReset = $rPubAfterReset.Json.gifts | Where-Object { $_.id -eq $gift2Id }
    Assert-Test "DELETE /api/admin/gifts/{id}/purchases resets gift to unpurchased (remaining==quantity)" `
        ($rResetGift2.Status -eq 200 -and $rResetGift2.Json.removedCount -eq 1 -and
         $g2AfterReset.purchasedCount -eq 0 -and $g2AfterReset.remainingCount -eq 1 -and $g2AfterReset.isCompleted -eq $false) `
        "status=$($rResetGift2.Status) body=$($rResetGift2.Text)"

    # Gift with local uploaded image -> delete gift -> verify uploaded image cleaned up
    $rGiftImg = Invoke-Api -Client $adm -Method "POST" -Path "/api/admin/gifts" -JsonBody @{
        titleCa = "Temp Photo Gift"; imageUrl = $uploadedUrl; quantity = 1
    }
    $rDelGiftImg = Invoke-Api -Client $adm -Method "DELETE" -Path "/api/admin/gifts/$($rGiftImg.Json.id)"
    $rCheckOrphan = Invoke-Api -Client $pub -Method "GET" -Path $uploadedUrl
    Assert-Test "Deleting gift cleans up unused local uploaded photo (404)" `
        ($rGiftImg.Status -eq 201 -and $rDelGiftImg.Status -eq 200 -and $rCheckOrphan.Status -eq 404)

    # ------------------------------------------------------------------
    # SUITE 10: Persistence Across Server Restart (Data + Session Secret)
    # ------------------------------------------------------------------
    Write-Host "`n[Suite 10] Persistence Across Server Restart" -ForegroundColor Yellow

    Stop-JanaServer -Proc $script:ServerProc
    $script:ServerProc = Start-JanaServer -DllPath $dllPath -DataDirectory $DataDir -Password $AdminPass -ListenPort $Port

    $rPubRestart = Invoke-Api -Client $pub -Method "GET" -Path "/api/public/state"
    $rMeRestart  = Invoke-Api -Client $adm -Method "GET" -Path "/api/admin/me"
    Assert-Test "Gifts, order, purchases, settings & shippingAddress survive server restart" `
        ($rPubRestart.Status -eq 200 -and
         $rPubRestart.Json.settings.babyName -eq "Jana Maria" -and
         $rPubRestart.Json.settings.shippingAddress -eq $testAddress -and
         $rPubRestart.Json.gifts.Count -eq 2 -and
         $rPubRestart.Json.gifts[0].id -eq $gift2Id -and
         $rPubRestart.Json.gifts[0].purchasedCount -eq 0 -and
         $rPubRestart.Json.gifts[1].purchasedCount -eq 2)
    Assert-Test "Admin session cookie survives restart via persisted .session_secret" `
        ($rMeRestart.Status -eq 200 -and $rMeRestart.Json.authenticated -eq $true) "status=$($rMeRestart.Status)"

    # Logout invalidates client cookie
    $rLogout = Invoke-Api -Client $adm -Method "POST" -Path "/api/admin/logout"
    $rMeAfterLogout = Invoke-Api -Client $adm -Method "GET" -Path "/api/admin/me"
    Assert-Test "POST /api/admin/logout clears session cookie" ($rLogout.Status -eq 200 -and $rMeAfterLogout.Status -eq 401)

    # ------------------------------------------------------------------
    # SUITE 11: Login Brute-Force Rate Limiting & X-Forwarded-For Audit
    # ------------------------------------------------------------------
    Write-Host "`n[Suite 11] Login Rate Limiting & Forwarded-Headers Audit" -ForegroundColor Yellow

    $rlClient = (New-HttpClient).Client
    $ten401 = $true
    for ($i = 1; $i -le 10; $i++) {
        $rr = Invoke-Api -Client $rlClient -Method "POST" -Path "/api/admin/login" -JsonBody @{ password = "bad_$i" }
        if ($rr.Status -ne 401) { $ten401 = $false }
    }
    $r11 = Invoke-Api -Client $rlClient -Method "POST" -Path "/api/admin/login" -JsonBody @{ password = $AdminPass }
    Assert-Test "10 failed logins return 401 and 11th returns 429 (even with right password)" `
        ($ten401 -and $r11.Status -eq 429 -and $r11.Json.error -eq "too_many_attempts") "ten401=$ten401 r11=$($r11.Status)"

    # X-Forwarded-For spoofing resistance (ForwardLimit=1 behind trusted proxy):
    # Rate-limit real client IP 198.51.100.5 (10 bad attempts), then spoof leftmost IP in X-Forwarded-For
    $proxyTen401 = $true
    for ($i = 1; $i -le 10; $i++) {
        $rp = Invoke-Api -Client $rlClient -Method "POST" -Path "/api/admin/login" `
            -JsonBody @{ password = "proxy_bad_$i" } `
            -Headers @{ "X-Forwarded-For" = "198.51.100.5" }
        if ($rp.Status -ne 401) { $proxyTen401 = $false }
    }
    $rSpoofLeft = Invoke-Api -Client $rlClient -Method "POST" -Path "/api/admin/login" `
        -JsonBody @{ password = $AdminPass } `
        -Headers @{ "X-Forwarded-For" = "203.0.113.77, 198.51.100.5" }
    Assert-Test "X-Forwarded-For leftmost IP spoofing blocked with 429 (ForwardLimit=1)" `
        ($proxyTen401 -and $rSpoofLeft.Status -eq 429 -and $rSpoofLeft.Json.error -eq "too_many_attempts") `
        "proxyTen401=$proxyTen401 spoofStatus=$($rSpoofLeft.Status) body=$($rSpoofLeft.Text)"

    $rlClient.Dispose()
    $pub.Dispose()
    $adm.Dispose()
}
finally {
    Stop-JanaServer -Proc $script:ServerProc
    if (Test-Path $WorkRoot) {
        try { Remove-Item -Path $WorkRoot -Recurse -Force -ErrorAction SilentlyContinue } catch {}
    }
}

Write-Host "`n==========================================================" -ForegroundColor Cyan
Write-Host ("  RESULTS: {0} passed, {1} failed" -f $script:Passed, $script:Failed) -ForegroundColor $(if ($script:Failed -eq 0) { "Green" } else { "Red" })
if ($script:Findings.Count -gt 0) {
    Write-Host "  NOTABLE FINDINGS:" -ForegroundColor Magenta
    foreach ($f in $script:Findings) { Write-Host "   - $f" -ForegroundColor Magenta }
}
Write-Host "==========================================================" -ForegroundColor Cyan

if ($script:Failed -gt 0) { exit 1 } else { exit 0 }
