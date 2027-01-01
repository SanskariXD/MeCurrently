param(
    [Parameter(Mandatory=$true)][ValidatePattern('^[a-p]{32}$')][string]$ExtensionId,
    [Parameter(Mandatory=$true)][ValidatePattern('^\d{17,22}$')][string]$DiscordApplicationId,
    [ValidateSet('Chrome','Edge')][string]$Browser = 'Chrome'
)
$ErrorActionPreference = 'Stop'
$hostName = 'io.github.sanskarixd.mecurrently'
$folder = Join-Path $env:LOCALAPPDATA 'MeCurrently'
$source = Join-Path $PSScriptRoot 'MeCurrently.exe'
if (!(Test-Path -LiteralPath $source -PathType Leaf)) {
    throw 'MeCurrently.exe is missing. Download the Windows package or build the companion first.'
}
$detector = Join-Path $PSScriptRoot 'MeCurrentlyDetector.exe'
if (!(Test-Path -LiteralPath $detector -PathType Leaf)) {
    throw 'MeCurrentlyDetector.exe is missing. Extract the complete Windows package.'
}
New-Item -ItemType Directory -Force -Path $folder | Out-Null
$exe = Join-Path $folder 'MeCurrently.exe'
if ((Get-Item -LiteralPath $source).FullName -ne $exe) {
    Copy-Item -LiteralPath $detector -Destination $folder -Force
    Copy-Item -LiteralPath $source -Destination $exe -Force
}
$config = @{ applicationId = $DiscordApplicationId } | ConvertTo-Json
Set-Content -LiteralPath (Join-Path $folder 'config.json') -Value $config -Encoding ASCII
$base = if ($Browser -eq 'Chrome') { 'Google\Chrome' } else { 'Microsoft\Edge' }
$manifest = Join-Path $folder "$Browser.json"
@{
    name = $hostName
    description = 'MeCurrently Discord activity companion'
    path = $exe
    type = 'stdio'
    allowed_origins = @("chrome-extension://$ExtensionId/")
} | ConvertTo-Json | ForEach-Object {
    [IO.File]::WriteAllText($manifest, $_, [Text.UTF8Encoding]::new($false))
}
$key = "HKCU:\Software\$base\NativeMessagingHosts\$hostName"
New-Item -Path $key -Force | Out-Null
Set-Item -Path $key -Value $manifest
Write-Host "MeCurrently registered for $Browser. Reload the extension and open Discord Desktop."
