[CmdletBinding()]
param(
    [string]$JavaHome
)

$ErrorActionPreference = 'Stop'

function Test-Java21([string]$Candidate) {
    if (-not $Candidate -or -not (Test-Path -LiteralPath (Join-Path $Candidate 'bin/java.exe'))) {
        return $false
    }
    $releaseFile = Join-Path $Candidate 'release'
    if (-not (Test-Path -LiteralPath $releaseFile)) { return $false }
    $versionLine = Get-Content -LiteralPath $releaseFile | Where-Object { $_ -match '^JAVA_VERSION=' }
    return $versionLine -match 'JAVA_VERSION="21(?:\.|\")'
}

if ($JavaHome) {
    if (-not (Test-Java21 $JavaHome)) {
        throw 'The -JavaHome directory must contain JDK 21.'
    }
} else {
    $candidates = @($env:JAVA_HOME)
    foreach ($root in @("$env:ProgramFiles/Java", "$env:ProgramFiles/Eclipse Adoptium", "$env:USERPROFILE/.jdks")) {
        if (Test-Path -LiteralPath $root) {
            $candidates += Get-ChildItem -LiteralPath $root -Directory | Select-Object -ExpandProperty FullName
        }
    }
    $JavaHome = $candidates | Where-Object { Test-Java21 $_ } | Select-Object -First 1
    if (-not $JavaHome) {
        throw 'Install JDK 21 or run .\start-api.ps1 -JavaHome "C:\path\to\jdk-21".'
    }
}

$previousJavaHome = $env:JAVA_HOME
$previousPath = $env:PATH
try {
    # Apply the JDK only to this launch; leave the system environment unchanged.
    $env:JAVA_HOME = $JavaHome
    $env:PATH = "$JavaHome\bin;$previousPath"
    Push-Location (Join-Path $PSScriptRoot 'foodiesapi')
    try {
        Write-Host "Starting the API with JDK 21 from $JavaHome"
        & (Join-Path $PSScriptRoot 'mvnw.cmd') spring-boot:run
        if ($LASTEXITCODE -ne 0) { throw "API startup failed (Maven exit code $LASTEXITCODE)." }
    } finally {
        Pop-Location
    }
} finally {
    $env:JAVA_HOME = $previousJavaHome
    $env:PATH = $previousPath
}
