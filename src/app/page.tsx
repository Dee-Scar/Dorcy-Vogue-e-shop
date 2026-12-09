import HomeClient from "./HomeClient";
import { getActiveCategories, getHomeCms, getProducts } from "@/lib/catalog";

// Rendered on the server and cached (ISR). Admin edits refresh it immediately
// through /api/revalidate; otherwise it refreshes at most every 5 minutes.
export const revalidate = 300;

export default async function HomePage() {
  const [products, categories, cmsSettings] = await Promise.all([
    getProducts(),
    getActiveCategories().catch(() => []),
    getHomeCms().catch(() => null),
  ]);

  return <HomeClient products={products} categories={categories} cmsSettings={cmsSettings} />;
}
