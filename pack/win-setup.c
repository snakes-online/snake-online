#define _WIN32_WINNT 0x0501
#include <windows.h>
#include <shellapi.h>
#include <shlobj.h>
#include <shlguid.h>
#include <objbase.h>

#define ID_EDIT      101
#define ID_BROWSE    102
#define ID_DESKTOP   103
#define ID_LAUNCH    104
#define ID_INSTALL   105
#define ID_CANCEL    106
#define ID_STATUS    107
#define ID_LANG      108

static HINSTANCE gInst;
static HWND gWnd, gEdit, gStatus, gInstall;
static HWND gDesktopChk, gLaunchChk;
static HWND gTitle, gSubText, gPathLabel, gBrowse, gCancelBtn, gLangBtn;
static HFONT gFont, gTitleFont;
static int gEnglish = 0;
static int gState = 0;   /* 0 就绪 1 安装中 2 完成 3 失败 */
static int gIsXP = 0;

static void zero_mem(void *p, unsigned int n) {
  unsigned char *b = (unsigned char *)p;
  for (unsigned int i = 0; i < n; i++) b[i] = 0;
}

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

static int wicmp(const wchar_t *a, const wchar_t *b) {
  for (;;) {
    wchar_t x = *a++, y = *b++;
    if (x >= L'A' && x <= L'Z') x += 32;
    if (y >= L'A' && y <= L'Z') y += 32;
    if (x != y) return (int)x - (int)y;
    if (!x) return 0;
  }
}

static const wchar_t *wrchr(const wchar_t *s, wchar_t c) {
  const wchar_t *last = NULL;
  while (*s) { if (*s == c) last = s; s++; }
  return last;
}

static int wfind(const wchar_t *hay, const wchar_t *needle) {
  unsigned int n = wlen(needle);
  if (!n) return 1;
  for (; *hay; hay++) {
    unsigned int i = 0;
    while (i < n && hay[i] == needle[i]) i++;
    if (i == n) return 1;
  }
  return 0;
}

static const wchar_t *tr(const wchar_t *zh, const wchar_t *en) {
  return gEnglish ? en : zh;
}

static const wchar_t *app_name(void) {
  return tr(L"联机贪吃蛇", L"Snake Online");
}

static void init_language_from_os(void) {
  LANGID id = GetUserDefaultUILanguage();
  gEnglish = PRIMARYLANGID(id) != LANG_CHINESE;
}

/* 命令行 --lang=en / --lang=zh 可强制语言；否则跟随系统界面语言 */
static void init_language(void) {
  const wchar_t *cl = GetCommandLineW();
  if (cl && (wfind(cl, L"--lang=en") || wfind(cl, L"/lang=en"))) { gEnglish = 1; return; }
  if (cl && (wfind(cl, L"--lang=zh") || wfind(cl, L"/lang=zh"))) { gEnglish = 0; return; }
  init_language_from_os();
}

/* 卸载时优先读取安装时选的语言 */
static void init_uninstall_language(void) {
  const wchar_t *cl = GetCommandLineW();
  if (cl && (wfind(cl, L"--lang=en") || wfind(cl, L"/lang=en"))) { gEnglish = 1; return; }
  if (cl && (wfind(cl, L"--lang=zh") || wfind(cl, L"/lang=zh"))) { gEnglish = 0; return; }
  HKEY k;
  DWORD v = 0, sz = sizeof(v), type = 0;
  if (RegOpenKeyExW(HKEY_CURRENT_USER,
        L"Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\SnakeOnline",
        0, KEY_READ, &k) == ERROR_SUCCESS) {
    LONG r = RegQueryValueExW(k, L"InstallLanguage", 0, &type, (BYTE *)&v, &sz);
    RegCloseKey(k);
    if (r == ERROR_SUCCESS && type == REG_DWORD) { gEnglish = v ? 1 : 0; return; }
  }
  init_language_from_os();
}

static void append_path(wchar_t *out, unsigned int cap, const wchar_t *a, const wchar_t *b) {
  wcpy_n(out, a, cap);
  unsigned int n = wlen(out);
  if (n > 0 && out[n - 1] != L'\\' && out[n - 1] != L'/') {
    if (n + 1 < cap) { out[n++] = L'\\'; out[n] = 0; }
  }
  wcat_n(out, b, cap);
}

static int get_special(int csidl, wchar_t *out, DWORD cap) {
  return SHGetFolderPathW(NULL, csidl, NULL, 0, out) == S_OK && out[0] != 0;
}

static int make_dirs(const wchar_t *path) {
  static wchar_t tmp[1024];
  if (!path || !path[0]) return 0;
  wcpy_n(tmp, path, 1024);
  unsigned int len = wlen(tmp);
  for (unsigned int i = 1; i < len; i++) {
    if (tmp[i] == L'\\' || tmp[i] == L'/') {
      wchar_t save = tmp[i];
      tmp[i] = 0;
      if (tmp[i - 1] != L':') CreateDirectoryW(tmp, NULL);
      tmp[i] = save;
    }
  }
  if (CreateDirectoryW(tmp, NULL)) return 1;
  return GetLastError() == ERROR_ALREADY_EXISTS;
}

static unsigned int rd16(const unsigned char *p) {
  return (unsigned int)p[0] | ((unsigned int)p[1] << 8);
}

static DWORD rd32(const unsigned char *p) {
  return (DWORD)p[0] | ((DWORD)p[1] << 8) | ((DWORD)p[2] << 16) | ((DWORD)p[3] << 24);
}

static int write_bytes(const wchar_t *path, const unsigned char *data, DWORD sz) {
  DWORD ea = GetFileAttributesW(path);
  if (ea != INVALID_FILE_ATTRIBUTES && (ea & FILE_ATTRIBUTE_DIRECTORY)) RemoveDirectoryW(path);
  HANDLE f = CreateFileW(path, GENERIC_WRITE, 0, NULL, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, NULL);
  if (f == INVALID_HANDLE_VALUE) return 0;
  DWORD done = 0;
  while (done < sz) {
    DWORD w = 0;
    if (!WriteFile(f, data + done, sz - done, &w, NULL) || w == 0) { CloseHandle(f); return 0; }
    done += w;
  }
  CloseHandle(f);
  return 1;
}

static int extract_payload(const wchar_t *dir) {
  HRSRC r = FindResourceW(gInst, MAKEINTRESOURCEW(10), RT_RCDATA);
  if (!r) return 0;
  DWORD sz = SizeofResource(gInst, r);
  HGLOBAL h = LoadResource(gInst, r);
  if (!h || sz < 4) return 0;
  const unsigned char *base = (const unsigned char *)LockResource(h);
  if (!base) return 0;
  const unsigned char *p = base;
  const unsigned char *end = base + sz;
  DWORD count = rd32(p);
  p += 4;
  static wchar_t path[1200], parent[1200], rel[512];
  for (DWORD i = 0; i < count; i++) {
    if (p + 6 > end) return 0;
    unsigned int nameLen = rd16(p);
    DWORD dataLen = rd32(p + 2);
    p += 6;
    if (nameLen == 0 || nameLen >= 512 || p + nameLen + dataLen > end) return 0;
    for (unsigned int j = 0; j < nameLen; j++) {
      unsigned char c = p[j];
      if (c == '/') c = '\\';
      rel[j] = (wchar_t)c;
    }
    rel[nameLen] = 0;
    p += nameLen;
    append_path(path, 1200, dir, rel);
    wcpy_n(parent, path, 1200);
    wchar_t *slash = (wchar_t *)wrchr(parent, L'\\');
    if (slash && slash != parent) {
      *slash = 0;
      make_dirs(parent);
    }
    if (!write_bytes(path, p, dataLen)) return 0;
    p += dataLen;
  }
  return 1;
}

static int copy_self(const wchar_t *dst) {
  wchar_t self[1024];
  if (!GetModuleFileNameW(NULL, self, 1024)) return 0;
  if (wicmp(self, dst) == 0) return 1;
  return CopyFileW(self, dst, FALSE) != 0;
}

static const GUID MY_CLSID_ShellLink = {0x00021401,0,0,{0xC0,0,0,0,0,0,0,0x46}};
static const GUID MY_IID_IShellLinkW = {0x000214F9,0,0,{0xC0,0,0,0,0,0,0,0x46}};
static const GUID MY_IID_IPersistFile = {0x0000010B,0,0,{0xC0,0,0,0,0,0,0,0x46}};

static int make_shortcut(const wchar_t *lnk, const wchar_t *target, const wchar_t *dir) {
  IShellLinkW *psl = NULL;
  IPersistFile *ppf = NULL;
  HRESULT hr = CoCreateInstance(&MY_CLSID_ShellLink, NULL, CLSCTX_INPROC_SERVER,
                                &MY_IID_IShellLinkW, (void **)&psl);
  if (FAILED(hr) || !psl) return 0;
  psl->lpVtbl->SetPath(psl, target);
  psl->lpVtbl->SetWorkingDirectory(psl, dir);
  psl->lpVtbl->SetIconLocation(psl, target, 0);
  psl->lpVtbl->SetDescription(psl, app_name());
  hr = psl->lpVtbl->QueryInterface(psl, &MY_IID_IPersistFile, (void **)&ppf);
  if (SUCCEEDED(hr) && ppf) {
    hr = ppf->lpVtbl->Save(ppf, lnk, TRUE);
    ppf->lpVtbl->Release(ppf);
  } else hr = E_FAIL;
  psl->lpVtbl->Release(psl);
  return SUCCEEDED(hr);
}

static void create_shortcuts(const wchar_t *dir, const wchar_t *exe, int desktop) {
  static wchar_t base[1024], lnk[1200];
  const wchar_t *name = tr(L"联机贪吃蛇.lnk", L"Snake Online.lnk");
  if (desktop && get_special(CSIDL_DESKTOPDIRECTORY, base, 1024)) {
    append_path(lnk, 1200, base, name);
    make_shortcut(lnk, exe, dir);
  }
  if (get_special(CSIDL_PROGRAMS, base, 1024)) {
    append_path(lnk, 1200, base, name);
    make_shortcut(lnk, exe, dir);
  }
}

static void remove_shortcuts(void) {
  static wchar_t base[1024], lnk[1200];
  if (get_special(CSIDL_DESKTOPDIRECTORY, base, 1024)) {
    append_path(lnk, 1200, base, L"联机贪吃蛇.lnk"); DeleteFileW(lnk);
    append_path(lnk, 1200, base, L"Snake Online.lnk"); DeleteFileW(lnk);
  }
  if (get_special(CSIDL_PROGRAMS, base, 1024)) {
    append_path(lnk, 1200, base, L"联机贪吃蛇.lnk"); DeleteFileW(lnk);
    append_path(lnk, 1200, base, L"Snake Online.lnk"); DeleteFileW(lnk);
  }
  RegDeleteKeyW(HKEY_CURRENT_USER, L"Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\SnakeOnline");
}

static void set_sz(HKEY k, const wchar_t *name, const wchar_t *val) {
  RegSetValueExW(k, name, 0, REG_SZ, (const BYTE *)val, (DWORD)((wlen(val) + 1) * 2));
}

static void write_reg(const wchar_t *dir, const wchar_t *exe, const wchar_t *uninst) {
  HKEY k;
  DWORD disp;
  if (RegCreateKeyExW(HKEY_CURRENT_USER, L"Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\SnakeOnline",
                      0, NULL, 0, KEY_WRITE, NULL, &k, &disp) != ERROR_SUCCESS) return;
  static wchar_t un[1400];
  wcpy_n(un, L"\"", 1400);
  wcat_n(un, uninst, 1400);
  wcat_n(un, L"\" --uninstall", 1400);
  set_sz(k, L"DisplayName", app_name());
  set_sz(k, L"DisplayVersion", L"2.2.0");
  set_sz(k, L"Publisher", L"Nie Qizhong");
  set_sz(k, L"InstallLocation", dir);
  set_sz(k, L"DisplayIcon", exe);
  set_sz(k, L"UninstallString", un);
  DWORD one = 1;
  RegSetValueExW(k, L"NoModify", 0, REG_DWORD, (const BYTE *)&one, 4);
  RegSetValueExW(k, L"NoRepair", 0, REG_DWORD, (const BYTE *)&one, 4);
  DWORD langVal = gEnglish ? 1 : 0;
  RegSetValueExW(k, L"InstallLanguage", 0, REG_DWORD, (const BYTE *)&langVal, 4);
  RegCloseKey(k);
}

static int uninstall_mode(void) {
  init_uninstall_language();
  if (MessageBoxW(NULL,
        tr(L"确定要卸载 联机贪吃蛇 吗？", L"Are you sure you want to uninstall Snake Online?"),
        tr(L"卸载 联机贪吃蛇", L"Uninstall Snake Online"),
        MB_YESNO | MB_ICONQUESTION) != IDYES) return 0;
  static wchar_t self[1024], dir[1024], cmd[2048], tmp[1024];
  GetModuleFileNameW(NULL, self, 1024);
  wcpy_n(dir, self, 1024);
  wchar_t *slash = (wchar_t *)wrchr(dir, L'\\');
  if (slash) *slash = 0;
  remove_shortcuts();
  DWORD n = GetTempPathW(1024, tmp);
  if (n == 0 || n >= 1024) tmp[0] = 0;
  wcpy_n(cmd, L"cmd.exe /c ping -n 3 127.0.0.1 >nul & rmdir /s /q \"", 2048);
  wcat_n(cmd, dir, 2048);
  wcat_n(cmd, L"\"", 2048);
  STARTUPINFOW si;
  PROCESS_INFORMATION pi;
  zero_mem(&si, sizeof(si)); si.cb = sizeof(si);
  zero_mem(&pi, sizeof(pi));
  if (CreateProcessW(NULL, cmd, NULL, NULL, FALSE, CREATE_NO_WINDOW, NULL, tmp[0] ? tmp : NULL, &si, &pi)) {
    CloseHandle(pi.hThread);
    CloseHandle(pi.hProcess);
  }
  return 0;
}

static HWND add_ctl(const wchar_t *cls, const wchar_t *text, DWORD style, int x, int y, int w, int h, HFONT font, int id) {
  HWND c = CreateWindowExW(0, cls, text, WS_CHILD | WS_VISIBLE | style, x, y, w, h, gWnd, (HMENU)(INT_PTR)id, gInst, NULL);
  if (c && font) SendMessageW(c, WM_SETFONT, (WPARAM)font, TRUE);
  return c;
}

static void refresh_status_text(HWND hwnd) {
  const wchar_t *s;
  if (gState == 1) s = tr(L"正在安装…", L"Installing...");
  else if (gState == 2) s = tr(L"安装完成", L"Installation complete");
  else if (gState == 3) s = tr(L"安装失败", L"Installation failed");
  else s = gIsXP
    ? tr(L"检测到 Windows XP 或更早系统，将使用浏览器模式。", L"Windows XP or earlier detected. Browser mode will be used.")
    : tr(L"检测到 Windows 7 或更新系统，将使用 WebView2 窗口。", L"Windows 7 or newer detected. WebView2 window will be used.");
  SetWindowTextW(gStatus, s);
  (void)hwnd;
}

static void apply_language(HWND hwnd) {
  SetWindowTextW(hwnd, tr(L"联机贪吃蛇 安装程序", L"Snake Online Setup"));
  SetWindowTextW(gTitle, tr(L"安装 联机贪吃蛇", L"Install Snake Online"));
  SetWindowTextW(gSubText, tr(L"选择安装位置后点击安装，无需管理员权限。", L"Choose a folder, then click Install. No admin rights needed."));
  SetWindowTextW(gPathLabel, tr(L"安装位置：", L"Install to:"));
  SetWindowTextW(gBrowse, tr(L"浏览…", L"Browse…"));
  SetWindowTextW(gDesktopChk, tr(L"创建桌面快捷方式", L"Create a desktop shortcut"));
  SetWindowTextW(gLaunchChk, tr(L"安装完成后启动 联机贪吃蛇", L"Launch Snake Online after installation"));
  SetWindowTextW(gInstall, tr(L"安 装", L"Install"));
  SetWindowTextW(gCancelBtn, tr(L"取消", L"Cancel"));
  SetWindowTextW(gLangBtn, gEnglish ? L"中文" : L"English");
  refresh_status_text(hwnd);
}

static void do_install(HWND hwnd) {
  static wchar_t dir[1024], exe[1200], uninst[1200];
  const wchar_t *title = tr(L"联机贪吃蛇 安装程序", L"Snake Online Setup");
  GetWindowTextW(gEdit, dir, 1024);
  if (!dir[0]) {
    MessageBoxW(hwnd, tr(L"请填写安装位置。", L"Please enter an install folder."), title, MB_OK | MB_ICONWARNING);
    return;
  }
  gState = 1;
  EnableWindow(gInstall, FALSE);
  EnableWindow(gLangBtn, FALSE);
  refresh_status_text(hwnd);
  UpdateWindow(hwnd);
  append_path(exe, 1200, dir, L"SnakeOnline.exe");
  append_path(uninst, 1200, dir, L"Uninstall.exe");
  if (!make_dirs(dir)) {
    MessageBoxW(hwnd, tr(L"无法创建安装目录，请检查安装位置。", L"Could not create the install folder. Please check the path."), title, MB_OK | MB_ICONERROR);
    goto tail;
  }
  if (!extract_payload(dir)) {
    MessageBoxW(hwnd, tr(L"释放程序失败，请检查磁盘空间或权限。", L"Could not extract the program. Please check disk space and permissions."), title, MB_OK | MB_ICONERROR);
    goto tail;
  }
  copy_self(uninst);
  create_shortcuts(dir, exe, SendMessageW(gDesktopChk, BM_GETCHECK, 0, 0) == BST_CHECKED);
  write_reg(dir, exe, uninst);
  gState = 2;
  refresh_status_text(hwnd);
  UpdateWindow(hwnd);
  MessageBoxW(hwnd, tr(L"联机贪吃蛇 安装完成！", L"Snake Online has been installed."), title, MB_OK | MB_ICONINFORMATION);
  if (SendMessageW(gLaunchChk, BM_GETCHECK, 0, 0) == BST_CHECKED) {
    ShellExecuteW(NULL, L"open", exe, NULL, dir, SW_SHOWNORMAL);
  }
  DestroyWindow(hwnd);
  return;
tail:
  gState = 3;
  EnableWindow(gInstall, TRUE);
  EnableWindow(gLangBtn, TRUE);
  refresh_status_text(hwnd);
}

static LRESULT CALLBACK wnd_proc(HWND hwnd, UINT msg, WPARAM wp, LPARAM lp) {
  switch (msg) {
    case WM_CREATE: {
      gWnd = hwnd;
      NONCLIENTMETRICSW ncm;
      zero_mem(&ncm, sizeof(ncm));
      ncm.cbSize = sizeof(ncm);
      if (SystemParametersInfoW(SPI_GETNONCLIENTMETRICS, sizeof(ncm), &ncm, 0)) gFont = CreateFontIndirectW(&ncm.lfMessageFont);
      if (!gFont) gFont = (HFONT)GetStockObject(DEFAULT_GUI_FONT);
      LOGFONTW lf;
      if (gFont && GetObjectW(gFont, sizeof(lf), &lf)) {
        lf.lfWeight = FW_BOLD;
        lf.lfHeight = lf.lfHeight * 3 / 2;
        gTitleFont = CreateFontIndirectW(&lf);
      }

      gTitle = add_ctl(L"STATIC", L"", SS_LEFT, 24, 18, 390, 32, gTitleFont ? gTitleFont : gFont, 0);
      gLangBtn = add_ctl(L"BUTTON", L"", WS_TABSTOP | BS_PUSHBUTTON, 426, 22, 70, 24, gFont, ID_LANG);
      gSubText = add_ctl(L"STATIC", L"", SS_LEFT, 27, 56, 466, 20, gFont, 0);
      gPathLabel = add_ctl(L"STATIC", L"", SS_LEFT, 27, 94, 92, 20, gFont, 0);
      gEdit = add_ctl(L"EDIT", L"", WS_TABSTOP | ES_AUTOHSCROLL, 124, 90, 278, 24, gFont, ID_EDIT);
      static wchar_t lad[1024], defdir[1200];
      if (get_special(CSIDL_LOCAL_APPDATA, lad, 1024)) append_path(defdir, 1200, lad, L"Programs\\SnakeOnline");
      else wcpy_n(defdir, L"C:\\SnakeOnline", 1200);
      SetWindowTextW(gEdit, defdir);
      gBrowse = add_ctl(L"BUTTON", L"", WS_TABSTOP | BS_PUSHBUTTON, 410, 90, 78, 24, gFont, ID_BROWSE);
      gDesktopChk = add_ctl(L"BUTTON", L"", WS_TABSTOP | BS_AUTOCHECKBOX, 124, 126, 320, 20, gFont, ID_DESKTOP);
      SendMessageW(gDesktopChk, BM_SETCHECK, BST_CHECKED, 0);
      gLaunchChk = add_ctl(L"BUTTON", L"", WS_TABSTOP | BS_AUTOCHECKBOX, 124, 152, 340, 20, gFont, ID_LAUNCH);
      SendMessageW(gLaunchChk, BM_SETCHECK, BST_CHECKED, 0);
      gStatus = add_ctl(L"STATIC", L"", SS_LEFT, 27, 198, 466, 20, gFont, ID_STATUS);
      gInstall = add_ctl(L"BUTTON", L"", WS_TABSTOP | BS_DEFPUSHBUTTON, 372, 228, 114, 30, gFont, ID_INSTALL);
      gCancelBtn = add_ctl(L"BUTTON", L"", WS_TABSTOP | BS_PUSHBUTTON, 282, 228, 78, 30, gFont, ID_CANCEL);
      gIsXP = ((GetVersion() & 0xFF) <= 5);
      apply_language(hwnd);
      return 0;
    }
    case WM_COMMAND: {
      int id = LOWORD(wp);
      if (id == ID_LANG) {
        if (gState != 1) {
          gEnglish = !gEnglish;
          apply_language(hwnd);
          InvalidateRect(hwnd, NULL, TRUE);
        }
      } else if (id == ID_BROWSE) {
        BROWSEINFOW bi;
        zero_mem(&bi, sizeof(bi));
        bi.hwndOwner = hwnd;
        bi.lpszTitle = tr(L"选择安装位置", L"Choose install folder");
        bi.ulFlags = BIF_RETURNONLYFSDIRS;
        PIDLIST_ABSOLUTE pidl = SHBrowseForFolderW(&bi);
        if (pidl) {
          static wchar_t path[1024];
          if (SHGetPathFromIDListW(pidl, path)) SetWindowTextW(gEdit, path);
          CoTaskMemFree(pidl);
        }
      } else if (id == ID_INSTALL) {
        do_install(hwnd);
      } else if (id == ID_CANCEL) {
        PostMessageW(hwnd, WM_CLOSE, 0, 0);
      }
      return 0;
    }
    case WM_DESTROY:
      PostQuitMessage(0);
      return 0;
  }
  return DefWindowProcW(hwnd, msg, wp, lp);
}

int WINAPI WinMain(HINSTANCE hInst, HINSTANCE hPrev, LPSTR lpCmdLine, int nCmdShow) {
  (void)hPrev; (void)lpCmdLine; (void)nCmdShow;
  gInst = hInst;
  const wchar_t *cl = GetCommandLineW();
  if (cl && wfind(cl, L"--uninstall")) return uninstall_mode();
  init_language();

  CoInitializeEx(NULL, COINIT_APARTMENTTHREADED);
  WNDCLASSEXW wc;
  zero_mem(&wc, sizeof(wc));
  wc.cbSize = sizeof(wc);
  wc.lpfnWndProc = wnd_proc;
  wc.hInstance = hInst;
  wc.hIcon = LoadIconW(hInst, MAKEINTRESOURCEW(1));
  wc.hCursor = LoadCursorW(NULL, IDC_ARROW);
  wc.hbrBackground = (HBRUSH)(COLOR_BTNFACE + 1);
  wc.lpszClassName = L"SnakeOnlineSetup";
  RegisterClassExW(&wc);

  RECT r = {0, 0, 520, 274};
  DWORD style = WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_MINIMIZEBOX;
  AdjustWindowRect(&r, style, FALSE);
  gWnd = CreateWindowExW(0, L"SnakeOnlineSetup", tr(L"联机贪吃蛇 安装程序", L"Snake Online Setup"), style,
                         CW_USEDEFAULT, CW_USEDEFAULT, r.right - r.left, r.bottom - r.top,
                         NULL, NULL, hInst, NULL);
  if (!gWnd) return 1;
  ShowWindow(gWnd, SW_SHOW);
  UpdateWindow(gWnd);
  MSG msg;
  while (GetMessageW(&msg, NULL, 0, 0) > 0) {
    if (!IsDialogMessageW(gWnd, &msg)) {
      TranslateMessage(&msg);
      DispatchMessageW(&msg);
    }
  }
  CoUninitialize();
  return 0;
}

void WINAPI SetupEntry(void) {
  ExitProcess((UINT)WinMain(GetModuleHandleW(NULL), NULL, NULL, 0));
}
/* pseudo-reloc 占位（本程序不调用它） */
__asm__(".text\n.globl __alloca\n.def __alloca; .scl 2; .type 32; .endef\n__alloca:\n ret\n");
