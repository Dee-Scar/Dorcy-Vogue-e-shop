// Server component — fetches products server-side so Google sees real content.
// Data comes from the shared catalogue cache, so visitors don't each trigger
// Supabase queries.
import { ShopClient } from "./ShopClient";
import { getActiveCategories, getHomeCms, getProducts } from "@/lib/catalog";

export const revalidate = 300;

export default async function ShopPage() {
  const [initialProducts, categories, cms] = await Promise.all([
    getProducts(),
    getActiveCategories().catch(() => []),
    // The ?filter=new and ?filter=featured views match products against these
    // CMS lists. They must be rendered on the server: if the page first paints
    // with empty lists, every product fails the filter and the shop briefly
    // claims nothing matched.
    getHomeCms().catch(() => null),
  ]);

  return (
    <ShopClient
      initialProducts={initialProducts}
      initialCategories={categories.map((c) => c.name)}
      initialFeatured={cms?.featured_products || []}
      initialNewArrivals={cms?.new_arrival_products || []}
    />
  );
}
