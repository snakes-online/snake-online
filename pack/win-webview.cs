using System;
using System.IO;
using System.Diagnostics;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;

class Program {
  const string FallbackUrl = "https://snake-online.us.ci/play/login";

  static void OpenBrowser() {
    try { Process.Start(FallbackUrl); } catch {}
  }

  [STAThread]
  static void Main() {
    Application.EnableVisualStyles();
    Application.SetCompatibleTextRenderingDefault(false);
    Form form = new Form();
    form.Text = "Snake Online";
    form.Width = 1280;
    form.Height = 800;
    form.StartPosition = FormStartPosition.CenterScreen;
    WebView2 webView = new WebView2();
    webView.Dock = DockStyle.Fill;
    form.Controls.Add(webView);
    form.Load += delegate {
      try {
        webView.EnsureCoreWebView2Async(null).ContinueWith(delegate(Task t) {
          if (t.IsFaulted) {
            OpenBrowser();
            form.Close();
            return;
          }
          try {
            webView.CoreWebView2.SetVirtualHostNameToFolderMapping(
              "app.htmlpack",
              Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "html"),
              CoreWebView2HostResourceAccessKind.Allow);
            webView.CoreWebView2.Navigate("https://app.htmlpack/index.html");
          } catch (Exception) {
            OpenBrowser();
            form.Close();
          }
        }, TaskScheduler.FromCurrentSynchronizationContext());
      } catch (Exception) {
        OpenBrowser();
        form.Close();
      }
    };
    Application.Run(form);
  }
}