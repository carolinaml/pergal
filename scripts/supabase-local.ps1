param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('start', 'stop', 'status', 'db-reset', 'functions-serve', 'functions-deploy')]
  [string]$Action,

  [string]$EnvFile = 'supabase/functions/.env.local'
)

$ErrorActionPreference = 'Stop'

function Invoke-Supabase {
  param([string[]]$CliArgs)
  Write-Host ("Running: npx supabase " + ($CliArgs -join ' '))
  & npx supabase @CliArgs
}

switch ($Action) {
  'start' {
    Invoke-Supabase -CliArgs @('start')
    break
  }
  'stop' {
    Invoke-Supabase -CliArgs @('stop')
    break
  }
  'status' {
    Invoke-Supabase -CliArgs @('status')
    break
  }
  'db-reset' {
    Invoke-Supabase -CliArgs @('db', 'reset')
    break
  }
  'functions-serve' {
    if (-not (Test-Path $EnvFile)) {
      throw "Env file not found: $EnvFile. Copy supabase/functions/.env.example to .env.local first."
    }
    Invoke-Supabase -CliArgs @('functions', 'serve', '--env-file', $EnvFile)
    break
  }
  'functions-deploy' {
    Invoke-Supabase -CliArgs @('functions', 'deploy', 'resolve-photo-link')
    Invoke-Supabase -CliArgs @('functions', 'deploy', 'search-photos-by-tag')
    Invoke-Supabase -CliArgs @('functions', 'deploy', 'link-health-check')
    break
  }
}
