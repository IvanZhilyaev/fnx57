"""Read-only acceptance checks for the public REG.RU site."""
import argparse
import re
import sys
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from reg import domain, require


class Redirects(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        require(code in (301, 308), f"временный редирект {code}")
        dest = urllib.parse.urlsplit(newurl)
        require(dest.hostname in hosts and dest.scheme == "https", "неожиданный адрес " + newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


parser = argparse.ArgumentParser()
parser.add_argument("domain", type=domain)
host = parser.parse_args().domain
alt = host[4:] if host.startswith("www.") else "www." + host
hosts = {host, alt}
url = "https://" + host + "/"
opener = urllib.request.build_opener(Redirects)
failures = []


def read(address, expected, status=200):
    try:
        response = opener.open(address, timeout=12)
    except urllib.error.HTTPError as error:
        response = error
    with response:
        require(response.status == status, "HTTP " + str(response.status))
        require(response.geturl() == expected, "конечный URL " + response.geturl())
        if status == 200:
            require("noindex" not in response.headers.get("X-Robots-Tag", "").lower(), "X-Robots-Tag noindex")
        return response.read(3000000)


def inspect(label, fn):
    try:
        fn()
        print("OK", label)
    except (OSError, ValueError, ET.ParseError) as error:
        failures.append(label)
        print("ОШИБКА", label, str(error))


def homepage():
    html = read(url, url).decode()
    require('rel="canonical" href="' + url + '"' in html, "нет canonical")
    require("noindex" not in html.lower() and "application/ld+json" in html, "проверьте SEO")
    require("tel:+79066606665" in html and "Оставить заявку" not in html, "проверьте сборку и телефон")
    require("github.io" not in html, "осталась ссылка на GitHub Pages")
    assets = re.findall(r'(?:src|href)="\./((?:app\.js|style\.css)\?v=\w+)"', html)
    require(len(assets) == 2, "нет скрипта или стилей")
    for path in [*assets, "phoenix.js", "ram-studio.webp", "centre-sunset.webp"]:
        content = read(url + path, url + path)
        require(len(content) > 1024 and not content.lstrip().startswith(b"<"), path)


def sitemap():
    link = url + "sitemap.xml"
    robots = read(url + "robots.txt", url + "robots.txt").decode()
    require("Sitemap: " + link in robots and not re.search(r"(?im)^Disallow:\s*/\s*$", robots), "robots.txt")
    require(ET.fromstring(read(link, link)).findtext(".//{*}loc") == url, "sitemap.xml")


inspect("HTTPS, главная и ресурсы", homepage)
tag = "?utm_source=launch_check&yclid=123456789"
for origin in ["http://" + host, "http://" + alt, "https://" + alt]:
    inspect(origin, lambda: read(origin + "/" + tag, url + tag))
inspect("robots.txt и sitemap.xml", sitemap)
missing = url + "fnx57-missing-page-check"
inspect("HTTP 404", lambda: read(missing, missing, status=404))
sys.exit(1 if failures else 0)
