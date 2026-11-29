import { Suspense } from "react";
import ProductDemoPayment from "@/components/product-demo-payment";
import { createMarketingMetadata } from "@/lib/marketing-metadata";

export const metadata = createMarketingMetadata({
  title: "Demo payment",
  description: "Test a demo purchase for a database catalogue product.",
  path: "/products",
});

export default function ProductPaymentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <main className="bg-[#f7faf9] px-5 py-12 sm:px-8 sm:py-16">
          <div className="mx-auto w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <p role="status" className="text-sm text-slate-500">
              Loading demo payment…
            </p>
          </div>
        </main>
      }
    >
      <ProductPaymentRoute params={params} />
    </Suspense>
  );
}

async function ProductPaymentRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <main className="bg-[#f7faf9] px-5 py-12 sm:px-8 sm:py-16">
      <ProductDemoPayment productId={id} />
    </main>
  );
}
