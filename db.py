"""Base de datos SQLite para los artículos de la wiki."""
import re
import sqlite3

SCHEMA = """
CREATE TABLE IF NOT EXISTS articles (
    title      TEXT PRIMARY KEY,
    pageid     INTEGER,
    namespace  INTEGER NOT NULL DEFAULT 0,
    wikitext   TEXT,
    text       TEXT,
    categories TEXT,
    last_edit  TEXT,
    fetched_at TEXT,
    status     TEXT NOT NULL DEFAULT 'pending'   -- pending | done | missing
);
CREATE INDEX IF NOT EXISTS idx_articles_status ON articles(status);
CREATE TABLE IF NOT EXISTS article_images (
    article  TEXT NOT NULL,
    filename TEXT NOT NULL,
    position INTEGER NOT NULL,
    PRIMARY KEY (article, filename)
);
CREATE TABLE IF NOT EXISTS image_urls (
    filename TEXT PRIMARY KEY,
    url      TEXT,
    status   TEXT NOT NULL DEFAULT 'pending'   -- pending | done | missing
);
CREATE TABLE IF NOT EXISTS article_menu (
    article TEXT NOT NULL,
    section TEXT NOT NULL,            -- Animals | Sets
    grp     TEXT NOT NULL,            -- p. ej. Rabbit Families
    subgrp  TEXT NOT NULL DEFAULT '', -- p. ej. Babblebrook Family ('' = directo en el grupo)
    PRIMARY KEY (article, section, grp, subgrp)
);
CREATE INDEX IF NOT EXISTS idx_menu_article ON article_menu(article);
-- Colección personal. Ningún paso del scraper toca esta tabla.
CREATE TABLE IF NOT EXISTS collection (
    article    TEXT PRIMARY KEY,
    status     TEXT NOT NULL CHECK (status IN ('want','have')),   -- want = Quiero, have = Tengo
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
"""


def connect(path: str) -> sqlite3.Connection:
    conn = sqlite3.connect(path)
    conn.row_factory = sqlite3.Row
    conn.executescript(SCHEMA)
    return conn


def has_fts(conn) -> bool:
    return conn.execute(
        "SELECT 1 FROM sqlite_master WHERE name='articles_fts'").fetchone() is not None


def rebuild_fts(conn) -> bool:
    """Reconstruye el índice de búsqueda de texto completo. False si SQLite no tiene FTS5."""
    try:
        conn.execute("DROP TABLE IF EXISTS articles_fts")
        conn.execute(
            "CREATE VIRTUAL TABLE articles_fts USING fts5("
            "title, text, content='articles', content_rowid='rowid')")
        conn.execute("INSERT INTO articles_fts(articles_fts) VALUES('rebuild')")
        conn.commit()
        return True
    except sqlite3.OperationalError:
        return False


def _menu_clause(flt):
    """flt = None | ('__none__',) | (section[, grp[, subgrp]]) -> (sql, params)."""
    if not flt:
        return "", []
    if flt[0] == "__none__":
        return " AND a.title NOT IN (SELECT article FROM article_menu)", []
    sql = "SELECT article FROM article_menu WHERE section=?"
    params = [flt[0]]
    if len(flt) > 1 and flt[1]:
        sql += " AND grp=?"; params.append(flt[1])
    if len(flt) > 2 and flt[2]:
        sql += " AND subgrp=?"; params.append(flt[2])
    return f" AND a.title IN ({sql})", params


def search(conn, query: str, limit: int = 200, offset: int = 0, flt=None, coll=None):
    """Devuelve (filas, total) para la página pedida. flt filtra por el Wiki Menu."""
    query = query.strip()
    mc, mp = _menu_clause(flt)
    if coll in ("want", "have"):
        mc += " AND a.title IN (SELECT article FROM collection WHERE status=?)"
        mp = mp + [coll]
    if has_fts(conn) and query:
        terms = " ".join('"%s"*' % t.replace('"', "") for t in query.split())
        base = ("FROM articles_fts f JOIN articles a ON a.rowid=f.rowid "
                "WHERE articles_fts MATCH ? AND a.status='done'" + mc)
        try:
            total = conn.execute("SELECT COUNT(*) " + base, [terms] + mp).fetchone()[0]
            if total:
                rows = conn.execute("SELECT a.title " + base + " ORDER BY rank LIMIT ? OFFSET ?",
                                    [terms] + mp + [limit, offset]).fetchall()
                return rows, total
        except sqlite3.OperationalError:
            pass
    where, params = "a.status='done'", []
    if query:
        where += " AND (a.title LIKE ? OR a.text LIKE ?)"
        params = ["%" + query + "%"] * 2
    where += mc
    params += mp
    total = conn.execute(f"SELECT COUNT(*) FROM articles a WHERE {where}", params).fetchone()[0]
    rows = conn.execute(f"SELECT a.title FROM articles a WHERE {where} ORDER BY a.title LIMIT ? OFFSET ?",
                        params + [limit, offset]).fetchall()
    return rows, total


def menu_options(conn):
    """Lista de (etiqueta, filtro, nº artículos) para los desplegables del visor."""
    out = []
    secs = [r[0] for r in conn.execute("SELECT DISTINCT section FROM article_menu ORDER BY section")]
    for sec in secs:
        n = conn.execute("SELECT COUNT(DISTINCT article) FROM article_menu WHERE section=?", (sec,)).fetchone()[0]
        out.append((sec, (sec,), n))
        for g, n in conn.execute(
                "SELECT grp, COUNT(DISTINCT article) FROM article_menu WHERE section=? GROUP BY grp ORDER BY grp", (sec,)):
            out.append((f"{sec} › {g}", (sec, g), n))
    return out


def subgroup_options(conn, section: str, grp: str):
    return conn.execute(
        "SELECT subgrp, COUNT(*) FROM article_menu WHERE section=? AND grp=? AND subgrp<>'' "
        "GROUP BY subgrp ORDER BY subgrp", (section, grp)).fetchall()


def get_menu_paths(conn, title: str):
    return conn.execute(
        "SELECT section, grp, subgrp FROM article_menu WHERE article=? ORDER BY section, grp, subgrp",
        (title,)).fetchall()


def get_article(conn, title: str):
    return conn.execute("SELECT * FROM articles WHERE title=?", (title,)).fetchone()


def stats(conn):
    r = conn.execute(
        "SELECT COUNT(*) total, "
        "SUM(status='done') done, SUM(status='pending') pending, SUM(status='missing') missing "
        "FROM articles").fetchone()
    return {k: (r[k] or 0) for k in ("total", "done", "pending", "missing")}


# --------------------------------------------------------------- wikitext -> texto
def _strip_nested(text: str, open_: str, close: str) -> str:
    """Elimina bloques anidados tipo {{...}} o {|...|}."""
    pat = re.compile(re.escape(open_) + r"(?:(?!" + re.escape(open_) + "|" + re.escape(close) + r").)*" + re.escape(close), re.S)
    prev = None
    while prev != text:
        prev = text
        text = pat.sub("", text)
    return text


def extract_categories(wikitext: str):
    return sorted(set(m.strip() for m in re.findall(r"\[\[\s*Category\s*:\s*([^\]|]+)", wikitext, re.I)))


def clean_wikitext(wikitext: str) -> str:
    t = wikitext or ""
    t = re.sub(r"<!--.*?-->", "", t, flags=re.S)
    t = re.sub(r"<ref[^>/]*/>", "", t)
    t = re.sub(r"<ref[^>]*>.*?</ref>", "", t, flags=re.S)
    t = _strip_nested(t, "{{", "}}")
    t = _strip_nested(t, "{|", "|}")
    t = re.sub(r"\[\[\s*(?:File|Image|Category)\s*:[^\]]*(?:\[\[[^\]]*\]\][^\]]*)*\]\]", "", t, flags=re.I)
    t = re.sub(r"\[\[[^\]|]*\|([^\]]*)\]\]", r"\1", t)
    t = re.sub(r"\[\[([^\]]*)\]\]", r"\1", t)
    t = re.sub(r"\[https?://\S+\s+([^\]]*)\]", r"\1", t)
    t = re.sub(r"\[https?://\S+\]", "", t)
    t = re.sub(r"'{2,5}", "", t)
    t = re.sub(r"^=+\s*(.*?)\s*=+\s*$", r"\1", t, flags=re.M)
    t = re.sub(r"<[^>]+>", "", t)
    t = re.sub(r"^[*#:;]+\s*", "- ", t, flags=re.M)
    t = re.sub(r"\n{3,}", "\n\n", t)
    return t.strip()


_HEADINGS = {"description", "accessories", "figures", "members", "item codes", "merchandise", "trivia",
             "see also", "external links", "other", "releases", "released in sets", "families"}
_IMG_LINE = re.compile(r"\.(?:png|jpe?g|gif|webp|svg|bmp)\s*(?:\||$)", re.I)


def text_sections(text: str):
    """Divide el texto de un artículo en [(título o '', cuerpo)] para mostrarlo con apartados.

    Quita la lista de nombres de archivo de «Gallery», porque la ficha ya enseña las fotos."""
    out = [["", []]]
    for line in (text or "").splitlines():
        key = line.strip().lower()
        if key == "gallery" or key in _HEADINGS:
            out.append(["" if key == "gallery" else line.strip(), []])
        elif not _IMG_LINE.search(line):
            out[-1][1].append(line)
    res = [(h, re.sub(r"\n{3,}", "\n\n", "\n".join(b)).strip()) for h, b in out]
    return [(h, b) for h, b in res if b]


# --------------------------------------------------------------- imágenes
_IMG_EXT = (".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".bmp")


def _norm_filename(name: str):
    name = re.sub(r"^\s*(?:File|Image|Archivo|Imagen)\s*:\s*", "", name.strip(), flags=re.I)
    name = name.replace("_", " ").strip()
    if not name.lower().endswith(_IMG_EXT):
        return None
    return name[0].upper() + name[1:]


def extract_images(wikitext: str):
    """Nombres de archivo de imagen de un artículo, sin duplicados y en orden de aparición."""
    wt = re.sub(r"<!--.*?-->", "", wikitext or "", flags=re.S)
    found = []
    # [[File:x.png|thumb|...]]
    for m in re.finditer(r"\[\[\s*(?:File|Image)\s*:\s*([^|\]\n]+)", wt, re.I):
        found.append(m.group(1))
    # <gallery> ... </gallery>
    for block in re.findall(r"<gallery[^>]*>(.*?)</gallery>", wt, re.S | re.I):
        for line in block.splitlines():
            line = line.strip()
            if line:
                found.append(line.split("|", 1)[0])
    # parámetros de plantillas: | image = x.png   (image, image1, imagen…)
    for m in re.finditer(r"\|\s*(?:image|imagen|img|picture|icon|logo)\w*\s*=\s*([^|\n}<]+)", wt, re.I):
        found.append(m.group(1))
    out, seen = [], set()
    for f in found:
        n = _norm_filename(f)
        if n and n not in seen:
            seen.add(n)
            out.append(n)
    return out


def get_images(conn, title: str):
    return conn.execute(
        "SELECT i.filename, u.url FROM article_images i "
        "JOIN image_urls u ON u.filename=i.filename "
        "WHERE i.article=? AND u.status='done' ORDER BY i.position", (title,)).fetchall()


def cover_images(conn, titles):
    """{título: url} con la primera imagen de cada artículo (evita el comodín «Question mark»)."""
    out = {}
    titles = list(titles)
    for i in range(0, len(titles), 500):
        chunk = titles[i:i + 500]
        q = ",".join("?" * len(chunk))
        for r in conn.execute(
                "SELECT i.article, u.url FROM article_images i JOIN image_urls u ON u.filename=i.filename "
                f"WHERE u.status='done' AND i.article IN ({q}) "
                "ORDER BY i.article, i.filename LIKE 'Question mark%', i.position", chunk):
            out.setdefault(r[0], r[1])
    return out


def thumb_url(url: str, width: int = 300) -> str:
    """Fandom (Vignette) permite reescalar añadiendo /scale-to-width-down/N."""
    if "/revision/latest" in url and "scale-to-width-down" not in url:
        return url.replace("/revision/latest", f"/revision/latest/scale-to-width-down/{width}", 1)
    return url


# --------------------------------------------------------------- colección (Quiero / Tengo)
def set_status(conn, title: str, status):
    """status: 'want' | 'have' | None (quitar de las listas)."""
    if status is None:
        conn.execute("DELETE FROM collection WHERE article=?", (title,))
    else:
        conn.execute(
            "INSERT INTO collection(article, status) VALUES (?,?) "
            "ON CONFLICT(article) DO UPDATE SET status=excluded.status, updated_at=datetime('now')",
            (title, status))
    conn.commit()


def get_status(conn, title: str):
    r = conn.execute("SELECT status FROM collection WHERE article=?", (title,)).fetchone()
    return r[0] if r else None


def statuses(conn, titles):
    """{título: status} para los títulos dados."""
    out = {}
    titles = list(titles)
    for i in range(0, len(titles), 500):
        chunk = titles[i:i + 500]
        q = ",".join("?" * len(chunk))
        out.update(conn.execute(
            f"SELECT article, status FROM collection WHERE article IN ({q})", chunk).fetchall())
    return out


def collection_counts(conn):
    r = conn.execute("SELECT SUM(c.status='want'), SUM(c.status='have') FROM collection c "
        "JOIN articles a ON a.title=c.article AND a.status='done'").fetchone()
    return {"want": r[0] or 0, "have": r[1] or 0}


def export_collection(conn) -> str:
    """JSON {título: 'want'|'have'} para copia de seguridad."""
    import json
    data = {r[0]: r[1] for r in conn.execute("SELECT article, status FROM collection ORDER BY article")}
    return json.dumps(data, ensure_ascii=False, indent=0)


def import_collection(conn, text: str) -> int:
    """Fusiona un JSON exportado con las listas actuales. Devuelve cuántas entradas válidas leyó."""
    import json
    data = json.loads(text)
    if not isinstance(data, dict):
        raise ValueError("El JSON debe ser un objeto {título: estado}")
    rows = [(str(t), s) for t, s in data.items() if s in ("want", "have")]
    conn.executemany(
        "INSERT INTO collection(article, status) VALUES (?,?) "
        "ON CONFLICT(article) DO UPDATE SET status=excluded.status, updated_at=datetime('now')", rows)
    conn.commit()
    return len(rows)
