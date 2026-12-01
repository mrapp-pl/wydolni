<#
.SYNOPSIS
  Dodaje klucz API Anthropic do Vercel (projekt wydolni, środowisko Production) i ponownie wdraża produkcję.

.DESCRIPTION
  Klucz wklejasz w ukryte pole: nie pokazuje się na ekranie, nie trafia do historii PowerShella ani do repozytorium.
  Skrypt:
    1. sprawdza logowanie do Vercel (gdy go nie ma, otwiera logowanie w przeglądarce);
    2. pyta o klucz i sprawdza go w API Anthropic (lista modeli — bez kosztów);
    3. zapisuje go w Vercel jako Secret (ANTHROPIC_API_KEY, Production; istniejący klucz nadpisuje);
    4. wdraża produkcję ponownie, żeby serwer zobaczył klucz.

  Uruchomienie z katalogu głównego repozytorium:
    pwsh -File scripts/dodaj-klucz-ai.ps1

.PARAMETER SkipRedeploy
  Tylko zapis klucza, bez ponownego wdrożenia.
#>
param(
  [string]$Project = "wydolni",
  [string]$Scope = "mr-app1",
  [string]$ProductionHost = "wydolni.vercel.app",
  [switch]$SkipRedeploy
)

$ErrorActionPreference = "Stop"
$VercelPackage = "vercel@66.6.0"

# Norton przechwytuje HTTPS; Node (Vercel CLI) musi znać jego certyfikat, inaczej połączenie się nie uda.
$NortonCert = "C:\ProgramData\Norton\Antivirus\wscert.pem"
if ((Test-Path $NortonCert) -and -not $env:NODE_EXTRA_CA_CERTS) { $env:NODE_EXTRA_CA_CERTS = $NortonCert }

function Invoke-VercelCli {
  param([string[]]$CliArgs)
  # Out-Host: wynik CLI tylko na ekran, funkcja zwraca sam kod wyjścia.
  & npx --yes $VercelPackage @CliArgs | Out-Host
  return $LASTEXITCODE
}

function Write-Step([string]$Text) { Write-Host "`n== $Text" -ForegroundColor Cyan }

# 1. Logowanie do Vercel
Write-Step "Sprawdzam logowanie do Vercel"
if ((Invoke-VercelCli @("whoami", "--scope", $Scope)) -ne 0) {
  Write-Host "Nie jesteś zalogowany w Vercel CLI. Za chwilę otworzy się logowanie w przeglądarce."
  if ((Invoke-VercelCli @("login")) -ne 0) { throw "Logowanie do Vercel nie powiodło się." }
}

# 2. Klucz (ukryte pole)
Write-Step "Klucz API Anthropic"
$secure = Read-Host "Wklej klucz (zaczyna się od sk-ant-) i naciśnij Enter" -AsSecureString
$key = [System.Net.NetworkCredential]::new("", $secure).Password.Trim()
if (-not $key.StartsWith("sk-ant-")) { throw "To nie wygląda na klucz API Anthropic (powinien zaczynać się od sk-ant-). Nic nie zapisano." }

Write-Step "Sprawdzam klucz w API Anthropic"
try {
  $models = Invoke-RestMethod -Uri "https://api.anthropic.com/v1/models?limit=1" -Headers @{
    "x-api-key"         = $key
    "anthropic-version" = "2023-06-01"
  }
  Write-Host "Klucz działa (dostępny model: $($models.data[0].id))."
} catch {
  $status = $_.Exception.Response.StatusCode.value__
  if ($status -eq 401 -or $status -eq 403) { throw "Anthropic odrzucił klucz ($status). Nic nie zapisano." }
  throw "Nie udało się sprawdzić klucza (błąd: $($_.Exception.Message)). Nic nie zapisano."
}

# 3. Zapis w Vercel jako Secret
Write-Step "Zapisuję ANTHROPIC_API_KEY w Vercel ($Project, Production, Secret)"
$code = Invoke-VercelCli @(
  "env", "add", "ANTHROPIC_API_KEY",
  "--environment", "production",
  "--sensitive", "--force", "--yes",
  "--value", $key,
  "--project", $Project, "--scope", $Scope
)
Remove-Variable key, secure -ErrorAction SilentlyContinue
if ($code -ne 0) { throw "Vercel nie zapisał klucza (kod $code)." }
Write-Host "Zapisano."

# 4. Ponowne wdrożenie
if ($SkipRedeploy) {
  Write-Host "`nPominięto ponowne wdrożenie. Klucz zacznie działać po najbliższym wdrożeniu produkcji."
  exit 0
}
Write-Step "Wdrażam produkcję ponownie ($ProductionHost)"
if ((Invoke-VercelCli @("redeploy", $ProductionHost, "--scope", $Scope)) -ne 0) {
  Write-Host "Ponowne wdrożenie się nie udało. Klucz jest zapisany — wdrożenie uruchomi też Claude albo przycisk Redeploy w Vercel." -ForegroundColor Yellow
  exit 1
}

Write-Host "`nGotowe. Teraz wyloguj się i zaloguj ponownie na https://$ProductionHost, a potem napisz Claude'owi: „Klucz dodany”." -ForegroundColor Green
