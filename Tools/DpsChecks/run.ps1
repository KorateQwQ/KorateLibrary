param([string]$Tml = 'D:/Steam/steamapps/common/tModLoader', [switch]$LogicOnly)
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../..')).Path
Add-Type -LiteralPath (Join-Path $Tml 'Libraries/hjson/3.0.0/lib/netstandard1.3/Hjson.dll')
foreach ($file in Get-ChildItem -LiteralPath (Join-Path $repo 'Localization') -Filter '*DebugDps.hjson') {
    [void][Hjson.HjsonValue]::Parse([IO.File]::ReadAllText($file.FullName))
}
Write-Output 'PASS: all four DPS localization files parse with the installed HJSON library.'
$preview = Join-Path $repo '.vissandbox/debug-dps'
New-Item -ItemType Directory -Path $preview -Force | Out-Null
$project = [xml]'<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><TargetFramework>net8.0</TargetFramework><OutputType>Exe</OutputType><LangVersion>latest</LangVersion><DefineConstants>DEBUG</DefineConstants><EnableDefaultCompileItems>false</EnableDefaultCompileItems></PropertyGroup><ItemGroup/></Project>'
$entries = @(
    @('Reference', (Join-Path $Tml 'Libraries/FNA/1.0.0/FNA.dll')),
    @('Reference', (Join-Path $Tml 'Libraries/ReLogic/1.0.0/ReLogic.dll')),
    @('Compile', (Join-Path $repo 'Diagnostics/Dps/DamageLedger.cs')),
    @('Compile', (Join-Path $repo 'Diagnostics/Dps/BossTargets.cs')),
    @('Compile', (Join-Path $repo 'Diagnostics/Dps/DpsSystem.cs')),
    @('Compile', (Join-Path $repo 'Diagnostics/Dps/DpsDrawing.cs')),
    @('Compile', (Join-Path $PSScriptRoot 'Preview.cs.txt')),
    @('Compile', (Join-Path $PSScriptRoot 'Checks.cs.txt')),
    @('Compile', (Join-Path $PSScriptRoot 'Stubs.cs.txt')),
    @('None', (Join-Path $Tml 'Libraries/Native/Windows/*.dll'))
)
foreach ($entry in $entries) {
    $node = $project.CreateElement($entry[0]); $node.SetAttribute('Include', $entry[1])
    if ($entry[0] -eq 'None') {
        $node.SetAttribute('Link', '%(Filename)%(Extension)')
        $node.SetAttribute('CopyToOutputDirectory', 'PreserveNewest')
    }
    [void]$project.Project.SelectSingleNode('ItemGroup').AppendChild($node)
}
$project.Save((Join-Path $preview 'Preview.csproj'))
$mode = if ($LogicOnly) { '--logic' } else { '--preview' }
dotnet run --project (Join-Path $preview 'Preview.csproj') -- $repo (Join-Path $preview 'output') $mode
if ($LASTEXITCODE -ne 0) { throw 'DPS checks / FNA preview failed.' }
