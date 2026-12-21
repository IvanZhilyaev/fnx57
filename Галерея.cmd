@echo off
cd /d "%~dp0"
python -B scripts\gallery.py
if errorlevel 1 pause
