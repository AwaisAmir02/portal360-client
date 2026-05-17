export const CHAT_RICH_PREFIX = "chat_rich:v1:";

export type ParsedChatMessage = {
  body: string;
  messageType: "text" | "file" | "voice";
  attachments: Array<{
    fileName: string;
    fileUrl: string;
    mimeType?: string | null;
    sizeBytes?: number | null;
  }>;
};

function normalizeAttachments(
  raw: unknown,
): ParsedChatMessage["attachments"] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((a): a is Record<string, unknown> => Boolean(a && typeof a === "object"))
    .map((a) => ({
      fileName: typeof a.fileName === "string" ? a.fileName.trim() : "",
      fileUrl: typeof a.fileUrl === "string" ? a.fileUrl.trim() : "",
      mimeType:
        typeof a.mimeType === "string" ? a.mimeType.trim() || null : null,
      sizeBytes:
        typeof a.sizeBytes === "number" && Number.isFinite(a.sizeBytes)
          ? a.sizeBytes
          : null,
    }))
    .filter((a) => a.fileName && a.fileUrl)
    .slice(0, 5);
}

function parseRichPayload(raw: string): ParsedChatMessage | null {
  try {
    const parsed = JSON.parse(raw) as {
      body?: unknown;
      messageType?: unknown;
      attachments?: unknown;
    };
    if (!parsed || typeof parsed !== "object") return null;
    const messageType =
      parsed.messageType === "file" || parsed.messageType === "voice"
        ? parsed.messageType
        : "text";
    const attachments = normalizeAttachments(parsed.attachments);
    return {
      body: typeof parsed.body === "string" ? parsed.body : "",
      messageType,
      attachments,
    };
  } catch {
    return null;
  }
}

/** Recover attachment metadata from corrupted / truncated rich payloads. */
function salvageBrokenRichBody(body: string): ParsedChatMessage | null {
  const storageMatch = body.match(/(\/api\/storage\/assets\/[^\s"'`,]+)/);
  if (!storageMatch) return null;

  const fileUrl = storageMatch[1]!;
  const mimeMatch = body.match(/"mimeType"\s*:\s*"([^"]+)"/);
  const nameMatch = body.match(/"fileName"\s*:\s*"([^"]+)"/);
  const sizeMatch = body.match(/"sizeBytes"\s*:\s*(\d+)/);
  const mimeType = mimeMatch?.[1] ?? null;
  const fileName =
    nameMatch?.[1]?.trim() ||
    decodeURIComponent(fileUrl.split("/").pop() || "Attachment");

  return {
    body: "",
    messageType: mimeType?.startsWith("audio/") ? "voice" : "file",
    attachments: [
      {
        fileName,
        fileUrl,
        mimeType,
        sizeBytes: sizeMatch ? Number(sizeMatch[1]) : null,
      },
    ],
  };
}

export function resolveChatAssetHref(fileUrl: string): string {
  const trimmed = fileUrl.trim();
  if (!trimmed) return trimmed;
  if (
    trimmed.startsWith("http://") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("data:") ||
    trimmed.startsWith("blob:")
  ) {
    return trimmed;
  }
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

export function parseChatMessageBody(body: string): ParsedChatMessage | null {
  const trimmed = body.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith(CHAT_RICH_PREFIX)) {
    const rich = parseRichPayload(trimmed.slice(CHAT_RICH_PREFIX.length));
    if (rich && (rich.attachments.length > 0 || rich.messageType !== "text")) {
      return rich;
    }
    if (rich) return rich;
  }

  if (trimmed.startsWith("{") && trimmed.includes('"attachments"')) {
    const rich = parseRichPayload(trimmed);
    if (rich) return rich;
  }

  const salvaged = salvageBrokenRichBody(trimmed);
  if (salvaged) return salvaged;

  if (trimmed.startsWith("/api/storage/")) {
    const fileName = decodeURIComponent(
      trimmed.split("/").pop() || "Attachment",
    );
    return {
      body: "",
      messageType: "file",
      attachments: [{ fileName, fileUrl: trimmed, mimeType: null, sizeBytes: null }],
    };
  }

  return null;
}

export function getChatPlainBody(body: string): string {
  const rich = parseChatMessageBody(body);
  if (!rich) return body;
  if (rich.body.trim()) return rich.body;
  if (rich.attachments.length > 0) {
    return rich.attachments[0]?.fileName || "[attachment]";
  }
  return body;
}
