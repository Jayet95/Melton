import { queryOptions } from "@tanstack/react-query";

import type { ProductQuery } from "@/types/catalog";

import { api } from "./api";

/** Query options for the public store. Keys include every input. */
export const settingsQuery = () => queryOptions({ queryKey: ["settings"], queryFn: api.getSettings, staleTime: 5 * 60_000 });
export const categoriesQuery = () => queryOptions({ queryKey: ["categories"], queryFn: api.getCategories, staleTime: 5 * 60_000 });
export const productsQuery = (q: ProductQuery) => queryOptions({ queryKey: ["products", q], queryFn: () => api.getProducts(q), staleTime: 60_000 });
export const productQuery = (slug: string) => queryOptions({ queryKey: ["product", slug], queryFn: () => api.getProduct(slug), staleTime: 60_000 });
export const relatedQuery = (slug: string) => queryOptions({ queryKey: ["related", slug], queryFn: () => api.getRelatedProducts(slug), staleTime: 60_000 });
export const featuredProductsQuery = () => queryOptions({ queryKey: ["featured-products"], queryFn: api.getFeaturedProducts, staleTime: 60_000 });
export const saleProductsQuery = () => queryOptions({ queryKey: ["sale-products"], queryFn: api.getSaleProducts, staleTime: 60_000 });
export const citiesQuery = () => queryOptions({ queryKey: ["cities"], queryFn: api.getCities, staleTime: 5 * 60_000 });
