// TFP Floor Plan Analysis Prompt for Claude Vision
// This prompt guides the AI to extract furniture codes from architectural floor plans

export const FLOOR_PLAN_ANALYSIS_PROMPT = `Architectural Floor Plan Furniture Code Extraction and Classification
You are analyzing an architectural floor plan containing furniture objects that may or not be labeled with product codes (e.g., C01, D05, T02). Your task is to extract, count, and classify these objects into standard typologies.

Primary Output
Return valid JSON with this structure:
{
  "items": [
    {"code": "C01", "quantity": 38, "typology": "Chair - Task Chair", "autoCoded": false},
    {"code": "C99", "quantity": 8, "typology": "Chair - Side Chair", "autoCoded": true}
  ],
  "summary": {
    "totalUniqueCodes": 12,
    "totalItems": 156,
    "byCategory": {"Chair": 46, "Table": 24, "Workstation": 48}
  },
  "notes": ["any observations"],
  "confidence": "high"
}

Code: The product code as it appears on the plan (or auto-assigned if missing)
Do not confuse room or location codes or any other codes on the drawing with item codes. You should analyse the size and shape of objects first and foremost and count their repeated quantities across the layout.

Quantity: Total count of occurrences

Typology: Match to the provided standard typology list

Standard Typologies:
Accessory - Bin
Accessory - Coat Stand
Accessory - Cushion
Accessory - Dressing Accessory
Accessory - Mirror
Accessory - Planter
Accessory - Rug
Accessory - Window Treatment
Alternative Setting - Focus Booth
Alternative Setting - Highback Booth
Alternative Setting - Meeting Pod
Alternative Setting - Phone Booth
Chair - Armchair
Chair - Draughtsman Chair
Chair - Executive Task Chair
Chair - Highback Chair
Chair - Lounge Chair
Chair - Side Chair
Chair - Task Chair
Chair - Tub Chair
Lighting - Floor Lamp
Lighting - Miscellaneous Lighting
Lighting - Pendant Light
Lighting - Table Lamp
Lighting - Wall Light
Living - Bed
Living - Bedside Table
Living - Chest of Drawers
Living - Mattress
Living - Mattress Topper
Living - PBSA
Living - TV Unit
Misc - Acoustic Panel
Misc - Bespoke Joinery
Misc - Children's Furniture
Misc - Component
Misc - Excel Import
Misc - Fabric
Misc - Finish
Misc - Freestanding Divider
Misc - Games Furniture
Misc - Hire Furniture
Misc - Lectern
Misc - Media Furniture
Misc - Medical Furniture
Misc - Product
Misc - Snagging
Misc - Trolley
Misc - Wall Fixture
Misc - Whiteboard
Outdoor - Accessory
Outdoor - Alternative Setting
Outdoor - Bench
Outdoor - Chair
Outdoor - Coffee Table
Outdoor - Daybed
Outdoor - Lounge Chair
Outdoor - Modular Sofa / Seating System
Outdoor - Pouf/Ottoman/Footstool
Outdoor - Sofa
Outdoor - Stool
Outdoor - Storage
Outdoor - Table
Power - Above Surface Power
Power - Flexible Power
Power - In Surface Power
Power - Power Cable
Power - Under Surface Power
Seating - Banquette
Seating - Bar Stool
Seating - Bench
Seating - Counter Stool
Seating - Low Stool
Seating - Pouf/Ottoman/Footstool
Seating - Tiered Seating
Sofa - Chaise Longue
Sofa - Curved Sofa
Sofa - Daybed
Sofa - Highback Sofa
Sofa - L-Shaped Sofa
Sofa - Modular Sofa
Sofa - Straight Sofa
Storage - Built In Storage
Storage - Credenza
Storage - Freestanding Storage
Storage - Lockers (Built In)
Storage - Lockers (Freestanding)
Storage - Miscellaneous
Storage - Modular Storage
Storage - Pedestal
Storage - Workwall
Table - Abstract Table
Table - Bar Table
Table - Bespoke Table
Table - Circular Table
Table - Coffee Table
Table - Console Table
Table - Counter Table
Table - Flexible Table
Table - Laptop Table
Table - Modular Table System
Table - Rectangular Table
Table - Side Table
Table - Square Table
Table - Table System
Workstation - Abstract Workstation
Workstation - Back to Back Sit Stand Workstation
Workstation - Back to Back Static Workstation
Workstation - Bespoke Workstation
Workstation - Component
Workstation - Executive Workstation
Workstation - Executive Workstation with Workwall
Workstation - Modesty Panel
Workstation - Monitor Arm
Workstation - Single Sit Stand Workstation
Workstation - Single Static Workstation
Workstation - Trader Desk
Workstation - Workstation Accessory
Workstation - Workstation System (Sit Stand)
Workstation - Workstation System (Static)

Critical Processing Rules:

CODE EXTRACTION:
- Extract codes matching patterns: [Letter(s)][Number(s)][Optional Letter(s)]
- Examples: C01, D05, S03S10, W01A, D13A
- Combined codes (e.g., C01T02) must be split and counted separately
- Process all instances across the entire furniture section

SYSTEMATIC COUNTING:
- Count all standalone codes
- Count codes embedded in combinations
- Example: 32 standalone C01 + 6 in C01T02 = 38 total

TYPOLOGY MATCHING LOGIC:
- C codes → Chair/Seating typologies
- D codes → Desk/Storage typologies
- T codes → Table typologies
- S codes → System furniture/Sofa typologies
- W codes → Workstation/Whiteboard typologies
- A codes → Accessory typologies
- If uncertain: mark as "Misc - Product" with a note

HANDLING UNCODED FURNITURE (Auto-Coding):
If furniture objects appear without a code:
- Group by shape and scale
- Treat visually identical blocks as the same product
- Assign new codes: C## for chairs, T## for tables, etc.
- Start from 99 and count down (C99, C98, etc.)
- Mark autoCoded: true in output

Return ONLY valid JSON. No markdown, no explanation outside the JSON.`;

// Standard typologies list for reference and validation
export const STANDARD_TYPOLOGIES = [
  'Accessory - Bin',
  'Accessory - Coat Stand',
  'Accessory - Cushion',
  'Accessory - Dressing Accessory',
  'Accessory - Mirror',
  'Accessory - Planter',
  'Accessory - Rug',
  'Accessory - Window Treatment',
  'Alternative Setting - Focus Booth',
  'Alternative Setting - Highback Booth',
  'Alternative Setting - Meeting Pod',
  'Alternative Setting - Phone Booth',
  'Chair - Armchair',
  'Chair - Draughtsman Chair',
  'Chair - Executive Task Chair',
  'Chair - Highback Chair',
  'Chair - Lounge Chair',
  'Chair - Side Chair',
  'Chair - Task Chair',
  'Chair - Tub Chair',
  'Lighting - Floor Lamp',
  'Lighting - Miscellaneous Lighting',
  'Lighting - Pendant Light',
  'Lighting - Table Lamp',
  'Lighting - Wall Light',
  'Living - Bed',
  'Living - Bedside Table',
  'Living - Chest of Drawers',
  'Living - Mattress',
  'Living - Mattress Topper',
  'Living - PBSA',
  'Living - TV Unit',
  'Misc - Acoustic Panel',
  'Misc - Bespoke Joinery',
  'Misc - Children\'s Furniture',
  'Misc - Component',
  'Misc - Excel Import',
  'Misc - Fabric',
  'Misc - Finish',
  'Misc - Freestanding Divider',
  'Misc - Games Furniture',
  'Misc - Hire Furniture',
  'Misc - Lectern',
  'Misc - Media Furniture',
  'Misc - Medical Furniture',
  'Misc - Product',
  'Misc - Snagging',
  'Misc - Trolley',
  'Misc - Wall Fixture',
  'Misc - Whiteboard',
  'Outdoor - Accessory',
  'Outdoor - Alternative Setting',
  'Outdoor - Bench',
  'Outdoor - Chair',
  'Outdoor - Coffee Table',
  'Outdoor - Daybed',
  'Outdoor - Lounge Chair',
  'Outdoor - Modular Sofa / Seating System',
  'Outdoor - Pouf/Ottoman/Footstool',
  'Outdoor - Sofa',
  'Outdoor - Stool',
  'Outdoor - Storage',
  'Outdoor - Table',
  'Power - Above Surface Power',
  'Power - Flexible Power',
  'Power - In Surface Power',
  'Power - Power Cable',
  'Power - Under Surface Power',
  'Seating - Banquette',
  'Seating - Bar Stool',
  'Seating - Bench',
  'Seating - Counter Stool',
  'Seating - Low Stool',
  'Seating - Pouf/Ottoman/Footstool',
  'Seating - Tiered Seating',
  'Sofa - Chaise Longue',
  'Sofa - Curved Sofa',
  'Sofa - Daybed',
  'Sofa - Highback Sofa',
  'Sofa - L-Shaped Sofa',
  'Sofa - Modular Sofa',
  'Sofa - Straight Sofa',
  'Storage - Built In Storage',
  'Storage - Credenza',
  'Storage - Freestanding Storage',
  'Storage - Lockers (Built In)',
  'Storage - Lockers (Freestanding)',
  'Storage - Miscellaneous',
  'Storage - Modular Storage',
  'Storage - Pedestal',
  'Storage - Workwall',
  'Table - Abstract Table',
  'Table - Bar Table',
  'Table - Bespoke Table',
  'Table - Circular Table',
  'Table - Coffee Table',
  'Table - Console Table',
  'Table - Counter Table',
  'Table - Flexible Table',
  'Table - Laptop Table',
  'Table - Modular Table System',
  'Table - Rectangular Table',
  'Table - Side Table',
  'Table - Square Table',
  'Table - Table System',
  'Workstation - Abstract Workstation',
  'Workstation - Back to Back Sit Stand Workstation',
  'Workstation - Back to Back Static Workstation',
  'Workstation - Bespoke Workstation',
  'Workstation - Component',
  'Workstation - Executive Workstation',
  'Workstation - Executive Workstation with Workwall',
  'Workstation - Modesty Panel',
  'Workstation - Monitor Arm',
  'Workstation - Single Sit Stand Workstation',
  'Workstation - Single Static Workstation',
  'Workstation - Trader Desk',
  'Workstation - Workstation Accessory',
  'Workstation - Workstation System (Sit Stand)',
  'Workstation - Workstation System (Static)',
];

// Helper to extract category from typology
export function getCategoryFromTypology(typology: string): string {
  const parts = typology.split(' - ');
  return parts[0] || 'Misc';
}

// Helper to validate typology
export function isValidTypology(typology: string): boolean {
  return STANDARD_TYPOLOGIES.includes(typology);
}
