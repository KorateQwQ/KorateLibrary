param([string]$Tml='D:/Steam/steamapps/common/tModLoader')
$ErrorActionPreference='Stop'
$root=(Resolve-Path "$PSScriptRoot/../..").Path
$out=Join-Path $root '.vissandbox/ribbon-uv'
New-Item -ItemType Directory -Force $out | Out-Null
# Use the actual private vertex declaration and section builder from DrawHelper.
$assets=Get-Content -Raw -Encoding utf8 "$root/Drawing/DrawHelper.Assets.cs"
$start=$assets.IndexOf('    private struct CustomVertexInfo')
$end=$assets.IndexOf('    #endregion',$start)
$probe=Get-Content -Raw -Encoding utf8 "$PSScriptRoot/Probe.cs.txt"
$probe.Replace('// INSERT_VERTEX', $assets.Substring($start,$end-$start)) | Set-Content -Encoding utf8 "$out/Program.cs"
$project=@"
<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><TargetFramework>net8.0</TargetFramework><OutputType>Exe</OutputType><ImplicitUsings>enable</ImplicitUsings></PropertyGroup><ItemGroup>
<Reference Include="FNA" HintPath="$Tml/Libraries/FNA/1.0.0/FNA.dll"/><None Include="$Tml/Libraries/Native/Windows/*.dll" Link="%(Filename)%(Extension)" CopyToOutputDirectory="PreserveNewest"/>
</ItemGroup></Project>
"@
$project | Set-Content -Encoding utf8 "$out/Probe.csproj"
dotnet run --project "$out/Probe.csproj" -- $root $out
if($LASTEXITCODE){throw 'Ribbon UV regression failed.'}
