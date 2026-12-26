/**
 * Mounts once inside AuthProvider and forwards login changes to the widget.
 * Renders no UI: the widget owns its own DOM (inside a shadow root).
 */
import { useAuth } from "@/contexts";
import { useChatbotWidget } from "@/hooks/useChatbotWidget";

export const ChatbotWidget = () => {
  const { chatbotToken, isAuthenticated, isInitializing } = useAuth();

  // Keep the assistant offline on public pages (login/register/OTP) and while
  // the stored session is still being verified.
  const widgetToken =
    !isInitializing && isAuthenticated ? chatbotToken : null;

  useChatbotWidget(widgetToken);
  return null;
};
