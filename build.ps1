param(
    [switch]$CleanTarget
)

$ErrorActionPreference = 'Stop'

$rootPath = $PSScriptRoot
$backendPath = Join-Path $rootPath 'backend'
$buildPath = Join-Path $rootPath 'build'
$binPath = Join-Path $rootPath 'bin'
$cargoTomlPath = Join-Path $backendPath 'Cargo.toml'

Push-Location $rootPath
try {
    pnpm build
    if ($LASTEXITCODE -ne 0) {
        throw "Build failed with exit code $LASTEXITCODE"
    }

    # Parse name and version from [package] in backend/Cargo.toml
    $inPackage = $false
    $appName = $null
    $version = $null
    foreach ($line in Get-Content $cargoTomlPath) {
        if ($line -match '^\s*\[(.+)\]\s*$') {
            $inPackage = ($Matches[1] -eq 'package')
            continue
        }
        if (-not $inPackage) { continue }
        if (-not $appName -and $line -match '^\s*name\s*=\s*"([^"]+)"') {
            $appName = $Matches[1]
        }
        elseif (-not $version -and $line -match '^\s*version\s*=\s*"([^"]+)"') {
            $version = $Matches[1]
        }
    }

    if (-not $appName) { throw 'Package name not found in [package] of backend/Cargo.toml' }
    if (-not $version) { throw 'Package version not found in [package] of backend/Cargo.toml' }

    $releasePath = Join-Path $backendPath 'target/release'
    $compiledBinary = Join-Path $releasePath "$appName.exe"
    $installer = Join-Path $releasePath "bundle/nsis/${appName}_${version}_x64-setup.exe"
    $portableBinary = Join-Path $binPath "${appName}_$version.exe"

    if (-not (Test-Path $compiledBinary)) {
        throw "Compiled binary not found: $compiledBinary"
    }

    New-Item -ItemType Directory -Force -Path $binPath | Out-Null
    Copy-Item -Force -Path $compiledBinary -Destination $portableBinary

    if (Test-Path $installer) {
        Copy-Item -Force -Path $installer -Destination $binPath
    }
    else {
        Write-Warning "Installer not found: $installer"
    }

    Write-Host "Build complete. Output in ${binPath}:"
    Get-ChildItem $binPath
}
finally {
    if (Test-Path $buildPath) {
        Remove-Item -Recurse -Force $buildPath
    }
    if ($CleanTarget) {
        $releaseTarget = Join-Path $backendPath 'target/release'
        if (Test-Path $releaseTarget) {
            Remove-Item -Recurse -Force $releaseTarget
        }
    }
    Pop-Location
}
