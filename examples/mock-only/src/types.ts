import type { AssertToolsTyped } from "@code4mk-dev/mcp-suku-core";

export interface Message {
  readonly id: string;
  readonly from: string;
  readonly subject: string;
  readonly preview: string;
  readonly unread: boolean;
  readonly receivedAt: string;
  readonly starred: boolean;
  readonly hasAttachment: boolean;
  /** Zero or more, so the row has to cope with both. */
  readonly labels: readonly string[];
}

export interface Draft {
  readonly to: string;
  readonly subject: string;
  readonly body: string;
}

export interface Settings {
  readonly signature: string;
  readonly digest: "off" | "daily" | "weekly";
  readonly address: string;
}

declare module "@code4mk-dev/mcp-suku-core" {
  interface SukuToolMap {
    list_messages: {
      input: { folder?: "inbox" | "archive" };
      result: { messages: Message[]; unread: number };
    };
    search_messages: {
      input: { query: string };
      result: { messages: Message[]; query: string };
    };
    draft_message: {
      input: { to: string; subject?: string };
      result: { draft: Draft };
    };
    get_settings: {
      input: Record<string, never>;
      result: Settings;
    };
  }
}

/** Fails to compile if the declarations above stop taking effect. */
type _ToolsAreTyped = AssertToolsTyped<
  "list_messages" | "search_messages" | "draft_message" | "get_settings"
>;
const _toolsAreTyped: _ToolsAreTyped = true;
void _toolsAreTyped;

export {};
