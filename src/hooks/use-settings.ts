import { useQuery } from "@tanstack/react-query";

import { settingsQuery } from "@/lib/queries";
import { DEFAULT_SETTINGS } from "@/lib/settings-defaults";
import type { StoreSettings } from "@/types/settings";

/** Store settings (contact details, hours, accessibility). Falls back to defaults while loading. */
export function useSettings(): StoreSettings {
  const { data } = useQuery(settingsQuery());
  return data ?? DEFAULT_SETTINGS;
}
