"use client";

// Request a correction to one of your own attendance records: pick the class, say what
// should change and why. The mentor for that class reviews it.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Select, Textarea } from "@/components/ui";
import { apiSend, errorMessage } from "@/lib/client/api";

export type AppealRecord = { id: string; label: string; status: string };

const STATUSES = [
  { value: "PRESENT", label: "Present" },
  { value: "LATE", label: "Late" },
  { value: "EXCUSED", label: "Excused" },
  { value: "ABSENT", label: "Absent" },
];

export function AppealForm({ records }: { records: AppealRecord[] }) {
  const router = useRouter();
  const [attendanceId, setAttendanceId] = useState("");
  const [requestedStatus, setRequestedStatus] = useState("");
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const selected = records.find((r) => r.id === attendanceId);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!attendanceId) {
      setError("Choose the class you want corrected.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      await apiSend(`/api/student/attendance/${attendanceId}/appeal`, "POST", { reason, requestedStatus });
      setDone(true);
      setReason("");
      setAttendanceId("");
      setRequestedStatus("");
      router.refresh();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div>
        <label htmlFor="appeal-class" className="mb-1 block text-sm font-medium text-ink">Class</label>
        <Select id="appeal-class" value={attendanceId} onChange={(e) => { setAttendanceId(e.target.value); setDone(false); }} required>
          <option value="">Select a class…</option>
          {records.map((record) => (
            <option key={record.id} value={record.id}>{record.label} — marked {record.status.toLowerCase()}</option>
          ))}
        </Select>
      </div>
      <div>
        <label htmlFor="appeal-status" className="mb-1 block text-sm font-medium text-ink">It should say</label>
        <Select id="appeal-status" value={requestedStatus} onChange={(e) => setRequestedStatus(e.target.value)} required>
          <option value="">Select the correct status…</option>
          {STATUSES.filter((s) => !selected || s.value !== selected.status).map((s) => (
            <option key={s.value} value={s.value}>{s.label}</option>
          ))}
        </Select>
      </div>
      <div>
        <label htmlFor="appeal-reason" className="mb-1 block text-sm font-medium text-ink">What happened?</label>
        <Textarea
          id="appeal-reason"
          rows={3}
          required
          minLength={10}
          maxLength={2000}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="I joined two minutes late because the class link was changed, and the system marked me absent."
        />
        <p className="mt-1 text-xs text-muted">At least 10 characters. Only the mentor for that class can see this.</p>
      </div>
      {error && <p role="alert" className="rounded-card border border-red/30 bg-red-50 px-4 py-3 text-sm text-red">{error}</p>}
      {done && <p role="status" className="rounded-card border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">Request sent. You will get a notification when it is reviewed.</p>}
      <div>
        <Button type="submit" disabled={pending || records.length === 0}>{pending ? "Sending…" : "Send request"}</Button>
      </div>
    </form>
  );
}
