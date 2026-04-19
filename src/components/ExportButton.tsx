"use client";

import { useSession } from "@/lib/session";
import { buildExport, downloadExport } from "@/lib/export";

export function ExportButton() {
  const { state } = useSession();

  const handle = () => {
    const data = buildExport({
      startedAt: state.startedAt,
      endedAt: state.endedAt,
      segments: state.segments,
      batches: state.batches,
      chat: state.chat,
    });
    downloadExport(data);
  };

  const disabled =
    state.segments.length === 0 &&
    state.batches.length === 0 &&
    state.chat.length === 0;

  return (
    <button
      onClick={handle}
      disabled={disabled}
      className="rounded-md border border-border bg-panel2 px-3 py-1.5 text-xs text-ink hover:bg-border disabled:opacity-40 disabled:cursor-not-allowed"
      title="Download session JSON"
    >
      Export
    </button>
  );
}
