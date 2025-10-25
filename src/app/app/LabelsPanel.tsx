"use client";

import { useEffect, useMemo, useState } from "react";
import {
  addDoc,
  collection,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "@/lib/firebase";

export type Label = { id: string; name: string; color: string; createdAt?: any };

export function useLabels(uid?: string | null) {
  const [labels, setLabels] = useState<Label[]>([]);
  useEffect(() => {
    if (!uid) return;
    const ref = collection(db, `users/${uid}/labels`);
    const q = query(ref, orderBy("name"));
    const unsub = onSnapshot(q, (snap) => {
      const next: Label[] = [];
      snap.forEach((d) => next.push({ id: d.id, ...(d.data() as any) }));
      setLabels(next);
    });
    return () => unsub();
  }, [uid]);
  return labels;
}

export default function LabelsPanel({
  uid,
  onCreated,
}: {
  uid: string;
  onCreated?: () => void;
}) {
  const labels = useLabels(uid);
  const [name, setName] = useState("");
  const [color, setColor] = useState("#7c3aed"); // nice purple default

  const canCreate = useMemo(() => name.trim().length > 0, [name]);

  async function createLabel() {
    if (!canCreate) return;
    await addDoc(collection(db, `users/${uid}/labels`), {
      name: name.trim(),
      color,
      createdAt: serverTimestamp(),
    });
    setName("");
    onCreated?.();
  }

  return (
    <div className="rounded-md border p-3 space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">Labels</h3>
      </div>

      {/* existing labels */}
      <div className="flex flex-wrap gap-2">
        {labels.map((l) => (
          <span
            key={l.id}
            className="inline-flex items-center gap-2 rounded-full border px-2 py-1 text-xs"
          >
            <span
              className="inline-block h-3 w-3 rounded-full"
              style={{ background: l.color }}
            />
            {l.name}
          </span>
        ))}
        {labels.length === 0 && (
          <span className="text-xs text-gray-500">No labels yet.</span>
        )}
      </div>

      {/* create */}
      <div className="flex items-center gap-2">
        <input
          type="color"
          value={color}
          onChange={(e) => setColor(e.target.value)}
          className="h-9 w-12 cursor-pointer rounded border bg-white"
          title="Pick a color"
        />
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Label name (e.g., Work)"
          className="flex-1 rounded-md border px-3 py-2 text-sm"
        />
        <button
          onClick={createLabel}
          disabled={!canCreate}
          className="rounded-md bg-black text-white px-3 py-2 text-sm disabled:opacity-50"
        >
          Add
        </button>
      </div>
    </div>
  );
}