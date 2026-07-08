from __future__ import annotations

import argparse
import shutil
from pathlib import Path


TICKERS = ("qqq", "spy", "aapl", "soxx", "nvda")


def package_root() -> Path:
    return Path(__file__).resolve().parents[1]


def default_source_dir() -> Path:
    project_root = Path(__file__).resolve().parents[3]
    return project_root / "v8_6_41_model_label_fixed_package" / "results_v8_6_41_model_label_fixed_compare"


def default_output_dir() -> Path:
    return package_root() / "data" / "predictions"


def iter_prediction_artifacts(source_dir: Path):
    for ticker in TICKERS:
        ticker_dir = source_dir / ticker
        for pattern in ("*_predictions.csv", "*_summary.json"):
            yield from sorted(ticker_dir.glob(pattern))


def copy_or_link_file(source: Path, destination: Path, *, mode: str) -> None:
    if destination.exists() or destination.is_symlink():
        destination.unlink()
    if mode == "symlink":
        destination.symlink_to(source.resolve())
    else:
        shutil.copy2(source, destination)


def prepare_prediction_data(source_dir: Path, output_dir: Path, *, mode: str, clean: bool) -> list[Path]:
    source_dir = source_dir.resolve()
    output_dir.mkdir(parents=True, exist_ok=True)

    if clean:
        for path in output_dir.glob("*"):
            if path.is_file() or path.is_symlink():
                path.unlink()

    artifacts = list(iter_prediction_artifacts(source_dir))
    if not artifacts:
        raise FileNotFoundError(f"No prediction artifacts found in {source_dir}")

    written: list[Path] = []
    for source in artifacts:
        destination = output_dir / source.name
        copy_or_link_file(source, destination, mode=mode)
        written.append(destination)

    return written


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Flatten v8.6.41 prediction artifacts for the FastAPI backend.")
    parser.add_argument("--source-dir", type=Path, default=default_source_dir(), help="Nested per-ticker result directory.")
    parser.add_argument("--output-dir", type=Path, default=default_output_dir(), help="Flat prediction data directory.")
    parser.add_argument("--mode", choices=("copy", "symlink"), default="copy", help="Write mode for flattened artifacts.")
    parser.add_argument("--clean", action="store_true", help="Remove existing files in the output directory first.")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    written = prepare_prediction_data(args.source_dir, args.output_dir, mode=args.mode, clean=args.clean)
    print(f"Prepared {len(written)} prediction artifacts in {args.output_dir}")
    for path in written:
        print(path)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
