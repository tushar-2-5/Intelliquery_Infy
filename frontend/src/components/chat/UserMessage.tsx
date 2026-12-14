import React from "react";
import type { Message } from "../../types";

interface UserMessageProps {
  message: Message;
}

export const UserMessage: React.FC<UserMessageProps> = ({ message }) => {
  return (
    <div className="flex justify-end animate-msg-in">
      <div className="max-w-[70%] rounded-3xl bg-surface px-4 py-2.5 text-txt text-[15px] leading-relaxed whitespace-pre-wrap break-words">
        {message.content}
      </div>
    </div>
  );
};
