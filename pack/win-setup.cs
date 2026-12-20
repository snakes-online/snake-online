using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Diagnostics;
using System.Drawing;
using System.Windows.Forms;
using Microsoft.Win32;

class Program {
  const string AppName = "联机贪吃蛇";
  const string Version = "2.0.1";

  [STAThread]
  static int Main(string[] args) {
    if (args.Length >= 1 && args[0] == "--extract-only") {
      string d = args.Length > 1 ? args[1] : Path.Combine(Path.GetTempPath(), "SnakeOnlineTest");
      try { ExtractTo(d); Console.WriteLine("OK " + d); return 0; }
      catch (Exception ex) { Console.Error.WriteLine(ex); return 1; }
    }
    if (args.Length >= 1 && args[0] == "--uninstall") { Uninstall(); return 0; }
    Application.EnableVisualStyles();
    Application.SetCompatibleTextRenderingDefault(false);
    Application.Run(new SetupForm());
    return 0;
  }

  public static string DefaultDir() {
    return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs", "SnakeOnline");
  }

  public static void ExtractTo(string dir) {
    if (Directory.Exists(dir)) Directory.Delete(dir, true);
    Directory.CreateDirectory(dir);
    string root = Path.GetFullPath(dir);
    using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.zip")) {
      if (s == null) throw new Exception("安装包数据损坏");
      using (ZipArchive z = new ZipArchive(s, ZipArchiveMode.Read)) {
        foreach (ZipArchiveEntry e in z.Entries) {
          string rel = e.FullName.Replace('\\', '/').TrimStart('/');
          if (rel.Length == 0) continue;
          string dest = Path.GetFullPath(Path.Combine(dir, rel.Replace('/', Path.DirectorySeparatorChar)));
          if (!dest.StartsWith(root, StringComparison.OrdinalIgnoreCase)) continue;
          if (rel.EndsWith("/")) { Directory.CreateDirectory(dest); continue; }
          Directory.CreateDirectory(Path.GetDirectoryName(dest));
          using (Stream ins = e.Open()) using (FileStream outs = File.Create(dest)) ins.CopyTo(outs);
        }
      }
    }
  }

  static void MakeShortcut(string lnk, string target, string dir) {
    Type t = Type.GetTypeFromProgID("WScript.Shell");
    if (t == null) return;
    object sh = Activator.CreateInstance(t);
    object sc = t.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, sh, new object[] { lnk });
    Type st = sc.GetType();
    st.InvokeMember("TargetPath", BindingFlags.SetProperty, null, sc, new object[] { target });
    st.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, sc, new object[] { dir });
    st.InvokeMember("IconLocation", BindingFlags.SetProperty, null, sc, new object[] { target + ",0" });
    st.InvokeMember("Description", BindingFlags.SetProperty, null, sc, new object[] { AppName });
    st.InvokeMember("Save", BindingFlags.InvokeMethod, null, sc, null);
  }

  public static void InstallExtras(string dir, string exe, bool desktop) {
    try {
      string self = Assembly.GetExecutingAssembly().Location;
      string uninstaller = Path.Combine(dir, "Uninstall.exe");
      if (!String.Equals(Path.GetFullPath(self), Path.GetFullPath(uninstaller), StringComparison.OrdinalIgnoreCase))
        File.Copy(self, uninstaller, true);
    } catch {}
    try {
      if (desktop) MakeShortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), AppName + ".lnk"), exe, dir);
      MakeShortcut(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), AppName + ".lnk"), exe, dir);
    } catch {}
    try {
      using (RegistryKey k = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\SnakeOnline")) {
        k.SetValue("DisplayName", AppName);
        k.SetValue("DisplayVersion", Version);
        k.SetValue("Publisher", "Nie Qizhong");
        k.SetValue("InstallLocation", dir);
        k.SetValue("DisplayIcon", exe);
        k.SetValue("UninstallString", "\"" + Path.Combine(dir, "Uninstall.exe") + "\" --uninstall");
        k.SetValue("NoModify", 1, RegistryValueKind.DWord);
        k.SetValue("NoRepair", 1, RegistryValueKind.DWord);
      }
    } catch {}
  }

  static void Uninstall() {
    try {
      string dir = Path.GetDirectoryName(Assembly.GetExecutingAssembly().Location);
      try { File.Delete(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), AppName + ".lnk")); } catch {}
      try { File.Delete(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), AppName + ".lnk")); } catch {}
      try { Registry.CurrentUser.DeleteSubKeyTree(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\SnakeOnline", false); } catch {}
      ProcessStartInfo psi = new ProcessStartInfo("cmd.exe", "/c timeout /t 2 /nobreak >nul & rmdir /s /q \"" + dir + "\"");
      psi.CreateNoWindow = true;
      psi.UseShellExecute = false;
      psi.WindowStyle = ProcessWindowStyle.Hidden;
      Process.Start(psi);
    } catch {}
  }
}

class SetupForm : Form {
  TextBox dirBox;
  CheckBox desktopChk, launchChk;
  Button installBtn;
  ProgressBar bar;
  Label status;

  public SetupForm() {
    Text = "联机贪吃蛇 安装程序";
    ClientSize = new Size(500, 270);
    FormBorderStyle = FormBorderStyle.FixedDialog;
    MaximizeBox = false;
    StartPosition = FormStartPosition.CenterScreen;
    Font = new Font("Microsoft YaHei UI", 9F);

    Label title = new Label();
    title.Text = "安装 联机贪吃蛇";
    title.Font = new Font("Microsoft YaHei UI", 15F, FontStyle.Bold);
    title.AutoSize = true;
    title.Location = new Point(24, 20);
    Controls.Add(title);

    Label desc = new Label();
    desc.Text = "选择安装位置后点击安装，无需管理员权限。";
    desc.AutoSize = true;
    desc.ForeColor = Color.DimGray;
    desc.Location = new Point(27, 56);
    Controls.Add(desc);

    Label l1 = new Label();
    l1.Text = "安装位置：";
    l1.AutoSize = true;
    l1.Location = new Point(27, 92);
    Controls.Add(l1);

    dirBox = new TextBox();
    dirBox.Text = Program.DefaultDir();
    dirBox.Location = new Point(98, 89);
    dirBox.Size = new Size(292, 23);
    Controls.Add(dirBox);

    Button browse = new Button();
    browse.Text = "浏览…";
    browse.Location = new Point(398, 88);
    browse.Size = new Size(76, 25);
    browse.Click += delegate {
      FolderBrowserDialog d = new FolderBrowserDialog();
      d.SelectedPath = dirBox.Text;
      if (d.ShowDialog(this) == DialogResult.OK) dirBox.Text = d.SelectedPath;
    };
    Controls.Add(browse);

    desktopChk = new CheckBox();
    desktopChk.Text = "创建桌面快捷方式";
    desktopChk.Checked = true;
    desktopChk.AutoSize = true;
    desktopChk.Location = new Point(98, 124);
    Controls.Add(desktopChk);

    launchChk = new CheckBox();
    launchChk.Text = "安装完成后启动 联机贪吃蛇";
    launchChk.Checked = true;
    launchChk.AutoSize = true;
    launchChk.Location = new Point(98, 150);
    Controls.Add(launchChk);

    bar = new ProgressBar();
    bar.Style = ProgressBarStyle.Marquee;
    bar.Visible = false;
    bar.Location = new Point(27, 186);
    bar.Size = new Size(447, 16);
    Controls.Add(bar);

    status = new Label();
    status.Text = "";
    status.AutoSize = true;
    status.ForeColor = Color.DimGray;
    status.Location = new Point(27, 210);
    Controls.Add(status);

    installBtn = new Button();
    installBtn.Text = "安 装";
    installBtn.Location = new Point(360, 228);
    installBtn.Size = new Size(114, 30);
    installBtn.Click += delegate { DoInstall(); };
    Controls.Add(installBtn);

    Button cancel = new Button();
    cancel.Text = "取消";
    cancel.Location = new Point(270, 228);
    cancel.Size = new Size(80, 30);
    cancel.Click += delegate { Close(); };
    Controls.Add(cancel);
  }

  void DoInstall() {
    string dir = dirBox.Text.Trim();
    if (dir.Length == 0) { MessageBox.Show(this, "请填写安装位置。", Text, MessageBoxButtons.OK, MessageBoxIcon.Warning); return; }
    try {
      dir = Path.GetFullPath(dir);
    } catch { MessageBox.Show(this, "安装位置无效。", Text, MessageBoxButtons.OK, MessageBoxIcon.Warning); return; }
    installBtn.Enabled = false;
    bar.Visible = true;
    status.Text = "正在安装…";
    Application.DoEvents();
    try {
      Program.ExtractTo(dir);
      string exe = Path.Combine(dir, "Snake.exe");
      if (!File.Exists(exe)) throw new Exception("安装文件不完整，请重新下载。");
      Program.InstallExtras(dir, exe, desktopChk.Checked);
      status.Text = "安装完成";
      bar.Style = ProgressBarStyle.Continuous;
      bar.Value = 100;
      Application.DoEvents();
      MessageBox.Show(this, "联机贪吃蛇 安装完成！", Text, MessageBoxButtons.OK, MessageBoxIcon.Information);
      if (launchChk.Checked) {
        try { Process.Start(new ProcessStartInfo(exe) { WorkingDirectory = dir }); } catch {}
      }
      Close();
    } catch (Exception ex) {
      bar.Visible = false;
      installBtn.Enabled = true;
      status.Text = "安装失败";
      MessageBox.Show(this, "安装失败：" + ex.Message, Text, MessageBoxButtons.OK, MessageBoxIcon.Error);
    }
  }
}
