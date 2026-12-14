param([switch]$SendVerification)

$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
    if (-not (Test-Path -LiteralPath '.env' -PathType Leaf)) {
        throw 'Create .env from .env.example before running the live check.'
    }

    $testEmail = Read-Host 'Firebase test email'
    $testPassword = Read-Host 'Firebase test password' -AsSecureString
    $passwordBuffer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($testPassword)
    try {
        $credentials = @{
            email = $testEmail.Trim()
            password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordBuffer)
        } | ConvertTo-Json -Compress
        $nodeArgs = @('--env-file=.env', 'scripts/check-live-auth.mjs')
        if ($SendVerification) { $nodeArgs += '--send-verification' }
        [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($credentials)) |
            node @nodeArgs
        $checkExitCode = $LASTEXITCODE
    } finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordBuffer)
        $testPassword.Dispose()
        Remove-Variable credentials -ErrorAction SilentlyContinue
    }
    exit $checkExitCode
} finally {
    Pop-Location
}
