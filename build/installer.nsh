!macro customInit
  ${IfNot} ${AtLeastWin10}
    IfSilent +2
    MessageBox MB_OK|MB_ICONSTOP "Tecmilenio Designer requiere Windows 10 o 11 de 64 bits (x64 o ARM64)."
    SetErrorLevel 1
    Quit
  ${EndIf}
  ${IfNot} ${RunningX64}
  ${AndIfNot} ${IsNativeARM64}
    IfSilent +2
    MessageBox MB_OK|MB_ICONSTOP "Tecmilenio Designer requiere Windows de 64 bits (x64 o ARM64)."
    SetErrorLevel 1
    Quit
  ${EndIf}
!macroend
