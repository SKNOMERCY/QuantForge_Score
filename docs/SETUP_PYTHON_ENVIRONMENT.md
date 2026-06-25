# Python Virtual Environment Setup Guide

**QuantForge Score - Monorepo AI Service Configuration**

This guide will help you resolve Pylance "reportMissingImports" errors by properly setting up a Python virtual environment for the `ai-service` subdirectory.

---

## Problem

You're seeing Pylance errors in VS Code:
```
Import "shap" could not be resolved Pylance(reportMissingImports)
Import "xgboost" could not be resolved Pylance(reportMissingImports)
```

**Root Cause:** Pylance cannot find the Python packages because:
1. The virtual environment doesn't exist yet
2. VS Code's Python extension isn't configured to use it
3. Pylance doesn't know where to look for installed packages

---

## Solution: Step-by-Step Setup

### Step 1: Open PowerShell in the Correct Directory

1. Open VS Code
2. Press **`Ctrl + ~`** to open the integrated terminal
3. Navigate to the `ai-service` directory:

```powershell
cd ai-service
```

Verify you're in the right place:
```powershell
pwd
# Output: C:\Users\Kavin SK\OneDrive\Desktop\QuantForge Score\ai-service
```

---

### Step 2: Create a Python Virtual Environment

**Windows (PowerShell):**

```powershell
# Create virtual environment
python -m venv venv

# Expected output: No output on success (new 'venv' folder created)
```

**What this does:**
- Creates a `venv/` directory inside `ai-service/`
- Sets up an isolated Python environment
- Includes a copy of Python and pip

**Verify creation:**
```powershell
ls venv
# Should show: Lib, Scripts, pyvenv.cfg
```

---

### Step 3: Activate the Virtual Environment

**Windows (PowerShell):**

```powershell
# Activate the virtual environment
.\venv\Scripts\Activate.ps1
```

**If you get an execution policy error:**
```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
# Then try activating again
```

**Expected output after activation:**
```powershell
(venv) PS C:\Users\Kavin SK\OneDrive\Desktop\QuantForge Score\ai-service>
```

Notice the `(venv)` prefix — this means you're now inside the virtual environment.

**Linux/macOS:**
```bash
source venv/bin/activate
```

---

### Step 4: Upgrade pip

Before installing packages, upgrade pip to the latest version:

```powershell
python -m pip install --upgrade pip
```

Expected output:
```
Successfully installed pip-x.x.x
```

---

### Step 5: Install Dependencies

Install all required packages from `requirements.txt`:

```powershell
pip install -r requirements.txt
```

**Expected output:**
```
Successfully installed fastapi-0.109.0 uvicorn-0.27.0 pydantic-2.5.0 ... shap-0.44.1 xgboost-2.0.3 ...
```

**What gets installed:**
- fastapi, uvicorn (API framework)
- pydantic (data validation)
- numpy, pandas (data processing)
- scikit-learn (machine learning)
- **xgboost** (credit scoring model) ✓
- **shap** (explainability) ✓
- joblib, matplotlib, seaborn (utilities)

**Verify installation:**
```powershell
pip list
# Should show shap and xgboost with version numbers
```

---

### Step 6: Configure VS Code to Use the Virtual Environment

Now tell VS Code where to find the Python interpreter.

#### Option A: Automatic Detection (Recommended)

1. **In VS Code**, open the Command Palette: **`Ctrl + Shift + P`**
2. Type: **`Python: Select Interpreter`**
3. Click on the option that shows:
   ```
   ./ai-service/venv/Scripts/python.exe
   ```
   (or similar path ending with `venv/...`)
4. Press Enter

VS Code will now use this interpreter for Pylance.

#### Option B: Manual Configuration

If automatic detection doesn't work:

1. Open `.vscode/settings.json` (already created in the root)
2. Verify the setting:
   ```json
   "python.defaultInterpreterPath": "${workspaceFolder}/ai-service/venv/Scripts/python.exe"
   ```
3. Save the file
4. **Reload VS Code**: `Ctrl + Shift + P` → "Developer: Reload Window"

---

### Step 7: Verify Pylance Resolution

1. Open `ai-service/train_model.py`
2. Look at **line 25** (import shap) and **line 28** (import xgboost)
3. The red squiggly underlines should **disappear**
4. Hover over the imports — Pylance should show the module information

**If errors persist:**
- Restart VS Code: `Ctrl + Shift + P` → "Developer: Reload Window"
- Close and reopen `train_model.py`
- Check the Python extension output: `Ctrl + Shift + P` → "Python: Show Output"

---

## Deactivating the Virtual Environment

When you're done working, deactivate the virtual environment:

```powershell
deactivate
```

The `(venv)` prefix disappears from your terminal prompt.

---

## Troubleshooting

### ❌ Problem: "ImportError: No module named 'shap'"

**Solution:** Make sure you're in the virtual environment (look for `(venv)` in terminal).
```powershell
# Check if activated
python -c "import sys; print(sys.executable)"
# Should show: .../ai-service/venv/Scripts/python.exe
```

### ❌ Problem: "pip: command not found"

**Solution:** Make sure the venv is activated:
```powershell
.\venv\Scripts\Activate.ps1
```

### ❌ Problem: Pylance still shows errors after setup

**Solution:** 
1. Reload VS Code: `Ctrl + Shift + P` → "Developer: Reload Window"
2. Check Python extension output: `Ctrl + Shift + P` → "Python: Show Output"
3. Verify interpreter: `Ctrl + Shift + P` → "Python: Show Environment"

### ❌ Problem: "ExecutionPolicy" error when activating venv

**Solution:**
```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

Then try activating again.

---

## Repository Structure After Setup

```
QUANTFORGE SCORE/
├── .vscode/
│   └── settings.json          # ← VS Code workspace config (created)
├── ai-service/
│   ├── venv/                  # ← Virtual environment (created)
│   │   ├── Scripts/
│   │   │   ├── python.exe     # ← Python interpreter
│   │   │   └── pip.exe        # ← Package manager
│   │   └── Lib/
│   │       └── site-packages/ # ← Installed packages (shap, xgboost, etc.)
│   ├── app/
│   ├── artifacts/
│   ├── requirements.txt        # ← Dependencies list
│   ├── train_model.py         # ← No more Pylance errors!
│   └── ...
├── backend/
├── frontend/
└── docs/
    └── SETUP_PYTHON_ENVIRONMENT.md  # ← This file
```

---

## VS Code Extensions Recommended

Install these VS Code extensions for better Python development:

1. **Python** (ms-python.python) — Python language support
2. **Pylance** (ms-python.vscode-pylance) — IntelliSense & type checking
3. **Pylint** (ms-python.pylint) — Code linting
4. **Black Formatter** (ms-python.black-formatter) — Code formatting

**Quick Install:** `Ctrl + Shift + X` (Extensions) → Search and install

---

## Working with the Virtual Environment

### Running the AI Service

```powershell
# Activate venv
.\venv\Scripts\Activate.ps1

# Install/update dependencies
pip install -r requirements.txt

# Run training pipeline
python train_model.py

# Run the API
uvicorn app.main:app --reload --port 8000
```

### Running Tests

```powershell
# Activate venv
.\venv\Scripts\Activate.ps1

# Run pytest
pytest tests/
```

### Adding New Dependencies

```powershell
# Activate venv
.\venv\Scripts\Activate.ps1

# Install a new package
pip install package-name

# Freeze to requirements.txt
pip freeze > requirements.txt
```

---

## IDE Support in Other Editors

### PyCharm
1. Open project settings
2. Project → Python Interpreter
3. Add Interpreter → Existing Environment
4. Navigate to `ai-service/venv/Scripts/python.exe`

### Jupyter Notebooks
```powershell
# Activate venv, then install Jupyter
pip install jupyter

# Run Jupyter
jupyter notebook
```

### Docker
The Docker Compose file will handle Python setup automatically:
```bash
docker-compose up ai-service
```

---

## Next Steps

After setup:
1. ✅ Pylance errors are resolved
2. ✅ Code completion works for `shap`, `xgboost`, etc.
3. ✅ You can run `train_model.py` successfully
4. ✅ Type checking is active

You can now:
- Run `python train_model.py` to train the model
- Run `uvicorn app.main:app --reload` to start the API
- Run tests with `pytest`
- Develop with full IDE support

---

## Reference: Python Interpreter Paths

| OS | Default Virtual Environment Path |
|----|-----------------------------------|
| Windows (PowerShell) | `ai-service/venv/Scripts/python.exe` |
| Windows (CMD) | `ai-service\venv\Scripts\python.exe` |
| Linux/macOS | `ai-service/venv/bin/python` |

---

## Additional Resources

- [Python Virtual Environments Docs](https://docs.python.org/3/tutorial/venv.html)
- [Pylance Documentation](https://github.com/microsoft/pylance-release/wiki)
- [VS Code Python Settings Reference](https://code.visualstudio.com/docs/python/settings-reference)
- [pip Documentation](https://pip.pypa.io/en/latest/)

---

**Questions?** Check the project's main README.md or see docs/DEPLOYMENT.md for production setup.
