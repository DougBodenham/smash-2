#!/usr/bin/env python3
"""
Export Product Options Board to PowerPoint using TFP template.

This script:
1. Takes JSON export data as input
2. Calculates required slide structure
3. Uses rearrange.py to duplicate slides as needed
4. Uses replace.py to fill in text placeholders
5. Replaces product images with actual images from URLs

Usage:
    python export_options.py <input.json> <template.pptx> <output.pptx>
"""

import json
import os
import sys
import tempfile
import requests
from datetime import datetime
from io import BytesIO
from pathlib import Path

from pptx import Presentation

# Add scripts directory to path for imports
scripts_dir = Path(__file__).parent
sys.path.insert(0, str(scripts_dir))

from rearrange import rearrange_presentation
from replace import apply_replacements


def format_date(date_str=None):
    """Format date as DD.MM.YY"""
    if date_str:
        try:
            dt = datetime.fromisoformat(date_str.replace('Z', '+00:00'))
        except:
            dt = datetime.now()
    else:
        dt = datetime.now()
    return dt.strftime('%d.%m.%y')


def format_price(price, currency='GBP'):
    """Format price with currency symbol."""
    symbols = {'GBP': '£', 'USD': '$', 'EUR': '€'}
    symbol = symbols.get(currency, '£')
    if price:
        return f"{symbol}{price:,.0f}"
    return ''


def download_image(url, timeout=15):
    """Download image from URL and return as BytesIO."""
    if not url:
        return None
    try:
        print(f"    Downloading: {url[:80]}...")
        response = requests.get(url, timeout=timeout)
        if response.status_code == 200:
            # Check content type
            content_type = response.headers.get('content-type', '')
            if 'image' not in content_type and 'octet-stream' not in content_type:
                print(f"    Skipped (not an image: {content_type})")
                return None

            # Verify it's a valid image
            image_data = BytesIO(response.content)
            try:
                from PIL import Image
                img = Image.open(image_data)
                img.verify()  # Verify it's a valid image
                image_data.seek(0)  # Reset position for reuse
                return image_data
            except Exception as e:
                print(f"    Invalid image format: {e}")
                return None
        else:
            print(f"    Failed (HTTP {response.status_code})")
    except Exception as e:
        print(f"    Failed to download image: {e}", file=sys.stderr)
    return None


# Product image positions - square 3" x 3" images
IMAGE_POSITIONS = [
    {'left': 0.31, 'top': 1.5, 'width': 3.0, 'height': 3.0},   # Bronze (left)
    {'left': 4.12, 'top': 1.5, 'width': 3.0, 'height': 3.0},   # Silver (middle)
    {'left': 8.22, 'top': 1.5, 'width': 3.0, 'height': 3.0},   # Gold (right)
]


def add_images_to_presentation(pptx_path, slides_image_data, output_path):
    """
    Add images to specific slides at fixed positions.

    slides_image_data: dict of {slide_index: [bronze_url, silver_url, gold_url]}
    """
    from pptx.util import Inches

    prs = Presentation(pptx_path)
    images_added = 0

    for slide_idx, image_urls in slides_image_data.items():
        if slide_idx >= len(prs.slides):
            continue

        slide = prs.slides[slide_idx]

        for i, url in enumerate(image_urls[:3]):
            if not url:
                continue

            image_stream = download_image(url)
            if image_stream:
                pos = IMAGE_POSITIONS[i]
                slide.shapes.add_picture(
                    image_stream,
                    Inches(pos['left']),
                    Inches(pos['top']),
                    Inches(pos['width']),
                    Inches(pos['height'])
                )
                images_added += 1

    prs.save(output_path)
    print(f"  Images added: {images_added}")


def build_slide_sequence(data):
    """
    Build the sequence of slide indices needed.

    Template slides:
    - 0: Cover
    - 1: Purpose
    - 2: Contents
    - 3: Section Header (duplicated per section)
    - 4: Product Options (duplicated per item)
    - 5: Contact

    Returns list of slide indices.
    """
    sequence = [0, 1, 2]  # Cover, Purpose, Contents

    sections = data.get('sections', [])
    for section in sections:
        sequence.append(3)  # Section header
        items = section.get('items', [])
        for _ in items:
            sequence.append(4)  # Product options slide

    sequence.append(5)  # Contact

    return sequence


def build_replacements_and_images(data, slide_sequence):
    """
    Build the replacement JSON for replace.py and image data for each slide.

    Returns:
        (replacements_dict, slides_image_data_dict)
    """
    replacements = {}
    slides_image_data = {}  # slide_idx -> [url1, url2, url3]

    # Common values
    project_name = data.get('projectName', '')
    client_name = data.get('clientName', project_name)
    date_str = format_date(data.get('date'))
    currency = data.get('currency', 'GBP')

    # Consultant info
    consultant_name = data.get('consultantName', 'TFP Team')
    consultant_role = data.get('consultantRole', 'Furniture Consultant')
    consultant_email = data.get('consultantEmail', 'info@furniturepractice.com')
    consultant_phone = data.get('consultantPhone', '+44 (0) 207 278 8622')
    office_address = data.get('officeAddress', '37 King Street, Manchester, M2 7AT')

    sections = data.get('sections', [])

    # Build contents list
    contents_lines = []
    for i, section in enumerate(sections, 1):
        contents_lines.append(f"{i}.0    {section.get('name', '')}")
    contents_list = '\n'.join(contents_lines)

    # Track which slide in output we're on
    output_slide_idx = 0
    section_idx = 0
    item_in_section_idx = 0

    for template_idx in slide_sequence:
        slide_key = f"slide-{output_slide_idx}"

        if template_idx == 0:
            # Cover slide
            replacements[slide_key] = {
                "shape-0": {
                    "paragraphs": [{"text": project_name, "font_size": 66.0, "line_spacing": 60.8}]
                },
                "shape-1": {
                    "paragraphs": [{"text": "FURNITURE LOOKBOOK", "font_name": "Dia Regular", "font_size": 66.0}]
                },
                "shape-2": {
                    "paragraphs": [
                        {"text": f"Prepared for: {client_name}", "font_size": 10.5},
                        {"text": date_str, "font_size": 10.5}
                    ]
                },
                "shape-3": {
                    "paragraphs": [{"text": "© 2026 The Furniture Practice Ltd. All rights reserved.\u000bIndicative only. Subject to confirmation with manufacturers and suppliers.", "font_size": 7.0}]
                }
            }

        elif template_idx == 1:
            # Purpose slide (mostly static)
            replacements[slide_key] = {
                "shape-0": {
                    "paragraphs": [{"text": "Purpose", "font_size": 40.0, "line_spacing": 46.0}]
                },
                "shape-1": {
                    "paragraphs": [
                        {"text": "This document presents the proposed furniture selections for the project. It has been developed to illustrate the design intent and capture key specification details to support review and decision-making.", "font_name": "Dia Regular", "font_size": 12.0},
                        {"text": "Purpose of this meeting:", "font_name": "Dia Bold", "font_size": 12.0, "bold": True},
                        {"text": "To communicate the design vision and intent behind furniture selections.", "bullet": True, "level": 0, "font_name": "Dia Regular", "font_size": 12.0},
                        {"text": "To support alignment between the client, design team and suppliers.", "bullet": True, "level": 0, "font_name": "Dia Regular", "font_size": 12.0},
                        {"text": "To provide a basis for cost, lead time and technical coordination.", "bullet": True, "level": 0, "font_name": "Dia Regular", "font_size": 12.0},
                        {"text": "If you have any questions, please reach out to your TFP Project Lead.", "font_name": "Dia Regular", "font_size": 12.0}
                    ]
                },
                "shape-2": {
                    "paragraphs": [{"text": f"{client_name}, {project_name}, {date_str}", "font_size": 8.0}]
                },
                "shape-3": {
                    "paragraphs": [{"text": "© 2026 The Furniture Practice Ltd. All rights reserved.\u000bIndicative only. Subject to confirmation with manufacturers and suppliers.", "font_size": 7.0}]
                }
            }

        elif template_idx == 2:
            # Contents slide
            replacements[slide_key] = {
                "shape-0": {
                    "paragraphs": [{"text": "Contents", "font_size": 40.0, "line_spacing": 46.0}]
                },
                "shape-1": {
                    "paragraphs": [{"text": contents_list, "font_size": 36.0}]
                },
                "shape-2": {
                    "paragraphs": [{"text": f"{client_name}, {project_name}, {date_str}", "font_size": 8.0}]
                },
                "shape-3": {
                    "paragraphs": [{"text": "© 2026 The Furniture Practice Ltd. All rights reserved.\u000bIndicative only. Subject to confirmation with manufacturers and suppliers.", "font_size": 7.0}]
                }
            }

        elif template_idx == 3:
            # Section header slide
            if section_idx < len(sections):
                section = sections[section_idx]
                section_name = section.get('name', '')
                section_number = f"{section_idx + 1}.0"

                # Build category list
                items = section.get('items', [])
                categories = [item.get('category', item.get('code', '')) for item in items]
                category_list = '\n'.join(categories)

                replacements[slide_key] = {
                    "shape-0": {
                        "paragraphs": [{"text": section_number, "font_size": 48.0, "line_spacing": 80.0}]
                    },
                    "shape-1": {
                        "paragraphs": [{"text": section_name, "font_size": 60.0, "line_spacing": 80.0}]
                    },
                    "shape-2": {
                        "paragraphs": [{"text": category_list}]
                    },
                    "shape-3": {
                        "paragraphs": [{"text": f"{client_name}, {project_name}, {date_str}", "font_size": 8.0}]
                    },
                    "shape-4": {
                        "paragraphs": [{"text": "© 2026 The Furniture Practice Ltd. All rights reserved.\u000bIndicative only. Subject to confirmation with manufacturers and suppliers.", "font_size": 7.0}]
                    }
                }

                # Reset item counter for this section
                item_in_section_idx = 0

        elif template_idx == 4:
            # Product options slide
            if section_idx < len(sections):
                section = sections[section_idx]
                items = section.get('items', [])

                if item_in_section_idx < len(items):
                    item = items[item_in_section_idx]

                    category = item.get('category', '')
                    code = item.get('code', 'N/A')
                    budget_price = item.get('budgetPrice', 0)
                    qty = item.get('quantity', 1)
                    section_name = section.get('name', '')
                    section_number = f"{section_idx + 1}.0"

                    item_title = f"{category} ({code})\n{section_number}  {section_name}"

                    # Get option texts and image URLs
                    options = item.get('options', [])
                    option_texts = ['', '', '']
                    option_images = [None, None, None]  # bronze, silver, gold

                    for opt in options:
                        tier = opt.get('tier', '')
                        manufacturer = opt.get('manufacturer', '')
                        product_name = opt.get('productName', '')
                        price = opt.get('price', 0)
                        image_url = opt.get('imageUrl')

                        if manufacturer or product_name:
                            opt_text = f"{manufacturer} | {product_name}"
                            if price:
                                opt_text += f"\nPrice: {format_price(price, currency)}"
                        else:
                            opt_text = ''

                        if tier == 'bronze':
                            option_texts[0] = opt_text
                            option_images[0] = image_url
                        elif tier == 'silver':
                            option_texts[1] = opt_text
                            option_images[1] = image_url
                        elif tier == 'gold':
                            option_texts[2] = opt_text
                            option_images[2] = image_url

                    replacements[slide_key] = {
                        "shape-0": {
                            "paragraphs": [{"text": item_title, "font_size": 14.0, "line_spacing": 16.0}]
                        },
                        "shape-1": {
                            "paragraphs": [
                                {"text": f"Budget: {format_price(budget_price, currency)}", "font_name": "Dia Regular", "font_size": 10.5},
                                {"text": f"Qty: {qty}", "font_name": "Dia Regular", "font_size": 10.5},
                                {"text": "Key Criteria:", "font_name": "Dia Regular", "font_size": 10.5}
                            ]
                        },
                        "shape-2": {
                            "paragraphs": [{"text": option_texts[0], "alignment": "CENTER", "font_size": 10.0, "line_spacing": 10.0}]
                        },
                        "shape-3": {
                            "paragraphs": [{"text": option_texts[1], "alignment": "CENTER", "font_size": 10.0, "line_spacing": 10.0}]
                        },
                        "shape-4": {
                            "paragraphs": [{"text": option_texts[2], "alignment": "CENTER", "font_size": 10.0, "line_spacing": 10.0}]
                        },
                        "shape-5": {
                            "paragraphs": [{"text": f"{client_name}, {project_name}, {date_str}", "font_size": 8.0}]
                        },
                        "shape-6": {
                            "paragraphs": [{"text": "© 2026 The Furniture Practice Ltd. All rights reserved.\u000bIndicative only. Subject to confirmation with manufacturers and suppliers.", "font_size": 7.0}]
                        }
                    }

                    # Store image URLs for this slide (only if at least one has an image)
                    if any(option_images):
                        slides_image_data[output_slide_idx] = option_images

                    item_in_section_idx += 1

                    # Move to next section if we've processed all items
                    if item_in_section_idx >= len(items):
                        section_idx += 1
                        item_in_section_idx = 0

        elif template_idx == 5:
            # Contact slide
            replacements[slide_key] = {
                "shape-0": {
                    "paragraphs": [{"text": "Contact", "font_size": 66.0, "line_spacing": 80.0}]
                },
                "shape-1": {
                    "paragraphs": [
                        {"text": consultant_name, "font_size": 12.0, "bold": True},
                        {"text": consultant_role, "font_size": 12.0},
                        {"text": "The Furniture Practice", "font_name": "Dia Regular", "font_size": 12.0, "underline": True},
                        {"text": office_address, "font_size": 12.0},
                        {"text": consultant_email, "font_size": 12.0},
                        {"text": consultant_phone, "font_size": 12.0}
                    ]
                },
                "shape-2": {
                    "paragraphs": [{"text": "© 2026 The Furniture Practice Ltd. All rights reserved.\u000bIndicative only. Subject to confirmation with manufacturers and suppliers.", "font_size": 7.0}]
                }
            }

        output_slide_idx += 1

    return replacements, slides_image_data


def export_presentation(input_json, template_path, output_path):
    """
    Export product options to PowerPoint.

    Args:
        input_json: Path to JSON file with export data
        template_path: Path to TFP template PPTX
        output_path: Path for output PPTX
    """
    # Load input data
    with open(input_json, 'r') as f:
        data = json.load(f)

    print(f"Loaded export data: {data.get('projectName', 'Unknown')}")
    print(f"Sections: {len(data.get('sections', []))}")

    # Build slide sequence
    slide_sequence = build_slide_sequence(data)
    print(f"Slide sequence: {','.join(map(str, slide_sequence))}")
    print(f"Total slides: {len(slide_sequence)}")

    # Create temp file for rearranged presentation
    with tempfile.NamedTemporaryFile(suffix='.pptx', delete=False) as tmp:
        rearranged_path = tmp.name

    # Create temp file for text-replaced presentation
    with tempfile.NamedTemporaryFile(suffix='.pptx', delete=False) as tmp:
        text_replaced_path = tmp.name

    try:
        # Step 1: Rearrange slides
        print("\n=== Step 1: Rearranging slides ===")
        rearrange_presentation(
            Path(template_path),
            Path(rearranged_path),
            slide_sequence
        )

        # Step 2: Build replacements and image data
        print("\n=== Step 2: Building replacements ===")
        replacements, slides_image_data = build_replacements_and_images(data, slide_sequence)
        print(f"Slides with images to replace: {list(slides_image_data.keys())}")

        # Save replacements to temp file
        with tempfile.NamedTemporaryFile(mode='w', suffix='.json', delete=False) as tmp:
            replacements_path = tmp.name
            json.dump(replacements, tmp, indent=2)

        try:
            # Step 3: Apply text replacements
            print("\n=== Step 3: Applying text replacements ===")
            apply_replacements(rearranged_path, replacements_path, text_replaced_path)

            # Step 4: Add images
            if slides_image_data:
                print("\n=== Step 4: Adding images ===")
                add_images_to_presentation(text_replaced_path, slides_image_data, output_path)
            else:
                print("\n=== Step 4: No images to add ===")
                # Just copy the text-replaced file to output
                import shutil
                shutil.copy(text_replaced_path, output_path)

            print(f"\n=== Export complete: {output_path} ===")

        finally:
            # Clean up replacements temp file
            os.unlink(replacements_path)

    finally:
        # Clean up temp files
        if os.path.exists(rearranged_path):
            os.unlink(rearranged_path)
        if os.path.exists(text_replaced_path):
            os.unlink(text_replaced_path)


def main():
    if len(sys.argv) != 4:
        print(__doc__)
        sys.exit(1)

    input_json = sys.argv[1]
    template_path = sys.argv[2]
    output_path = sys.argv[3]

    if not Path(input_json).exists():
        print(f"Error: Input JSON not found: {input_json}")
        sys.exit(1)

    if not Path(template_path).exists():
        print(f"Error: Template not found: {template_path}")
        sys.exit(1)

    try:
        export_presentation(input_json, template_path, output_path)
    except Exception as e:
        print(f"Error: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)


if __name__ == '__main__':
    main()
