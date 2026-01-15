#!/usr/bin/env python3
"""
Migrate product images from censhare URLs to Supabase Storage.

Usage:
    python migrate_images_to_supabase.py

Requirements:
    pip install supabase requests python-dotenv

Environment variables (create .env file):
    SUPABASE_URL=https://yourproject.supabase.co
    SUPABASE_SERVICE_KEY=eyJhbGciOi...  # Service role key (not anon key)
"""

import argparse
import os
import sys
import time
import requests
from io import BytesIO
from concurrent.futures import ThreadPoolExecutor, as_completed
from dotenv import load_dotenv
from supabase import create_client, Client

# Load environment variables from .env.local (Next.js convention)
load_dotenv('.env.local')
load_dotenv()  # Also try .env

SUPABASE_URL = os.getenv('SUPABASE_URL') or os.getenv('NEXT_PUBLIC_SUPABASE_URL')
SUPABASE_KEY = os.getenv('SUPABASE_SERVICE_KEY') or os.getenv('SUPABASE_SERVICE_ROLE_KEY')
BUCKET_NAME = 'product-images'
BATCH_SIZE = 50  # Products per batch
MAX_WORKERS = 10  # Parallel downloads
DRY_RUN = False  # Set to True to test without uploading

def get_supabase_client() -> Client:
    """Create Supabase client with service role key."""
    if not SUPABASE_URL or not SUPABASE_KEY:
        print("ERROR: Missing SUPABASE_URL or SUPABASE_SERVICE_KEY")
        print("Create a .env file with these variables or set them in your environment")
        sys.exit(1)
    return create_client(SUPABASE_URL, SUPABASE_KEY)


def ensure_bucket_exists(supabase: Client):
    """Create the storage bucket if it doesn't exist."""
    try:
        # List buckets to check if ours exists
        buckets = supabase.storage.list_buckets()
        bucket_names = [b.name for b in buckets]

        if BUCKET_NAME not in bucket_names:
            print(f"Creating bucket: {BUCKET_NAME}")
            supabase.storage.create_bucket(
                BUCKET_NAME,
                options={
                    'public': True,  # Public access for images
                    'file_size_limit': 10485760,  # 10MB max
                    'allowed_mime_types': ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
                }
            )
            print(f"✓ Bucket '{BUCKET_NAME}' created")
        else:
            print(f"✓ Bucket '{BUCKET_NAME}' already exists")
    except Exception as e:
        print(f"Warning: Could not check/create bucket: {e}")


def add_storage_columns(supabase: Client):
    """Add storage path columns if they don't exist."""
    # Note: This requires running SQL directly in Supabase dashboard
    # or using a migration. Just print instructions here.
    print("""
    Run this SQL in Supabase SQL Editor if not already done:

    ALTER TABLE censhare_products ADD COLUMN IF NOT EXISTS image_1_storage_path TEXT;
    ALTER TABLE censhare_products ADD COLUMN IF NOT EXISTS image_2_storage_path TEXT;
    ALTER TABLE censhare_products ADD COLUMN IF NOT EXISTS image_3_storage_path TEXT;
    ALTER TABLE censhare_products ADD COLUMN IF NOT EXISTS images_migrated_at TIMESTAMPTZ;
    """)


def download_image(url: str, timeout: int = 30) -> tuple[bytes, str]:
    """Download image and return bytes + content type."""
    if not url:
        return None, None

    try:
        response = requests.get(url, timeout=timeout)
        if response.status_code == 200:
            content_type = response.headers.get('content-type', 'image/jpeg')
            return response.content, content_type
    except Exception as e:
        print(f"  ✗ Download failed: {e}")

    return None, None


def get_file_extension(content_type: str) -> str:
    """Get file extension from content type."""
    mapping = {
        'image/jpeg': '.jpg',
        'image/png': '.png',
        'image/webp': '.webp',
        'image/gif': '.gif',
    }
    return mapping.get(content_type, '.jpg')


def sanitize_path(text: str) -> str:
    """Sanitize text for use in file path."""
    if not text:
        return 'unknown'
    # Replace problematic characters
    for char in ['/', '\\', ':', '*', '?', '"', '<', '>', '|', ' ', ',', '&', '+']:
        text = text.replace(char, '_')
    # Remove consecutive underscores
    while '__' in text:
        text = text.replace('__', '_')
    return text.strip('_')[:100]  # Limit length


def upload_image(supabase: Client, image_data: bytes, path: str, content_type: str) -> str:
    """Upload image to Supabase Storage and return public URL."""
    try:
        # Upload to storage
        result = supabase.storage.from_(BUCKET_NAME).upload(
            path,
            image_data,
            file_options={'content-type': content_type, 'upsert': 'true'}
        )

        # Get public URL
        public_url = supabase.storage.from_(BUCKET_NAME).get_public_url(path)
        return public_url
    except Exception as e:
        print(f"  ✗ Upload failed: {e}")
        return None


def migrate_product(supabase: Client, product: dict) -> dict:
    """Migrate images for a single product. Returns update data."""
    product_id = product['id']
    tfp_code = sanitize_path(product.get('tfp_product_code', ''))
    supplier = sanitize_path(product.get('supplier', 'unknown'))

    updates = {}

    # Process each image URL
    for i in range(1, 4):  # image_1_url, image_2_url, image_3_url
        url_field = f'image_{i}_url'
        storage_field = f'image_{i}_storage_path'

        url = product.get(url_field)
        if not url:
            continue

        # Download image
        image_data, content_type = download_image(url)
        if not image_data:
            continue

        # Create storage path: supplier/tfp_code_1.jpg
        ext = get_file_extension(content_type)
        storage_path = f"{supplier}/{tfp_code}_{i}{ext}"

        if DRY_RUN:
            print(f"  [DRY RUN] Would upload: {storage_path}")
            updates[storage_field] = f"https://storage/{storage_path}"
        else:
            # Upload to Supabase Storage
            public_url = upload_image(supabase, image_data, storage_path, content_type)
            if public_url:
                updates[storage_field] = public_url

    return updates


def get_products_to_migrate(supabase: Client, limit: int = None) -> list:
    """Get products that haven't been migrated yet."""
    query = supabase.table('censhare_products').select(
        'id, tfp_product_code, supplier, image_1_url, image_2_url, image_3_url, images_migrated_at'
    ).is_('images_migrated_at', 'null')

    # Only get products with at least one image
    query = query.not_.is_('image_1_url', 'null')

    if limit:
        query = query.limit(limit)

    result = query.execute()
    return result.data


def update_product(supabase: Client, product_id: str, updates: dict):
    """Update product with storage paths."""
    if not updates:
        return

    updates['images_migrated_at'] = 'now()'

    supabase.table('censhare_products').update(updates).eq('id', product_id).execute()


def main():
    parser = argparse.ArgumentParser(description='Migrate images from censhare to Supabase Storage')
    parser.add_argument('--yes', '-y', action='store_true', help='Skip confirmation prompts')
    args = parser.parse_args()

    print("=" * 60, flush=True)
    print("Censhare → Supabase Storage Image Migration", flush=True)
    print("=" * 60, flush=True)

    if DRY_RUN:
        print("\n⚠️  DRY RUN MODE - No changes will be made\n", flush=True)

    # Initialize
    supabase = get_supabase_client()
    print(f"✓ Connected to Supabase: {SUPABASE_URL}", flush=True)

    # Ensure bucket exists
    ensure_bucket_exists(supabase)

    # Show SQL for columns
    add_storage_columns(supabase)
    if not args.yes:
        input("\nPress Enter after running the SQL (or if already done)...")

    # Get products to migrate
    print("\nFetching products to migrate...")
    products = get_products_to_migrate(supabase)
    total = len(products)

    if total == 0:
        print("✓ No products to migrate (all done or no images)")
        return

    print(f"Found {total} products to migrate\n")

    # Confirm
    if not args.yes:
        confirm = input(f"Migrate images for {total} products? (yes/no): ")
        if confirm.lower() != 'yes':
            print("Aborted")
            return

    # Process in batches
    migrated = 0
    failed = 0
    start_time = time.time()

    for i, product in enumerate(products, 1):
        tfp_code = product.get('tfp_product_code', 'unknown')[:50]
        print(f"\n[{i}/{total}] {tfp_code}")

        try:
            updates = migrate_product(supabase, product)

            if updates and not DRY_RUN:
                update_product(supabase, product['id'], updates)
                migrated += 1
                print(f"  ✓ Migrated {len(updates)} image(s)")
            elif updates:
                migrated += 1
            else:
                print(f"  - No images to migrate")

        except Exception as e:
            print(f"  ✗ Error: {e}")
            failed += 1

        # Progress update every 10 products
        if i % 10 == 0:
            elapsed = time.time() - start_time
            rate = i / elapsed
            remaining = (total - i) / rate
            print(f"\n  Progress: {i}/{total} ({i/total*100:.1f}%) - ~{remaining/60:.1f} min remaining")

    # Summary
    elapsed = time.time() - start_time
    print("\n" + "=" * 60)
    print("Migration Complete")
    print("=" * 60)
    print(f"Total products: {total}")
    print(f"Migrated: {migrated}")
    print(f"Failed: {failed}")
    print(f"Time: {elapsed/60:.1f} minutes")
    print(f"Rate: {total/elapsed*60:.1f} products/minute")


if __name__ == '__main__':
    main()
