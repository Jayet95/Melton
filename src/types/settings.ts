/** Store settings shown on the public site and editable in the admin. */

export interface OpeningHoursDay {
  /** 0 = Sunday … 6 = Saturday */
  day: number;
  /** "08:00", or null when closed. */
  open: string | null;
  close: string | null;
}

export interface AccessibilitySettings {
  coordinatorName: string;
  coordinatorPhone: string;
  coordinatorEmail: string;
  lastReview: string;
  physical: { parking: boolean; stepFreeEntrance: boolean; toilets: boolean; counter: boolean };
  /** Free text shown on /accessibility (paragraphs separated by blank lines). */
  statementText: string;
}

export interface StoreSettings {
  name: string;
  legalName: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  city: string;
  hours: OpeningHoursDay[];
  logo: string | null;
  vatPercent: number;
  /** Max load of one delivery truck (kg). Heavier orders are delivered (and charged) as several trucks. */
  truckCapacityKg?: number;
  termsText: string;
  cancellationText: string;
  accessibility: AccessibilitySettings;
}
