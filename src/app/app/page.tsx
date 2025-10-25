"use client";

import { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import {
  addDoc,
  collection,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  doc,
  where,
} from "firebase/firestore";
import { useRouter } from "next/navigation";
import Link from "next/link";
import LabelsPanel, { useLabels } from "./LabelsPanel";

type List = { id: string; name: string; createdAt?: any };
type Task = {
  id: string;
  title: string;
  status?: "todo" | "doing" | "done";
  listId?: string | null;
  labels?: string[]; // array of label IDs
  createdAt?: any;
  dueDate?: any | null; // Firestore Timestamp | null
};

export default function AppHome() {
  const [user, setUser] = useState<User | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [lists, setLists] = useState<List[]>([]);
  const [selectedListId, setSelectedListId] = useState<string | "all">("all");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [dueDateInput, setDueDateInput] = useState<string>(""); // yyyy-mm-dd
  const router = useRouter();

  // Auth gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      if (!u) router.replace("/auth");
      setUser(u);
    });
    return () => unsub();
  }, [router]);

  // Labels hook (per user)
  const labels = useLabels(user?.uid || null);

  // Subscribe to Lists
  useEffect(() => {
    if (!user) return;
    const listsRef = collection(db, `users/${user.uid}/lists`);
    const q = query(listsRef, orderBy("name", "asc"));
    const unsub = onSnapshot(q, (snap) => {
      const next: List[] = [];
      snap.forEach((d) => next.push({ id: d.id, ...(d.data() as any) }));
      setLists(next);
    });
    return () => unsub();
  }, [user]);

  // Subscribe to Tasks (filtered by selected list)
  useEffect(() => {
    if (!user) return;
    const base = collection(db, `users/${user.uid}/tasks`);
    const qy =
      selectedListId === "all"
        ? query(base, orderBy("createdAt", "desc"))
        : query(base, where("listId", "==", selectedListId), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(qy, (snap) => {
      const next: Task[] = [];
      snap.forEach((d) => next.push({ id: d.id, ...(d.data() as any) }));
      setTasks(next);
    });
    return () => unsub();
  }, [user, selectedListId]);

  // label selection for new task
  const [chosenLabelIds, setChosenLabelIds] = useState<string[]>([]);
  function toggleChosen(id: string) {
    setChosenLabelIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  const canAdd = useMemo(() => newTitle.trim().length > 0 && !!user, [newTitle, user]);

  async function addTask() {
    if (!user || !canAdd) return;
    const dueDate = dueDateInput ? new Date(dueDateInput) : null; // Firestore will store as Timestamp
    await addDoc(collection(db, `users/${user.uid}/tasks`), {
      title: newTitle.trim(),
      status: "todo",
      listId: selectedListId === "all" ? null : selectedListId,
      labels: chosenLabelIds,
      dueDate, // optional
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    setNewTitle("");
    setChosenLabelIds([]);
    setDueDateInput("");
  }

  async function toggleDone(t: Task) {
    if (!user) return;
    const nextStatus = t.status === "done" ? "todo" : "done";
    await updateDoc(doc(db, `users/${user.uid}/tasks/${t.id}`), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  }

  async function createList() {
    if (!user) return;
    const name = prompt("New list name:");
    if (!name) return;
    const ref = await addDoc(collection(db, `users/${user.uid}/lists`), {
      name: name.trim(),
      createdAt: serverTimestamp(),
    });
    setSelectedListId(ref.id);
  }

  // helper
  function formatDue(ts: any | null | undefined) {
    if (!ts) return "";
    const d = typeof ts?.toDate === "function" ? ts.toDate() : new Date(ts);
    return d.toLocaleDateString();
  }
  const labelById = (id: string) => labels.find((l) => l.id === id);

  if (!user) return <div className="p-6">Checking sign-in…</div>;

  return (
    <div className="p-6 space-y-6 max-w-4xl">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold">
            Welcome, {user.displayName || user.email}
          </h1>
          <span className="text-sm text-gray-500">Lists, Labels & Tasks</span>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/board" className="rounded-md border px-3 py-2 text-sm">
            Board
          </Link>
          <button
            onClick={async () => {
              const { doSignOut } = await import("@/lib/auth-helpers");
              await doSignOut();
              router.replace("/auth");
            }}
            className="rounded-md border px-3 py-2"
          >
            Sign out
          </button>
        </div>
      </div>

      {/* Lists selector */}
      <div className="flex items-center gap-2">
        <select
          value={selectedListId}
          onChange={(e) => setSelectedListId(e.target.value as any)}
          className="rounded-md border px-3 py-2"
        >
          <option value="all">All lists</option>
          {lists.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
        </select>
        <button onClick={createList} className="rounded-md border px-3 py-2">
          + New List
        </button>
      </div>

      {/* Add Task */}
      <div className="space-y-3 rounded-md border p-3">
        <div className="flex flex-col md:flex-row gap-2 md:items-center">
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder={
              selectedListId === "all" ? "Add a task…" : `Add a task to this list…`
            }
            className="flex-1 rounded-md border px-3 py-2"
          />
          {/* due date picker */}
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={dueDateInput}
              onChange={(e) => setDueDateInput(e.target.value)}
              className="rounded-md border px-3 py-2 text-sm"
              title="Due date"
            />
            <button
              type="button"
              onClick={() => setDueDateInput(new Date().toISOString().slice(0, 10))}
              className="rounded-md border px-2 py-2 text-sm"
              title="Set due date to today"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setDueDateInput("")}
              className="rounded-md border px-2 py-2 text-sm"
              title="Clear due date"
            >
              Clear
            </button>
          </div>
          <button
            onClick={addTask}
            disabled={!canAdd}
            className="rounded-md bg-black text-white px-4 py-2 disabled:opacity-50"
          >
            Add
          </button>
        </div>

        {/* Label chooser (clean & simple) */}
        <div className="flex flex-wrap items-center gap-2">
          {labels.map((l) => {
            const active = chosenLabelIds.includes(l.id);
            return (
              <button
                key={l.id}
                onClick={() => toggleChosen(l.id)}
                className={`inline-flex items-center gap-2 rounded-full border px-2 py-1 text-xs ${
                  active ? "ring-2 ring-black" : ""
                }`}
                title={l.name}
              >
                <span
                  className="inline-block h-3 w-3 rounded-full"
                  style={{ background: l.color }}
                />
                {l.name}
              </button>
            );
          })}
          {labels.length === 0 && (
            <span className="text-xs text-gray-500">
              No labels yet — create some below.
            </span>
          )}
        </div>
      </div>

      {/* Tasks list */}
      <ul className="space-y-2">
        {tasks.map((t) => (
          <li key={t.id} className="flex items-center justify-between rounded-md border px-3 py-2">
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={t.status === "done"}
                onChange={() => toggleDone(t)}
              />
              <div>
                <div className={t.status === "done" ? "line-through text-gray-500" : ""}>
                  {t.title}
                </div>
                {/* labels for this task */}
                <div className="mt-1 flex flex-wrap gap-1">
                  {(t.labels || []).map((id) => {
                    const L = labelById(id);
                    if (!L) return null;
                    return (
                      <span
                        key={id}
                        className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px]"
                        title={L.name}
                      >
                        <span
                          className="inline-block h-2.5 w-2.5 rounded-full"
                          style={{ background: L.color }}
                        />
                        {L.name}
                      </span>
                    );
                  })}
                </div>
                {/* due date display */}
                {t.dueDate && (
                  <div className="mt-1 text-xs text-gray-500">Due: {formatDue(t.dueDate)}</div>
                )}
              </div>
            </div>
            <span className="text-xs uppercase">{t.status || "todo"}</span>
          </li>
        ))}
      </ul>

      {/* Labels panel (create new labels with custom color picker) */}
      <LabelsPanel uid={user.uid} />
    </div>
  );
}