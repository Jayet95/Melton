// English UI strings, keyed by the Hebrew text. Split by area; merged here.
import { EN_CATALOG } from "./en-catalog";
import { EN_CHECKOUT } from "./en-checkout";
import { EN_COMMON } from "./en-common";
import { EN_PAGES } from "./en-pages";

export const EN: Record<string, string> = { ...EN_COMMON, ...EN_CATALOG, ...EN_CHECKOUT, ...EN_PAGES };
