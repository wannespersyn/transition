"use client";

import { useRef, useState } from "react";
import { UploadIcon } from "./icons";

type UploadState = "idle" | "uploading" | "done" | "error";

export function ImportButton({ collapsed = false }: Readonly<{ collapsed?: boolean }>) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [state, setState] = useState<UploadState>("idle");
  const [message, setMessage] = useState<string>("");

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    setState("uploading");
    setMessage(`Uploading ${file.name}...`);

    try {
      const response = await fetch("/api/upload", {
        method: "POST",
        body: file,
      });

      const payload = (await response.json().catch(() => null)) as
        | { error?: string; detail?: string; metricRows?: number; workoutRows?: number }
        | null;

      if (!response.ok) {
        throw new Error(payload?.detail || payload?.error || "Upload failed");
      }

      setState("done");
      setMessage(
        `Imported ${payload?.metricRows ?? 0} metric rows and ${payload?.workoutRows ?? 0} workouts.`
      );
    } catch (error) {
      setState("error");
      setMessage(error instanceof Error ? error.message : "Upload failed");
    } finally {
      input.value = "";
    }
  }

  function openPicker() {
    if (typeof inputRef.current?.showPicker === "function") {
      inputRef.current.showPicker();
      return;
    }
    inputRef.current?.click();
  }

  return (
    <div>
      <button
        type="button"
        onClick={openPicker}
        disabled={state === "uploading"}
        title="Import export.xml"
        className={[
          "flex w-full items-center gap-3 rounded-2xl border border-[#C8F169]/30 bg-[#C8F169] py-3 text-sm font-semibold text-[#0B0F0E] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60",
          collapsed ? "justify-center px-0" : "px-3",
        ].join(" ")}
      >
        <UploadIcon size={20} />
        {!collapsed && <span>{state === "uploading" ? "Importing..." : "Import export.xml"}</span>}
      </button>

      <input
        ref={inputRef}
        type="file"
        accept=".xml,text/xml,application/xml"
        className="hidden"
        onChange={handleFileChange}
      />

      {!collapsed && message ? (
        <p
          className={[
            "mt-2 text-xs",
            state === "error" ? "text-[#E1654A]" : "text-[#C8F169]",
          ].join(" ")}
          aria-live="polite"
        >
          {message}
        </p>
      ) : null}
    </div>
  );
}
