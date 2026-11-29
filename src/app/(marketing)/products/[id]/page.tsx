import { Suspense } from "react";
import ProductDetails from "@/components/product-details";
import { createMarketingMetadata } from "@/lib/marketing-metadata";

export const metadata = createMarketingMetadata({
  title: "Database product details",
  description: "Product details from the database catalogue.",
  path: "/products",
});

export default function ProductDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="mx-auto max-w-5xl px-5 py-16 sm:px-8">
          <p role="status" className="text-sm text-slate-500">
            Loading product details…
          </p>
        </main>
      }
    >
      <ProductDetailsRoute params={params} />
    </Suspense>
  );
}

async function ProductDetailsRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ProductDetails productId={id} />;
}
