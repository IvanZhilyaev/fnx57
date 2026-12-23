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


def verify(site, host, code, booking=False):
    html = (site / "index.html").read_text(encoding="utf-8")
    app = (site / "app.js").read_text(encoding="utf-8")
    robots = (site / "robots.txt").read_text(encoding="utf-8")
    require(html.count("<h1>") == 1 and 'href="tel:+79066606665"' in html, "Проверьте заголовок и телефон")
    require("Записаться" in html and "Третья фаза в подарок" in html
            and "Публиковать отзыв, ставить оценку или показывать скриншот не нужно." in app, "Условия акции")
    require((site / "api").exists() == booking, "Неверный пакет API")
    if booking:
        require("api/submit.php" in app and "Отправить заявку" in app, "Нет формы")
        require("fnx:booking-success" in app and "закрытую беседу сотрудников ВКонтакте" in app, "Проверьте форму и согласие")
        worker = (site / "api/worker.php").read_text(encoding="utf-8")
        require(all(s in worker for s in ["api.vk.ru/method/", "messages.send", "messages.delete"]), "Нет интеграции с ВК")
        for marker in ["api.telegram.org", "telegram-test", "vk_token", "access_token", "vk1.a."]:
            require(marker not in html + app, "Служебное значение в публичной части: " + marker)
        require(set(p.name for p in (site / "api").iterdir()) == {"submit.php","team.php","worker.php","bootstrap.php","vault.php","catalog.json","team.css"}, "Проверьте комплект API")
    else:
        require("Запись по телефону" in app, "Нет записи по телефону")
    for marker in ["github.io", "pages.dev", "GitHub Pages", "mail-config.json", "Оставить заявку",
                   "Поделитесь впечатлениями о визите на Яндекс Картах", "mc.yandex.ru", "vk1.a.", "@icloud.com"]:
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


def build(host="", code="", check=False, booking=False):
    with TemporaryDirectory(dir=OUT) as work:
        site = Path(work)
        subprocess.run(["node", "scripts/build.cjs", "--reg", str(site), host, code, "booking" if booking else "phone"], cwd=ROOT, check=True)
        verify(site, host, code, booking)
        files = sorted(f for f in site.rglob("*") if f.is_file())
        name = "FNX57-" + ("BOOKING-" if booking else "") + (host or "PREVIEW") + ".zip"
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
            if booking:
                private = OUT / "fnx57-private"
                private.mkdir(exist_ok=True)
                require(private.resolve()==private, "Проверьте путь fnx57-private")
                for script in ["provision.php","maintenance.php"]:
                    (private / script).write_bytes((ROOT / "scripts" / script).read_bytes())
                (private / "vault.php").write_bytes((ROOT / "server/vault.php").read_bytes())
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
    parser.add_argument("--booking", action="store_true")
    args = parser.parse_args()
    if args.booking and not (args.domain or args.check):
        parser.error("Для формы заявок требуется домен и настроенный сервер")
    if args.verification and (not args.domain or not re.fullmatch(r"[a-zA-Z0-9_-]{6,128}", args.verification)):
        parser.error("Нужны --domain и только значение content из метатега Вебмастера.")
    OUT.mkdir(exist_ok=True)
    require(OUT.resolve() == OUT, "Используйте обычную папку release")
    subprocess.run(["node", "scripts/checks/site.cjs"], cwd=ROOT, check=True)
    if args.check:
        build(check=True)
        build("center.example", "0123456789abcdef", check=True)
        build("center.example", check=True, booking=True)
        require(domain("пример.рф") == "xn--e1afmkfd.xn--p1ai", "Проверьте IDN")
        for value in ["localhost", "https://a.ru", "a.ru/page", "a.ru:443", "127.0.0.1", "x.pages.dev"]:
            try:
                domain(value)
            except ValueError:
                continue
            raise ValueError("Некорректный адрес принят: " + value)
        print("REG.RU: preview and production checks passed")
    else:
        build(args.domain or "", args.verification, booking=args.booking)


if __name__ == "__main__":
    main()
