#!/bin/bash
# makes every package:  ./package.sh <Dark-Prism-Ultra folder>     needs python3 + Pillow, dotnet 10, makensis, zip
set -e; cd "$(dirname "$0")"; V=$(cat VERSION); python3 build.py "$1"; mkdir -p dist work
dotnet publish windows/PhotoEditor.csproj -c Release -o work/win --nologo -v q
cp THIRD-PARTY.txt work/win/LICENSES.txt; cp windows/app.ico work/win/
makensis -V2 -NOCD -DVER=$V "-DOUT=$PWD/dist/Flow-Photo-Editor_Setup_v$V.exe" -X"!cd work/win" "$PWD/windows/setup.nsi"
rm -rf "work/Flow-Photo-Editor"; mkdir -p work/Flow-Photo-Editor; cp work/win/PhotoEditor.exe work/win/LICENSES.txt work/Flow-Photo-Editor/; echo "This file makes Flow Photo Editor keep its settings in the Data folder beside it. Delete it and it uses your Windows profile instead." > work/Flow-Photo-Editor/portable.txt
rm -f dist/*Portable*; (cd work && zip -qr ../dist/Flow-Photo-Editor_Portable_v$V.zip Flow-Photo-Editor); cp out/Photo-Editor.html dist/Flow-Photo-Editor_v$V.html; ls -la dist
