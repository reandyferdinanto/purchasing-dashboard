param(
  [string]$Path = ".",
  [switch]$Strict
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path -LiteralPath $Path)) {
  Write-Host "Audit path not found: $Path" -ForegroundColor Red
  exit 2
}

$root = (Resolve-Path -LiteralPath $Path).Path.TrimEnd('\', '/')

$codeExt = @(".tsx", ".jsx", ".ts", ".js", ".mjs", ".cjs", ".vue", ".svelte", ".astro")
$styleExt = @(".css", ".scss", ".sass", ".less")
$extensions = $codeExt + $styleExt

$excludeDirs = @("node_modules", ".next", "dist", "build", "out", ".git", "coverage", ".turbo", "storybook-static", ".vercel", ".nuxt", ".output", ".cache")

$all = Get-ChildItem -LiteralPath $root -Recurse -File -ErrorAction SilentlyContinue
$files = $all | Where-Object {
  $ext = $_.Extension.ToLower()
  if ($extensions -notcontains $ext) { return $false }
  $full = $_.FullName
  foreach ($d in $excludeDirs) {
    if ($full -match "[\\/]$([regex]::Escape($d))[\\/]") { return $false }
  }
  return $true
}

$tokenPathAllow = '(?i)(^|[\\/])(globals?|tokens?|variables?|theme|colors?|palette|design-tokens)\.(css|scss|sass|less|ts|tsx|js|json)$|tailwind\.config\.|postcss\.config\.|components\.json$'

$rules = @(
  @{ Id = "raw-hex-color"; Severity = "ERROR"; Scope = "both"; Regex = '(?i)(?:^|[\s:,(\[{"''>])#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})\b'; SkipLine = 'href\s*=\s*"#|id\s*=\s*"#|url\(|#\{|#\[|color-scheme|@media|//|/\*'; AllowPath = $tokenPathAllow; Message = "Raw hex color - use a design token / CSS variable." },
  @{ Id = "rgb-hsl-literal"; Severity = "ERROR"; Scope = "code"; Regex = '(?i)\b(?:rgba?|hsla?)\s*\(\s*\d'; SkipLine = 'var\(|--|@media|//|/\*'; AllowPath = $tokenPathAllow; Message = "Literal rgb()/hsl() in a component - use a token." },
  @{ Id = "transition-all"; Severity = "ERROR"; Scope = "both"; Regex = 'transition-all|transition:\s*all\b'; Message = "transition-all animate layout - list properties explicitly." },
  @{ Id = "important"; Severity = "ERROR"; Scope = "both"; Regex = '!important'; Message = "Avoid !important - fix specificity or order." },
  @{ Id = "lorem-ipsum"; Severity = "ERROR"; Scope = "both"; Regex = '(?i)lorem ipsum'; Message = "Placeholder copy - write real product language." },
  @{ Id = "magic-zindex"; Severity = "ERROR"; Scope = "both"; Regex = 'z-\[[0-9]{3,}\]|z-index:\s*[0-9]{4,}'; Message = "Magic z-index - use z-index tokens." },
  @{ Id = "arbitrary-px"; Severity = "WARN"; Scope = "code"; Regex = '\[[0-9]+(?:\.[0-9]+)?px\]'; Message = "Arbitrary px in Tailwind - snap to the spacing/type scale." },
  @{ Id = "literal-white-black"; Severity = "WARN"; Scope = "code"; Regex = '\b(?:bg|text|border)-(?:white|black)\b'; Message = "Literal white/black - prefer semantic surface/foreground tokens." },
  @{ Id = "ai-gradient"; Severity = "WARN"; Scope = "code"; Regex = '\bfrom-(?:purple|violet|indigo|fuchsia|pink)-[0-9]{3}\b'; Message = "Purple/blue AI-gradient look - use one accent on a neutral surface." },
  @{ Id = "glass-everywhere"; Severity = "WARN"; Scope = "both"; Regex = 'backdrop-blur|backdrop-filter'; Message = "Glass effect - verify it is one deliberate surface, not the default." },
  @{ Id = "shadow-soup"; Severity = "WARN"; Scope = "code"; Regex = '\bshadow-(?:lg|xl|2xl)\b'; Message = "Heavy flat shadow - use the layered shadow token." },
  @{ Id = "no-outline"; Severity = "WARN"; Scope = "both"; Regex = 'outline:\s*none|outline-none'; SkipLine = 'focus-visible|focus:'; Message = "Outline removed - ensure a :focus-visible ring exists." },
  @{ Id = "viewport-height"; Severity = "WARN"; Scope = "both"; Regex = '\bh-screen\b|100vh'; Message = "100vh/h-screen - prefer min-h-dvh / 100dvh." },
  @{ Id = "filler-copy"; Severity = "WARN"; Scope = "both"; Regex = '(?i)(elevate your|unlock the power|seamlessly|game[- ]changing|cutting[- ]edge|next[- ]generation|revolutioniz|take it to the next level)'; Message = "Marketing filler copy - state the literal outcome." },
  @{ Id = "inline-color-style"; Severity = "WARN"; Scope = "code"; Regex = 'style=\{\{[^}]{0,80}?(?:color|background)'; SkipLine = 'var\(--'; Message = "Inline color style - use a token/class instead." },
  @{ Id = "rounded-soup"; Severity = "WARN"; Scope = "code"; Regex = '\brounded-(?:2xl|3xl)\b'; Message = "Large radius - confirm it comes from the radius scale and nests correctly." },
  @{ Id = "three-dot-ellipsis"; Severity = "WARN"; Scope = "both"; Regex = '>[^<>]{0,40}\.\.\.[^<>]{0,20}<|label="[^"]*\.\.\."'; Message = "Three dots - use the ellipsis character ... ." }
)

$results = New-Object System.Collections.ArrayList
$scanned = 0

foreach ($file in $files) {
  $scanned++
  $full = $file.FullName
  $rel = $full.Substring($root.Length).TrimStart('\', '/')
  $ext = $file.Extension.ToLower()
  $isStyle = $styleExt -contains $ext
  $isCode = $codeExt -contains $ext
  $lines = [System.IO.File]::ReadAllLines($full)

  for ($i = 0; $i -lt $lines.Length; $i++) {
    $line = $lines[$i]
    if ([string]::IsNullOrWhiteSpace($line)) { continue }
    if ($line.Length -gt 400) { $line08 = $line.Substring(0, 400) } else { $line08 = $line }

    foreach ($rule in $rules) {
      if ($rule.Scope -eq "code" -and -not $isCode) { continue }
      if ($rule.Scope -eq "style" -and -not $isStyle) { continue }
      if ($rule.AllowPath -and ($rel -match $rule.AllowPath)) { continue }
      if ($rule.SkipLine -and ($line08 -match $rule.SkipLine)) { continue }
      if ($line08 -match $rule.Regex) {
        [void]$results.Add([pscustomobject]@{
          Severity = $rule.Severity
          Id       = $rule.Id
          File     = $rel
          Line     = $i + 1
          Message  = $rule.Message
          Code     = $line08.Trim()
        })
      }
    }
  }
}

$errors = @($results | Where-Object { $_.Severity -eq "ERROR" })
$warns = @($results | Where-Object { $_.Severity -eq "WARN" })

Write-Host ""
Write-Host "UI Build Guardrails audit" -ForegroundColor Cyan
Write-Host ("Root: {0}  Files: {1}" -f $root, $scanned)
Write-Host ""

foreach ($group in ($results | Group-Object File | Sort-Object Name)) {
  Write-Host $group.Name -ForegroundColor White
  foreach ($r in ($group.Group | Sort-Object Line)) {
    $color = if ($r.Severity -eq "ERROR") { "Red" } else { "Yellow" }
    Write-Host ("  {0}  [{1}] {2}" -f $r.Line, $r.Severity, $r.Id) -ForegroundColor $color -NoNewline
    Write-Host ("  {0}" -f $r.Message)
    Write-Host ("      {0}" -f $r.Code) -ForegroundColor DarkGray
  }
  Write-Host ""
}

Write-Host ("Summary: {0} error(s), {1} warning(s)" -f $errors.Count, $warns.Count) -ForegroundColor $(if ($errors.Count -gt 0) { "Red" } else { "Green" })

if ($errors.Count -gt 0) { exit 1 }
if ($Strict -and $warns.Count -gt 0) { exit 1 }
exit 0
