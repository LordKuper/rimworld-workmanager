param(
    [Parameter(Mandatory = $true)]
    [ValidateSet('cleanupcode', 'inspectcode')]
    [string] $Command
)

$sdkVersion = (dotnet --version).Trim()
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$dotnetRoot = Split-Path -Parent (Get-Command dotnet -CommandType Application).Source
$toolsetPath = Join-Path $dotnetRoot "sdk\$sdkVersion\MSBuild.dll"
if (-not (Test-Path -LiteralPath $toolsetPath -PathType Leaf)) {
    Write-Error "SDK MSBuild not found: $toolsetPath"
    exit 1
}

if ($Command -eq 'inspectcode') {
    & jb inspectcode 'Source\WorkManager.slnx' '-o=.\TestResults\jb-inspect.sarif' --build "--toolset-path=$toolsetPath"
} else {
    & jb cleanupcode 'Source\WorkManager.slnx' "--toolset-path=$toolsetPath"
}
exit $LASTEXITCODE
