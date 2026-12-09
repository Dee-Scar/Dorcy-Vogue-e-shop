import { unstable_cache } from "next/cache";
import { supabaseAdmin } from "./serverAuth";
import type { Product } from "@/data/products";

/**
 * Server-side, cached access to the storefront catalogue.
 *
 * Before: every open tab on the home/shop page re-downloaded the whole product
 * list (plus CMS and categories) from Supabase every 5 seconds. Now the data is
 * read once into Next's data cache and shared by every visitor until either
 * CATALOG_REVALIDATE seconds pass or an admin saves something (admin pages call
 * /api/revalidate, which expires the "catalog" tag immediately).
 */
export const CATALOG_TAG = "catalog";
export const CATALOG_REVALIDATE = 300; // seconds

const LIST_COLUMNS = "id,name,price,compare_price,image,images,category,description,sizes,colors,status,stock";
const DETAIL_COLUMNS = `${LIST_COLUMNS},details,video_url`;

type Row = Record<string, unknown>;

export function toProduct(p: Row): Product {
  return {
    id: p.id as string,
    name: p.name as string,
    price: Number(p.price),
    formattedPrice: "₦" + Number(p.price).toLocaleString(),
    image: p.image as string,
    images: (p.images as string[]) || [],
    category: p.category as string,
    description: (p.description as string) || "",
    sizes: (p.sizes as string[]) || [],
    colors: (p.colors as string[]) || [],
    details: (p.details as string[]) || [],
    videoUrl: (p.video_url as string) || undefined,
    status: (p.status as string) || "Active",
    comparePrice: p.compare_price ? Number(p.compare_price) : undefined,
  };
}

export interface HomeCms {
  hero_slides: { id: number; title?: string; subtitle?: string; image?: string; status?: string }[];
  about_title: string | null;
  about_description: string | null;
  featured_products: string[];
  new_arrival_products: string[];
  contact_phone: string | null;
  contact_email: string | null;
  contact_instagram: string | null;
  contact_tiktok: string | null;
}

/** Raw product rows (non-draft, newest first) — also served by /api/products. */
export const getProductRows = unstable_cache(
  async (): Promise<Row[]> => {
    const { data, error } = await supabaseAdmin()
      .from("products")
      .select(LIST_COLUMNS)
      .neq("status", "Draft")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data as Row[]) || [];
  },
  ["catalog-products-v1"],
  { tags: [CATALOG_TAG], revalidate: CATALOG_REVALIDATE }
);

export async function getProducts(): Promise<Product[]> {
  try {
    return (await getProductRows()).map(toProduct);
  } catch (err) {
    console.error("catalog: products failed", err);
    return [];
  }
}

export const getActiveCategories = unstable_cache(
  async (): Promise<{ name: string; image: string | null }[]> => {
    const { data, error } = await supabaseAdmin().from("categories").select("name,image").eq("status", "Active");
    if (error) {
      // Older schemas may lack the image column; retry with name only.
      const retry = await supabaseAdmin().from("categories").select("name").eq("status", "Active");
      return (retry.data || []).map((c: Row) => ({ name: c.name as string, image: null }));
    }
    return (data || []).map((c: Row) => ({ name: c.name as string, image: (c.image as string) || null }));
  },
  ["catalog-categories-v1"],
  { tags: [CATALOG_TAG], revalidate: CATALOG_REVALIDATE }
);

export const getHomeCms = unstable_cache(
  async (): Promise<HomeCms | null> => {
    const { data } = await supabaseAdmin()
      .from("cms_settings")
      .select(
        "hero_slides,about_title,about_description,featured_products,new_arrival_products,contact_phone,contact_email,contact_instagram,contact_tiktok"
      )
      .eq("id", 1)
      .maybeSingle();
    return (data as HomeCms) || null;
  },
  ["catalog-home-cms-v1"],
  { tags: [CATALOG_TAG], revalidate: CATALOG_REVALIDATE }
);

const getProductRow = unstable_cache(
  async (id: string): Promise<Row | null> => {
    const { data } = await supabaseAdmin().from("products").select(DETAIL_COLUMNS).eq("id", id).maybeSingle();
    return (data as Row) || null;
  },
  ["catalog-product-v1"],
  { tags: [CATALOG_TAG], revalidate: CATALOG_REVALIDATE }
);

export async function getProduct(id: string): Promise<Product | null> {
  try {
    const row = await getProductRow(id);
    return row ? toProduct(row) : null;
  } catch (err) {
    console.error("catalog: product failed", err);
    return null;
  }
}

/** "You may also like": same category first, then others, max 4. No extra query. */
export async function getRelatedProducts(product: Product): Promise<Product[]> {
  const all = (await getProducts()).filter((p) => p.id !== product.id && p.status === "Active");
  const same = all.filter((p) => p.category === product.category);
  const others = all.filter((p) => p.category !== product.category);
  return [...same, ...others].slice(0, 4);
}
