# rimworld-workmanager

[![Version](https://img.shields.io/badge/Rimworld-1.1-green.svg)](http://rimworldgame.com/)
[![Version](https://img.shields.io/badge/Rimworld-1.2-green.svg)](http://rimworldgame.com/)
[![Version](https://img.shields.io/badge/Rimworld-1.3-green.svg)](http://rimworldgame.com/)
[![Version](https://img.shields.io/badge/Rimworld-1.4-green.svg)](http://rimworldgame.com/)
[![Version](https://img.shields.io/badge/Rimworld-1.5-green.svg)](http://rimworldgame.com/)
[![Version](https://img.shields.io/badge/Rimworld-1.6-green.svg)](http://rimworldgame.com/)
[![Version](https://img.shields.io/badge/Rimworld-1.7-green.svg)](http://rimworldgame.com/)
[![License: CC BY-NC-SA 4.0](https://img.shields.io/badge/License-CC%20BY--NC--SA%204.0-blue.svg)](http://creativecommons.org/licenses/by-nc-sa/4.0/)

Work priority management mod for RimWorld

## Description
This mod automates assigning work priorities to your pawns and, optionally, their daily work schedules.
For a full feature overview see [About/About.xml](About/About.xml).

**Dependencies:** requires [Harmony](https://steamcommunity.com/sharedfiles/filedetails/?id=2009463077) on all versions; RimWorld 1.6 and 1.7 also require a compatible version of [LordKuper.Common](https://steamcommunity.com/sharedfiles/filedetails/?id=3531352422). RimWorld 1.7 requires Harmony 3 for 1.7.

## Building for RimWorld 1.7

Install the .NET 10 SDK and RimWorld 1.7. Set `RIMWORLD_DIR` to the game installation root and `LORDKUPER_COMMON_DIR` to a checkout of LordKuper.Common containing its 1.7 assembly. Run `dotnet build Source/WorkManager.slnx -c Debug` or `dotnet build Source/WorkManager.slnx -c Release`; both configurations write to `1.7/Assemblies`, so build Release last when packaging. Run `dotnet test Source/WorkManager.slnx` for the tests. The shipped 1.1–1.6 directories are independent prebuilt releases.

The 1.7 build references RimWorld's `Assembly-CSharp`, `UnityStubs` and `Waylith` and Common externally; none are bundled. It compiles against `Lib.Harmony 3.0.0-rc.11` (MIT), with Harmony provided at runtime by the Harmony mod. Tests use NUnit 5.0.0, NUnit3TestAdapter 6.4.0 and Microsoft.NET.Test.Sdk 18.13.0 (MIT), plus FluentAssertions 7.2.2 (Apache-2.0; retained because later versions have different licensing). The test SDK supplies Microsoft.CodeCoverage 18.13.0. ReSharper command-line tools are subject to JetBrains' license terms. Common is a separate project; verify its distribution terms and use a 1.7-compatible runtime copy.

## License
All assets are [CC-BY-NC-SA](https://creativecommons.org/licenses/by-nc-sa/4.0/)

## Special Thanks
- Fluffy
