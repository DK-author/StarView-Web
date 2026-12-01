' StarView Studio: остановка сервера, запущенного через «StarView Start.vbs».
Option Explicit

Dim shell, fso, root, script, extra, command
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

root = fso.GetParentFolderName(WScript.ScriptFullName)
script = fso.BuildPath(root, "tools\StarView.ps1")

If Not fso.FileExists(script) Then
  MsgBox "Не найден скрипт остановки:" & vbCrLf & script & vbCrLf & vbCrLf & _
    "Запускайте этот файл из папки проекта (или ярлык на него, а не копию).", _
    48, "StarView Studio"
  WScript.Quit 1
End If

' Необязательный аргумент (-Quiet) прокидывается в PowerShell — нужен для проверок.
extra = ""
If WScript.Arguments.Count > 0 Then
  extra = " " & WScript.Arguments(0)
End If

command = "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & script & """ -Stop" & extra
shell.Run command, 0, False
