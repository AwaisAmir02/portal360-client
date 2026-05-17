"use client";

import { EmailDetail } from "@/components/communication/email-center/EmailDetail";

type EmailPreviewProps = {
  messageId: string | null;
  onClose: () => void;
  onReply: (messageId: string) => void;
};

export function EmailPreview({ messageId, onClose, onReply }: EmailPreviewProps) {
  return (
    <div className="min-w-0 flex-[1.5] bg-background">
      <EmailDetail
        messageId={messageId}
        onClose={onClose}
        onReply={onReply}
        onReplyAll={onReply}
        onForward={onReply}
        onEditDraft={onReply}
      />
    </div>
  );
}
