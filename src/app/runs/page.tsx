"use client";

import Link from "next/link";
import { getStore } from "@/lib/ui-bridge";

export default function RunsPage() {
  const store = getStore();
  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Runs</h1>
        <nav className="text-sm text-muted-foreground space-x-4">
          <Link href="/lab">Lab</Link>
          <Link href="/about">About</Link>
        </nav>
      </div>
      <div className="rounded border">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted">
              <th className="text-left p-2">Started</th>
              <th className="text-left p-2">Model</th>
              <th className="text-left p-2">Tools</th>
              <th className="text-left p-2">Latency</th>
            </tr>
          </thead>
          <tbody>
            {store.llm.runs.map((r) => (
              <tr key={r.id} className="border-t">
                <td className="p-2">{r.startedAt}</td>
                <td className="p-2">{r.model}</td>
                <td className="p-2">{r.toolsCalled.map((t) => t.name).join(", ")}</td>
                <td className="p-2">{r.latencyMs ?? "-"} ms</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}


