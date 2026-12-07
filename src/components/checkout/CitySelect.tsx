import { Check, ChevronsUpDown } from "lucide-react";
import { useState } from "react";

import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useQuery } from "@tanstack/react-query";

import { dir, t } from "@/lib/i18n";
import { citiesQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

export function CitySelect({ id, value, onChange, invalid }: { id: string; value: string; onChange: (city: string) => void; invalid?: boolean }) {
  const [open, setOpen] = useState(false);
  const { data: groups = [] } = useQuery(citiesQuery());
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          id={id}
          type="button"
          role="combobox"
          aria-expanded={open}
          aria-invalid={invalid || undefined}
          aria-haspopup="listbox"
          className={cn(
            "flex h-11 w-full items-center justify-between rounded-md border bg-card px-3 text-base",
            invalid ? "border-destructive" : "border-input",
            !value && "text-muted-foreground",
          )}
        >
          {value || t("בחרו עיר")}
          <ChevronsUpDown className="size-4 opacity-60" aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-(--radix-popover-trigger-width) p-0" align="start">
        <Command dir={dir()}>
          <CommandInput placeholder={t("חיפוש עיר…")} />
          <CommandList className="max-h-72">
            <CommandEmpty>{t("לא מצאנו את העיר. צרו קשר לתיאום משלוח.")}</CommandEmpty>
            {groups.map((zone) => (
              <CommandGroup key={zone.zoneId} heading={zone.zoneName}>
                {zone.cities.map((city) => (
                  <CommandItem
                    key={city}
                    value={city}
                    onSelect={() => {
                      onChange(city);
                      setOpen(false);
                    }}
                  >
                    <Check className={cn("size-4", value === city ? "opacity-100" : "opacity-0")} aria-hidden="true" />
                    {city}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
