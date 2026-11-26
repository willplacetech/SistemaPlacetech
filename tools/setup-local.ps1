$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $PSScriptRoot
$pocketbaseDirectory = Join-Path $projectRoot 'apps\pocketbase'
$apiDirectory = Join-Path $projectRoot 'apps\api'
$versionFile = Join-Path $pocketbaseDirectory '.pocketbase-version'
$version = (Get-Content -Raw $versionFile).Trim()
$executable = Join-Path $pocketbaseDirectory 'pocketbase.exe'
$dataDirectory = Join-Path $pocketbaseDirectory 'pb_data'
$dataFile = Join-Path $dataDirectory 'data.db'
$envPath = Join-Path $apiDirectory '.env'
$examplePath = Join-Path $apiDirectory '.env.example'

$nodeMajor = [int]((node --version).TrimStart('v').Split('.')[0])
if ($nodeMajor -lt 22) {
    throw "Node.js 22 or newer is required; found $nodeMajor."
}

if (-not (Test-Path $executable)) {
    $archive = Join-Path $env:TEMP "pocketbase-$version-$([guid]::NewGuid().ToString('N')).zip"
    $extractDirectory = Join-Path $env:TEMP "pocketbase-$([guid]::NewGuid().ToString('N'))"
    $downloadUrl = "https://github.com/pocketbase/pocketbase/releases/download/v$version/pocketbase_${version}_windows_amd64.zip"

    try {
        Invoke-WebRequest -Uri $downloadUrl -OutFile $archive
        Expand-Archive -LiteralPath $archive -DestinationPath $extractDirectory
        $downloadedExecutable = Join-Path $extractDirectory 'pocketbase.exe'
        if (-not (Test-Path $downloadedExecutable)) {
            throw "PocketBase executable was not found in release archive v$version."
        }
        Move-Item -LiteralPath $downloadedExecutable -Destination $executable
    }
    finally {
        Remove-Item -LiteralPath $archive -Force -ErrorAction SilentlyContinue
        Remove-Item -LiteralPath $extractDirectory -Recurse -Force -ErrorAction SilentlyContinue
    }
}

if (-not (Test-Path $envPath)) {
    Copy-Item -LiteralPath $examplePath -Destination $envPath
}

$envContent = [System.IO.File]::ReadAllText($envPath)
function Get-EnvValue([string]$name) {
    $match = [regex]::Match($envContent, "(?m)^$([regex]::Escape($name))=([^\r\n]*)")
    if ($match.Success) { return $match.Groups[1].Value }
    return $null
}

function Set-EnvValue([string]$name, [string]$value) {
    $line = "$name=$value"
    $pattern = "(?m)^$([regex]::Escape($name))=[^\r\n]*"
    if ([regex]::IsMatch($envContent, $pattern)) {
        $script:envContent = [regex]::Replace($envContent, $pattern, $line)
    }
    else {
        $script:envContent = $envContent.TrimEnd() + "`r`n$line`r`n"
    }
}

if (-not (Get-EnvValue 'PB_ENCRYPTION_KEY')) {
    if (Test-Path $dataFile) {
        throw 'An existing PocketBase database was found without PB_ENCRYPTION_KEY. Set its original key in apps\api\.env; the database was left untouched.'
    }

    $bytes = New-Object byte[] 16
    $generator = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $generator.GetBytes($bytes)
    $generator.Dispose()
    Set-EnvValue 'PB_ENCRYPTION_KEY' ([BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant())
}

$superuserEmail = Get-EnvValue 'PB_SUPERUSER_EMAIL'
$superuserPassword = Get-EnvValue 'PB_SUPERUSER_PASSWORD'
if ([string]::IsNullOrWhiteSpace($superuserEmail) -and [string]::IsNullOrWhiteSpace($superuserPassword)) {
    if (Test-Path $dataFile) {
        throw 'An existing PocketBase database was found without local superuser credentials. Set PB_SUPERUSER_EMAIL and PB_SUPERUSER_PASSWORD in apps\api\.env; the existing database was left untouched.'
    }

    $bytes = New-Object byte[] 24
    $generator = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $generator.GetBytes($bytes)
    $generator.Dispose()
    Set-EnvValue 'PB_SUPERUSER_EMAIL' 'local-superuser@example.com'
    Set-EnvValue 'PB_SUPERUSER_PASSWORD' ([BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant())
}
elseif ([string]::IsNullOrWhiteSpace($superuserEmail) -or [string]::IsNullOrWhiteSpace($superuserPassword)) {
    throw 'Set both PB_SUPERUSER_EMAIL and PB_SUPERUSER_PASSWORD in apps\api\.env.'
}

[System.IO.File]::WriteAllText($envPath, $envContent, (New-Object System.Text.UTF8Encoding($false)))

Push-Location $projectRoot
try {
    npm install
    if ($LASTEXITCODE -ne 0) { throw 'npm install failed.' }
}
finally {
    Pop-Location
}

Write-Output "Local setup is ready (PocketBase v$version). Start the services with: npm run dev"
