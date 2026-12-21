const fs = require("node:fs");
const path = require("node:path");

module.exports = ({out, metadata, phone, vk, maps, services}) => {
  const write = (name, value) => fs.writeFileSync(path.join(out, name), value + "\n");
  const host = process.argv[4] || "";
  const verification = process.argv[5] || "";
  if (host && !/^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/.test(host)) throw Error("Invalid domain");
  if (verification && !/^[a-zA-Z0-9_-]{6,128}$/.test(verification)) throw Error("Invalid verification");
  const url = host ? "https://" + host + "/" : "/";
  write(".htaccess", "DirectoryIndex index.html\nErrorDocument 404 /404.html\n<IfModule mod_headers.c>\nHeader always set X-Content-Type-Options nosniff\nHeader always set X-Frame-Options DENY\nHeader always set Referrer-Policy no-referrer\nHeader always set Permissions-Policy \"camera=(), microphone=(), geolocation=()\"\nHeader always set Content-Security-Policy \"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'\"\n</IfModule>");
  write("404.html", `<!doctype html><html lang="ru"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>Страница не найдена — Феникс</title>
<style>body{background:#080b10;color:#fff;font:18px/1.6 system-ui;margin:12vh 8vw}a{color:#9edbff}img{width:64px}</style>
<img src="/favicon.svg" alt="Феникс"><h1>Страница не найдена</h1>
<p>Проверьте адрес или перейдите на главную страницу центра.</p>
<a href="/">Услуги и контакты «Феникса»</a></html>`);
  metadata.title = "Оклейка плёнкой и детейлинг в Орле — Феникс";
  metadata.openGraph.title = metadata.title;
  metadata.openGraph.images = [url + "ram-studio.webp"];
  // Crawlers need to read the noindex directive on the preview page.
  write("robots.txt", "User-agent: *\nAllow: /" + (host ? "\nSitemap: " + url + "sitemap.xml" : ""));
  if (!host) return '\n<meta name="robots" content="noindex, nofollow">';
  write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${url}</loc></url>
</urlset>`);
  const data = {
    "@context":"https://schema.org", "@type":"AutomotiveBusiness",
    "@id":url+"#center", name:"Феникс", url, telephone:phone.slice(4),
    description:metadata.description, image:url+"centre-sunset.webp",
    logo:url+"favicon.svg", sameAs:[vk], hasMap:maps,
    address:{"@type":"PostalAddress",addressLocality:"Орёл",addressRegion:"Орловская область",
      streetAddress:"ул. Весёлая, 2Б",addressCountry:"RU"},
    openingHours:"Mo-Su 10:00-20:00",
    hasOfferCatalog:{"@type":"OfferCatalog",name:"Услуги детейлинг-центра",
      itemListElement:services.filter(s=>s.card).map(s=>({"@type":"Offer",
        itemOffered:{"@type":"Service",name:s.name}}))}
  };
  return [
    "", '<meta name="robots" content="index, follow">',
    '<link rel="canonical" href="'+url+'">',
    '<meta property="og:url" content="'+url+'">',
    '<meta property="og:type" content="website">',
    '<meta property="og:site_name" content="Феникс">',
    verification ? '<meta name="yandex-verification" content="'+verification+'">' : "",
    '<script type="application/ld+json">'+JSON.stringify(data).replaceAll("<","\\u003c")+'</script>'
  ].join("\n");
};
