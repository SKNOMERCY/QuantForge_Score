# Quick Reference: Python Environment Setup

## TL;DR - 5 Minute Setup

```powershell
# 1. Navigate to ai-service directory
cd ai-service

# 2. Create virtual environment
python -m venv venv

# 3. Activate virtual environment
.\venv\Scripts\Activate.ps1

# 4. Upgrade pip
python -m pip install --upgrade pip

# 5. Install dependencies
pip install -r requirements.txt

# 6. Verify installation
pip list | grep -E "shap|xgboost"
```

---

## Then in VS Code

1. **`Ctrl + Shift + P`** → "Python: Select Interpreter"
2. Choose: **`./ai-service/venv/Scripts/python.exe`**
3. **Done!** Pylance errors are resolved

---

## Verify It Works

```powershell
# Check interpreter
python -c "import shap, xgboost; print('✓ All imports working!')"

# Run training pipeline
python train_model.py

# Start API
uvicorn app.main:app --reload
```

---

## Common Commands

| Command | Purpose |
|---------|---------|
| `.\venv\Scripts\Activate.ps1` | Activate virtual environment |
| `deactivate` | Deactivate virtual environment |
| `pip install -r requirements.txt` | Install all dependencies |
| `pip list` | List installed packages |
| `pip install package-name` | Install new package |
| `python train_model.py` | Run model training |
| `uvicorn app.main:app --reload --port 8000` | Run API server |

---

## If Pylance Still Shows Errors

1. Reload VS Code: **`Ctrl + Shift + P`** → "Developer: Reload Window"
2. Check interpreter: **`Ctrl + Shift + P`** → "Python: Show Environment"
3. Verify venv is activated (terminal should show `(venv)` prefix)

---

## Troubleshooting

| Error | Fix |
|-------|-----|
| `ExecutionPolicy` error | `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser` |
| `pip: command not found` | Make sure venv is activated: `.\venv\Scripts\Activate.ps1` |
| `No module named 'shap'` | Verify venv is active: `python -c "import sys; print(sys.executable)"` |
| Pylance still broken | Restart VS Code and check `.vscode/settings.json` |

---

**For detailed explanation, see `docs/SETUP_PYTHON_ENVIRONMENT.md`**
