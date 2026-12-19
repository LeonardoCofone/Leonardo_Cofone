import datetime as dt
import html
import json
import re
import sys
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parent
C = tomllib.loads((ROOT / "content.toml").read_text(encoding="utf-8"))
TODAY = dt.date.today()
P = C["profile"]
SITE = C["site"]
URL = SITE["url"]

MONTHS = ["January", "February", "March", "April", "May", "June", "July",
          "August", "September", "October", "November", "December"]

def esc(s):
    return html.escape(str(s), quote=True)

def fill(s):
    return str(s).replace("{age}", str(P["age"]))

def inline(s, new_tab=True):
    s = esc(fill(s))
    s = re.sub(r"`([^`]+)`", r"<code>\1</code>", s)
    s = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", s)
    s = re.sub(r"\*(.+?)\*", r"<em>\1</em>", s)
    def link(m):
        text, url = m.group(1), m.group(2)
        external = new_tab and not url.startswith("#")
        tgt = ' target="_blank" rel="noopener noreferrer"' if external else ""
        return f'<a href="{url}"{tgt}>{text}</a>'
    return re.sub(r"\[([^\]]+)\]\(([^)]+)\)", link, s)

def plain(s):
    s = fill(s)
    s = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r"\1", s)
    return s.replace("**", "").replace("`", "").replace("*", "")

def ym(s):
    y, m = s.split("-")
    return int(y), int(m)

def month_label(s, short=False):
    if "-" not in s:
        return s
    y, m = ym(s)
    name = MONTHS[m - 1]
    return f"{name[:3] if short else name} {y}"

def ended(end):
    y, m = ym(end)
    return TODAY >= dt.date(y, m, 1)

def started(start):
    y, m = ym(start)
    return TODAY >= dt.date(y, m, 1)

def months_between(start, end):
    sy, sm = ym(start)
    ey, em = ym(end)
    return (ey - sy) * 12 + (em - sm) + 1

def plural(n, w):
    return f"{n} {w}{'' if n == 1 else 's'}"

def is_current(e):
    return started(e["start"]) and not ended(e["end"])

def dates_html(e):
    s, e_ = e["start"], e["end"]
    if s == e_:
        return f'<span class="when">{month_label(s)}</span> · <span class="dur">1 month</span>'
    if ended(e_):
        return (f'<span class="when">{month_label(s)} – {month_label(e_)}</span> · '
                f'<span class="dur">{plural(months_between(s, e_), "month")}</span>')
    return (f'<span class="when">{month_label(s)} – '
            f'<span data-start="{s}" data-end="{e_}">Present</span></span>')

def dates_text(e, short=False):
    s, e_ = e["start"], e["end"]
    if s == e_:
        return month_label(s, short), "1 month"
    if ended(e_):
        return (f"{month_label(s, short)} – {month_label(e_, short)}",
                plural(months_between(s, e_), "month"))
    return f"{month_label(s, short)} – Present", None

def in_pdf(x):
    return x.get("in_pdf", True)

def linklist(links, new_tab=True):
    tgt = ' target="_blank" rel="noopener noreferrer"' if new_tab else ""
    return " · ".join(f'<a href="{esc(l["url"])}"{tgt}>{esc(l["label"])}</a>' for l in links)

def paras(lst):
    return "".join(f"<p>{inline(t)}</p>" for t in lst)

ICONS = {
    "github": '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 0C5.37 0 0 5.37 0 12c0 5.3 3.44 9.8 8.21 11.39.6.11.79-.26.79-.58v-2.23c-3.34.73-4.03-1.42-4.03-1.42-.55-1.39-1.33-1.76-1.33-1.76-1.09-.74.08-.73.08-.73 1.2.08 1.84 1.24 1.84 1.24 1.07 1.83 2.81 1.3 3.49 1 .11-.78.42-1.31.76-1.6-2.67-.31-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.12-.3-.54-1.52.12-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23.65 1.66.24 2.88.12 3.18.77.84 1.23 1.91 1.23 3.22 0 4.61-2.8 5.62-5.48 5.92.43.37.82 1.1.82 2.22v3.29c0 .32.19.69.8.58C20.57 21.8 24 17.3 24 12c0-6.63-5.37-12-12-12z"/></svg>',
    "linkedin": '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.13 1.45-2.13 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z"/></svg>',
    "kaggle": '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.83 23.86c-.02.09-.12.14-.28.14h-3.14c-.19 0-.35-.08-.49-.25l-5.18-6.59-1.45 1.37v5.11c0 .24-.12.36-.35.36H5.5c-.24 0-.35-.12-.35-.36V.35c0-.23.11-.35.35-.35h2.43c.23 0 .35.12.35.35v14.34l6.2-6.27c.17-.17.33-.25.5-.25h3.24c.14 0 .24.06.28.18.05.15.04.26-.03.32l-6.56 6.34 6.84 8.51c.09.1.12.2.07.36"/></svg>',
    "instagram": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.6" cy="6.4" r="1" fill="currentColor" stroke="none"/></svg>',
    "x": '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.67l7.73-8.84L1.25 2.25H8.08l4.71 6.23 5.45-6.23zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64z"/></svg>',
    "orcid": '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="currentColor"/><g fill="#fff"><circle cx="7.3" cy="6.9" r="1.15"/><rect x="6.4" y="9.2" width="1.8" height="8.6" rx=".3"/><path fill-rule="evenodd" d="M10.3 9.2h3.3c2.9 0 4.6 1.9 4.6 4.3s-1.7 4.3-4.6 4.3h-3.3zm1.8 1.6v5.4h1.4c1.8 0 2.8-1.1 2.8-2.7s-1-2.7-2.8-2.7z"/></g></svg>',
    "arxiv": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2.5H6a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-11z"/><path d="M14 2.5v6h6M8 13h8M8 17h5"/></svg>',
    "scholar": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4 1.5 9.5 12 15l10.5-5.5z"/><path d="M6 12v5c0 1.5 2.7 3 6 3s6-1.5 6-3v-5M22.5 9.5V16"/></svg>',
    "mail": '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="4.5" width="19" height="15" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
}

def socials():
    out = [f'<a href="mailto:{esc(P["email"])}" aria-label="Email" data-desc="{esc(P.get("email_desc", ""))}">{ICONS["mail"]}</a>']
    out += [f'<a href="{esc(l["url"])}" target="_blank" rel="noopener noreferrer" aria-label="{esc(l["label"])}" '
            f'data-desc="{esc(l.get("desc", ""))}">{ICONS[l["icon"]]}</a>' for l in C["links"] if l.get("in_row", True)]
    return f'<div class="socials">{"".join(out)}</div>'

def social_list():
    rows = [(f'mailto:{P["email"]}', ICONS["mail"], P["email"], P.get("email_desc", ""), False)]
    rows += [(l["url"], ICONS[l["icon"]], l["handle"], l.get("desc", ""), True) for l in C["links"]]
    lis = "".join(
        f'<li><a href="{esc(u)}"{" target=_blank rel=\"noopener noreferrer\"" if ext else ""}>'
        f'<span class="ico">{ic}</span><span class="h">{esc(h)}</span></a><span class="d">{esc(d)}</span></li>'
        for u, ic, h, d, ext in rows)
    return f'<ul class="social-list">{lis}</ul>'

VIEWS = [("about", "About"), ("research", "Research"), ("news", "Lately"),
         ("experience", "Experience"), ("projects", "Projects"),
         ("education", "Education"), ("contact", "Say hi")]
if not C["projects_section"].get("show_on_site", True):
    VIEWS = [v for v in VIEWS if v[0] != "projects"]

def view(id_, body, title=None):
    h = f'<h2><span>{esc(title)}</span></h2>' if title else ""
    return f'<section id="{id_}" class="view" aria-label="{esc(title or id_.title())}">{h}{body}</section>'

def build_jsonld():
    person = {
        "@type": "Person",
        "@id": URL + "#person",
        "name": P["name"],
        "givenName": P["name"].split()[0],
        "familyName": P["name"].split()[-1],
        "url": URL,
        "image": {"@type": "ImageObject", "url": URL + "images/favicon.png", "width": 180, "height": 180},
        "email": "mailto:" + P["email"],
        "description": SITE["formal_description"],
        "nationality": "Italian",
        "knowsLanguage": ["it", "en", "de"],
        "knowsAbout": ["Artificial Intelligence", "Machine Learning", "Deep Learning",
                       "Natural Language Processing", "Large Language Models", "Computer Vision",
                       "Transformer Architectures", "Looped Language Models", "Sparse Attention",
                       "Neural Networks", "Python", "AI Agents"],
        "alumniOf": {
            "@type": "EducationalOrganization",
            "name": "Galileo Galilei Scientific High School",
            "address": {"@type": "PostalAddress", "addressLocality": "Trento", "addressCountry": "IT"},
        },
        "sameAs": [l["url"] for l in C["links"]],
    }
    aff = [e for e in C["experience"] if e.get("affiliation") and is_current(e)]
    if aff:
        e = aff[0]
        city, country = [x.strip() for x in e["location"].split(",")]
        person["affiliation"] = {
            "@type": "ResearchOrganization", "name": e["org"], "url": e.get("org_url", ""),
            "address": {"@type": "PostalAddress", "addressLocality": city,
                        "addressCountry": {"Germany": "DE", "Italy": "IT"}.get(country, country)},
        }
    graph = [person, {
        "@type": "WebSite", "@id": URL + "#website", "url": URL,
        "name": P["name"],
        "description": SITE["formal_description"],
        "inLanguage": "en",
        "author": {"@id": URL + "#person"}, "publisher": {"@id": URL + "#person"},
    }]
    for p in C["papers"]:
        graph.append({
            "@type": "ScholarlyArticle", "name": p["title"], "headline": p["title"],
            "author": {"@id": URL + "#person"}, "datePublished": str(p["year"]),
            "url": p["links"][0]["url"], "about": [t.strip() for t in p["topics"].split("·")],
            "description": plain(p["summary"]), "inLanguage": "en",
        })
    return json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False, indent=2)

def news_items(items):
    return "".join(
        f'<li><time{f' datetime="{n["date"]}"' if n["date"][:1].isdigit() else ""}>{month_label(n["date"], short=True)}</time><span>{inline(n["text"])}</span></li>'
        for n in items)

def build_index():
    about_lists = "".join(
        f'<h3 class="about-h">{esc(a["title"])}</h3>'
        + (paras(a["text"]) if a.get("text") else "")
        + (f'<ul class="about-list">{"".join(f"<li>{inline(x)}</li>" for x in a["items"])}</ul>' if a.get("items") else "")
        for a in C.get("about", []))
    about = view("about", f"""
      <h1><span id="hackingNameTitle" title="Click me">{esc(P["name"])}</span></h1>
      <p class="sub">{P["age"]} years old · {esc(P["location"])}</p>
      <div class="links">{socials()}<a class="cv-link" href="{esc(SITE["cv_pdf"])}" download>Download CV</a></div>
      {f'<p class="links-hint">{inline(P["links_hint"])}</p>' if P.get("links_hint") else ""}
      <div class="intro">{paras(P["intro"])}</div>
      {about_lists}
      {f'<p class="outro">{inline(P["about_outro"])}</p>' if P.get("about_outro") else ""}""")

    note = C.get("news_section", {}).get("note")
    note = f'<p class="note news-note">{inline(note)}</p>' if note else ""
    news = view("news", f'{note}<ul class="news">{news_items(C["news"])}</ul>', "Lately")

    papers = ""
    for p in C["papers"]:
        authors = esc(p["authors"]).replace(esc(P["name"]), f'<strong>{esc(P["name"])}</strong>')
        more = (f'<details><summary>Read more</summary>{paras(p["details"])}</details>'
                if p.get("details") else "")
        note = f'<p class="note">{inline(p["note"])}</p>' if p.get("note") else ""
        ack = f'<p class="ack">{inline(p["ack"])}</p>' if p.get("ack") else ""
        papers += f"""
        <li class="entry">
          <h3>{esc(p["title"])}</h3>
          <p class="meta">{authors} · {esc(p["status"])}, {p["year"]}</p>
          <p>{inline(p["summary"])}</p>
          {ack}{more}{note}
          <p class="entry-links">{linklist(p["links"])}</p>
        </li>"""
    research = view("research", f'<ol class="entries">{papers}</ol>', "Research")

    def exp_item(e):
        org = esc(e["org"])
        if e.get("org_url"):
            org = f'<a href="{esc(e["org_url"])}" target="_blank" rel="noopener noreferrer">{org}</a>'
        meta = " · ".join([dates_html(e)] + [esc(e[k]) for k in ("location", "mode", "type") if e.get(k)])
        return f"""
        <li class="entry">
          <h3>{esc(e["role"])} <span class="at">–</span> {org}</h3>
          <p class="meta">{meta}</p>
          {paras(e["text"])}
        </li>"""

    jobs = "".join(exp_item(e) for e in C["experience"] if e.get("kind") != "program")
    progs = "".join(exp_item(e) for e in C["experience"] if e.get("kind") == "program")
    body = f'<ol class="entries">{jobs}</ol>'
    if progs:
        body += f'<h3 class="sub-h">Programs &amp; Collaborations</h3><ol class="entries">{progs}</ol>'
    experience = view("experience", body, "Experience")

    prs = ""
    for pr in C["projects"]:
        logo = (f'<img src="{esc(pr["logo"])}" alt="" class="logo" width="40" height="40" loading="lazy">'
                if pr.get("logo") else '<span class="logo" aria-hidden="true"></span>')
        status = f' <span class="note">({esc(pr["status"])})</span>' if pr.get("status") else ""
        more = (f'<details><summary>Read more</summary>{paras(pr["details"])}</details>'
                if pr.get("details") else "")
        prs += f"""
        <li class="entry project">
          {logo}
          <div>
            <h3>{esc(pr["name"])}</h3>
            <p class="meta">{esc(pr["tag"])}</p>
            <p>{inline(pr["summary"])}{status}</p>
            {more}
            <p class="entry-links">{linklist(pr["links"])}</p>
          </div>
        </li>"""
    projects = view("projects",
                    f'<p>{inline(C["projects_section"]["intro"])}</p><ol class="entries">{prs}</ol>', "Projects")

    edu = "".join(f"""
        <li class="entry">
          <h3>{esc(e["title"])}</h3>
          <p class="meta"><span class="when">{esc(e["when"])}</span>{(" · " + esc(e["place"])) if e.get("place") else ""}</p>
          <p>{inline(e["text"]).replace(chr(10), "<br>")}</p>
        </li>""" for e in C["education"])
    certs = "".join(f"""
        <li class="cert">
          <a href="{esc(c["url"])}" target="_blank" rel="noopener noreferrer" class="thumb"><img src="{esc(c["image"])}" alt="{esc(c["title"])} certificate" loading="lazy"></a>
          <div>
            <h4><a href="{esc(c["url"])}" target="_blank" rel="noopener noreferrer">{esc(c["title"])}</a></h4>
            <p class="meta">{esc(c["issuer"])}, {c["hours"]}h</p>
            <p>{esc(c["desc"])}</p>
          </div>
        </li>""" for c in C["certifications"])
    education = view("education", f"""
      <ol class="entries">{edu}</ol>
      <h3>Certifications</h3>
      <p>{inline(C["certifications_section"]["intro"])}</p>
      <ul class="certs">{certs}</ul>""", "Education")

    contact = view("contact", f"""
      <p>Questions, research ideas, collaborations, or just to tell me my attention mechanism is wrong:
        write me at <a href="mailto:{esc(P["email"])}">{esc(P["email"])}</a> or use the form below.</p>
      {social_list()}
      <form class="form" action="https://formsubmit.co/{esc(P["email"])}" method="POST" aria-label="Contact form">
        <label for="f-email">Email</label>
        <input id="f-email" type="email" name="email" placeholder="your.email@example.com" required>
        <label for="f-subject">Subject</label>
        <input id="f-subject" type="text" name="subject" placeholder="Subject" required>
        <label for="f-message">Message</label>
        <textarea id="f-message" name="message" rows="6" placeholder="Write your message here..." required></textarea>
        <input type="text" name="_honey" tabindex="-1" autocomplete="off" aria-hidden="true" style="display:none">
        <button type="submit">Send</button>
        <p class="form-status" role="status" aria-live="polite"></p>
        <input type="hidden" name="_captcha" value="false">
        <input type="hidden" name="_template" value="table">
        <input type="hidden" name="_subject" value="Nuovo messaggio dal sito Leonardo Cofone">
        <input type="hidden" name="_next" value="{URL}thanks.html">
      </form>""", "Say hi")

    nav = "".join(f'<a href="#{i}">{t}</a>' for i, t in VIEWS)

    page = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{esc(SITE["title"])}</title>
  <meta name="description" content="{esc(SITE["description"])}">
  <meta name="keywords" content="{esc(SITE["keywords"])}">
  <meta name="author" content="{esc(P["name"])}">
  <meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large">
  <link rel="canonical" href="{URL}">

  <meta property="og:title" content="{esc(P["name"])}">
  <meta property="og:description" content="{esc(SITE["social_description"])}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="{esc(P["name"])}">
  <meta property="og:locale" content="en_US">
  <meta property="og:url" content="{URL}">
  <meta property="og:image" content="{URL}images/preview.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="{esc(P["name"])}'s website">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{esc(P["name"])}">
  <meta name="twitter:description" content="{esc(SITE["social_description"])}">
  <meta name="twitter:image" content="{URL}images/preview.png">
  <meta name="twitter:image:alt" content="{esc(P["name"])}'s website">

  <script type="application/ld+json">
{build_jsonld()}
  </script>

  <link rel="icon" href="favicon.ico" sizes="48x48">
  <link rel="icon" href="images/favicon-32.png" type="image/png" sizes="32x32">
  <link rel="icon" href="images/favicon-192.png" type="image/png" sizes="192x192">
  <link rel="apple-touch-icon" href="images/apple-touch-icon.png">
  <meta name="theme-color" content="#ffffff">
  <meta name="color-scheme" content="light only">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:ital,wght@0,400;0,500;0,600;1,400&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="styles.css">
  <script>document.documentElement.classList.add('js');</script>
</head>
<body>
  <canvas id="bg" aria-hidden="true"></canvas>
  <header class="top">
    <a class="brand" href="#about">{esc(P["name"])}</a>
    <button class="menu" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="nav"><span></span><span></span></button>
    <nav id="nav" aria-label="Sections">{nav}<a href="{esc(SITE["cv_pdf"])}" download class="cv">CV ↓</a></nav>
  </header>

  <main>
    {about}
    {news}
    {research}
    {experience}
    {projects if any(v[0] == "projects" for v in VIEWS) else ""}
    {education}
    {contact}
  </main>

  <script src="bg.js"></script>
  <script src="app.js"></script>
</body>
</html>
"""
    (ROOT / "index.html").write_text(page, encoding="utf-8", newline="\n")

def build_llms():
    L = [f'# {P["name"]}', "",
         f'> {P["name"]} is {P["age"]}, from {P["location"]}, and does research in deep learning, mainly optimization '
         "and the efficiency of deep models. He also builds AI agents and tools.",
         "", f"Website: {URL}", f'CV (PDF): {URL}{SITE["cv_pdf"]}', "",
         "## Profile", "",
         f'- **Name:** {P["name"]}', f'- **Age:** {P["age"]}',
         f'- **Location:** {P["location"]}']
    for e in C["education"]:
        if e.get("place"):
            L.append(f'- **Education:** {e["title"]}, {e["place"]} ({e["when"]})')
    for s in C["skills"]:
        if in_pdf(s):
            L.append(f'- **{s["label"]}:** {plain(s["text"])}')
    L.append("- **Languages:** " + ", ".join(f'{l["name"]} ({l["level"].lower()})' for l in C["languages"]))
    L += ["", "## Research", ""]
    for p in C["papers"]:
        ack = f' {plain(p["ack"])}' if p.get("ack") else ""
        L.append(f'- **{p["title"]}** ({p["status"]}, {p["year"]}): {plain(p["summary"])}{ack}')
        L += [f'  - {l["label"]}: {l["url"]}' for l in p["links"]]
    L += ["", "## Experience", ""]
    for e in C["experience"]:
        when, dur = dates_text(e)
        extra = f", {dur}" if dur else ""
        where = f', {e["location"]}' if e.get("location") else ""
        mode = f', {e["mode"].lower()}' if e.get("mode") else ""
        L.append(f'- **{e["role"]}** – {e["org"]}{where} ({when}{extra}{mode}): {plain(e.get("cv", e["text"][0]))}')
    L += ["", "## Projects", ""]
    for pr in C["projects"]:
        st = f' ({pr["status"]})' if pr.get("status") else ""
        L.append(f'- **{pr["name"]}** – {pr["tag"]}: {plain(pr.get("cv", pr["summary"]))}{st}')
        L += [f'  - {l["label"]}: {l["url"]}' for l in pr["links"]]
    L += ["", "## Certifications", ""]
    L += [f'- {c["title"]} - {c["issuer"]} ({c["hours"]}h)' for c in C["certifications"]]
    L += ["", "## News", ""]
    L += [f'- {month_label(n["date"])}: {plain(n["text"])}' for n in C["news"]]
    L += ["", "## Links", "", f'- Email: {P["email"]}']
    L += [f'- {l["label"]}: {l["url"]}' for l in C["links"]]
    (ROOT / "llms.txt").write_text("\n".join(L) + "\n", encoding="utf-8", newline="\n")

def build_sitemap():
    xml = f"""<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>{URL}</loc>
    <lastmod>{TODAY.isoformat()}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>1.0</priority>
  </url>
</urlset>
"""
    (ROOT / "sitemap.xml").write_text(xml, encoding="utf-8", newline="\n")

if __name__ == "__main__":
    build_index(); print("  index.html")
    build_llms(); print("  llms.txt")
    build_sitemap(); print("  sitemap.xml")
    print("Done.")
