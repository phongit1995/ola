/** Envelope shared with the Ola web and mobile hosts (`ArcadeBridgeMessage`). */
export interface OlaBridgeMessage {
  source: string;
  type: string;
  data?: unknown;
}

/** An open question to the host. `account` settles whenever it answers, however late. */
export interface OlaTokenRequest {
  /** Null only for a `?token=` that names nobody (standalone testing), which plays the farm of the device. */
  account: Promise<string | null>;
  /** Settles when the host is silent too long or names no player; `account` can still follow. */
  unanswered: Promise<void>;
  /**
   * False outside Ola, where the farm of the device is the right one. Look when the answer is needed, not earlier:
   * an app's WebView can add its bridge after the page started.
   */
  hosted(): boolean;
  /** Ask once more. */
  ask(): void;
  /** Stop asking and listening. */
  cancel(): void;
}

/** Injected by react-native-webview inside the Ola mobile app. */
export interface ReactNativeWebViewPort {
  postMessage(message: string): void;
}
