import { ArrowRight, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { useId, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { shrinkImage, uploadImage } from "@/lib/admin/image-upload";

/**
 * Product photos in the admin form: upload from the computer or phone camera (resized in the
 * browser), reorder (the first photo is the main one) and remove. Links can still be pasted.
 */
export function ProductImages({ images, onChange, disabled }: { images: string[]; onChange: (next: string[]) => void; disabled?: boolean }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(0);
  const [link, setLink] = useState("");

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    const list = Array.from(files).filter((f) => f.type.startsWith("image/"));
    setBusy(list.length);
    const added: string[] = [];
    for (const file of list) {
      try {
        added.push(await uploadImage(await shrinkImage(file)));
      } catch (e) {
        toast.error(`לא הצלחנו להעלות את ${file.name}`, { description: e instanceof Error ? e.message : "" });
      }
      setBusy((n) => n - 1);
    }
    if (added.length) {
      onChange([...images, ...added]);
      toast.success(added.length === 1 ? "התמונה הועלתה – לא לשכוח לשמור את המוצר" : `${added.length} תמונות הועלו – לא לשכוח לשמור את המוצר`);
    }
    if (input.current) input.current.value = "";
  };

  const move = (i: number) => onChange([images[i] as string, ...images.filter((_, j) => j !== i)]);
  const remove = (i: number) => onChange(images.filter((_, j) => j !== i));

  return (
    <div className="space-y-3">
      {images.length > 0 && (
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {images.map((src, i) => (
            <li key={`${src}-${i}`} className="relative overflow-hidden rounded-md border border-border bg-muted">
              <img src={src} alt={`תמונה ${i + 1}`} className="aspect-square w-full object-cover" />
              {i === 0 && <span className="absolute start-1 top-1 rounded bg-primary px-1.5 py-0.5 text-xs font-bold text-primary-foreground">ראשית</span>}
              {!disabled && (
                <div className="absolute inset-x-0 bottom-0 flex justify-between bg-background/85 p-1">
                  {i > 0 ? (
                    <Button type="button" variant="ghost" size="icon" className="size-9" onClick={() => move(i)} aria-label={`הגדרת תמונה ${i + 1} כתמונה הראשית`} title="תמונה ראשית">
                      <ArrowRight aria-hidden="true" />
                    </Button>
                  ) : (
                    <span />
                  )}
                  <Button type="button" variant="ghost" size="icon" className="size-9 text-destructive hover:text-destructive" onClick={() => remove(i)} aria-label={`הסרת תמונה ${i + 1}`} title="הסרה">
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {!disabled && (
        <div className="flex flex-wrap items-center gap-2">
          <input ref={input} id={`${id}-file`} type="file" accept="image/*" multiple className="sr-only" onChange={(e) => void upload(e.target.files)} />
          <Button type="button" variant="outline" onClick={() => input.current?.click()} disabled={busy > 0} className="font-bold">
            {busy > 0 ? <Loader2 className="animate-spin" aria-hidden="true" /> : <ImagePlus aria-hidden="true" />}
            {busy > 0 ? `מעלה ${busy}…` : "העלאת תמונות"}
          </Button>
          <label htmlFor={`${id}-link`} className="sr-only">
            קישור לתמונה
          </label>
          <input
            id={`${id}-link`}
            dir="ltr"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="או קישור לתמונה: https://…"
            className="h-10 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm"
          />
          <Button
            type="button"
            variant="ghost"
            disabled={!/^https:\/\/\S+$/.test(link.trim())}
            onClick={() => {
              onChange([...images, link.trim()]);
              setLink("");
            }}
          >
            הוספה
          </Button>
        </div>
      )}
      <p className="text-xs text-muted-foreground">אפשר לצלם ישירות מהטלפון. התמונה הראשונה היא התמונה הראשית. בלי תמונה תוצג תמונה כללית.</p>
    </div>
  );
}
