# Zero-install NTR-OS CLI wrapper for Windows PowerShell.
# Uses a globally installed `ntr.exe` on PATH if present, or automatically downloads
# the SHA-256-verified binary from NTR Hub into .ntr-dev\bin\ntr.exe.
$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$LocalBin = Join-Path $RepoRoot ".ntr-dev\bin\ntr.exe"
$BaseUrl = if ($env:NTR_CLI_BASE_URL) { $env:NTR_CLI_BASE_URL.TrimEnd("/") } else { "https://hub.os.ntr.dev" }

$ForceDownload = $false
$ForwardArgs = @($args)
if ($ForwardArgs.Length -gt 0 -and $ForwardArgs[0] -eq "--upgrade-wrapper") {
    $ForceDownload = $true
    if ($ForwardArgs.Length -gt 1) {
        $ForwardArgs = $ForwardArgs[1..($ForwardArgs.Length - 1)]
    } else {
        $ForwardArgs = @("version")
    }
}

if (-not $ForceDownload -and $env:NTR_USE_LOCAL_WRAPPER -ne "1") {
    $GlobalNtr = Get-Command ntr.exe -ErrorAction SilentlyContinue
    if ($GlobalNtr -and $GlobalNtr.Source -ne $LocalBin) {
        & $GlobalNtr.Source @ForwardArgs
        exit $LASTEXITCODE
    }
}

if ($ForceDownload -or -not (Test-Path $LocalBin)) {
    $Arch = switch ([System.Runtime.InteropServices.RuntimeInformation]::OSArchitecture.ToString().ToLowerInvariant()) {
        "x64"   { "amd64" }
        "arm64" { "arm64" }
        default { throw "Unsupported Windows architecture" }
    }
    $Key = "windows/$Arch"
    Write-Host "[ntr-wrapper] Fetching NTR CLI release manifest from $BaseUrl/cli/manifest.json..." -ForegroundColor DarkGray
    $Manifest = Invoke-RestMethod -Uri "$BaseUrl/cli/manifest.json" -UseBasicParsing
    $Artifact = $Manifest.artifacts.$Key
    if (-not $Artifact -or -not $Artifact.path) {
        throw "[ntr-wrapper] No CLI binary published for $Key in $BaseUrl/cli/manifest.json"
    }

    $BinDir = Split-Path -Parent $LocalBin
    New-Item -ItemType Directory -Force -Path $BinDir | Out-Null
    $TmpFile = Join-Path $BinDir "ntr.tmp.exe"
    Write-Host "[ntr-wrapper] Downloading $BaseUrl/cli/bin/$($Artifact.path)..." -ForegroundColor DarkGray
    Invoke-WebRequest -Uri "$BaseUrl/cli/bin/$($Artifact.path)" -OutFile $TmpFile -UseBasicParsing

    if ($Artifact.sha256) {
        $ActualSha = (Get-FileHash -Path $TmpFile -Algorithm SHA256).Hash.ToLowerInvariant()
        if ($ActualSha -ne $Artifact.sha256.ToLowerInvariant()) {
            Remove-Item -Force $TmpFile -ErrorAction SilentlyContinue
            throw "[ntr-wrapper] SHA-256 mismatch! expected=$($Artifact.sha256) actual=$ActualSha"
        }
    }
    Move-Item -Force $TmpFile $LocalBin
    Write-Host "[ntr-wrapper] Installed verified ntr.exe into .ntr-dev\bin\ntr.exe" -ForegroundColor DarkGray
}

& $LocalBin @ForwardArgs
exit $LASTEXITCODE
