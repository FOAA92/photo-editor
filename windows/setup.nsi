; Flow Photo Editor installer. For this user only, so Windows never asks for an administrator.
Unicode true
!include "MUI2.nsh"
Name "Flow Photo Editor"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\Photo Editor"
RequestExecutionLevel user
SetCompressor zlib
VIProductVersion "${VER}.0"
VIAddVersionKey "ProductName" "Flow Photo Editor"
VIAddVersionKey "FileDescription" "Flow Photo Editor setup"
VIAddVersionKey "FileVersion" "${VER}"
VIAddVersionKey "LegalCopyright" "Remy Hamel"
!define MUI_ICON "app.ico"
!define MUI_UNICON "app.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\PhotoEditor.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Open Flow Photo Editor"
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"
!define UN "Software\Microsoft\Windows\CurrentVersion\Uninstall\PhotoEditor"
!macro TYPE E
  WriteRegStr HKCU "Software\Classes\Applications\PhotoEditor.exe\SupportedTypes" "${E}" ""
  WriteRegNone HKCU "Software\Classes\${E}\OpenWithProgids" "PhotoEditor.Picture"
!macroend
!macro UNTYPE E
  DeleteRegValue HKCU "Software\Classes\${E}\OpenWithProgids" "PhotoEditor.Picture"
!macroend
Section "Flow Photo Editor" A
  SectionIn RO
  nsExec::Exec 'taskkill /IM PhotoEditor.exe /F'
  Sleep 600
  SetOutPath "$INSTDIR"
  File "PhotoEditor.exe"
  File "LICENSES.txt"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  Delete "$SMPROGRAMS\Photo Editor.lnk"
  CreateShortCut "$SMPROGRAMS\Flow Photo Editor.lnk" "$INSTDIR\PhotoEditor.exe"
  WriteRegStr HKCU "Software\Classes\PhotoEditor.Picture" "" "Picture"
  WriteRegStr HKCU "Software\Classes\PhotoEditor.Picture\shell\open" "FriendlyAppName" "Flow Photo Editor"
  WriteRegStr HKCU "Software\Classes\PhotoEditor.Picture\shell\open\command" "" '"$INSTDIR\PhotoEditor.exe" "%1"'
  WriteRegStr HKCU "Software\Classes\Applications\PhotoEditor.exe" "FriendlyAppName" "Flow Photo Editor"
  WriteRegStr HKCU "Software\Classes\Applications\PhotoEditor.exe\shell\open\command" "" '"$INSTDIR\PhotoEditor.exe" "%1"'
  !insertmacro TYPE ".png"
  !insertmacro TYPE ".jpg"
  !insertmacro TYPE ".jpeg"
  !insertmacro TYPE ".webp"
  !insertmacro TYPE ".gif"
  !insertmacro TYPE ".bmp"
  !insertmacro TYPE ".avif"
  WriteRegStr HKCU "Software\Classes\.photoedit" "" "PhotoEditor.Project"
  WriteRegStr HKCU "Software\Classes\PhotoEditor.Project" "" "Flow Photo Editor project"
  WriteRegStr HKCU "Software\Classes\PhotoEditor.Project\DefaultIcon" "" "$INSTDIR\PhotoEditor.exe,0"
  WriteRegStr HKCU "Software\Classes\PhotoEditor.Project\shell\open\command" "" '"$INSTDIR\PhotoEditor.exe" "%1"'
  WriteRegStr HKCU "${UN}" "DisplayName" "Flow Photo Editor"
  WriteRegStr HKCU "${UN}" "DisplayVersion" "${VER}"
  WriteRegStr HKCU "${UN}" "DisplayIcon" "$INSTDIR\PhotoEditor.exe"
  WriteRegStr HKCU "${UN}" "Publisher" "Remy Hamel"
  WriteRegStr HKCU "${UN}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${UN}" "NoModify" 1
  WriteRegDWORD HKCU "${UN}" "NoRepair" 1
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
SectionEnd
Section "Icon on the desktop" B
  Delete "$DESKTOP\Photo Editor.lnk"
  CreateShortCut "$DESKTOP\Flow Photo Editor.lnk" "$INSTDIR\PhotoEditor.exe"
SectionEnd
Section "Uninstall"
  nsExec::Exec 'taskkill /IM PhotoEditor.exe /F'
  Sleep 600
  Delete "$INSTDIR\PhotoEditor.exe"
  Delete "$INSTDIR\LICENSES.txt"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\Photo Editor.lnk"
  Delete "$SMPROGRAMS\Flow Photo Editor.lnk"
  Delete "$DESKTOP\Photo Editor.lnk"
  Delete "$DESKTOP\Flow Photo Editor.lnk"
  !insertmacro UNTYPE ".png"
  !insertmacro UNTYPE ".jpg"
  !insertmacro UNTYPE ".jpeg"
  !insertmacro UNTYPE ".webp"
  !insertmacro UNTYPE ".gif"
  !insertmacro UNTYPE ".bmp"
  !insertmacro UNTYPE ".avif"
  DeleteRegKey HKCU "Software\Classes\PhotoEditor.Picture"
  DeleteRegKey HKCU "Software\Classes\PhotoEditor.Project"
  DeleteRegKey HKCU "Software\Classes\.photoedit"
  DeleteRegKey HKCU "Software\Classes\Applications\PhotoEditor.exe"
  DeleteRegKey HKCU "${UN}"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "PhotoEditor"
  MessageBox MB_YESNO "Also delete your recent pictures and settings from this computer?" /SD IDNO IDNO keep
  RMDir /r "$LOCALAPPDATA\PhotoEditor"
  keep:
SectionEnd
