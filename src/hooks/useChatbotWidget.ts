/**
 * Loads the Profile Assistant widget only for an authenticated session.
 *
 * Set VITE_CHATBOT_URL to the chatbot service origin (no trailing /api).
 * The widget itself decides what data each role may see; the token is only
 * used to identify admin/user. Never put an LLM or data key in the frontend.
 */

import { useEffect } from "react";

const configuredUrl = String(import.meta.env.VITE_CHATBOT_URL || "").trim();
const defaultUrl = import.meta.env.PROD
  ? "https://profile-assistant-chatbot.onrender.com"
  : "http://localhost:9000";
const CHATBOT_BASE_URL = (configuredUrl || defaultUrl).replace(/\/+$/, "");
const WIDGET_URL = `${CHATBOT_BASE_URL}/widget.js`;

let loadPromise: Promise<void> | null = null;

function loadWidgetScript(): Promise<void> {
  if (window.AppChat) return Promise.resolve();
  if (loadPromise) return loadPromise;

  loadPromise = new Promise<void>((resolve, reject) => {
    const selector = `script[data-chatbot-widget][src="${WIDGET_URL}"]`;
    const existing = document.querySelector<HTMLScriptElement>(selector);

    if (existing) {
      if (existing.dataset.loaded === "true") return resolve();
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => reject(new Error(`Could not load ${WIDGET_URL}`)),
        { once: true },
      );
      return;
    }

    const script = document.createElement("script");
    script.src = WIDGET_URL;
    script.async = true;
    script.dataset.chatbotWidget = "true";
    script.setAttribute("data-title", "Profile Assistant");
    script.setAttribute("data-color", "#00897b");
    script.addEventListener("load", () => {
      script.dataset.loaded = "true";
      resolve();
    });
    script.addEventListener("error", () => {
      loadPromise = null;
      reject(new Error(`Could not load ${WIDGET_URL}`));
    });
    document.head.appendChild(script);
  });

  return loadPromise;
}

/**
 * The widget owns a fixed-position host with a shadow root. Hide that host on
 * public pages so it cannot appear even if the chatbot server allows public
 * data. Prefer the data attribute when the deployed widget provides it, with a
 * DOM fallback for older widget builds.
 */
function getWidgetHosts(): HTMLElement[] {
  const tagged = Array.from(
    document.querySelectorAll<HTMLElement>("[data-appchat-host]"),
  );
  if (tagged.length) return tagged;

  if (!document.body) return [];
  return Array.from(document.body.querySelectorAll<HTMLElement>("div")).filter(
    (element) =>
      element.style.position === "fixed" &&
      Boolean(element.shadowRoot?.querySelector(".bubble")),
  );
}

function setWidgetVisibility(visible: boolean): void {
  if (visible) window.AppChat?.show?.();
  else {
    window.AppChat?.hide?.();
    window.AppChat?.close();
  }

  // Fallback for widget builds that do not expose show()/hide() yet.
  getWidgetHosts().forEach((host) => {
    host.style.display = visible ? "" : "none";
  });
}

/**
 * Pass the chatbot token only after login. A null token keeps the widget
 * completely hidden and prevents the script from even being downloaded.
 */
export function useChatbotWidget(token: string | null = null): void {
  useEffect(() => {
    let active = true;
    const activeToken = token || null;

    if (activeToken) window.CHATBOT_TOKEN = activeToken;
    else delete window.CHATBOT_TOKEN;

    setWidgetVisibility(Boolean(activeToken));

    if (!activeToken) {
      // Reset any conversation from the previous session and keep it hidden.
      window.AppChat?.setToken(null);
      window.AppChat?.close();
      return;
    }

    loadWidgetScript().then(
      () => {
        if (!active) return;
        setWidgetVisibility(true);
        window.AppChat?.setToken(activeToken);
      },
      (err: unknown) => {
        if (!active) return;
        const message = err instanceof Error ? err.message : String(err);
        console.warn(`[Chatbot] ${message}`);
      },
    );

    return () => {
      active = false;
    };
  }, [token]);
}
