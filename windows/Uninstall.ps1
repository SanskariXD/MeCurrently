$ErrorActionPreference = 'Stop'
$hostName = 'io.github.sanskarixd.mecurrently'
foreach ($browser in @('Google\Chrome','Microsoft\Edge')) {
    $key = "HKCU:\Software\$browser\NativeMessagingHosts\$hostName"
    if (Test-Path -LiteralPath $key) { Remove-Item -LiteralPath $key }
}
$folder = Join-Path $env:LOCALAPPDATA 'MeCurrently'
foreach ($name in @('MeCurrently.exe','MeCurrentlyDetector.exe','config.json','Chrome.json','Edge.json')) {
    $file = Join-Path $folder $name
    if (Test-Path -LiteralPath $file) { Remove-Item -LiteralPath $file }
}
Write-Host 'MeCurrently companion removed.'

