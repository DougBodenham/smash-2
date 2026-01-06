// TFP Supplier List
// Format: "V:{NetSuite ID} {Supplier Name}"

export const SUPPLIERS = [
  "V:4 &Tradition A/S",
  "V:19 Andreu World S.A",
  "V:46 Bene Plc",
  "V:50 Bisley Office Furniture R/A F.C. Brown Ltd",
  "V:52 Black and White Storage Ltd",
  "V:56 Boss Design Ltd",
  "V:60 Brunner UK LTD",
  "V:90 DAS Business Furniture Limited",
  "V:109 En Route Solutions Ltd",
  "V:111 MOLTENI GROUP UK LTD formerly Ergonom UNIFOR - CITTERIO T/A Molteni",
  "V:114 Euro Workspace Ltd",
  "V:116 Evolution Interiors Limited",
  "V:119 FabriTec Furniture Ltd",
  "V:151 Gubi A/S",
  "V:160 HAY ApS",
  "V:165 Hitch Mylius Limited",
  "V:166 Holmris B8 A/S",
  "V:167 Howe UK Ltd",
  "V:170 Humanscale UK Limited",
  "V:172 Icons of Denmark Ltd",
  "V:193 Kelly and Wilde Partnership",
  "V:196 Knoll International Ltd",
  "V:221 Audo Copenhagen (Audo A/S)",
  "V:225 Metal Office Equipment Ltd",
  "V:234 Modus Furniture Ltd",
  "V:244 Muuto A/S",
  "V:248 NaughtOne Ltd",
  "V:263 Orangebox Ltd",
  "V:303 Senator / Senator International",
  "V:310 Trieste Group One Ltd t/a Spacestor",
  "V:317 Task Systems Ltd",
  "V:328 USM Modular Furniture",
  "V:335 Vitra Ltd",
  "V:344 X4 Office Limited",
  "V:345 Xpand Logistics Ltd",
  "V:348 BG Electrical Ltd t/as Nexus Industries Ltd",
  "V:357 New Design Group Ltd",
  "V:382 Williams Hands R/A A & F Howland (Wycombe) Ltd",
  "V:398 JCL Workbench R/A Workbench Ltd",
  "V:427 Workstories Ltd",
  "V:649 Rawside R/A GSL London Ltd",
  "V:761 Fredericia Furniture A/S",
  "V:967 Wellworking Ltd",
  "V:1471 Bolzan Letti S.R.L",
  "V:1479 Roger Lewis Contracts Ltd",
  "V:1524 Nack Ltd",
  "V:1597 WS - MAD/Albion",
  "V:1607 Two Tone Storage Ltd",
  "V:1826 Sofa Icon Ltd",
  "V:1962 Deka Design Limited",
  "V:2004 EuroWorkspace Ltd / Your Workspace",
  "V:2715 Summit Workspace Limited",
  "V:2812 Lynchpin Storage Holdings Limited",
  "V:2956 Andreu World UK LTD",
  "V:3092 ICTFP LTD (LTD sells to LLC)",
  "V:3814 RZPX PRIVATE LIMITED",
  "V:3883 ICTFP LTD (LTD sells to FW)"
];

// Helper to extract just the vendor name (without V: prefix)
export function getVendorDisplayName(vendor: string): string {
  // Match pattern "V:{number} {name}"
  const match = vendor.match(/^V:\d+\s+(.+)$/);
  return match ? match[1] : vendor;
}

// Helper to extract the NetSuite ID
export function getVendorNetSuiteId(vendor: string): string | null {
  const match = vendor.match(/^V:(\d+)/);
  return match ? match[1] : null;
}
