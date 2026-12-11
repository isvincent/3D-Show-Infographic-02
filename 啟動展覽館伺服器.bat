@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在啟動【114年度 視覺化資訊統整 - 未來科技全息展覽館】本地伺服器...
echo 請在瀏覽器開啟： http://localhost:8914
start "" "http://localhost:8914"
python -m http.server 8914
pause
