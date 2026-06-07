"""Run the Elliott Wave Analyzer application.

Usage:
    python run.py streamlit   # Launch Streamlit dashboard
    python run.py api         # Launch FastAPI server
    python run.py             # Default: Streamlit
"""
import sys
import subprocess


def main():
    if len(sys.argv) > 1 and sys.argv[1] == "api":
        print("🚀 Starting FastAPI server on http://localhost:8000")
        subprocess.run([sys.executable, "-m", "uvicorn", "server:app", "--host", "0.0.0.0", "--port", "8000", "--reload"])
    else:
        print("📊 Starting Streamlit dashboard...")
        subprocess.run([sys.executable, "-m", "streamlit", "run", "app.py"])


if __name__ == "__main__":
    main()
