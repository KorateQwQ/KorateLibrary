param([string]$Tml = 'D:/Steam/steamapps/common/tModLoader', [switch]$LogicOnly, [switch]$Frames)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath "$PSScriptRoot/../..").Path
$work = Join-Path $root '.vissandbox/rune-plaque-pixel/fna'
New-Item -ItemType Directory -Path $work -Force | Out-Null
$project = [xml]'<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><TargetFramework>net8.0</TargetFramework><OutputType>Exe</OutputType><ImplicitUsings>enable</ImplicitUsings><EnableDefaultCompileItems>false</EnableDefaultCompileItems></PropertyGroup><ItemGroup/></Project>'
$items = $project.SelectSingleNode('/Project/ItemGroup')
function Add-Entry($kind, $path) {
    $entry = $project.CreateElement($kind)
    $entry.SetAttribute('Include', $path)
    [void]$items.AppendChild($entry)
    return $entry
}
$null = Add-Entry 'Compile' "$PSScriptRoot/Preview.cs.txt"
$null = Add-Entry 'Compile' "$root/RoguelikeSystem/RunePlaques/*.cs"
$null = Add-Entry 'Compile' "$root/Utils/Chests/*.cs"
$null = Add-Entry 'Reference' "$Tml/tModLoader.dll"
$refs = Add-Entry 'Reference' "$Tml/Libraries/**/*.dll"
$refs.SetAttribute('Exclude', "$Tml/Libraries/Native/**;$Tml/Libraries/**/runtime*/**;$Tml/Libraries/**/*.resources.dll;$Tml/Libraries/tModCodeAssist/**")
$native = Add-Entry 'None' "$Tml/Libraries/Native/Windows/*.dll"
$native.SetAttribute('Link', '%(Filename)%(Extension)')
$native.SetAttribute('CopyToOutputDirectory', 'PreserveNewest')
$project.Save("$work/Preview.csproj")
$mode = if ($LogicOnly) { 'logic' } elseif ($Frames) { 'frames' } else { 'preview' }
dotnet run --project "$work/Preview.csproj" -c Release -- $root $work $mode
if ($LASTEXITCODE) { throw '符文铭牌回归失败。' }
