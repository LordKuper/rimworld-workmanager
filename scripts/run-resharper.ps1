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
    $reportPath = '.\TestResults\jb-inspect.sarif'
    $resultsDirectory = Join-Path $PWD.Path 'TestResults'
    $inspectionOutput = Join-Path $resultsDirectory 'jb-build'
    $inspectionCache = Join-Path $resultsDirectory ('jb-cache-' + [Guid]::NewGuid().ToString('N'))
    if (Test-Path -LiteralPath $reportPath) {
        Remove-Item -LiteralPath $reportPath -ErrorAction Stop
    }
    try {
        & jb inspectcode 'Source\WorkManager.slnx' "-o=$reportPath" --build "--toolset-path=$toolsetPath" "--properties:OutDir=$inspectionOutput" "--caches-home=$inspectionCache" '--disable-settings-layers=SolutionPersonal'
        $inspectionResult = $LASTEXITCODE
    } finally {
        if (Test-Path -LiteralPath $inspectionCache -PathType Container) {
            $resolvedCache = (Resolve-Path -LiteralPath $inspectionCache).ProviderPath
            $resolvedResults = (Resolve-Path -LiteralPath $resultsDirectory).ProviderPath
            if ($resolvedCache -eq $inspectionCache -and (Split-Path -Parent $resolvedCache) -eq $resolvedResults) {
                Remove-Item -LiteralPath $resolvedCache -Recurse -Force
            }
        }
    }
    if ($inspectionResult -ne 0) { exit $inspectionResult }

    $report = Get-Content -LiteralPath $reportPath -Raw -Encoding UTF8 -ErrorAction Stop |
        ConvertFrom-Json -ErrorAction Stop
    if (-not $report.runs) {
        Write-Error "No ReSharper inspection runs found in $reportPath."
        exit 1
    }
    $issues = @($report.runs | ForEach-Object { $_.results } | Where-Object {
        $_ -and (-not $_.level -or $_.level -in 'warning', 'error')
    })
    if ($issues.Count -gt 0) {
        $first = $issues[0]
        Write-Error "Found $($issues.Count) ReSharper warning/error results in $reportPath. First: $($first.ruleId) $($first.message.text)"
        exit 1
    }
} else {
    & jb cleanupcode 'Source\WorkManager.slnx' "--toolset-path=$toolsetPath"
}
exit $LASTEXITCODE
