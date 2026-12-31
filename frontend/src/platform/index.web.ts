/** The browser's version of index.ts. */

export const APP_NAME = "Word Heist";

// Browsers have no Keychain. This is private to our own web address.
export const readSecret = async (key: string) => localStorage.getItem(key);
export const saveSecret = async (key: string, value: string) =>
  localStorage.setItem(key, value);
export const deleteSecret = async (key: string) => localStorage.removeItem(key);

export const readFile = async (uri: string): Promise<BodyInit> =>
  (await fetch(uri)).blob();

export const tell = (title: string, message: string) =>
  window.alert(`${title}\n\n${message}`);

export const shareText = async (message: string) => {
  try {
    if (navigator.share) {
      await navigator.share({ text: message });
      return;
    }
    await navigator.clipboard.writeText(message);
    tell("Copied", "Paste it anywhere to share it.");
  } catch (error) {
    // They closed the share menu.
    if (error instanceof DOMException && error.name === "AbortError") return;
    window.prompt("Copy this to share it:", message);
  }
};

export const confirm = (
  title: string,
  message: string,
  _action: string,
  onConfirm: () => void
) => {
  if (window.confirm(`${title}\n\n${message}`)) onConfirm();
};
