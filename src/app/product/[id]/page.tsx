import type { Metadata } from "next";
import ProductClient from "./ProductClient";
import { getProduct, getRelatedProducts } from "@/lib/catalog";
import { PRODUCTS } from "@/data/products";

// Product pages are rendered on first visit, then served from cache (ISR) and
// refreshed every 5 minutes or immediately when an admin saves a product.
export const revalidate = 300;

export function generateStaticParams() {
  return []; // build nothing up front; cache each product on first request
}

async function loadProduct(id: string) {
  // The demo seed products (p1…p13) remain viewable if they are not in the DB.
  return (await getProduct(id)) ?? PRODUCTS.find((p) => p.id === id) ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const product = await loadProduct(id);
  if (!product) return { title: "Product Not Found" };
  return {
    title: product.name,
    description: product.description?.slice(0, 160) || undefined,
    alternates: { canonical: `https://dorcyvogue.com/product/${id}` },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const product = await loadProduct(id);
  const relatedProducts = product ? await getRelatedProducts(product) : [];
  return <ProductClient initialProduct={product} relatedProducts={relatedProducts} />;
}
