"""Assemble the site in an isolated directory and check the archive before handoff."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory
import xml.etree.ElementTree as ET
import zipfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "release"


def domain(value):
    name = value.strip().rstrip(".").lower().encode("idna").decode("ascii")
    labels = name.split(".")
    if (len(labels) < 2 or len(name) > 253 or not re.fullmatch(r"[a-z]{2,63}|xn--[a-z0-9-]+", labels[-1])
            or not all(re.fullmatch(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?", label) for label in labels)
            or labels[-1] in {"localhost", "invalid", "test", "example", "local"}
            or name in {"example.com", "example.org", "example.net"}
            or name.endswith((".github.io", ".pages.dev"))):
        raise ValueError("Укажите собственный домен без https://, пути и порта.")
    return name


def require(condition, message):
    if not condition:
        raise ValueError(message)


def verify(site, host, code):
    html = (site / "index.html").read_text(encoding="utf-8")
    app = (site / "app.js").read_text(encoding="utf-8")
    robots = (site / "robots.txt").read_text(encoding="utf-8")
    require(html.count("<h1>") == 1 and 'href="tel:+79066606665"' in html, "Проверьте заголовок и телефон")
    require("Записаться" in html and "Запись по телефону" in app, "Нет записи по телефону")
    for marker in ["github.io", "pages.dev", "GitHub Pages", "mail-config.json", "Оставить заявку",
                   "Третья фаза в подарок", "mc.yandex.ru", "vk1.a.", "@icloud.com"]:
        require(marker not in html + app, "Проверьте версию сайта: " + marker)
    require(not (site / "mail-config.json").exists(), "В сборке есть файл почты")
    for rel in ["404.html", "phoenix.js", ".htaccess", "favicon.svg", "app.js", "style.css"]:
        require((site / rel).is_file(), "Нет файла " + rel)
    require("noindex" in (site / "404.html").read_text(encoding="utf-8"), "Проверьте 404")
    if not host:
        require("noindex, nofollow" in html and "canonical" not in html and not (site / "sitemap.xml").exists(),
                "Неверные настройки индексации предпросмотра")
        return
    url = "https://" + host + "/"
    require(html.count('rel="canonical" href="' + url + '"') == 1 and "noindex" not in html, "Ошибка canonical")
    require('property="og:image" content="' + url + 'ram-studio.webp"' in html, "Ошибка Open Graph")
    require("Sitemap: " + url + "sitemap.xml" in robots, "Ошибка robots.txt")
    require(ET.parse(site / "sitemap.xml").findtext(".//{*}loc") == url, "Ошибка sitemap")
    data = json.loads(html.split('type="application/ld+json">')[1].split('</script>')[0])
    require(data["url"] == url and data["telephone"] in html and data["address"]["streetAddress"] in html
            and data["hasOfferCatalog"]["itemListElement"], "Ошибка разметки компании")
    tokens = re.findall(r'name="yandex-verification" content="([^"]+)"', html)
    require(tokens == ([code] if code else []), "Ошибка подтверждения Яндекса")


def build(host="", code="", check=False):
    with TemporaryDirectory(dir=OUT) as work:
        site = Path(work)
        subprocess.run(["node", "scripts/build.cjs", "--reg", str(site), host, code], cwd=ROOT, check=True)
        verify(site, host, code)
        files = sorted(f for f in site.rglob("*") if f.is_file())
        name = "FNX57-" + (host or "PREVIEW") + ".zip"
        tmp = site / "package.zip"
        with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED) as z:
            for file in files:
                z.write(file, file.relative_to(site).as_posix())
        with zipfile.ZipFile(tmp) as z:
            require(z.testzip() is None and "index.html" in z.namelist() and ".htaccess" in z.namelist(),
                    "Проверка ZIP не пройдена")
        if not check:
            dest = OUT / name
            tmp.replace(dest)
            print(dest)
            print("SHA256:", hashlib.sha256(dest.read_bytes()).hexdigest())
            print("Публичная версия для https://" + host + "/" if host else "Предпросмотр. Индексация отключена.")
            print("Автоматической загрузки на сервер нет.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--domain", type=domain)
    mode.add_argument("--check", action="store_true")
    parser.add_argument("--verification", default="")
    args = parser.parse_args()
    if args.verification and (not args.domain or not re.fullmatch(r"[a-zA-Z0-9_-]{6,128}", args.verification)):
        parser.error("Нужны --domain и только значение content из метатега Вебмастера.")
    OUT.mkdir(exist_ok=True)
    require(OUT.resolve() == OUT, "Используйте обычную папку release")
    subprocess.run(["node", "tests/site.cjs"], cwd=ROOT, check=True)
    if args.check:
        build(check=True)
        build("center.example", "0123456789abcdef", check=True)
        require(domain("пример.рф") == "xn--e1afmkfd.xn--p1ai", "Проверьте IDN")
        for value in ["localhost", "https://a.ru", "a.ru/page", "a.ru:443", "127.0.0.1", "x.pages.dev"]:
            try:
                domain(value)
            except ValueError:
                continue
            raise ValueError("Некорректный адрес принят: " + value)
        print("REG.RU: preview and production checks passed")
    else:
        build(args.domain or "", args.verification)


if __name__ == "__main__":
    main()
