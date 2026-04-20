"use client";

import * as React from "react";
import {
  Modal,
  ModalContent,
  ModalHeader,
  ModalBody,
  ModalFooter,
  addToast,
} from "@heroui/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CheckSquare, Calendar, User } from "lucide-react";
import { useCreateTaskMutation } from "@/hooks/use-create-task";
import { useWorksheetsListQuery } from "@/hooks/use-worksheets-list";

interface TaskCreateFromEmailModalProps {
  emailSubject: string;
  emailBody?: string;
  onClose: () => void;
}

const PRIORITY_OPTIONS = [
  { value: "LOW", label: "Low" },
  { value: "NORMAL", label: "Normal" },
  { value: "HIGH", label: "High" },
  { value: "URGENT", label: "Urgent" },
];

const DUE_PRESETS = [
  { label: "Today", days: 0 },
  { label: "Tomorrow", days: 1 },
  { label: "3 days", days: 3 },
  { label: "1 week", days: 7 },
  { label: "2 weeks", days: 14 },
];

function addDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0]!;
}

export function TaskCreateFromEmailModal({
  emailSubject,
  emailBody,
  onClose,
}: TaskCreateFromEmailModalProps) {
  const createTask = useCreateTaskMutation();
  const { data: worksheets = [] } = useWorksheetsListQuery();

  const [title, setTitle] = React.useState(emailSubject);
  const [description, setDescription] = React.useState(
    emailBody ? emailBody.slice(0, 500) : "",
  );
  const [worksheetId, setWorksheetId] = React.useState(worksheets[0]?.id ?? "");
  const [dueDate, setDueDate] = React.useState(addDays(3));
  const [priority, setPriority] = React.useState("NORMAL");

  React.useEffect(() => {
    if (worksheets.length > 0 && !worksheetId) {
      setWorksheetId(worksheets[0]!.id);
    }
  }, [worksheets]);

  async function handleCreate() {
    if (!title.trim()) {
      addToast({ title: "Title is required", color: "danger" });
      return;
    }
    if (!worksheetId) {
      addToast({ title: "Select a worksheet", color: "danger" });
      return;
    }
    createTask.mutate(
      { title: title.trim(), worksheetId, description: description.trim() || undefined },
      {
        onSuccess: () => {
          addToast({ title: "Task created", color: "success" });
          onClose();
        },
        onError: () => addToast({ title: "Failed to create task", color: "danger" }),
      },
    );
  }

  return (
    <Modal isOpen size="md" onClose={onClose}>
      <ModalContent>
        {(close) => (
          <>
            <ModalHeader className="flex items-center gap-2">
              <CheckSquare className="size-4 text-[#6366F1]" />
              Create Task from Email
            </ModalHeader>
            <ModalBody className="space-y-4">
              {/* Title */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">
                  Task Title
                </label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Task title"
                  className="h-9"
                />
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">
                  Description (optional)
                </label>
                <textarea
                  className="w-full resize-none rounded-lg border border-border/60 bg-background px-3 py-2 text-sm outline-none focus:border-[#6366F1]/50 focus:ring-1 focus:ring-[#6366F1]/30"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Add context from the email…"
                />
              </div>

              {/* Worksheet */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">
                  Worksheet / Project
                </label>
                {worksheets.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No worksheets found. Create one in Productivity Centre.
                  </p>
                ) : (
                  <select
                    className="h-9 w-full rounded-lg border border-border/60 bg-background px-3 text-sm outline-none"
                    value={worksheetId}
                    onChange={(e) => setWorksheetId(e.target.value)}
                  >
                    {worksheets.map((ws) => (
                      <option key={ws.id} value={ws.id}>
                        {ws.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {/* Due date presets */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">
                  Due Date
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {DUE_PRESETS.map((preset) => {
                    const val = addDays(preset.days);
                    return (
                      <button
                        key={preset.label}
                        onClick={() => setDueDate(val)}
                        className={`rounded-full border px-3 py-1 text-xs transition ${
                          dueDate === val
                            ? "border-[#6366F1] bg-[#6366F1] text-white"
                            : "border-border/60 text-muted-foreground hover:border-[#6366F1]/40 hover:text-foreground"
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="date"
                  className="h-9 w-full rounded-lg border border-border/60 bg-background px-3 text-sm outline-none"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>

              {/* Priority */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-muted-foreground">
                  Priority
                </label>
                <div className="flex gap-2">
                  {PRIORITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => setPriority(opt.value)}
                      className={`flex-1 rounded-lg border py-1.5 text-xs font-medium transition ${
                        priority === opt.value
                          ? opt.value === "URGENT"
                            ? "border-red-500 bg-red-500 text-white"
                            : opt.value === "HIGH"
                              ? "border-orange-500 bg-orange-500 text-white"
                              : "border-[#6366F1] bg-[#6366F1] text-white"
                          : "border-border/60 text-muted-foreground hover:border-border"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </ModalBody>
            <ModalFooter>
              <Button variant="outline" onClick={close}>
                Cancel
              </Button>
              <Button
                className="bg-[#6366F1] text-white hover:bg-[#4F52D9]"
                onClick={handleCreate}
                disabled={createTask.isPending || !worksheetId}
              >
                {createTask.isPending ? "Creating…" : "Create Task"}
              </Button>
            </ModalFooter>
          </>
        )}
      </ModalContent>
    </Modal>
  );
}
