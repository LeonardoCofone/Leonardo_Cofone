from pathlib import Path

d = Path(__file__).resolve().parent
tel = (d / "telefono.txt").read_text(encoding="utf-8").strip()
html = (d / "cv.html").read_text(encoding="utf-8")
html = html.replace("<h2>Contact</h2>", f"<h2>Contact</h2>\n    <p>{tel}</p>", 1)
(d / "_privato.html").write_text(html, encoding="utf-8")
