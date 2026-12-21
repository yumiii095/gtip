// Local static server for the wiki (no console window, runs in system tray).
// Compile with Windows built-in C# compiler:
//   C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe /nologo /target:winexe /optimize+ /codepage:65001 ^
//     /out:"start-admin.exe" /r:System.Windows.Forms.dll /r:System.Drawing.dll "tools\start-admin.cs"

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Net;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

namespace GtipAdminServer
{
    internal static class Program
    {
        private static readonly Dictionary<string, string> MimeTypes = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            { ".html", "text/html; charset=utf-8" },
            { ".htm",  "text/html; charset=utf-8" },
            { ".js",   "text/javascript; charset=utf-8" },
            { ".css",  "text/css; charset=utf-8" },
            { ".json", "application/json; charset=utf-8" },
            { ".svg",  "image/svg+xml" },
            { ".png",  "image/png" },
            { ".jpg",  "image/jpeg" },
            { ".jpeg", "image/jpeg" },
            { ".gif",  "image/gif" },
            { ".webp", "image/webp" },
            { ".ico",  "image/x-icon" },
            { ".txt",  "text/plain; charset=utf-8" },
            { ".md",   "text/markdown; charset=utf-8" },
            { ".woff2","font/woff2" },
            { ".woff", "font/woff" }
        };

        [DllImport("user32.dll", CharSet = CharSet.Auto)]
        private static extern bool DestroyIcon(IntPtr handle);

        [STAThread]
        private static void Main(string[] args)
        {
            int port = 8080;
            string openPage = "admin.html";
            bool autoOpen = true;

            for (int i = 0; i < args.Length; i++)
            {
                string a = args[i];
                if ((a.Equals("-port", StringComparison.OrdinalIgnoreCase) || a.Equals("--port", StringComparison.OrdinalIgnoreCase)) && i + 1 < args.Length)
                {
                    int parsed;
                    if (int.TryParse(args[++i], out parsed) && parsed > 0 && parsed <= 65535)
                    {
                        port = parsed;
                    }
                }
                else if ((a.Equals("-open", StringComparison.OrdinalIgnoreCase) || a.Equals("--open", StringComparison.OrdinalIgnoreCase)) && i + 1 < args.Length)
                {
                    openPage = args[++i];
                }
                else if (a.Equals("-no-open", StringComparison.OrdinalIgnoreCase) || a.Equals("--no-open", StringComparison.OrdinalIgnoreCase))
                {
                    autoOpen = false;
                }
            }

            string prefix = "http://localhost:" + port + "/";
            string targetUrl = string.IsNullOrEmpty(openPage) ? prefix : (prefix + openPage.TrimStart('/'));

            bool createdNew;
            using (Mutex mutex = new Mutex(true, "Local\\GtipAdminServer_Port_" + port, out createdNew))
            {
                if (!createdNew)
                {
                    // Already running: just open the admin page again and exit.
                    if (autoOpen)
                    {
                        OpenUrl(targetUrl);
                    }
                    return;
                }

                string root = Path.GetFullPath(AppDomain.CurrentDomain.BaseDirectory).TrimEnd('\\', '/');
                string rootWithSep = root + Path.DirectorySeparatorChar;

                HttpListener listener = new HttpListener();
                listener.Prefixes.Add(prefix);

                try
                {
                    listener.Start();
                }
                catch (Exception ex)
                {
                    MessageBox.Show(
                        "無法啟動本機伺服器（Port " + port + " 可能已被其他程式佔用）。\n\n詳細資訊：" + ex.Message,
                        "GTIP Admin",
                        MessageBoxButtons.OK,
                        MessageBoxIcon.Error
                    );
                    return;
                }

                bool stopping = false;
                Thread serverThread = new Thread(delegate()
                {
                    while (!stopping && listener.IsListening)
                    {
                        try
                        {
                            HttpListenerContext ctx = listener.GetContext();
                            ThreadPool.QueueUserWorkItem(delegate(object state)
                            {
                                HandleRequest((HttpListenerContext)state, root, rootWithSep);
                            }, ctx);
                        }
                        catch (HttpListenerException)
                        {
                            break;
                        }
                        catch (ObjectDisposedException)
                        {
                            break;
                        }
                        catch
                        {
                            if (stopping) break;
                        }
                    }
                });
                serverThread.IsBackground = true;
                serverThread.Start();

                if (autoOpen)
                {
                    OpenUrl(targetUrl);
                }

                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);

                IntPtr hIcon = IntPtr.Zero;
                Icon trayIconImg = CreateTrayIcon(out hIcon);

                using (NotifyIcon trayIcon = new NotifyIcon())
                using (ContextMenuStrip menu = new ContextMenuStrip())
                {
                    trayIcon.Icon = trayIconImg;
                    trayIcon.Text = "GTIP Admin (" + prefix + ")";
                    trayIcon.Visible = true;

                    ToolStripMenuItem titleItem = new ToolStripMenuItem("GTIP 本機伺服器 (" + prefix + ")");
                    titleItem.Enabled = false;
                    menu.Items.Add(titleItem);
                    menu.Items.Add(new ToolStripSeparator());

                    ToolStripMenuItem openAdminItem = new ToolStripMenuItem("開啟管理頁 (admin.html)");
                    openAdminItem.Click += delegate { OpenUrl(targetUrl); };
                    menu.Items.Add(openAdminItem);

                    ToolStripMenuItem openHomeItem = new ToolStripMenuItem("開啟首頁 (index.html)");
                    openHomeItem.Click += delegate { OpenUrl(prefix); };
                    menu.Items.Add(openHomeItem);

                    ToolStripMenuItem openFolderItem = new ToolStripMenuItem("開啟專案資料夾");
                    openFolderItem.Click += delegate
                    {
                        try { Process.Start("explorer.exe", "\"" + root + "\""); } catch { }
                    };
                    menu.Items.Add(openFolderItem);

                    menu.Items.Add(new ToolStripSeparator());

                    ToolStripMenuItem exitItem = new ToolStripMenuItem("結束伺服器");
                    exitItem.Click += delegate
                    {
                        stopping = true;
                        try { listener.Stop(); } catch { }
                        try { listener.Close(); } catch { }
                        trayIcon.Visible = false;
                        Application.Exit();
                    };
                    menu.Items.Add(exitItem);

                    trayIcon.ContextMenuStrip = menu;
                    trayIcon.DoubleClick += delegate { OpenUrl(targetUrl); };

                    trayIcon.ShowBalloonTip(
                        2500,
                        "GTIP 管理伺服器已啟動",
                        "執行於 " + prefix + "\n右鍵點擊右下角圖示可關閉伺服器。",
                        ToolTipIcon.Info
                    );

                    Application.Run();
                }

                if (trayIconImg != null)
                {
                    trayIconImg.Dispose();
                }
                if (hIcon != IntPtr.Zero)
                {
                    DestroyIcon(hIcon);
                }

                stopping = true;
                try { if (listener.IsListening) listener.Stop(); } catch { }
                try { listener.Close(); } catch { }
            }
        }

        private static void HandleRequest(HttpListenerContext ctx, string root, string rootWithSep)
        {
            HttpListenerResponse res = ctx.Response;
            try
            {
                string rawPath = Uri.UnescapeDataString(ctx.Request.Url.AbsolutePath);
                if (string.IsNullOrEmpty(rawPath) || rawPath == "/")
                {
                    rawPath = "/index.html";
                }

                string relative = rawPath.TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
                string filePath = Path.GetFullPath(Path.Combine(root, relative));

                if (!filePath.StartsWith(rootWithSep, StringComparison.OrdinalIgnoreCase))
                {
                    res.StatusCode = 403;
                }
                else
                {
                    if (!File.Exists(filePath) && File.Exists(filePath + ".html"))
                    {
                        filePath += ".html";
                    }

                    if (File.Exists(filePath))
                    {
                        string ext = Path.GetExtension(filePath);
                        string contentType;
                        if (string.IsNullOrEmpty(ext) || !MimeTypes.TryGetValue(ext, out contentType))
                        {
                            contentType = "application/octet-stream";
                        }

                        res.ContentType = contentType;
                        res.Headers.Add("Cache-Control", "no-store");

                        byte[] bytes = File.ReadAllBytes(filePath);
                        res.ContentLength64 = bytes.Length;
                        res.OutputStream.Write(bytes, 0, bytes.Length);
                    }
                    else
                    {
                        res.StatusCode = 404;
                    }
                }
            }
            catch
            {
                try { res.StatusCode = 500; } catch { }
            }
            finally
            {
                try { res.Close(); } catch { }
            }
        }

        private static void OpenUrl(string url)
        {
            try
            {
                Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
            }
            catch { }
        }

        private static Icon CreateTrayIcon(out IntPtr hIcon)
        {
            hIcon = IntPtr.Zero;
            try
            {
                using (Bitmap bmp = new Bitmap(32, 32))
                using (Graphics g = Graphics.FromImage(bmp))
                {
                    g.SmoothingMode = SmoothingMode.AntiAlias;
                    g.Clear(Color.Transparent);
                    using (SolidBrush bg = new SolidBrush(Color.FromArgb(34, 197, 94)))
                    {
                        g.FillEllipse(bg, 2, 2, 28, 28);
                    }
                    using (Font font = new Font("Segoe UI", 13f, FontStyle.Bold, GraphicsUnit.Pixel))
                    using (SolidBrush fg = new SolidBrush(Color.White))
                    {
                        StringFormat sf = new StringFormat();
                        sf.Alignment = StringAlignment.Center;
                        sf.LineAlignment = StringAlignment.Center;
                        g.DrawString("G", font, fg, new RectangleF(1, 2, 30, 29), sf);
                    }
                    hIcon = bmp.GetHicon();
                    return Icon.FromHandle(hIcon);
                }
            }
            catch
            {
                return SystemIcons.Application;
            }
        }
    }
}
