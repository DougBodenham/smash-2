// Typology Standards Library for Budget Module
// Contains common furniture typologies with bronze/silver/gold pricing tiers

export interface TypologyStandard {
  name: string;
  category: string;
  bronze: number;
  silver: number;
  gold: number;
  carbonKg: number;
  volumeM3: number;
}

export const TYPOLOGY_STANDARDS: TypologyStandard[] = [
  {
    name: "Workstation: 2-Person Back to Back Cluster",
    category: "Workstation - Back to Back Static Workstation",
    bronze: 500,
    silver: 800,
    gold: 1200,
    carbonKg: 520,
    volumeM3: 0.4
  },
  {
    name: "Single Open Plan Workstation",
    category: "Workstation - Single Static Workstation",
    bronze: 250,
    silver: 400,
    gold: 600,
    carbonKg: 300,
    volumeM3: 0.21
  },
  {
    name: "Task Chair",
    category: "Chair - Task Chair",
    bronze: 250,
    silver: 400,
    gold: 650,
    carbonKg: 120,
    volumeM3: 0.45
  },
  {
    name: "Executive Task Chair",
    category: "Chair - Executive Task Chair",
    bronze: 400,
    silver: 700,
    gold: 1200,
    carbonKg: 150,
    volumeM3: 0.5
  },
  {
    name: "Meeting Chair",
    category: "Chair - Side Chair",
    bronze: 150,
    silver: 300,
    gold: 500,
    carbonKg: 80,
    volumeM3: 0.3
  },
  {
    name: "Reception Desk",
    category: "Workstation - Bespoke Workstation",
    bronze: 2000,
    silver: 4000,
    gold: 10000,
    carbonKg: 400,
    volumeM3: 1.5
  },
  {
    name: "4-Person Meeting Table",
    category: "Table - Rectangular Table",
    bronze: 400,
    silver: 800,
    gold: 1500,
    carbonKg: 200,
    volumeM3: 0.8
  },
  {
    name: "6-Person Meeting Table",
    category: "Table - Rectangular Table",
    bronze: 600,
    silver: 1200,
    gold: 2500,
    carbonKg: 300,
    volumeM3: 1.2
  },
  {
    name: "8-Person Boardroom Table",
    category: "Table - Rectangular Table",
    bronze: 1500,
    silver: 3500,
    gold: 8000,
    carbonKg: 500,
    volumeM3: 2.0
  },
  {
    name: "3-Seater Sofa",
    category: "Sofa - Straight Sofa",
    bronze: 1200,
    silver: 2500,
    gold: 5000,
    carbonKg: 250,
    volumeM3: 1.8
  },
  {
    name: "2-Seater Sofa",
    category: "Sofa - Straight Sofa",
    bronze: 800,
    silver: 1800,
    gold: 3500,
    carbonKg: 180,
    volumeM3: 1.2
  },
  {
    name: "Lounge Chair",
    category: "Chair - Lounge Chair",
    bronze: 500,
    silver: 1200,
    gold: 2500,
    carbonKg: 100,
    volumeM3: 0.8
  },
  {
    name: "Coffee Table",
    category: "Table - Coffee Table",
    bronze: 200,
    silver: 500,
    gold: 1200,
    carbonKg: 60,
    volumeM3: 0.3
  },
  {
    name: "Side Table",
    category: "Table - Side Table",
    bronze: 100,
    silver: 250,
    gold: 600,
    carbonKg: 30,
    volumeM3: 0.15
  },
  {
    name: "Storage Pedestal",
    category: "Storage - Pedestal",
    bronze: 150,
    silver: 300,
    gold: 500,
    carbonKg: 80,
    volumeM3: 0.2
  },
  {
    name: "Storage Locker",
    category: "Storage - Lockers (Freestanding)",
    bronze: 200,
    silver: 400,
    gold: 700,
    carbonKg: 100,
    volumeM3: 0.4
  },
  {
    name: "Monitor Arm - Single",
    category: "Workstation - Monitor Arm",
    bronze: 80,
    silver: 150,
    gold: 300,
    carbonKg: 15,
    volumeM3: 0.05
  },
  {
    name: "Monitor Arm - Dual",
    category: "Workstation - Monitor Arm",
    bronze: 120,
    silver: 250,
    gold: 450,
    carbonKg: 20,
    volumeM3: 0.07
  },
  {
    name: "Task Light",
    category: "Lighting - Table Lamp",
    bronze: 80,
    silver: 200,
    gold: 450,
    carbonKg: 10,
    volumeM3: 0.05
  },
  {
    name: "Floor Lamp",
    category: "Lighting - Floor Lamp",
    bronze: 200,
    silver: 500,
    gold: 1200,
    carbonKg: 40,
    volumeM3: 0.3
  },
  {
    name: "Phone Booth - Single",
    category: "Alternative Setting - Phone Booth",
    bronze: 3000,
    silver: 5000,
    gold: 8000,
    carbonKg: 600,
    volumeM3: 2.5
  },
  {
    name: "Meeting Pod - 4 Person",
    category: "Alternative Setting - Meeting Pod",
    bronze: 8000,
    silver: 15000,
    gold: 25000,
    carbonKg: 1200,
    volumeM3: 8.0
  }
];

// Helper function to find a typology by name
export function findTypologyByName(name: string): TypologyStandard | undefined {
  return TYPOLOGY_STANDARDS.find(t => t.name.toLowerCase() === name.toLowerCase());
}

// Helper function to search typologies
export function searchTypologies(query: string): TypologyStandard[] {
  const lowerQuery = query.toLowerCase();
  return TYPOLOGY_STANDARDS.filter(t =>
    t.name.toLowerCase().includes(lowerQuery) ||
    t.category.toLowerCase().includes(lowerQuery)
  );
}
