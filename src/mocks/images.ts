/* Mock product photos served from the asset CDN (Lovable hosting only).
   Outside Lovable (e.g. the Cloudflare preview) set VITE_MOCK_IMAGES=placeholder. */

import brassFittings from "@/assets/products/brass-fittings.webp.asset.json";
import bricks from "@/assets/products/bricks.webp.asset.json";
import cementBag from "@/assets/products/cement-bag.webp.asset.json";
import concreteBlocks from "@/assets/products/concrete-blocks.webp.asset.json";
import concreteMix from "@/assets/products/concrete-mix.webp.asset.json";
import gravel from "@/assets/products/gravel.webp.asset.json";
import gypsumBoards from "@/assets/products/gypsum-boards.webp.asset.json";
import hero from "@/assets/products/hero.webp.asset.json";
import membrane from "@/assets/products/membrane.webp.asset.json";
import mesh from "@/assets/products/mesh.webp.asset.json";
import metalStuds from "@/assets/products/metal-studs.webp.asset.json";
import paintBuckets from "@/assets/products/paint-buckets.webp.asset.json";
import paintTools from "@/assets/products/paint-tools.webp.asset.json";
import plasterBag from "@/assets/products/plaster-bag.webp.asset.json";
import plywood from "@/assets/products/plywood.webp.asset.json";
import powerTools from "@/assets/products/power-tools.webp.asset.json";
import putty from "@/assets/products/putty.webp.asset.json";
import pvcPipes from "@/assets/products/pvc-pipes.webp.asset.json";
import rebar from "@/assets/products/rebar.webp.asset.json";
import sand from "@/assets/products/sand.webp.asset.json";
import tileAdhesive from "@/assets/products/tile-adhesive.webp.asset.json";
import tiles from "@/assets/products/tiles.webp.asset.json";
import timber from "@/assets/products/timber.webp.asset.json";
import waterproofBucket from "@/assets/products/waterproof-bucket.webp.asset.json";
import wheelbarrow from "@/assets/products/wheelbarrow.webp.asset.json";

const usePlaceholder = import.meta.env?.["VITE_MOCK_IMAGES"] === "placeholder";
const src = (asset: { url: string }) => (usePlaceholder ? "/placeholder-product.svg" : asset.url);

export const heroImageUrl = src(hero);

export const productImages: Record<ImageKey, string> = {
  "brass-fittings": src(brassFittings),
  "bricks": src(bricks),
  "cement-bag": src(cementBag),
  "concrete-blocks": src(concreteBlocks),
  "concrete-mix": src(concreteMix),
  "gravel": src(gravel),
  "gypsum-boards": src(gypsumBoards),
  "membrane": src(membrane),
  "mesh": src(mesh),
  "metal-studs": src(metalStuds),
  "paint-buckets": src(paintBuckets),
  "paint-tools": src(paintTools),
  "plaster-bag": src(plasterBag),
  "plywood": src(plywood),
  "power-tools": src(powerTools),
  "putty": src(putty),
  "pvc-pipes": src(pvcPipes),
  "rebar": src(rebar),
  "sand": src(sand),
  "tile-adhesive": src(tileAdhesive),
  "tiles": src(tiles),
  "timber": src(timber),
  "waterproof-bucket": src(waterproofBucket),
  "wheelbarrow": src(wheelbarrow),
};

export function imageUrl(key: ImageKey): string {
  return productImages[key];
}

export type ImageKey =
  | "brass-fittings"
  | "bricks"
  | "cement-bag"
  | "concrete-blocks"
  | "concrete-mix"
  | "gravel"
  | "gypsum-boards"
  | "membrane"
  | "mesh"
  | "metal-studs"
  | "paint-buckets"
  | "paint-tools"
  | "plaster-bag"
  | "plywood"
  | "power-tools"
  | "putty"
  | "pvc-pipes"
  | "rebar"
  | "sand"
  | "tile-adhesive"
  | "tiles"
  | "timber"
  | "waterproof-bucket"
  | "wheelbarrow";
