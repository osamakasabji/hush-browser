Unicode true
ManifestDPIAware true
!include MUI2.nsh
!include FileFunc.nsh
!include LogicLib.nsh
Name "Hush"
OutFile "${OUT}"
InstallDir "$LOCALAPPDATA\Programs\Hush"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SetCompressorDictSize 32
VIProductVersion "${VER}.0"
VIAddVersionKey ProductName "Hush"
VIAddVersionKey FileDescription "Hush Setup"
VIAddVersionKey FileVersion "${VER}"
VIAddVersionKey LegalCopyright "MPL-2.0"
!define MUI_ICON "${ICO}"
!define MUI_UNICON "${ICO}"
!define MUI_FINISHPAGE_RUN "$INSTDIR\hush.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Open Hush"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE English
; Until 4.0 the program was in this folder, as wren.exe or hush.exe
!define OLD "$LOCALAPPDATA\Programs\Wren"
!define UN "Software\Microsoft\Windows\CurrentVersion\Uninstall\Hush"
!define CAP "Software\Clients\StartMenuInternet\Hush"
; Every file must be replaced. There is no "Ignore": a half-installed browser opens but breaks on some sites.
AllowSkipFiles off
Var tries
Var update ; 1 when Hush updates itself: say nothing, never close the browser, give up quietly
!define NEW "$LOCALAPPDATA\Programs\Hush.new"
Function CloseIt ; $2 is the program
  IfFileExists "$2" 0 done
  ${If} $update == 1
    StrCpy $tries 0
wait: ; up to two minutes for Hush to finish closing
    ClearErrors
    FileOpen $0 "$2" a
    IfErrors 0 free
    IntOp $tries $tries + 1
    Sleep 500
    IntCmp $tries 240 0 wait
    Quit
  ${EndIf}
  ClearErrors
  FileOpen $0 "$2" a
  IfErrors 0 free
  MessageBox MB_OKCANCEL|MB_ICONINFORMATION "The browser is open. Setup will close it and then install the new version." /SD IDOK IDOK shut
  Abort
shut:
  ; ask it to close first, so it saves the open tabs
  nsExec::Exec 'taskkill /IM hush.exe'
  Pop $0
  nsExec::Exec 'taskkill /IM wren.exe'
  Pop $0
  Sleep 2500
  nsExec::Exec 'taskkill /F /T /IM hush.exe'
  Pop $0
  nsExec::Exec 'taskkill /F /T /IM wren.exe'
  Pop $0
  Sleep 700
  Goto done
free:
  FileClose $0
done:
FunctionEnd
Function .onInit
  StrCpy $update 0
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/UPDATE" $R1
  ${IfNot} ${Errors}
    StrCpy $update 1
  ${EndIf}
  StrCpy $2 "$INSTDIR\hush.exe"
  Call CloseIt
  StrCpy $2 "${OLD}\hush.exe"
  Call CloseIt
  StrCpy $2 "${OLD}\wren.exe"
  Call CloseIt
FunctionEnd
Section
  ; Unpack everything beside the old program first, and swap the folders at the end. If this is cut short, the old version still works. Bookmarks, passwords and settings live elsewhere.
  RMDir /r "${NEW}"
  SetOutPath "${NEW}"
  File /r "${SRC}\*.*"
  SetOutPath "$TEMP"
  StrCpy $tries 0
  ${If} ${FileExists} "$INSTDIR\hush.exe"
move:
    ClearErrors
    GetTempFileName $1 "$LOCALAPPDATA\Programs"
    Delete "$1"
    ClearErrors
    Rename "$INSTDIR" "$1"
    ${If} ${Errors}
      IntOp $tries $tries + 1
      ${If} $update == 1
        ${If} $tries < 60
          Sleep 1000
          Goto move
        ${EndIf}
        RMDir /r "${NEW}"
        Quit
      ${EndIf}
      ${If} $tries < 8
        nsExec::Exec 'taskkill /F /T /IM hush.exe'
        Pop $0
        nsExec::Exec 'taskkill /F /T /IM wren.exe'
        Pop $0
        Sleep 1000
        Goto move
      ${EndIf}
      StrCpy $tries 0
      MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "Windows is still using the old version of Hush. Close any Hush windows and folders, then choose Retry. If that does not help, restart the computer and run Setup again. Nothing has been changed." /SD IDCANCEL IDRETRY move
      Abort "Not installed. The old version is unchanged."
    ${EndIf}
    Rename "${NEW}" "$INSTDIR"
    ${If} ${Errors} ; put the old one back
      Rename "$1" "$INSTDIR"
      MessageBox MB_OK|MB_ICONEXCLAMATION "Windows did not let Setup finish. The old version is unchanged. Restart the computer and run Setup again." /SD IDOK
      Abort "Not installed. The old version is unchanged."
    ${EndIf}
    ; only ever delete a folder that is known to hold the old program
    ${If} ${FileExists} "$1\hush.exe"
      RMDir /r /REBOOTOK "$1"
    ${EndIf}
    SetRebootFlag false
  ${Else}
    RMDir "$INSTDIR"
    ClearErrors
    Rename "${NEW}" "$INSTDIR"
    ${If} ${Errors} ; the folder exists with something else in it
      CreateDirectory "$INSTDIR"
      CopyFiles /SILENT "${NEW}\*.*" "$INSTDIR"
      RMDir /r "${NEW}"
    ${EndIf}
  ${EndIf}
  SetOutPath "$INSTDIR"
  ; scripts the engine kept from the version before
  FindFirst $0 $1 "$LOCALAPPDATA\Hush\Hush\Profiles\*.*"
  ${DoWhile} $1 != ""
    ${If} $1 != "."
    ${AndIf} $1 != ".."
      RMDir /r "$LOCALAPPDATA\Hush\Hush\Profiles\$1\startupCache"
    ${EndIf}
    FindNext $0 $1
  ${Loop}
  FindClose $0
  WriteUninstaller "$INSTDIR\Uninstall Hush.exe"
  CreateShortcut "$SMPROGRAMS\Hush.lnk" "$INSTDIR\hush.exe"
  ${If} $update == 0 ; an update does not bring back a shortcut you deleted
    CreateShortcut "$DESKTOP\Hush.lnk" "$INSTDIR\hush.exe"
  ${EndIf}
  WriteRegStr HKCU "${UN}" "DisplayName" "Hush"
  WriteRegStr HKCU "${UN}" "DisplayVersion" "${VER}"
  WriteRegStr HKCU "${UN}" "Publisher" "Hush"
  WriteRegStr HKCU "${UN}" "DisplayIcon" "$INSTDIR\hush.exe"
  WriteRegStr HKCU "${UN}" "UninstallString" '"$INSTDIR\Uninstall Hush.exe"'
  WriteRegDWORD HKCU "${UN}" "NoModify" 1
  WriteRegDWORD HKCU "${UN}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntFmt $0 "0x%08X" $0
  WriteRegDWORD HKCU "${UN}" "EstimatedSize" "$0"
  ; lets Windows offer Hush in Settings > Default apps
  WriteRegStr HKCU "Software\Classes\WrenHTML" "" "Hush Document"
  WriteRegStr HKCU "Software\Classes\WrenHTML\DefaultIcon" "" "$INSTDIR\hush.exe,0"
  WriteRegStr HKCU "Software\Classes\WrenHTML\shell\open\command" "" '"$INSTDIR\hush.exe" -osint -url "%1"'
  WriteRegStr HKCU "Software\Classes\WrenURL" "" "Hush URL"
  WriteRegStr HKCU "Software\Classes\WrenURL" "URL Protocol" ""
  WriteRegStr HKCU "Software\Classes\WrenURL\DefaultIcon" "" "$INSTDIR\hush.exe,0"
  WriteRegStr HKCU "Software\Classes\WrenURL\shell\open\command" "" '"$INSTDIR\hush.exe" -osint -url "%1"'
  WriteRegStr HKCU "${CAP}" "" "Hush"
  WriteRegStr HKCU "${CAP}\DefaultIcon" "" "$INSTDIR\hush.exe,0"
  WriteRegStr HKCU "${CAP}\shell\open\command" "" '"$INSTDIR\hush.exe"'
  WriteRegStr HKCU "${CAP}\Capabilities" "ApplicationName" "Hush"
  WriteRegStr HKCU "${CAP}\Capabilities" "ApplicationDescription" "A small, private web browser"
  WriteRegStr HKCU "${CAP}\Capabilities" "ApplicationIcon" "$INSTDIR\hush.exe,0"
  WriteRegStr HKCU "${CAP}\Capabilities\URLAssociations" "http" "WrenURL"
  WriteRegStr HKCU "${CAP}\Capabilities\URLAssociations" "https" "WrenURL"
  WriteRegStr HKCU "${CAP}\Capabilities\FileAssociations" ".htm" "WrenHTML"
  WriteRegStr HKCU "${CAP}\Capabilities\FileAssociations" ".html" "WrenHTML"
  WriteRegStr HKCU "${CAP}\Capabilities\FileAssociations" ".pdf" "WrenHTML"
  WriteRegStr HKCU "Software\RegisteredApplications" "Hush" "${CAP}\Capabilities"
  ; The new program is complete, so the old one can go. Bookmarks and passwords are not in this folder: Hush moves them itself when it first starts.
  ${If} ${FileExists} "${OLD}\wren.exe"
  ${OrIf} ${FileExists} "${OLD}\hush.exe"
    RMDir /r /REBOOTOK "${OLD}"
    SetRebootFlag false
  ${EndIf}
  Delete "$SMPROGRAMS\Wren.lnk"
  Delete "$DESKTOP\Wren.lnk"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\Wren"
  DeleteRegKey HKCU "Software\Clients\StartMenuInternet\Wren"
  DeleteRegValue HKCU "Software\RegisteredApplications" "Wren"
  StrCpy $0 "$APPDATA\Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar"
  ${If} ${FileExists} "$0\Wren.lnk"
    CreateShortcut "$0\Wren.lnk" "$INSTDIR\hush.exe"
  ${EndIf}
  ${If} ${FileExists} "$0\Hush.lnk"
    CreateShortcut "$0\Hush.lnk" "$INSTDIR\hush.exe"
  ${EndIf}
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, i 0, i 0)'
  ClearErrors
  ${GetOptions} $R0 "/AGAIN" $R1
  ${IfNot} ${Errors}
    Exec '"$INSTDIR\hush.exe"'
  ${EndIf}
SectionEnd
Section Uninstall
  nsExec::Exec 'taskkill /IM hush.exe'
  Pop $0
  Sleep 1500
  Delete "$SMPROGRAMS\Hush.lnk"
  Delete "$DESKTOP\Hush.lnk"
  DeleteRegKey HKCU "${UN}"
  DeleteRegKey HKCU "${CAP}"
  DeleteRegKey HKCU "Software\Classes\WrenHTML"
  DeleteRegKey HKCU "Software\Classes\WrenURL"
  DeleteRegValue HKCU "Software\RegisteredApplications" "Hush"
  !include "${UNLIST}"
  Delete "$INSTDIR\Uninstall Hush.exe"
  RMDir "$INSTDIR"
SectionEnd
