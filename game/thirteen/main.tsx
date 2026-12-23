import { createRoot } from 'react-dom/client';
import { App } from './App';

const nativeAndroidSafeAreaHandled =
  'ReactNativeWebView' in window && /Android/i.test(navigator.userAgent);
if (nativeAndroidSafeAreaHandled) {
  document.documentElement.dataset.olaNativeSafeArea = 'handled';
}

// Host (app hoặc web Ola) đặt nút thu nhỏ nổi ở góc trên phải, nên thanh trên
// của bàn chơi phải chừa chỗ đó ra.
if ('ReactNativeWebView' in window || window.parent !== window) {
  document.documentElement.dataset.olaHosted = 'true';
}

createRoot(document.getElementById('root')!).render(<App />);
