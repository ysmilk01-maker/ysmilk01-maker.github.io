"""Package a homepage change on top of a verified complete production plugin ZIP."""
import argparse
from copy import copy
import hashlib
from pathlib import Path
import re
from zipfile import ZIP_DEFLATED, ZipFile
from html.parser import HTMLParser


class Stickers(HTMLParser):
    def __init__(self):
        super().__init__()
        self.paths = set()

    def handle_starttag(self, tag, attrs):
        path = dict(attrs).get("src", "")
        if tag == "img" and re.fullmatch(r"img/stickers/[\w-]+\.webp", path):
            self.paths.add(path)


def build(root, previous, expected_sha, version, output):
    if hashlib.sha256(previous.read_bytes()).hexdigest() != expected_sha:
        raise ValueError("Production ZIP checksum mismatch")
    if not re.fullmatch(r"\d+\.\d+\.\d+", version):
        raise ValueError("Expected major.minor.patch")
    images = Stickers()
    images.feed((root / "index.html").read_text("utf-8"))
    if not images.paths:
        raise ValueError("No app stickers in the homepage")
    changed = {"ntsl-site/static/" + name: (root / name).read_bytes()
               for name in ["index.html", "style.css", "site.js", *sorted(images.paths)]}
    php_name = "ntsl-site/ntsl-site.php"
    with ZipFile(previous) as source:
        php = source.read(php_name).decode("utf-8")
        old = re.search(r"\* Version: ([\d.]+)", php)[1]
        if tuple(map(int, version.split("."))) <= tuple(map(int, old.split("."))):
            raise ValueError("New version must exceed the active version")
        php, count = re.subn(r"(\* Version: |define\( 'NTSL_SITE_VER', ')" + re.escape(old) + r"(?!\d)",
                             lambda m: m[1] + version, php)
        if count != 2:
            raise ValueError("Unexpected version declarations")
        # The former video hero had one home-only stylesheet and an image preload.
        php = php.replace("static/img/shots/beatwave-6k-crazy.webp", "static/img/stickers/shooter.webp")
        php = re.sub(r"\tif \( 'index.html' === ntsl_static_source\(\) \) \{\r?\n\t\twp_enqueue_style\( 'ntsl-home-depth'[^\n]+\n\t\}\r?\n", "", php)
        changed[php_name] = php.encode("utf-8")
        with ZipFile(output, "x", ZIP_DEFLATED) as target:
            target.comment = source.comment
            for entry in source.infolist():
                data = changed.pop(entry.filename, None)
                target.writestr(copy(entry), source.read(entry) if data is None else data)
            for name, data in changed.items():
                target.writestr(name, data)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("previous", type=Path)
    parser.add_argument("expected_sha")
    parser.add_argument("version")
    parser.add_argument("output", type=Path)
    parser.add_argument("--root", type=Path, default=Path(__file__).resolve().parents[1])
    args = parser.parse_args()
    build(args.root, args.previous, args.expected_sha, args.version, args.output)
