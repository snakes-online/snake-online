#define _WIN32_WINNT 0x0501
#include <windows.h>
#include <shellapi.h>

static unsigned int wlen(const wchar_t *s) {
  unsigned int n = 0;
  if (!s) return 0;
  while (s[n]) n++;
  return n;
}

static void wcpy_n(wchar_t *d, const wchar_t *s, unsigned int cap) {
  unsigned int i = 0;
  if (!cap) return;
  for (; i + 1 < cap && s[i]; i++) d[i] = s[i];
  d[i] = 0;
}

static void wcat_n(wchar_t *d, const wchar_t *s, unsigned int cap) {
  unsigned int n = wlen(d);
  if (n < cap) wcpy_n(d + n, s, cap - n);
}

static int file_exists(const wchar_t *p) {
  DWORD a = GetFileAttributesW(p);
  return a != INVALID_FILE_ATTRIBUTES && !(a & FILE_ATTRIBUTE_DIRECTORY);
}

static void join_path(wchar_t *out, unsigned int cap, const wchar_t *dir, const wchar_t *tail) {
  if (!dir || !dir[0]) { out[0] = 0; return; }
  wcpy_n(out, dir, cap);
  unsigned int n = wlen(out);
  if (n > 0 && out[n - 1] != L'\\' && out[n - 1] != L'/') {
    if (n + 1 < cap) { out[n++] = L'\\'; out[n] = 0; }
  }
  wcat_n(out, tail, cap);
}

static int is_xp_or_below(void) {
  DWORD v = GetVersion();
  return (int)(v & 0xFF) <= 5;
}

static void module_dir(wchar_t *out, unsigned int cap) {
  DWORD n = GetModuleFileNameW(NULL, out, cap);
  if (n == 0 || n >= cap) { out[0] = 0; return; }
  int i = (int)n - 1;
  while (i >= 0 && out[i] != L'\\' && out[i] != L'/') i--;
  if (i >= 0) out[i] = 0;
  else out[0] = 0;
}

static __attribute__((noinline)) int launch_webview2(void) {
  static wchar_t dir[1024], exe[1200], cmd[1400];
  module_dir(dir, 1024);
  if (!dir[0]) return 0;
  join_path(exe, 1200, dir, L"SnakeOnlineWebView2.exe");
  if (!file_exists(exe)) return 0;
  wcpy_n(cmd, L"\"", 1400);
  wcat_n(cmd, exe, 1400);
  wcat_n(cmd, L"\"", 1400);
  STARTUPINFOW si;
  PROCESS_INFORMATION pi;
  unsigned char *p = (unsigned char *)&si;
  for (unsigned int i = 0; i < sizeof(si); i++) p[i] = 0;
  si.cb = sizeof(si);
  p = (unsigned char *)&pi;
  for (unsigned int i = 0; i < sizeof(pi); i++) p[i] = 0;
  if (!CreateProcessW(exe, cmd, NULL, NULL, FALSE, 0, NULL, dir, &si, &pi)) return 0;
  CloseHandle(pi.hThread);
  CloseHandle(pi.hProcess);
  return 1;
}

static void open_browser(const wchar_t *url) {
  HINSTANCE r = ShellExecuteW(NULL, L"open", url, NULL, NULL, SW_SHOWNORMAL);
  if ((INT_PTR)r <= 32) {
    MessageBoxW(NULL,
      L"无法启动浏览器。\n请手动用浏览器打开：\nhttp://www.snake-online.dynv6.net/play/login",
      L"Snake Online", MB_OK | MB_ICONWARNING);
  }
}

int WINAPI WinMain(HINSTANCE hInst, HINSTANCE hPrev, LPSTR lpCmdLine, int nCmdShow) {
  (void)hInst; (void)hPrev; (void)lpCmdLine; (void)nCmdShow;
  if (is_xp_or_below()) {
    open_browser(L"http://www.snake-online.dynv6.net/play/login");
    return 0;
  }
  if (launch_webview2()) return 0;
  open_browser(L"https://snake-online.us.ci/play/login");
  return 0;
}

void WINAPI SnakeEntry(void) {
  ExitProcess((UINT)WinMain(GetModuleHandleW(NULL), NULL, NULL, 0));
}