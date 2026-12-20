param([string]$Tml='D:/Steam/steamapps/common/tModLoader', [string]$SceneRoot, [switch]$Benchmark)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot/../..").Path
$out = Join-Path $root '.vissandbox/radial-blur-checks/gpu'
New-Item -ItemType Directory -Force $out | Out-Null
Copy-Item -LiteralPath "$PSScriptRoot/Gpu.cs.txt" -Destination "$out/Program.cs" -Force
@"
<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><TargetFramework>net8.0</TargetFramework><OutputType>Exe</OutputType><ImplicitUsings>enable</ImplicitUsings></PropertyGroup><ItemGroup>
<Compile Include="$root/Drawing/RadialBlurPass.cs" />
<Reference Include="FNA" HintPath="$Tml/Libraries/FNA/1.0.0/FNA.dll"/>
<None Include="$Tml/Libraries/Native/Windows/*.dll" Link="%(Filename)%(Extension)" CopyToOutputDirectory="PreserveNewest"/>
</ItemGroup></Project>
"@ | Set-Content -Encoding utf8 "$out/Preview.csproj"
$options = @()
if ($Benchmark) { $options += '--bench' }
if ($SceneRoot) { $options += (Resolve-Path $SceneRoot).Path }
dotnet run --project "$out/Preview.csproj" -c Release -- "$root/Effects/Content" $out @options
if ($LASTEXITCODE) { throw 'FNA radial blur checks failed.' }
