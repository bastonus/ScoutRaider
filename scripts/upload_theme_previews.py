#!/usr/bin/env python3
"""
Upload the Marketplace theme previews to Garage S3.

The application never bundles theme preview images: this script downloads
curated, freely usable source images, crops them to a consistent 16:9 format,
converts them to WebP and stores them in the remote bucket under:

    themes/<theme-slug>.webp

Usage:
    python scripts/upload_theme_previews.py
    python scripts/upload_theme_previews.py --only vikings napoleon
    python scripts/upload_theme_previews.py --dry-run

The API then serves them through /api/marketplace/theme-previews/<slug>.
"""

from __future__ import annotations

import argparse
import os
import re
import sys
import unicodedata
import urllib.request
from io import BytesIO
from pathlib import Path

import boto3
from botocore.config import Config
from PIL import Image, ImageOps

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_CACHE_DIR = Path('/tmp/scoutraider-theme-previews')
TARGET_SIZE = (1280, 720)
WEBP_QUALITY = 84

# Free / public-domain sources (Wikimedia Commons, Unsplash). Only the URLs
# live in the repository — the actual images are stored on S3.
THEME_PREVIEW_SOURCES: dict[str, dict[str, str]] = {
    'neutre': {
        'url': 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=1280&h=720&fit=crop&q=85',
        'credit': 'Unsplash — forest trail',
    },
    'mafia': {
        'url': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/73/1992_Palermo_market_street_Sicily_Sicilia_Italy.jpg/1280px-1992_Palermo_market_street_Sicily_Sicilia_Italy.jpg',
        'credit': 'Wikimedia Commons — Palermo market street',
    },
    'vikings': {
        'url': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0b/Osebergskipet_2016.jpg/1280px-Osebergskipet_2016.jpg',
        'credit': 'Wikimedia Commons — Oseberg ship',
    },
    'roi_soleil': {
        'url': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8a/Parterre_du_Midi_Garden_pond_and_Palace_of_Versailles_at_golden_hour_with_blue_sky_in_France.jpg/1280px-Parterre_du_Midi_Garden_pond_and_Palace_of_Versailles_at_golden_hour_with_blue_sky_in_France.jpg',
        'credit': 'Wikimedia Commons — Palace of Versailles',
    },
    'chevalerie': {
        'url': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/25/1_carcassonne_aerial_2016.jpg/1280px-1_carcassonne_aerial_2016.jpg',
        'credit': 'Wikimedia Commons — Carcassonne',
    },
    'gaulois': {
        'url': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/de/Alise-Sainte-Reine_statue_Vercingetorix_par_Millet_large.jpg/1280px-Alise-Sainte-Reine_statue_Vercingetorix_par_Millet_large.jpg',
        'credit': 'Wikimedia Commons — Vercingetorix, Alésia',
    },
    'ww1': {
        'url': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/Camomille_sauvage_%28Matricaria_chamomilla%29%2C_coquelicots_%28Papaver_rhoeas%29_au_bord_d%27un_champ_d%27orge_%28Hordeum_vulgare%29.jpg/1280px-Camomille_sauvage_%28Matricaria_chamomilla%29%2C_coquelicots_%28Papaver_rhoeas%29_au_bord_d%27un_champ_d%27orge_%28Hordeum_vulgare%29.jpg',
        'credit': 'Wikimedia Commons — poppy field',
    },
    'ww2': {
        'url': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b8/The_British_Army_in_Normandy_1944_B5289.jpg/1280px-The_British_Army_in_Normandy_1944_B5289.jpg',
        'credit': 'Wikimedia Commons — British Army in Normandy, 1944',
    },
    'lotr': {
        'url': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/69/Meall_Corranaich%2C_Scottish_Highlands%2C_Scotland_02.jpg/1280px-Meall_Corranaich%2C_Scottish_Highlands%2C_Scotland_02.jpg',
        'credit': 'Wikimedia Commons — Scottish Highlands',
    },
    'napoleon': {
        'url': 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fd/David_-_Napoleon_crossing_the_Alps_-_Malmaison2.jpg/1280px-David_-_Napoleon_crossing_the_Alps_-_Malmaison2.jpg',
        'credit': 'Wikimedia Commons — Napoleon Crossing the Alps, David',
        'centering': '0.5,0.22',
    },
}


def ascii_metadata(value: str) -> str:
    normalized = unicodedata.normalize('NFKD', value).encode('ascii', 'ignore').decode('ascii')
    normalized = normalized.replace('—', '-')
    return re.sub(r'\s+', ' ', normalized).strip()


def load_dotenv_file(path: Path) -> None:
    if not path.exists():
        return
    for raw_line in path.read_text(encoding='utf-8').splitlines():
        line = raw_line.strip()
        if not line or line.startswith('#') or '=' not in line:
            continue
        key, value = line.split('=', 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


def load_environment() -> None:
    load_dotenv_file(PROJECT_ROOT / '.env')
    load_dotenv_file(PROJECT_ROOT / 'backend' / '.env')


def build_s3_client():
    endpoint = os.environ.get('GARAGE_ENDPOINT')
    access_key = os.environ.get('GARAGE_ACCESS_KEY')
    secret_key = os.environ.get('GARAGE_SECRET_KEY')
    region = os.environ.get('GARAGE_REGION', 'garage')

    missing = [
        name
        for name, value in (
            ('GARAGE_ENDPOINT', endpoint),
            ('GARAGE_ACCESS_KEY', access_key),
            ('GARAGE_SECRET_KEY', secret_key),
        )
        if not value
    ]
    if missing:
        raise SystemExit(f'Missing S3 configuration: {", ".join(missing)}')

    return boto3.client(
        's3',
        endpoint_url=endpoint,
        aws_access_key_id=access_key,
        aws_secret_access_key=secret_key,
        region_name=region,
        config=Config(s3={'addressing_style': 'path'}, retries={'max_attempts': 3}),
    )


def download_image(url: str, destination: Path) -> bytes:
    if destination.exists():
        return destination.read_bytes()

    request = urllib.request.Request(
        url,
        headers={'User-Agent': 'ScoutRaider/1.0 (theme preview uploader)'},
    )
    with urllib.request.urlopen(request, timeout=60) as response:
        data = response.read()

    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_bytes(data)
    return data


def prepare_webp(data: bytes, centering: tuple[float, float] = (0.5, 0.45)) -> bytes:
    image = Image.open(BytesIO(data))
    if image.mode not in ('RGB', 'L'):
        image = image.convert('RGB')

    cropped = ImageOps.fit(
        image,
        TARGET_SIZE,
        method=Image.Resampling.LANCZOS,
        centering=centering,
    )
    output = BytesIO()
    cropped.save(output, format='WEBP', quality=WEBP_QUALITY, method=6)
    return output.getvalue()


def main() -> int:
    parser = argparse.ArgumentParser(description='Upload theme previews to Garage S3.')
    parser.add_argument('--only', nargs='*', help='Only upload these theme slugs.')
    parser.add_argument('--cache-dir', default=str(DEFAULT_CACHE_DIR), help='Local download cache.')
    parser.add_argument('--dry-run', action='store_true', help='Prepare images without uploading.')
    args = parser.parse_args()

    load_environment()
    bucket = os.environ.get('GARAGE_BUCKET', 'scoutraider-assets')
    public_url = os.environ.get('GARAGE_PUBLIC_URL', '').rstrip('/')
    cache_dir = Path(args.cache_dir)

    selected = set(args.only or THEME_PREVIEW_SOURCES.keys())
    unknown = selected - set(THEME_PREVIEW_SOURCES)
    if unknown:
        raise SystemExit(f'Unknown theme slug(s): {", ".join(sorted(unknown))}')

    client = None if args.dry_run else build_s3_client()
    failures: list[str] = []

    for slug, source in THEME_PREVIEW_SOURCES.items():
        if slug not in selected:
            continue

        print(f'\n[{slug}] {source["credit"]}')
        try:
            centering = (0.5, 0.45)
            if source.get('centering'):
                centering = tuple(float(part) for part in source['centering'].split(','))
            raw = download_image(source['url'], cache_dir / f'{slug}.source')
            webp = prepare_webp(raw, centering)
            local_path = cache_dir / f'{slug}.webp'
            local_path.write_bytes(webp)
            print(f'  prepared {len(webp) / 1024:.1f} KiB -> {local_path}')

            if args.dry_run:
                continue

            key = f'themes/{slug}.webp'
            client.put_object(
                Bucket=bucket,
                Key=key,
                Body=webp,
                ContentType='image/webp',
                CacheControl='public, max-age=31536000, immutable',
                Metadata={'theme_id': slug, 'source': ascii_metadata(source['credit'])},
            )
            stored = client.get_object(Bucket=bucket, Key=key)['Body'].read()
            if len(stored) != len(webp):
                raise RuntimeError(
                    f'S3 size mismatch after upload ({len(stored)} != {len(webp)} bytes)'
                )
            print(f'  uploaded  s3://{bucket}/{key} ({len(stored)} bytes, verified)')
            if public_url:
                print(f'  s3 url    {public_url}/{bucket}/{key}')
            print(f'  api url   /api/marketplace/theme-previews/{slug}')
        except Exception as exc:  # noqa: BLE001 - script should report all failures
            failures.append(slug)
            print(f'  FAILED: {exc}')

    if failures:
        print(f'\n{len(failures)} upload(s) failed: {", ".join(sorted(failures))}')
        return 1

    print('\nDone. Theme previews are stored on S3 under themes/<slug>.webp.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
