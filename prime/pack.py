"""Package the browser instrument and optionally serve it offline using Python 3."""
import argparse
import functools
import http.server
from pathlib import Path
import zipfile

ROOT = Path(__file__).resolve().parent
ASSETS = (
    "index.html", "app.js", "style.css", "prime.svg", "math.js",
    "instrument.js", "ruler.js", "ruler.css", "stack.js", "pulse-rules.js", "pulse-search-worker.js",
    "cells.js", "cells.css", "epsilon.js", "epsilon-worker.js", "epsilon.css",
    "proof.js", "proof-worker.js", "proof-data.js", "proof.css",
    "membrane.js", "membrane.css", "term-reading.js", "term-reading.css",
    "discoveries.js", "discoveries.css", "examples/first-term.json",
    "examples/prime-power.json", "USAGE.txt", "pack.py", "examples/47-cell.json",
    "examples/83-at-100.json", "examples/million-ticks.json", "examples/13-of-20.json",
)


def package():
    archive = ROOT / "prime.zip"
    with zipfile.ZipFile(archive.with_suffix(".zip.tmp"), "w") as bundle:
        for name in ASSETS:
            entry = zipfile.ZipInfo(name, (2026, 12, 6, 0, 0, 0))
            entry.external_attr = 0o100644 << 16
            entry.compress_type = zipfile.ZIP_DEFLATED
            bundle.writestr(entry, (ROOT / name).read_bytes())
    archive.with_suffix(".zip.tmp").replace(archive)
    print(f"{archive.name} · {archive.stat().st_size:,} bytes", flush=True)


if __name__ == "__main__":
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("--serve", action="store_true", help="Open local HTTP server on port 8000")
    options = args.parse_args()
    package()
    if options.serve:
        handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
        with http.server.ThreadingHTTPServer(("127.0.0.1", 8000), handler) as server:
            print("Open http://127.0.0.1:8000/ · press Ctrl+C to stop.", flush=True)
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                pass
