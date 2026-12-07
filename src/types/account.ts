/** Customer accounts (personal area). Sign-in is with Google; the email is Google-verified. */

export interface CustomerAddress {
  id: string;
  /** Free label, e.g. "אתר בנייה ברמלה". */
  label: string;
  city: string;
  address: string;
  notes: string;
}

export interface CustomerProfile {
  id: string;
  email: string;
  name: string;
  phone: string;
  company: string;
  taxId: string;
  addresses: CustomerAddress[];
  createdAt: string;
}

export type CustomerUpdate = Pick<CustomerProfile, "name" | "phone" | "company" | "taxId" | "addresses">;
