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

static int env_dir(const wchar_t *name, wchar_t *buf, DWORD cap) {
  DWORD n = GetEnvironmentVariableW(name, buf, cap);
  return n > 0 && n < cap;
}

static wchar_t g_cmd[4096];
static __attribute__((noinline)) int launch_app(const wchar_t *exe, const wchar_t *args) {
  wchar_t *cmd = g_cmd;
  wcpy_n(cmd, L"\"", 4096);
  wcat_n(cmd, exe, 4096);
  wcat_n(cmd, L"\" ", 4096);
  wcat_n(cmd, args, 4096);
  STARTUPINFOW si;
  PROCESS_INFORMATION pi;
  unsigned char *p = (unsigned char *)&si;
  for (unsigned int i = 0; i < sizeof(si); i++) p[i] = 0;
  si.cb = sizeof(si);
  p = (unsigned char *)&pi;
  for (unsigned int i = 0; i < sizeof(pi); i++) p[i] = 0;
  if (!CreateProcessW(exe, cmd, NULL, NULL, FALSE, 0, NULL, NULL, &si, &pi)) return 0;
  CloseHandle(pi.hThread);
  CloseHandle(pi.hProcess);
  return 1;
}

static __attribute__((noinline)) int try_under(const wchar_t *base, const wchar_t *tail, const wchar_t *args) {
  wchar_t p[MAX_PATH];
  if (!base || !base[0]) return 0;
  join_path(p, MAX_PATH, base, tail);
  if (!file_exists(p)) return 0;
  return launch_app(p, args);
}

static int try_edge_or_chrome(const wchar_t *args) {
  const wchar_t *bases[3];
  wchar_t pf86[MAX_PATH], pf[MAX_PATH], lad[MAX_PATH];
  bases[0] = env_dir(L"ProgramFiles(x86)", pf86, MAX_PATH) ? pf86 : L"";
  bases[1] = env_dir(L"ProgramFiles", pf, MAX_PATH) ? pf : L"";
  bases[2] = env_dir(L"LOCALAPPDATA", lad, MAX_PATH) ? lad : L"";
  for (int i = 0; i < 3; i++) {
    if (try_under(bases[i], L"Microsoft\\Edge\\Application\\msedge.exe", args)) return 1;
    if (try_under(bases[i], L"Google\\Chrome\\Application\\chrome.exe", args)) return 1;
  }
  return 0;
}

static int try_firefox(const wchar_t *url) {
  wchar_t pf86[MAX_PATH], pf[MAX_PATH];
  static wchar_t args[1024];
  wcpy_n(args, L"\"", 1024);
  wcat_n(args, url, 1024);
  wcat_n(args, L"\"", 1024);
  if (env_dir(L"ProgramFiles", pf, MAX_PATH) && try_under(pf, L"Mozilla Firefox\\firefox.exe", args)) return 1;
  if (env_dir(L"ProgramFiles(x86)", pf86, MAX_PATH) && try_under(pf86, L"Mozilla Firefox\\firefox.exe", args)) return 1;
  return 0;
}

int WINAPI WinMain(HINSTANCE hInst, HINSTANCE hPrev, LPSTR lpCmdLine, int nCmdShow) {
  (void)hInst; (void)hPrev; (void)lpCmdLine; (void)nCmdShow;
  const wchar_t *appArgs = L"--app=https://snake-online.us.ci/play/login";
  if (try_edge_or_chrome(appArgs)) return 0;

  const wchar_t *xpUrl = L"http://www.snake-online.dynv6.net/play/login";
  if (try_firefox(xpUrl)) return 0;

  HINSTANCE r = ShellExecuteW(NULL, L"open", xpUrl, NULL, NULL, SW_SHOWNORMAL);
  if ((INT_PTR)r <= 32) {
    MessageBoxW(NULL,
      L"无法启动浏览器。\n请手动用浏览器打开：\nhttp://www.snake-online.dynv6.net/play/login",
      L"Snake Online", MB_OK | MB_ICONWARNING);
  }
  return 0;
}

void WINAPI SnakeEntry(void) {
  ExitProcess((UINT)WinMain(GetModuleHandleW(NULL), NULL, NULL, 0));
}