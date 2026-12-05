/**
 * Mock delivery zones (api.ts mock mode only). Fees in agorot. Each city belongs to one zone.
 */
import type { DeliveryZone } from "@/types/delivery";

export const mockDeliveryZones: DeliveryZone[] = [
  { id: "center", name: "מרכז", baseFee: 25000, craneFee: 35000, minOrder: 50000, days: [0, 1, 2, 3, 4, 5], cities: ["ראשון לציון", "תל אביב-יפו", "חולון", "בת ים", "רמת גן", "גבעתיים", "פתח תקווה", "בני ברק", "אור יהודה", "יהוד-מונוסון", "נס ציונה", "רחובות", "לוד", "רמלה", "ראש העין", "שוהם", "יבנה"] },
  { id: "sharon", name: "השרון", baseFee: 29000, craneFee: 35000, minOrder: 80000, days: [0, 1, 2, 3, 4], cities: ["הרצליה", "רעננה", "כפר סבא", "הוד השרון", "נתניה", "רמת השרון", "כוכב יאיר-צור יגאל", "טייבה", "קדימה-צורן", "אבן יהודה"] },
  { id: "shfela", name: "שפלה ומודיעין", baseFee: 29000, craneFee: 38000, minOrder: 80000, days: [0, 1, 2, 3, 4], cities: ["מודיעין-מכבים-רעות", "אשדוד", "גדרה", "קרית עקרון", "גן יבנה", "בית שמש", "קרית מלאכי", "מזכרת בתיה"] },
  { id: "jerusalem", name: "ירושלים והסביבה", baseFee: 39000, craneFee: 42000, minOrder: 150000, days: [0, 2, 4], cities: ["ירושלים", "מבשרת ציון", "מעלה אדומים", "גבעת זאב", "אפרת"] },
  { id: "south", name: "דרום", baseFee: 45000, craneFee: 45000, minOrder: 200000, days: [1, 3], cities: ["אשקלון", "קרית גת", "באר שבע", "שדרות", "נתיבות", "אופקים", "דימונה"] },
  { id: "north", name: "צפון", baseFee: 49000, craneFee: 45000, minOrder: 250000, days: [2, 4], cities: ["חיפה", "חדרה", "זכרון יעקב", "קרית אתא", "קרית ביאליק", "עפולה", "יקנעם עילית", "נצרת", "טבריה", "כרמיאל", "עכו", "נהריה"] },
];

