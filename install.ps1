# Vajra one-command installer for Windows
# Usage:
#   irm https://raw.githubusercontent.com/ramdularpandit516-sudo/vajra/main/install.ps1 | iex
# Downloads the standalone vajra.exe from the latest GitHub release into
# %LOCALAPPDATA%\Vajra, adds it to your user PATH and verifies it works.
# If the download fails, falls back to running vajra.js with Node.js.
$ErrorActionPreference = 'Stop'

$DefaultBase = 'https://github.com/ramdularpandit516-sudo/vajra/releases/latest/download'
$RawBase = if ($env:VAJRA_RAW_BASE) { $env:VAJRA_RAW_BASE.TrimEnd('/') } else { 'https://raw.githubusercontent.com/ramdularpandit516-sudo/vajra/main' }
$Base = if ($env:VAJRA_DOWNLOAD_BASE) { $env:VAJRA_DOWNLOAD_BASE.TrimEnd('/') } else { $DefaultBase }

$InstallDir = if ($env:VAJRA_INSTALL_DIR) { $env:VAJRA_INSTALL_DIR } else { Join-Path $env:LOCALAPPDATA 'Vajra' }
New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null

function Get-RemoteFile {
  param([string]$Url, [string]$Dest)
  $tmp = "$Dest.download"
  if (Test-Path $tmp) { Remove-Item -Force $tmp }
  try {
    if ($Url -match '^file://') {
      $local = ([uri]$Url).LocalPath
      Copy-Item -LiteralPath $local -Destination $tmp -Force
    }
    elseif ($Url -match '^[A-Za-z]:\\' -or $Url.StartsWith('/')) {
      Copy-Item -LiteralPath $Url -Destination $tmp -Force
    }
    elseif ($Url -match '^https?://') {
      try { [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12 } catch {}
      $old = $ProgressPreference
      $ProgressPreference = 'SilentlyContinue'
      try {
        Invoke-WebRequest -Uri $Url -OutFile $tmp -UseBasicParsing -TimeoutSec 300
      } finally {
        $ProgressPreference = $old
      }
    }
    else {
      Copy-Item -LiteralPath $Url -Destination $tmp -Force
    }
    if (-not (Test-Path $tmp) -or (Get-Item $tmp).Length -lt 1024) {
      throw "Downloaded file is missing or too small: $Url"
    }
    Move-Item -Force $tmp $Dest
    return $true
  }
  catch {
    if (Test-Path $tmp) { Remove-Item -Force $tmp -ErrorAction SilentlyContinue }
    Write-Host "  download failed: $Url ($($_.Exception.Message))" -ForegroundColor Yellow
    return $false
  }
}

function Add-ToUserPath {
  param([string]$Dir)
  if ($env:VAJRA_NO_PATH) {
    if (-not (($env:Path -split ';') | Where-Object { $_.TrimEnd('\').ToLower() -eq $Dir.TrimEnd('\').ToLower() })) {
      $env:Path = "$Dir;$env:Path"
    }
    return
  }
  $userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
  if (-not $userPath) { $userPath = '' }
  $parts = @($userPath -split ';' | Where-Object { $_ -and $_.Trim() })
  if (-not ($parts | Where-Object { $_.TrimEnd('\').ToLower() -eq $Dir.TrimEnd('\').ToLower() })) {
    $newPath = if ($userPath.Trim()) { $userPath.TrimEnd(';') + ';' + $Dir } else { $Dir }
    [Environment]::SetEnvironmentVariable('Path', $newPath, 'User')
    Write-Host "  added to user PATH: $Dir" -ForegroundColor DarkGray
  }
  if (-not (($env:Path -split ';') | Where-Object { $_.TrimEnd('\').ToLower() -eq $Dir.TrimEnd('\').ToLower() })) {
    $env:Path = "$Dir;$env:Path"
  }
}

function Test-Vajra {
  param([string]$Exe, [string[]]$Prefix = @())
  try {
    $out = & $Exe @Prefix version 2>&1 | Out-String
    if ($out -match 'Vajra\s+\d+\.\d+\.\d+') { return $out.Trim() }
  } catch {}
  return $null
}

Write-Host ''
Write-Host '  Vajra installer (Windows)' -ForegroundColor Cyan
Write-Host '  -------------------------' -ForegroundColor DarkGray

$exePath = Join-Path $InstallDir 'vajra.exe'
$ok = $false
$ver = $null

if (Test-Path $exePath) {
  Remove-Item -Force $exePath -ErrorAction SilentlyContinue
}
Write-Host "  downloading vajra.exe from $Base ..." -ForegroundColor DarkGray
if (Get-RemoteFile "$Base/vajra-windows-x64.exe" $exePath) {
  $ver = Test-Vajra $exePath
  if ($ver) {
    $ok = $true
    Write-Host "  installed: $exePath" -ForegroundColor Green
    Add-ToUserPath $InstallDir
  }
  else {
    Write-Host '  downloaded binary did not run; removing it and trying Node.js fallback...' -ForegroundColor Yellow
    Remove-Item -Force $exePath -ErrorAction SilentlyContinue
  }
}

if (-not $ok) {
  $node = Get-Command node -ErrorAction SilentlyContinue
  if (-not $node) {
    Write-Host ''
    Write-Host '  Could not install the standalone binary and Node.js is not installed.' -ForegroundColor Red
    Write-Host '  Install Node.js from https://nodejs.org and run this installer again,' -ForegroundColor Red
    Write-Host '  or download the binary manually from https://github.com/ramdularpandit516-sudo/vajra/releases' -ForegroundColor Red
    throw 'Vajra installation failed'
  }
  Write-Host '  falling back to Node.js runtime...' -ForegroundColor Yellow
  $jsPath = Join-Path $InstallDir 'vajra.js'
  $gotJs = (Get-RemoteFile "$Base/vajra.js" $jsPath) -or (Get-RemoteFile "$RawBase/vajra.js" $jsPath)
  if (-not $gotJs) { throw 'Could not download vajra.js' }
  $cmdPath = Join-Path $InstallDir 'vajra.cmd'
  $cmdBody = "@echo off`r`nnode `"%~dp0vajra.js`" %*`r`n"
  [IO.File]::WriteAllText($cmdPath, $cmdBody, [Text.Encoding]::ASCII)
  $ver = Test-Vajra $cmdPath
  if (-not $ver) { throw 'Node.js fallback did not run correctly' }
  $ok = $true
  Write-Host "  installed (Node.js fallback): $cmdPath" -ForegroundColor Green
  Add-ToUserPath $InstallDir
}

Write-Host ''
Write-Host "  $ver" -ForegroundColor Green
Write-Host '  Installed! Open a NEW terminal and run:' -ForegroundColor Cyan
Write-Host '    vajra run examples\hello.vj' -ForegroundColor White
Write-Host '    vajra repl' -ForegroundColor White
Write-Host '  Course: https://ramdularpandit516-sudo.github.io/vajra/course.html' -ForegroundColor DarkGray
Write-Host ''
