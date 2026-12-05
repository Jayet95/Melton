import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

/** One polite aria-live region for the whole app: cart additions, result counts, status changes, form errors. */
const AnnouncerContext = createContext<(message: string) => void>(() => {});

export function AnnouncerProvider({ children }: { children: (announce: (message: string) => void) => ReactNode }) {
  const [message, setMessage] = useState("");
  const announce = useCallback((m: string) => {
    // Clear first so the same message is announced again.
    setMessage("");
    window.setTimeout(() => setMessage(m), 50);
  }, []);
  return (
    <AnnouncerContext.Provider value={announce}>
      {children(announce)}
      <div aria-live="polite" aria-atomic="true" className="sr-only" role="status">
        {message}
      </div>
    </AnnouncerContext.Provider>
  );
}

export function useAnnounce() {
  return useContext(AnnouncerContext);
}
