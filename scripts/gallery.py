"""Local-only photo uploader for the FNX57 GitHub Pages project."""
import hashlib
import io
import json
from pathlib import Path
import queue
import subprocess
import threading
import tkinter as tk
from tkinter import filedialog, messagebox, ttk
import webbrowser

from PIL import Image, ImageOps, ImageTk

ROOT = Path(__file__).resolve().parents[1]
CATALOG = "app/albums.json"
PENDING = ROOT / ".git" / "fnx-gallery-pending"
SITE = "https://ivanzhilyaev.github.io/fnx57/#work"
REMOTE = "https://github.com/ivanzhilyaev/fnx57"
FORMATS = ("JPEG", "PNG", "WEBP")


def read_albums():
    return json.loads((ROOT / CATALOG).read_text(encoding="utf-8"))


def run(*args):
    result = subprocess.run(args, cwd=ROOT, text=True, encoding="utf-8", errors="replace",
                            capture_output=True, timeout=180, creationflags=getattr(subprocess, "CREATE_NO_WINDOW", 0))
    if result.returncode:
        raise RuntimeError((result.stderr or result.stdout or "Ошибка команды " + args[0])[-750:])
    return result.stdout.strip()


def webp(image, quality):
    data = io.BytesIO()
    image.save(data, format="WEBP", quality=quality, exif=b"", xmp=b"", icc_profile=b"")
    return data.getvalue()


def prepare(path):
    with Image.open(path, formats=FORMATS) as original:
        image = ImageOps.exif_transpose(original).convert("RGB")
    image.info.clear()
    image.thumbnail((1800, 1800), Image.Resampling.LANCZOS)
    full = webp(image, 86)
    name = hashlib.sha256(full).hexdigest()[:20] + ".webp"
    thumb = webp(ImageOps.fit(image, (144, 132), Image.Resampling.LANCZOS), 78)
    return name, full, thumb


def check_repo():
    if run("git", "branch", "--show-current") != "main":
        raise RuntimeError("Откройте ветку main в проекте fnx57.")
    for extra in [[], ["--push"]]:
        url = run("git", "remote", "get-url", *extra, "origin").lower().removesuffix(".git")
        if url != REMOTE:
            raise RuntimeError("Адрес репозитория отличается от IvanZhilyaev/fnx57. Публикация отменена.")
    if run("git", "status", "--porcelain", "--untracked-files=no"):
        raise RuntimeError("В проекте есть несохранённые в Git изменения. Завершите их перед публикацией.")
    return run("git", "rev-parse", "HEAD")


def push():
    head = check_repo()
    if not PENDING.exists() or PENDING.read_text().strip() != head:
        raise RuntimeError("Версия изменилась. Проверьте проект перед отправкой.")
    run("git", "push", "origin", head + ":refs/heads/main")
    PENDING.unlink()


def publish(album_id, items):
    head = check_repo()
    if PENDING.exists():
        raise RuntimeError("Сначала завершите предыдущую отправку.")
    remote = run("git", "ls-remote", "origin", "refs/heads/main").split()
    if not remote or remote[0] != head:
        raise RuntimeError("Локальная версия и GitHub различаются. Сначала синхронизируйте проект.")
    albums = read_albums()
    album = next(a for a in albums if a["id"] == album_id)
    photos = []
    assets = {}
    seen = {p["image"] for p in album["photos"]}
    for (name, full, thumb), caption in items:
        if not caption.strip() or len(caption) > 100:
            raise ValueError("Для каждого снимка введите подпись до 100 символов.")
        photo = {"image": "photos/" + name, "thumb": "thumbs/" + name, "desc": caption.strip()}
        if photo["image"] in seen:
            raise ValueError("В этой категории уже есть выбранная фотография. Проверьте повторы.")
        seen.add(photo["image"])
        photos.append(photo)
        for key, data in [("image", full), ("thumb", thumb)]:
            rel = "docs/" + photo[key]
            if (ROOT / rel).exists():
                if (ROOT / rel).read_bytes() != data:
                    raise RuntimeError("Конфликт имён файлов. Операция отменена.")
                run("git", "ls-files", "--error-unmatch", "--", rel)
            else:
                assets[rel] = data
    album["photos"][:0] = photos
    old = {f: (ROOT / f).read_bytes() for f in [CATALOG, "docs/index.html", "docs/app.js", "docs/style.css", "docs/phoenix.js"]}
    created = []
    paths = [CATALOG, "docs/index.html", "docs/app.js", *assets]
    staged = False
    try:
        for rel, data in assets.items():
            with (ROOT / rel).open("xb") as f:
                created.append(rel)
                f.write(data)
        (ROOT / CATALOG).write_bytes((json.dumps(albums, ensure_ascii=False, indent=2) + "\n").encode())
        run("node", "build.cjs")
        run("node", "scripts/check.cjs")
        if run("git", "diff", "--name-only", "--", "docs/style.css", "docs/phoenix.js"):
            raise RuntimeError("Сборка изменила посторонние файлы. Проверьте версию Node.js и зависимости.")
        run("git", "add", "--", *paths)
        staged = True
        run("git", "commit", "--only", "-m", "Add photos to " + album_id + " gallery", "--", *paths)
    except Exception:
        if run("git", "rev-parse", "HEAD") == head:
            if staged:
                run("git", "restore", "--staged", "--", *paths)
            for rel, data in old.items():
                (ROOT / rel).write_bytes(data)
            for rel in created:
                (ROOT / rel).unlink(missing_ok=True)
        raise
    PENDING.write_text(run("git", "rev-parse", "HEAD"), encoding="ascii")
    push()


def main():
    app = tk.Tk()
    app.title("Феникс  /  Галерея работ")
    app.geometry("840x640")
    app.minsize(630, 490)
    app.option_add("*Font", "{Segoe UI} 11")
    style = ttk.Style()
    style.configure("TButton", padding=8, font=("Segoe UI", 10))
    wrap = ttk.Frame(app, padding=22)
    wrap.pack(fill="both", expand=True)
    titles = {a["title"]: a["id"] for a in read_albums()}
    ttk.Label(wrap, text="Добавить работы", font=("Segoe UI", 21, "bold")).pack(anchor="w")
    ttk.Label(wrap, text="Выберите альбом и подпишите кадры. Новые фото появятся в начале альбома.", wraplength=570).pack(anchor="w", pady=(3, 14))
    top = ttk.Frame(wrap)
    top.pack(fill="x")
    category = ttk.Combobox(top, state="readonly", values=list(titles), width=26)
    category.current(0)
    category.pack(side="left", fill="x", expand=True, ipady=5)
    add = ttk.Button(top, text="＋  Выбрать фото…")
    add.pack(side="left", padx=(12, 0))
    body = ttk.Frame(wrap)
    body.pack(fill="both", expand=True, pady=14)
    canvas = tk.Canvas(body, highlightthickness=0, bg="#e8ecf1")
    bar = ttk.Scrollbar(body, orient="vertical", command=canvas.yview)
    canvas.configure(yscrollcommand=bar.set)
    bar.pack(side="right", fill="y")
    canvas.pack(side="left", fill="both", expand=True)
    grid = ttk.Frame(canvas)
    pane = canvas.create_window((0, 0), window=grid, anchor="nw")
    canvas.bind("<Configure>", lambda e: canvas.itemconfigure(pane, width=e.width))
    grid.bind("<Configure>", lambda e: canvas.configure(scrollregion=canvas.bbox("all")))
    canvas.bind_all("<MouseWheel>", lambda e: canvas.yview_scroll(-int(e.delta / 120), "units"))
    hint = ttk.Label(wrap, wraplength=570, text="JPG, PNG или WebP. Оригиналы останутся на компьютере. Сайт общедоступен.")
    hint.pack(anchor="w")
    foot = ttk.Frame(wrap)
    foot.pack(fill="x", pady=(13, 0))
    ttk.Button(foot, text="Открыть сайт", command=lambda: webbrowser.open(SITE)).pack(side="left")
    send = ttk.Button(foot)
    send.pack(side="right")
    rows = []
    results = queue.Queue()
    busy = False

    def refresh():
        retry = PENDING.exists()
        add.configure(state="disabled" if retry or busy else "normal")
        category.configure(state="disabled" if retry or busy else "readonly")
        send.configure(text="Повторить отправку" if retry else f"Опубликовать на сайте ({len(rows)})",
                       state="disabled" if busy or (not retry and not rows) else "normal")
        if retry and not busy:
            hint.configure(text="Снимки сохранены в локальном коммите. Повторите отправку, когда появится связь с GitHub.")
        for frame, _, entry, remove in rows:
            for widget in (entry, remove):
                widget.configure(state="disabled" if busy or retry else "normal")

    def remove_row(row):
        rows.remove(row)
        row[0].destroy()
        refresh()

    def change_album(event):
        for _, _, entry, _ in rows:
            if entry.get() in titles:
                entry.delete(0, tk.END)
                entry.insert(0, category.get())

    category.bind("<<ComboboxSelected>>", change_album)

    def choose():
        paths = filedialog.askopenfilenames(title="Выберите фото", filetypes=[("Фотографии", "*.jpg *.jpeg *.png *.webp")])
        for path in paths:
            try:
                asset = prepare(path)
                if any(row[1][0] == asset[0] for row in rows):
                    continue
                frame = ttk.Frame(grid, padding=6)
                frame.pack(fill="x")
                preview = ImageTk.PhotoImage(ImageOps.contain(Image.open(io.BytesIO(asset[1])), (120, 92)))
                label = ttk.Label(frame, image=preview, anchor="center")
                label.image = preview
                label.pack(side="left")
                remove = ttk.Button(frame, text="Убрать")
                remove.pack(side="right")
                center = ttk.Frame(frame)
                center.pack(side="left", fill="x", expand=True, padx=10)
                ttk.Label(center, text=Path(path).name, width=35, font=("Segoe UI", 9)).pack(anchor="w")
                entry = ttk.Entry(center)
                entry.insert(0, category.get())
                entry.pack(fill="x", ipady=4)
                row = (frame, asset, entry, remove)
                rows.append(row)
                remove.configure(command=lambda r=row: remove_row(r))
                refresh()
                app.update_idletasks()
            except Exception as exc:
                messagebox.showerror("Не удалось открыть фото", str(exc))

    def result():
        nonlocal busy
        try:
            error = results.get_nowait()
        except queue.Empty:
            app.after(150, result)
            return
        busy = False
        if error:
            hint.configure(text="Отправка не завершена. Проверьте сообщение об ошибке.")
            messagebox.showerror("Феникс", error)
        else:
            for frame, *_ in rows:
                frame.destroy()
            rows.clear()
            hint.configure(text="Изменения отправлены на GitHub. Дождитесь обновления сайта и нажмите «Открыть сайт».")
        refresh()

    def submit():
        nonlocal busy
        retry = PENDING.exists()
        items = [(asset, entry.get().strip()) for _, asset, entry, _ in rows]
        album_id = titles[category.get()]
        if not retry and any(not caption or len(caption)>100 for _, caption in items):
            messagebox.showwarning("Подписи", "Каждому снимку нужна подпись от 1 до 100 символов.")
            return
        question = ("Отправить сохранённые фотографии на GitHub?" if retry else
                    f"Опубликовать {len(items)} фото в альбоме «{category.get()}»?") + "\n\nСнимки и подписи станут общедоступны на сайте и в истории GitHub. Проверьте разрешение на публикацию, лица и номера."
        if not messagebox.askyesno("Феникс", question, default="no"):
            return
        busy = True
        refresh()
        hint.configure(text="Проверяю проект и отправляю фотографии. Дождитесь завершения…")

        def worker():
            try:
                push() if retry else publish(album_id, items)
                results.put("")
            except Exception as exc:
                results.put(str(exc))

        threading.Thread(target=worker).start()
        app.after(150, result)

    send.configure(command=submit)
    add.configure(command=choose)
    app.protocol("WM_DELETE_WINDOW", lambda: None if busy else app.destroy())
    refresh()
    app.mainloop()


if __name__ == "__main__":
    main()
