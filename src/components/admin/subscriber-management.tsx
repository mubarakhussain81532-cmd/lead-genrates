"use client";

import { useEffect, useState } from "react";
import {
  AdminAlert,
  AdminPageHeading,
  AdminSearch,
  PaginationControls,
} from "@/components/admin/admin-ui";
import { apiClient } from "@/lib/axios";

type Subscriber = { id: string; email: string; createdAt: string };
type SubscriberResponse = {
  items: Subscriber[];
  pagination: { page: number; totalPages: number; total: number };
};

export default function SubscriberManagement() {
  const [data, setData] = useState<SubscriberResponse | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    apiClient
      .get<SubscriberResponse>("/admin/newsletter", {
        params: { page, limit: 20, q: search || undefined },
        signal: controller.signal,
      })
      .then(({ data: result }) => {
        setData(result);
        setError("");
      })
      .catch(() => setError("Could not load newsletter subscribers."))
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [page, search]);

  return (
    <>
      <AdminPageHeading
        eyebrow="Audience"
        title="Newsletter subscribers"
        description="Review and search newsletter subscriptions."
      />
      {error && <AdminAlert>{error}</AdminAlert>}
      <section className="mt-6 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="border-b border-slate-100 p-4 sm:px-5">
          <AdminSearch
            value={searchInput}
            onChange={setSearchInput}
            onSubmit={() => {
              setPage(1);
              setSearch(searchInput.trim());
            }}
            placeholder="Search email address…"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left">
            <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Email</th>
                <th className="px-5 py-3.5">Subscribed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data?.items.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-4 text-xs font-semibold text-slate-900">{item.email}</td>
                  <td className="px-5 py-4 text-xs text-slate-600">{new Date(item.createdAt).toLocaleString()}</td>
                </tr>
              ))}
              {!loading && data?.items.length === 0 && (
                <tr><td colSpan={2} className="px-5 py-14 text-center text-sm text-slate-500">No subscribers found.</td></tr>
              )}
              {loading && (
                <tr><td colSpan={2} className="px-5 py-14 text-center text-sm text-slate-500">Loading subscribers…</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {data && (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="px-4 text-xs text-slate-500 sm:px-5">{data.pagination.total.toLocaleString()} subscribers</p>
            <PaginationControls page={page} totalPages={data.pagination.totalPages} onChange={setPage} />
          </div>
        )}
      </section>
    </>
  );
}
