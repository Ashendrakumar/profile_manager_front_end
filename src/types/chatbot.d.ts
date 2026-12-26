export {};

declare global {
  interface Window {
    AppChat?: {
      setToken(token: string | null): void;
      setData(json: unknown): Promise<void> | void;
      open(): void;
      close(): void;
      hide?(): void;
      show?(): void;
      isReady(): boolean;
    };
    CHATBOT_TOKEN?: string;
    APPCHAT_DATA?: unknown;
  }
}
