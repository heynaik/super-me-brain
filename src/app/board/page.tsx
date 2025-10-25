"use client";

import { useEffect, useMemo, useState } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { auth, db } from "@/lib/firebase";
import {
  collection,
  onSnapshot,
  orderBy,
  query,
  where,
  updateDoc,
  doc,
} from "firebase/firestore";
import Link from "next/link";
import { addDays, format, startOfDay } from "date-fns";
import {
  DndContext,
  DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

type Task = {
  id: string;
  title: string;
  status?: "todo" | "doing" | "done";
  listId?: string | null;
  labels?: string[];
  createdAt?: any;
  dueDate?: any | null; // Firestore Timestamp | null
};

// --- helpers
function dayKey(d: Date) {
  return format(d, "yyyy-MM-dd");
}
function sameDay(a?: Date, b?: Date) {
  if (!a || !b) return false;
  return a.toDateString() === b.toDateString();
}
function toDate(ts: any | null): Date | null {
  if (!ts) return null;
  if (typeof ts.toDate === "function") return ts.toDate();
  return new Date(ts);
}

// --- Sortable row
function SortableTask({ task }: { task: Task }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: task.id,
  });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };
  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="rounded-md border px-3 py-2 bg-white"
    >
      <div className="text-sm">{task.title}</div>
      <div className="text-[10px] uppercase text-gray-500">{task.status || "todo"}</div>
    </div>
  );
}

export default function BoardPage() {
  const [user, setUser] = useState<User | null>(null);
  const [focusToday, setFocusToday] = useState(false);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));

  // auth gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setUser(u));
    return () => unsub();
  }, []);

  // days = today ± 3
  const today = startOfDay(new Date());
  const days = useMemo(() => {
    if (focusToday) return [today];
    return Array.from({ length: 7 }).map((_, i) => addDays(today, i - 3));
  }, [today, focusToday]);

  // subscribe to tasks whose dueDate is within range (inclusive)
  const [tasks, setTasks] = useState<Task[]>([]);
  useEffect(() => {
    if (!user) return;
    const start = days[0];
    const end = addDays(days[days.length - 1], 1); // next day for <= query
    const ref = collection(db, `users/${user.uid}/tasks`);
    const qy = query(
      ref,
      where("dueDate", ">=", start),
      where("dueDate", "<", end),
      orderBy("dueDate", "asc")
    );
    const unsub = onSnapshot(qy, (snap) => {
      const next: Task[] = [];
      snap.forEach((d) => next.push({ id: d.id, ...(d.data() as any) }));
      setTasks(next);
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, focusToday]); // re-run when window changes

  // client-side mapping by day key
  const tasksByDay = useMemo(() => {
    const map: Record<string, Task[]> = {};
    days.forEach((d) => (map[dayKey(d)] = []));
    tasks.forEach((t) => {
      const d = toDate(t.dueDate);
      if (!d) return;
      const key = dayKey(d);
      if (!map[key]) map[key] = [];
      map[key].push(t);
    });
    return map;
  }, [tasks, days]);

  async function onDragEnd(ev: DragEndEvent) {
    const activeId = ev.active?.id as string | undefined;
    const overId = ev.over?.id as string | undefined;
    if (!activeId || !overId || !user) return;

    // overId is the day key (column id)
    const targetDay = days.find((d) => dayKey(d) === overId);
    if (!targetDay) return;

    // update Firestore: set dueDate to targetDay (midnight)
    const ref = doc(db, `users/${user.uid}/tasks/${activeId}`);
    await updateDoc(ref, { dueDate: startOfDay(targetDay) as any });
  }

  return (
    <div className="p-4">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-semibold">Calendar Kanban (Today ±3)</h1>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={focusToday}
              onChange={(e) => setFocusToday(e.target.checked)}
            />
            Focus on Today
          </label>
        </div>
        <Link href="/app" className="rounded-md border px-3 py-2 text-sm">
          ← Back to Tasks
        </Link>
      </div>

      {/* columns */}
      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <div
          className="grid gap-4"
          style={{
            gridTemplateColumns: `repeat(${days.length}, minmax(220px, 1fr))`,
          }}
        >
          {days.map((d) => {
            const key = dayKey(d);
            const list = tasksByDay[key] || [];
            const header =
              sameDay(d, today) ? "Today" : format(d, "EEE, MMM d");

            return (
              <div key={key} className="rounded-lg border bg-gray-50">
                <div className="sticky top-0 z-10 border-b bg-white px-3 py-2 text-sm font-medium">
                  {header}
                </div>
                <div className="p-3 flex flex-col gap-2 min-h-[60vh]">
                  <SortableContext items={list.map((t) => t.id)} strategy={verticalListSortingStrategy}>
                    {/* make column itself a drop target by giving the column id */}
                    <div id={key} className="flex flex-col gap-2 min-h-[40px]">
                      {list.map((t) => (
                        <SortableTask key={t.id} task={t} />
                      ))}
                    </div>
                  </SortableContext>
                </div>
              </div>
            );
          })}
        </div>
      </DndContext>

      <p className="mt-4 text-xs text-gray-500">
        Tip: drag a task to another day to change its due date.
      </p>
    </div>
  );
}