/** Sample delivery areas (plan v3 §16.3). Invented values; the owner sets the real ones (§26 q6). */
export interface SeedZone {
  name: string;
  fee: number;
  minOrder: number;
  freeOver?: number;
  /** 0 = Sunday */
  days: number[];
  active?: boolean;
  slots: { label: string; start: string; end: string; cutoffHours: number }[];
}

const MORNING = { label: "9:00 – 12:00", start: "09:00", end: "12:00", cutoffHours: 2 };
const AFTERNOON = { label: "14:00 – 17:00", start: "14:00", end: "17:00", cutoffHours: 2 };

export const zones: SeedZone[] = [
  {
    name: "Bentota",
    fee: 200,
    minOrder: 1500,
    freeOver: 5000,
    days: [0, 1, 2, 3, 4, 5, 6],
    slots: [MORNING, AFTERNOON],
  },
  {
    name: "Aluthgama",
    fee: 300,
    minOrder: 2000,
    freeOver: 6000,
    days: [1, 2, 3, 4, 5, 6],
    slots: [MORNING, AFTERNOON],
  },
  {
    name: "Induruwa",
    fee: 350,
    minOrder: 2000,
    freeOver: 6000,
    days: [1, 3, 5, 6],
    slots: [AFTERNOON],
  },
  {
    name: "Beruwala",
    fee: 400,
    minOrder: 2500,
    freeOver: 7000,
    days: [2, 4, 6],
    slots: [{ ...MORNING, cutoffHours: 12 }],
  },
  { name: "Kosgoda", fee: 450, minOrder: 3000, days: [6], active: false, slots: [MORNING] },
];
