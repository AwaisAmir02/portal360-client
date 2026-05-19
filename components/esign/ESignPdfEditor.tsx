"use client";
import React, { useState, useRef, useCallback, useEffect } from "react";
import {
  PenLine, Type, Calendar, CheckSquare, Hash, Trash2, Copy, Move,
  User, Mail, Building2, Briefcase, Phone, FileUp, Link2, Calculator,
  List, ChevronDown, Circle, Stamp, AtSign, Clock,
} from "lucide-react";

export type FieldType =
  | "signature" | "initials" | "stamp"
  | "full_name" | "email_field" | "title" | "company"
  | "date" | "date_signed" | "date_custom"
  | "text" | "number" | "phone" | "ssn_tfn"
  | "checkbox" | "radio_group" | "dropdown"
  | "attachment" | "formula" | "hyperlink";

export interface PlacedField {
  fieldId: string;
  type: FieldType;
  label: string;
  required: boolean;
  assignedTo: string;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  properties?: Record<string, unknown>;
}

interface Signer {
  name: string;
  email: string;
}

interface Props {
  pdfUrl: string;
  signers: Signer[];
  initialFields?: PlacedField[];
  onChange: (fields: PlacedField[]) => void;
  pageCount?: number;
}

const FIELD_CATEGORIES = [
  {
    label: "Signature",
    fields: [
      { type: "signature" as FieldType, label: "Signature", icon: PenLine, w: 32, h: 10, color: "#2563eb" },
      { type: "initials" as FieldType, label: "Initials", icon: Hash, w: 16, h: 8, color: "#7c3aed" },
      { type: "stamp" as FieldType, label: "Stamp", icon: Stamp, w: 18, h: 8, color: "#6d28d9" },
    ],
  },
  {
    label: "Identity",
    fields: [
      { type: "full_name" as FieldType, label: "Full Name", icon: User, w: 28, h: 6, color: "#0f766e" },
      { type: "email_field" as FieldType, label: "Email", icon: AtSign, w: 28, h: 6, color: "#0369a1" },
      { type: "title" as FieldType, label: "Title", icon: Briefcase, w: 22, h: 6, color: "#92400e" },
      { type: "company" as FieldType, label: "Company", icon: Building2, w: 28, h: 6, color: "#1e40af" },
    ],
  },
  {
    label: "Date",
    fields: [
      { type: "date" as FieldType, label: "Date", icon: Calendar, w: 22, h: 6, color: "#0891b2" },
      { type: "date_signed" as FieldType, label: "Date Signed", icon: Clock, w: 22, h: 6, color: "#0e7490" },
      { type: "date_custom" as FieldType, label: "Date (Custom)", icon: Calendar, w: 22, h: 6, color: "#155e75" },
    ],
  },
  {
    label: "Input",
    fields: [
      { type: "text" as FieldType, label: "Text", icon: Type, w: 28, h: 6, color: "#059669" },
      { type: "number" as FieldType, label: "Number", icon: Hash, w: 18, h: 6, color: "#047857" },
      { type: "phone" as FieldType, label: "Phone", icon: Phone, w: 22, h: 6, color: "#065f46" },
      { type: "ssn_tfn" as FieldType, label: "TFN / SSN", icon: Hash, w: 22, h: 6, color: "#7f1d1d" },
    ],
  },
  {
    label: "Choice",
    fields: [
      { type: "checkbox" as FieldType, label: "Checkbox", icon: CheckSquare, w: 6, h: 6, color: "#d97706" },
      { type: "radio_group" as FieldType, label: "Radio Group", icon: Circle, w: 22, h: 16, color: "#b45309" },
      { type: "dropdown" as FieldType, label: "Dropdown", icon: ChevronDown, w: 28, h: 6, color: "#92400e" },
    ],
  },
  {
    label: "Other",
    fields: [
      { type: "attachment" as FieldType, label: "Attachment", icon: FileUp, w: 24, h: 8, color: "#6b7280" },
      { type: "formula" as FieldType, label: "Formula", icon: Calculator, w: 22, h: 6, color: "#4338ca" },
      { type: "hyperlink" as FieldType, label: "Hyperlink", icon: Link2, w: 24, h: 5, color: "#1d4ed8" },
    ],
  },
];

const FIELD_TYPES = FIELD_CATEGORIES.flatMap((c) => c.fields);

const SIGNER_COLORS = [
  { bg: "#dbeafe", border: "#2563eb", text: "#1d4ed8", light: "#eff6ff" },
  { bg: "#f3e8ff", border: "#9333ea", text: "#7e22ce", light: "#faf5ff" },
  { bg: "#dcfce7", border: "#16a34a", text: "#15803d", light: "#f0fdf4" },
  { bg: "#fff7ed", border: "#ea580c", text: "#c2410c", light: "#fff7ed" },
];

let fieldCounter = 1;

const ESignPdfEditor: React.FC<Props> = ({
  pdfUrl, signers, initialFields = [], onChange, pageCount = 1
}) => {
  const [fields, setFields] = useState<PlacedField[]>(initialFields);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draggingField, setDraggingField] = useState<{
    id: string; grabOffsetX: number; grabOffsetY: number;
  } | null>(null);
  const [resizingField, setResizingField] = useState<{
    id: string; startX: number; startY: number; origW: number; origH: number;
  } | null>(null);
  const [dragType, setDragType] = useState<typeof FIELD_TYPES[0] | null>(null);
  const pageRefs = useRef<Record<number, HTMLDivElement | null>>({});

  useEffect(() => { onChange(fields); }, [fields, onChange]);

  const getPageRect = (page: number) =>
    pageRefs.current[page]?.getBoundingClientRect() || null;

  const handleToolbarDragStart = (e: React.DragEvent, ft: typeof FIELD_TYPES[0]) => {
    setDragType(ft);
    e.dataTransfer.setData("text/plain", ft.type);
    e.dataTransfer.effectAllowed = "copy";
  };

  const handlePageDrop = useCallback((e: React.DragEvent, page: number) => {
    e.preventDefault();
    if (!dragType) return;
    const rect = getPageRect(page);
    if (!rect) return;
    const xPct = Math.max(0, Math.min(100 - dragType.w, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(0, Math.min(100 - dragType.h, ((e.clientY - rect.top) / rect.height) * 100));
    const id = `field_${Date.now()}_${fieldCounter++}`;
    const newField: PlacedField = {
      fieldId: id, type: dragType.type,
      label: `${dragType.label} ${fields.filter(f => f.type === dragType.type).length + 1}`,
      required: dragType.type === "signature" || dragType.type === "initials",
      assignedTo: signers[0]?.email || "", page, x: xPct, y: yPct,
      width: dragType.w, height: dragType.h,
    };
    setFields(prev => [...prev, newField]);
    setSelectedId(id);
    setDragType(null);
  }, [dragType, signers, fields]);

  const handleFieldMouseDown = (e: React.MouseEvent, fieldId: string) => {
    e.stopPropagation(); e.preventDefault();
    const field = fields.find(f => f.fieldId === fieldId);
    if (!field) return;
    setSelectedId(fieldId);
    const rect = getPageRect(field.page);
    if (!rect) return;
    setDraggingField({
      id: fieldId,
      grabOffsetX: (e.clientX - rect.left) - (field.x / 100) * rect.width,
      grabOffsetY: (e.clientY - rect.top) - (field.y / 100) * rect.height,
    });
  };

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (draggingField) {
      const field = fields.find(f => f.fieldId === draggingField.id);
      if (!field) return;
      const rect = getPageRect(field.page);
      if (!rect) return;
      setFields(prev => prev.map(f => f.fieldId === draggingField.id ? {
        ...f,
        x: Math.max(0, Math.min(100 - f.width, ((e.clientX - rect.left - draggingField.grabOffsetX) / rect.width) * 100)),
        y: Math.max(0, Math.min(100 - f.height, ((e.clientY - rect.top - draggingField.grabOffsetY) / rect.height) * 100)),
      } : f));
    }
    if (resizingField) {
      const field = fields.find(f => f.fieldId === resizingField.id);
      if (!field) return;
      const rect = getPageRect(field.page);
      if (!rect) return;
      setFields(prev => prev.map(f => f.fieldId === resizingField.id ? {
        ...f,
        width: Math.max(6, resizingField.origW + ((e.clientX - resizingField.startX) / rect.width) * 100),
        height: Math.max(4, resizingField.origH + ((e.clientY - resizingField.startY) / rect.height) * 100),
      } : f));
    }
  }, [draggingField, resizingField, fields]);

  const handleMouseUp = useCallback(() => {
    setDraggingField(null);
    setResizingField(null);
  }, []);

  useEffect(() => {
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => { window.removeEventListener("mousemove", handleMouseMove); window.removeEventListener("mouseup", handleMouseUp); };
  }, [handleMouseMove, handleMouseUp]);

  const deleteField = (id: string) => { setFields(prev => prev.filter(f => f.fieldId !== id)); if (selectedId === id) setSelectedId(null); };
  const duplicateField = (id: string) => {
    const field = fields.find(f => f.fieldId === id);
    if (!field) return;
    const nf = { ...field, fieldId: `field_${Date.now()}_${fieldCounter++}`, x: Math.min(100 - field.width, field.x + 2), y: Math.min(100 - field.height, field.y + 2) };
    setFields(prev => [...prev, nf]);
    setSelectedId(nf.fieldId);
  };
  const updateField = (id: string, updates: Partial<PlacedField>) =>
    setFields(prev => prev.map(f => f.fieldId === id ? { ...f, ...updates } : f));

  const selectedField = fields.find(f => f.fieldId === selectedId);
  const pages = Array.from({ length: Math.max(1, pageCount) }, (_, i) => i + 1);

  return (
    <div className="flex h-full overflow-hidden rounded-xl border border-default-200 bg-default-50">
      <div className="w-56 flex-shrink-0 border-r border-default-200 bg-background flex flex-col">
        <div className="px-4 py-3 border-b border-default-100">
          <p className="text-[10px] font-black text-default-400 uppercase tracking-widest">Properties</p>
        </div>
        {selectedField ? (
          <div className="flex-1 p-4 space-y-4 overflow-y-auto">
            {(() => {
              const ft = FIELD_TYPES.find(t => t.type === selectedField.type);
              const Icon = ft?.icon || PenLine;
              return (
                <div className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-bold"
                  style={{ background: `${ft?.color}18`, color: ft?.color, border: `1px solid ${ft?.color}30` }}>
                  <Icon className="h-3.5 w-3.5" />{selectedField.type}
                </div>
              );
            })()}
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-default-400 uppercase tracking-widest">Label</label>
              <input value={selectedField.label}
                onChange={e => updateField(selectedField.fieldId, { label: e.target.value })}
                className="w-full text-xs border border-default-200 rounded-lg px-2.5 py-1.5 bg-default-50 outline-none focus:ring-2 focus:ring-primary" />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-default-400 uppercase tracking-widest">Assign To</label>
              <select value={selectedField.assignedTo}
                onChange={e => updateField(selectedField.fieldId, { assignedTo: e.target.value })}
                className="w-full text-xs border border-default-200 rounded-lg px-2.5 py-1.5 bg-default-50 outline-none focus:ring-2 focus:ring-primary">
                <option value="">Anyone</option>
                {signers.map(s => <option key={s.email} value={s.email}>{s.name || s.email}</option>)}
              </select>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-default-600">Required</span>
              <button onClick={() => updateField(selectedField.fieldId, { required: !selectedField.required })}
                className={`h-5 w-9 rounded-full transition-colors relative ${selectedField.required ? "bg-primary" : "bg-default-200"}`}>
                <div className={`absolute top-0.5 h-4 w-4 bg-white rounded-full shadow transition-transform ${selectedField.required ? "translate-x-4" : "translate-x-0.5"}`} />
              </button>
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-black text-default-400 uppercase tracking-widest">Page</label>
              <select value={selectedField.page}
                onChange={e => updateField(selectedField.fieldId, { page: parseInt(e.target.value) })}
                className="w-full text-xs border border-default-200 rounded-lg px-2.5 py-1.5 bg-default-50 outline-none focus:ring-2 focus:ring-primary">
                {pages.map(p => <option key={p} value={p}>Page {p}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[["X", selectedField.x.toFixed(1) + "%"], ["Y", selectedField.y.toFixed(1) + "%"], ["W", selectedField.width.toFixed(1) + "%"], ["H", selectedField.height.toFixed(1) + "%"]].map(([l, v]) => (
                <div key={l} className="bg-default-50 rounded-lg p-2 text-center">
                  <p className="text-[9px] font-black text-default-400 uppercase">{l}</p>
                  <p className="text-xs font-mono font-bold">{v}</p>
                </div>
              ))}
            </div>
            <button onClick={() => deleteField(selectedField.fieldId)}
              className="w-full flex items-center justify-center gap-2 py-2 text-xs font-semibold text-danger border border-danger-200 rounded-lg hover:bg-danger-50 transition-colors">
              <Trash2 className="h-3.5 w-3.5" /> Remove Field
            </button>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <div className="p-4 bg-default-100 rounded-2xl mb-3">
              <PenLine className="h-8 w-8 text-default-300" />
            </div>
            <p className="text-xs font-semibold text-default-400">Select a field to edit</p>
            <p className="text-[11px] text-default-300 mt-1">Or drag a field onto the document</p>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6" onClick={() => setSelectedId(null)}>
        {pages.map(page => (
          <div key={page} className="mx-auto" style={{ maxWidth: 720 }}>
            {pageCount > 1 && (
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs font-semibold text-default-400 uppercase tracking-wider">Page {page}</span>
                <div className="flex-1 h-px bg-default-200" />
              </div>
            )}
            <div ref={el => { pageRefs.current[page] = el; }}
              className="relative w-full bg-white shadow-xl rounded-lg overflow-hidden"
              style={{ paddingBottom: "129.4%", cursor: dragType ? "crosshair" : "default" }}
              onDragOver={e => e.preventDefault()}
              onDrop={e => handlePageDrop(e, page)}
              onClick={e => { e.stopPropagation(); setSelectedId(null); }}>
              <iframe src={`${pdfUrl}#page=${page}&toolbar=0&navpanes=0&scrollbar=0`}
                className="absolute inset-0 w-full h-full border-none"
                title={`Page ${page}`} style={{ pointerEvents: "none" }} />
              <div className="absolute inset-0 z-10 bg-transparent" />
              {dragType && (
                <div className="absolute inset-0 border-4 border-dashed border-primary bg-primary/5 flex items-center justify-center pointer-events-none z-10 rounded-lg">
                  <div className="bg-primary text-white rounded-xl px-4 py-2 text-sm font-bold shadow-lg">
                    Drop "{dragType.label}" here
                  </div>
                </div>
              )}
              {fields.filter(f => f.page === page).map(field => {
                const signerIdx = signers.findIndex(s => s.email === field.assignedTo);
                const color = SIGNER_COLORS[Math.max(0, signerIdx) % SIGNER_COLORS.length];
                const isSelected = selectedId === field.fieldId;
                const ft = FIELD_TYPES.find(t => t.type === field.type);
                const Icon = ft?.icon || PenLine;
                return (
                  <div key={field.fieldId} className="absolute group"
                    style={{ left: `${field.x}%`, top: `${field.y}%`, width: `${field.width}%`, height: `${field.height}%`, zIndex: isSelected ? 50 : 30 }}
                    onMouseDown={e => handleFieldMouseDown(e, field.fieldId)}
                    onClick={e => { e.stopPropagation(); setSelectedId(field.fieldId); }}>
                    <div className="w-full h-full flex items-center justify-center rounded select-none transition-all"
                      style={{ background: color.light, border: `2px solid ${isSelected ? ft?.color || color.border : color.border}`, boxShadow: isSelected ? `0 0 0 3px ${color.bg}` : "none", cursor: "move", opacity: 0.92 }}>
                      <div className="flex items-center gap-1 px-1.5 overflow-hidden">
                        <Icon className="h-3 w-3 flex-shrink-0" style={{ color: ft?.color || color.text }} />
                        <span className="text-[10px] font-bold truncate" style={{ color: color.text }}>{field.label}</span>
                        {field.required && <span className="text-[8px] font-black" style={{ color: ft?.color }}>*</span>}
                      </div>
                    </div>
                    {isSelected && (<>
                      <button className="absolute -top-3 -right-3 h-6 w-6 rounded-full bg-danger text-white flex items-center justify-center shadow-lg hover:bg-danger-600 z-50"
                        onMouseDown={e => { e.stopPropagation(); deleteField(field.fieldId); }}>
                        <Trash2 className="h-3 w-3" />
                      </button>
                      <button className="absolute -top-3 -left-3 h-6 w-6 rounded-full bg-primary text-white flex items-center justify-center shadow-lg hover:bg-primary-600 z-50"
                        onMouseDown={e => { e.stopPropagation(); duplicateField(field.fieldId); }}>
                        <Copy className="h-3 w-3" />
                      </button>
                      <div className="absolute -bottom-1.5 -right-1.5 h-4 w-4 bg-white border-2 rounded-sm cursor-se-resize z-50"
                        style={{ borderColor: ft?.color || color.border }}
                        onMouseDown={e => { e.stopPropagation(); e.preventDefault(); setResizingField({ id: field.fieldId, startX: e.clientX, startY: e.clientY, origW: field.width, origH: field.height }); }} />
                    </>)}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="w-52 flex-shrink-0 border-l border-default-200 bg-background flex flex-col">
        <div className="px-4 py-3 border-b border-default-100">
          <p className="text-[10px] font-black text-default-400 uppercase tracking-widest">Field Types</p>
          <p className="text-xs text-default-400 mt-0.5">Drag onto document</p>
        </div>
        <div className="flex-1 p-2 overflow-y-auto space-y-3">
          {FIELD_CATEGORIES.map((cat) => (
            <div key={cat.label}>
              <p className="mb-1 px-1 text-[9px] font-black uppercase tracking-widest text-muted-foreground">
                {cat.label}
              </p>
              <div className="space-y-1">
                {cat.fields.map((ft) => {
                  const Icon = ft.icon;
                  return (
                    <div
                      key={ft.type}
                      draggable
                      onDragStart={(e) => handleToolbarDragStart(e, ft)}
                      className="flex cursor-grab items-center gap-2 rounded-lg border border-default-200 bg-default-50 px-2.5 py-1.5 transition-all hover:border-primary hover:bg-primary-50 active:cursor-grabbing group select-none"
                      style={{ borderLeftColor: ft.color, borderLeftWidth: 3 }}
                    >
                      <Icon className="size-3.5 shrink-0" style={{ color: ft.color }} />
                      <span className="flex-1 text-[11px] font-semibold text-default-700">{ft.label}</span>
                      <Move className="size-3 text-default-300 group-hover:text-default-400" />
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        {signers.length > 0 && (
          <div className="border-t border-default-100 p-3 space-y-1.5">
            <p className="text-[10px] font-black text-default-400 uppercase tracking-widest mb-2">Signers</p>
            {signers.map((s, i) => {
              const color = SIGNER_COLORS[i % SIGNER_COLORS.length];
              return (
                <div key={s.email} className="flex items-center gap-2 text-xs">
                  <div className="h-5 w-5 rounded-full flex items-center justify-center text-[10px] font-black flex-shrink-0"
                    style={{ background: color.bg, color: color.text, border: `1.5px solid ${color.border}` }}>
                    {s.name?.[0]?.toUpperCase() || "?"}
                  </div>
                  <span className="truncate text-default-700 font-medium">{s.name || s.email}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default ESignPdfEditor;