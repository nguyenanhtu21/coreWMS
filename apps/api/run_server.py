from pathlib import Path
import sys

def main() -> None:
    current_dir = Path(__file__).resolve().parent
    site_packages = current_dir / "venv" / "Lib" / "site-packages"

    if str(site_packages) not in sys.path:
        sys.path.insert(0, str(site_packages))
    if str(current_dir) not in sys.path:
        sys.path.insert(0, str(current_dir))

    import uvicorn

    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=False)


if __name__ == "__main__":
    main()
