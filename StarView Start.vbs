' StarView Studio: запуск без окна консоли.
' Двойной клик по этому файлу поднимает сервер скрыто и открывает сайт в браузере.
Option Explicit

Dim shell, fso, root, script, extra, command
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

root = fso.GetParentFolderName(WScript.ScriptFullName)
script = fso.BuildPath(root, "tools\StarView.ps1")

' Копия этого файла на рабочем столе не найдёт tools\StarView.ps1 — говорим об этом,
' а не выходим молча.
If Not fso.FileExists(script) Then
  MsgBox "Не найден скрипт запуска:" & vbCrLf & script & vbCrLf & vbCrLf & _
    "Запускайте этот файл из папки проекта. На рабочий стол лучше положить ярлык " & _
    "(правый клик → «Отправить» → «Рабочий стол (создать ярлык)»), а не копию файла.", _
    48, "StarView Studio"
  WScript.Quit 1
End If

' Необязательный аргумент (-NoBrowser) прокидывается в PowerShell — нужен для проверок.
extra = ""
If WScript.Arguments.Count > 0 Then
  extra = " " & WScript.Arguments(0)
End If

command = "powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & script & """" & extra
shell.Run command, 0, False
