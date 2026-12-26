// Flow Photo Editor for Windows: the same editor as the web version, plus a screenshot key, an icon by the clock and "Open with".
using System.Diagnostics; using System.Drawing.Imaging; using System.IO.Pipes; using System.Runtime.InteropServices; using System.Text; using System.Text.Json;
using Microsoft.Web.WebView2.Core; using Microsoft.Web.WebView2.WinForms; using Microsoft.Win32;
namespace PhotoEditor;

static class Program
{
    public const string Pipe = "PhotoEditor.Open";
    [STAThread] static void Main(string[] args)
    {
        string file = args.FirstOrDefault(a => !a.StartsWith("--")); bool hidden = args.Contains("--tray"), shot = args.Contains("--shot");
        using var one = new Mutex(true, "PhotoEditor.OnlyOne." + Environment.UserName, out bool first);
        if (!first) { try { using var c = new NamedPipeClientStream(".", Pipe + "." + Environment.UserName, PipeDirection.Out, PipeOptions.CurrentUserOnly); c.Connect(3000); using var w = new StreamWriter(c, new UTF8Encoding(false)); w.Write(shot ? "*shot" : file == null ? "" : Path.GetFullPath(file)); } catch (Exception) { } return; }
        ApplicationConfiguration.Initialize(); Application.SetColorMode(SystemColorMode.Dark); Application.Run(new Shell(new Main(file, hidden, shot), hidden));
    }
}
// lets the app start hidden, by the clock only
class Shell : ApplicationContext { public Shell(Main m, bool hidden) { m.FormClosed += (_, _) => ExitThread(); if (hidden) m.StartHidden(); else m.Show(); } }

class Settings
{
    public string Key { get; set; } = ""; public bool Tray { get; set; } = true; public bool Told { get; set; } public int[] Bounds { get; set; } public bool Max { get; set; }
    static readonly string Exe = Path.GetDirectoryName(Environment.ProcessPath);
    public static readonly bool Portable = File.Exists(Path.Combine(Exe, "portable.txt"));
    public static readonly string Dir = Portable ? Path.Combine(Exe, "Data") : Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "PhotoEditor");
    static string FilePath => Path.Combine(Dir, "settings.json");
    public static Settings Load() { try { return JsonSerializer.Deserialize<Settings>(File.ReadAllText(FilePath)) ?? new(); } catch (Exception) { return new(); } }
    public void Save() { try { Directory.CreateDirectory(Dir); File.WriteAllText(FilePath, JsonSerializer.Serialize(this)); } catch (Exception) { } }
}

class Main : Form
{
    const string Site = "https://photo-editor.example/", Run = @"Software\Microsoft\Windows\CurrentVersion\Run";
    static readonly (string name, uint mod, uint vk)[] Keys_ = { ("Print Screen", 0, 0x2C), ("Ctrl + Print Screen", 2, 0x2C), ("Ctrl + Shift + X", 6, 0x58), ("Ctrl + Shift + S", 6, 0x53), ("Alt + Shift + S", 5, 0x53), ("Off", 0, 0) };
    static readonly Dictionary<string, string> Types = new() { [".html"] = "text/html; charset=utf-8", [".mjs"] = "text/javascript", [".wasm"] = "application/wasm", [".png"] = "image/png", [".jpg"] = "image/jpeg", [".jpeg"] = "image/jpeg", [".webp"] = "image/webp", [".gif"] = "image/gif", [".bmp"] = "image/bmp", [".avif"] = "image/avif", [".photoedit"] = "application/x-photoedit" };
    [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr h, int id, uint mod, uint vk); [DllImport("user32.dll")] static extern bool UnregisterHotKey(IntPtr h, int id); [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h); [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr h, int a, ref int v, int s);
    readonly Settings S = Settings.Load(); readonly WebView2 web = new() { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(2, 1, 3) }; readonly NotifyIcon tray = new(); readonly Dictionary<string, (byte[] data, string type)> incoming = new(); readonly Queue<string> waiting = new();
    bool ready, quitting, keyOk, capturing; int n; readonly bool shotFirst;

    public Main(string file, bool hidden, bool shot)
    {
        Text = "Flow Photo Editor"; Icon = Icon.ExtractAssociatedIcon(Environment.ProcessPath); BackColor = Color.FromArgb(2, 1, 3); MinimumSize = new Size(560, 480); StartPosition = FormStartPosition.CenterScreen; ClientSize = new Size(1360, 840); Controls.Add(web); shotFirst = shot;
        if (S.Bounds is { Length: 4 } b) { var r = new Rectangle(b[0], b[1], b[2], b[3]); if (Screen.AllScreens.Any(s => s.WorkingArea.IntersectsWith(r))) { StartPosition = FormStartPosition.Manual; Bounds = r; } } if (S.Max && !hidden) WindowState = FormWindowState.Maximized;
        var menu = new ContextMenuStrip(); menu.Items.Add("Take a screenshot", null, (_, _) => Capture(false)); menu.Items.Add("Open Flow Photo Editor", null, (_, _) => Front()); menu.Items.Add(new ToolStripSeparator()); menu.Items.Add("Quit", null, (_, _) => Quit()); tray.Icon = Icon; tray.Text = "Flow Photo Editor"; tray.ContextMenuStrip = menu; tray.Visible = true; tray.MouseClick += (_, e) => { if (e.Button == MouseButtons.Left) Front(); };
        _ = Handle; int on = 1; DwmSetWindowAttribute(Handle, 20, ref on, 4); FirstKey(); if (file != null) Take(file); Listen(); _ = Start();
    }
    public void StartHidden() { }   // the window handle exists, so the key and the clock icon already work

    async Task Start()
    {
        try
        {
            var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Settings.Dir, "Browser")); await web.EnsureCoreWebView2Async(env); var c = web.CoreWebView2;
            c.Settings.AreDefaultContextMenusEnabled = false; c.Settings.IsStatusBarEnabled = false; c.Settings.IsZoomControlEnabled = false; c.Settings.IsPasswordAutosaveEnabled = false; c.Settings.IsGeneralAutofillEnabled = false; c.Settings.AreBrowserAcceleratorKeysEnabled = false;
            c.AddWebResourceRequestedFilter(Site + "*", CoreWebView2WebResourceContext.All, CoreWebView2WebResourceRequestSourceKinds.All); c.WebResourceRequested += Serve;
            c.PermissionRequested += (_, e) => e.State = e.Uri.StartsWith(Site) && e.PermissionKind == CoreWebView2PermissionKind.ClipboardRead ? CoreWebView2PermissionState.Allow : e.State;
            c.NavigationStarting += (_, e) => { if (!e.Uri.StartsWith(Site)) e.Cancel = true; }; c.NewWindowRequested += (_, e) => { e.Handled = true; if (e.Uri.StartsWith("https://")) Process.Start(new ProcessStartInfo(e.Uri) { UseShellExecute = true }); };
            c.WebMessageReceived += (_, e) => { if (e.Source.StartsWith(Site)) Hear(e.TryGetWebMessageAsString()); }; c.ProcessFailed += (_, e) => { if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited) { ready = false; c.Reload(); } }; c.Navigate(Site);
        }
        catch (WebView2RuntimeNotFoundException) { MessageBox.Show("Flow Photo Editor needs Microsoft Edge WebView2, which is normally part of Windows. Install it from Microsoft, then start Flow Photo Editor again.", "Flow Photo Editor"); Process.Start(new ProcessStartInfo("https://developer.microsoft.com/microsoft-edge/webview2/") { UseShellExecute = true }); Quit(); }
        catch (Exception x) { MessageBox.Show("Flow Photo Editor could not start.\n\n" + x.Message, "Flow Photo Editor"); Quit(); }
    }
    void Serve(object _, CoreWebView2WebResourceRequestedEventArgs e)
    {
        var p = new Uri(e.Request.Uri).AbsolutePath.TrimStart('/'); if (p == "") p = "index.html"; Stream s = null; string type = Types.GetValueOrDefault(Path.GetExtension(p), "application/octet-stream");
        if (incoming.Remove(p, out var f)) { s = new MemoryStream(f.data); type = f.type; } else { using var r = typeof(Main).Assembly.GetManifestResourceStream(p); if (r != null) { var m = new MemoryStream(); r.CopyTo(m); m.Position = 0; s = m; } }
        e.Response = web.CoreWebView2.Environment.CreateWebResourceResponse(s, s == null ? 404 : 200, s == null ? "Not found" : "OK", $"Content-Type: {type}\nCross-Origin-Opener-Policy: same-origin\nCross-Origin-Embedder-Policy: credentialless\nCache-Control: no-store");
    }
    void Say(object o) { if (web.CoreWebView2 != null) web.CoreWebView2.PostWebMessageAsJson(JsonSerializer.Serialize(o)); }
    void Hear(string s)
    {
        using var d = JsonDocument.Parse(s); var m = d.RootElement; switch (m.GetProperty("t").GetString())
        {
            case "ready": ready = true; Tell(); while (waiting.TryDequeue(out var j)) web.CoreWebView2.PostWebMessageAsJson(j); if (shotFirst && n == 0) Capture(false); break;
            case "shot": Capture(true); break;
            case "key": S.Key = m.GetProperty("v").GetString(); S.Save(); SetKey(); Tell(); break;
            case "tray": S.Tray = m.GetProperty("v").GetBoolean(); S.Save(); Tell(); break;
            case "boot": Boot(m.GetProperty("v").GetBoolean()); Tell(); break;
        }
    }
    void Tell() => Say(new { t = "host", key = S.Key, ok = keyOk, keys = Keys_.Select(k => k.name), tray = S.Tray, portable = Settings.Portable, boot = Boot(null) });
    static bool Boot(bool? v) { using var k = Registry.CurrentUser.OpenSubKey(Run, v != null); if (v == true) k?.SetValue("PhotoEditor", $"\"{Environment.ProcessPath}\" --tray"); if (v == false) k?.DeleteValue("PhotoEditor", false); return k?.GetValue("PhotoEditor") != null; }

    // the first time, take Print Screen only if no other app is using it
    void FirstKey() { if (S.Key != "") { SetKey(); return; } foreach (var k in new[] { "Print Screen", "Ctrl + Shift + X", "Alt + Shift + S" }) { S.Key = k; if (SetKey()) break; } S.Save(); }
    bool SetKey() { UnregisterHotKey(Handle, 1); var k = Keys_.FirstOrDefault(x => x.name == S.Key); keyOk = k.vk != 0 && RegisterHotKey(Handle, 1, k.mod | 0x4000, k.vk); return keyOk; }
    protected override void WndProc(ref Message m) { if (m.Msg == 0x0312) Capture(false); base.WndProc(ref m); }

    async void Capture(bool hide)
    {
        if (capturing) return; capturing = true;
        try
        {
            if (hide) { Hide(); await Task.Delay(260); } var v = SystemInformation.VirtualScreen; using var all = new Bitmap(v.Width, v.Height, PixelFormat.Format32bppRgb); using (var g = Graphics.FromImage(all)) g.CopyFromScreen(v.Location, Point.Empty, v.Size);
            using var pick = new Picker(all, v); if (pick.ShowDialog() == DialogResult.OK) { using var part = all.Clone(pick.Area, PixelFormat.Format24bppRgb); using var ms = new MemoryStream(); part.Save(ms, ImageFormat.Png); Send(ms.ToArray(), "Screenshot.png", "image/png", true); Front(); } else if (hide) Front();
        }
        catch (Exception x) { Front(); Say(new { t = "say", v = "The screenshot did not work: " + x.Message }); }
        finally { capturing = false; }
    }
    void Send(byte[] data, string name, string type, bool shot) { var id = "incoming/" + ++n; incoming[id] = (data, type); var j = JsonSerializer.Serialize(new { t = "open", url = Site + id, name, shot }); if (ready) web.CoreWebView2.PostWebMessageAsJson(j); else waiting.Enqueue(j); }
    void Take(string path) { try { var i = new FileInfo(path); if (!i.Exists || !Types.TryGetValue(i.Extension.ToLowerInvariant(), out var t) || i.Length > 500_000_000) return; Send(File.ReadAllBytes(path), i.Name, t, false); } catch (Exception) { } }
    void Front() { if (!Visible) Show(); if (WindowState == FormWindowState.Minimized) WindowState = S.Max ? FormWindowState.Maximized : FormWindowState.Normal; Activate(); SetForegroundWindow(Handle); web.Focus(); }
    async void Listen()
    {
        while (!quitting) try { using var p = new NamedPipeServerStream(Program.Pipe + "." + Environment.UserName, PipeDirection.In, 1, PipeTransmissionMode.Byte, PipeOptions.Asynchronous | PipeOptions.CurrentUserOnly); await p.WaitForConnectionAsync(); using var r = new StreamReader(p, Encoding.UTF8); var s = await r.ReadToEndAsync(); if (s == "*shot") { Capture(false); continue; } if (s != "") Take(s); Front(); } catch (Exception) { await Task.Delay(500); }
    }
    void Remember() { S.Max = WindowState == FormWindowState.Maximized; var r = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds; if (Visible && r.Width > 200) S.Bounds = new[] { r.X, r.Y, r.Width, r.Height }; S.Save(); }
    async void Quit() { if (quitting) return; quitting = true; Remember(); try { if (ready) await Task.WhenAny(web.CoreWebView2.ExecuteScriptAsync("PE.flushRecent()"), Task.Delay(1500)); await Task.Delay(400); } catch (Exception) { } tray.Visible = false; UnregisterHotKey(Handle, 1); if (!Visible) { Dispose(); Application.Exit(); } else Close(); }
    protected override void OnFormClosing(FormClosingEventArgs e)
    {
        if (!quitting && e.CloseReason == CloseReason.UserClosing) { e.Cancel = true; if (S.Tray) { Remember(); Hide(); if (!S.Told) { S.Told = true; S.Save(); tray.ShowBalloonTip(6000, "Flow Photo Editor is still here", keyOk ? $"{S.Key} takes a screenshot. Right-click this icon to quit." : "Right-click this icon to quit.", ToolTipIcon.None); } } else Quit(); return; }
        tray.Visible = false; base.OnFormClosing(e);
    }
}

// the dimmed screen where you drag the part to keep
class Picker : Form
{
    readonly Bitmap all, dim; Point a, b; bool down; public Rectangle Area;
    public Picker(Bitmap shot, Rectangle v)
    {
        all = shot; dim = new Bitmap(shot.Width, shot.Height, PixelFormat.Format32bppRgb); using (var g = Graphics.FromImage(dim)) { g.DrawImageUnscaled(shot, 0, 0); using var k = new SolidBrush(Color.FromArgb(120, 2, 1, 3)); g.FillRectangle(k, 0, 0, shot.Width, shot.Height); }
        AutoScaleMode = AutoScaleMode.None; FormBorderStyle = FormBorderStyle.None; StartPosition = FormStartPosition.Manual; ShowInTaskbar = false; TopMost = true; DoubleBuffered = true; KeyPreview = true; Cursor = Cursors.Cross; Bounds = v; Text = "Flow Photo Editor: choose a part of the screen";
        KeyDown += (_, e) => { if (e.KeyCode == Keys.Escape) DialogResult = DialogResult.Cancel; if (e.KeyCode == Keys.Enter) Whole(); };
        MouseDown += (_, e) => { if (e.Button == MouseButtons.Right) DialogResult = DialogResult.Cancel; else { a = b = e.Location; down = true; } }; MouseMove += (_, e) => { if (down) { var o = Box(); b = e.Location; var r = Rectangle.Union(o, Box()); r.Inflate(140, 60); Invalidate(r); } };
        MouseUp += (_, e) => { if (!down) return; down = false; b = e.Location; var r = Box(); if (r.Width < 5 || r.Height < 5) Whole(); else { Area = r; DialogResult = DialogResult.OK; } }; Shown += (_, _) => { Bounds = v; Activate(); };
    }
    Rectangle Box() => Rectangle.Intersect(new Rectangle(Math.Min(a.X, b.X), Math.Min(a.Y, b.Y), Math.Abs(a.X - b.X), Math.Abs(a.Y - b.Y)), new Rectangle(0, 0, all.Width, all.Height));
    void Whole() { var s = Screen.FromPoint(Cursor.Position).Bounds; s.Offset(-Left, -Top); Area = Rectangle.Intersect(s, new Rectangle(0, 0, all.Width, all.Height)); DialogResult = DialogResult.OK; }
    protected override void OnPaintBackground(PaintEventArgs e) { }
    protected override void OnPaint(PaintEventArgs e)
    {
        var g = e.Graphics; g.DrawImage(dim, e.ClipRectangle, e.ClipRectangle, GraphicsUnit.Pixel); using var f = new Font("Segoe UI", 11f); using var k = new SolidBrush(Color.FromArgb(235, 15, 11, 23)); string t; Point p;
        if (down && Box() is { Width: > 0, Height: > 0 } r) { g.DrawImage(all, r, r, GraphicsUnit.Pixel); using var pen = new Pen(Color.FromArgb(178, 102, 255), 2); g.DrawRectangle(pen, r); t = $"{r.Width} x {r.Height}"; p = new Point(r.Left, r.Bottom + 8 > Height - 34 ? Math.Max(4, r.Top - 36) : r.Bottom + 8); }
        else { t = "Drag the part you want. Click once for the whole screen. Esc to cancel."; var s = Screen.PrimaryScreen.Bounds; var z = TextRenderer.MeasureText(t, f); p = new Point(s.Left - Left + (s.Width - z.Width) / 2, s.Top - Top + 40); }
        var m = TextRenderer.MeasureText(g, t, f); g.FillRectangle(k, p.X - 8, p.Y - 5, m.Width + 16, m.Height + 10); TextRenderer.DrawText(g, t, f, p, Color.White);
    }
    protected override void Dispose(bool d) { if (d) dim.Dispose(); base.Dispose(d); }
}
