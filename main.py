"""Sylvanian Families Wiki: visor con listas Quiero/Tengo.

Funciona en escritorio (python main.py [base.db]) y como PWA (flet publish).
En pantallas estrechas (móvil) muestra primero la lista y, al tocar un artículo, su ficha encima.
Al tocar una foto se abre a pantalla completa, con zoom.
"""
import asyncio
import os
import sys

import flet as ft

import db
import storage

WEB = sys.platform == "emscripten"
PAGE_SIZE = 60
NARROW_PX = 720
LIST_PX = 420
WIKI_URL = "https://sylvanianfamilies.fandom.com/wiki/"

# Colores. BG es también el color de las barras de Android (ver build_web.py).
BG = "#FBF7F0"
CARD = "#FFFFFF"
GREEN = "#2F6B4F"
GREEN_SOFT = "#E1EDE4"
CORAL = "#C9503D"
INK = "#2E2A27"
MUTED = "#6F6861"
LINE = "#E9E1D5"
BOLD = "NunitoBold"

# Rutas: así el botón Atrás del móvil cierra la foto o la ficha en vez de salir de la app.
# Van como ?ver=... para que recargar la página siga funcionando en GitHub Pages.
R_LIST, R_DETAIL, R_PHOTO = "/", "/?ver=ficha", "/?ver=foto"


def _here() -> str:
    try:
        return os.path.dirname(os.path.abspath(__file__))
    except NameError:
        return os.getcwd()


def _db_path() -> str:
    if not WEB and len(sys.argv) > 1:
        return sys.argv[1]
    for name in ("sylvanian_web.db", "sylvanian.db"):
        p = os.path.join(_here(), name)
        if os.path.exists(p):
            return p
    return "sylvanian.db"


def bold(text, size=16, color=INK, **kw):
    return ft.Text(text, size=size, color=color, font_family=BOLD, **kw)


async def main(page: ft.Page):
    page.title = "Sylvanian Wiki"
    page.padding = 0
    page.bgcolor = BG
    page.fonts = {"Nunito": "fonts/Nunito-Regular.ttf", BOLD: "fonts/Nunito-Bold.ttf"}
    page.theme_mode = ft.ThemeMode.LIGHT
    page.theme = ft.Theme(
        font_family="Nunito",
        color_scheme=ft.ColorScheme(
            primary=GREEN, on_primary="#FFFFFF", secondary=CORAL, surface=BG, on_surface=INK,
            on_surface_variant=MUTED, outline=LINE, outline_variant=LINE,
            surface_container=CARD, surface_container_high=CARD, surface_tint=CARD))
    if not WEB:
        page.window.icon = os.path.join(_here(), "assets", "icon.ico")

    conn = db.connect(_db_path())
    try:
        await storage.load(conn)
    except Exception as ex:  # sin listas guardadas la app debe abrirse igual
        print("No se pudieron leer las listas:", ex)

    state = {"offset": 0, "flt": None, "coll": None, "current": None, "photos": [], "photo": 0,
             "filters_open": False, "typing": 0}

    def narrow() -> bool:
        w = page.width
        return bool(w) and 0 < w < NARROW_PX

    def go(route):
        if page.route != route:
            page.run_task(page.push_route, route)

    # ------------------------------------------------------------ foto a pantalla completa
    photo_box = ft.Container(expand=True)
    photo_count = ft.Text("", color="#FFFFFF", size=14)

    def round_btn(icon, tip, on_click):
        return ft.IconButton(icon, tooltip=tip, on_click=on_click, icon_color="#FFFFFF",
                             bgcolor="#66000000", icon_size=26)

    prev_photo = round_btn(ft.Icons.CHEVRON_LEFT_ROUNDED, "Anterior", lambda e: move_photo(-1))
    next_photo = round_btn(ft.Icons.CHEVRON_RIGHT_ROUNDED, "Siguiente", lambda e: move_photo(1))
    viewer = ft.Container(
        visible=False, bgcolor="#1B1816", left=0, top=0, right=0, bottom=0,
        content=ft.SafeArea(expand=True, content=ft.Stack(expand=True, controls=[
            ft.Container(photo_box, left=0, top=0, right=0, bottom=0),
            ft.Container(photo_count, left=20, top=20),
            ft.Container(round_btn(ft.Icons.CLOSE_ROUNDED, "Cerrar", lambda e: close_photo()), right=10, top=8),
            ft.Container(prev_photo, left=10, bottom=16),
            ft.Container(next_photo, right=10, bottom=16),
        ])))

    def draw_photo():
        url = state["photos"][state["photo"]]
        # Visor nuevo para cada foto: así empieza siempre sin zoom.
        photo_box.content = ft.InteractiveViewer(
            min_scale=1, max_scale=6, expand=True,
            content=ft.Container(
                expand=True, alignment=ft.Alignment.CENTER,
                content=ft.Image(src=db.thumb_url(url, 1600), fit=ft.BoxFit.CONTAIN, expand=True,
                                 placeholder_src=db.thumb_url(url, 400), placeholder_fit=ft.BoxFit.CONTAIN,
                                 error_content=ft.Text("No se pudo cargar la foto. Comprueba la conexión.",
                                                       color="#FFFFFF"))))
        n = len(state["photos"])
        photo_count.value = f"{state['photo'] + 1} de {n}" if n > 1 else ""
        prev_photo.visible = state["photo"] > 0
        next_photo.visible = state["photo"] < n - 1

    def open_photo(i):
        state["photo"] = i
        draw_photo()
        viewer.visible = True
        page.update()
        go(R_PHOTO)

    def move_photo(delta):
        state["photo"] = max(0, min(len(state["photos"]) - 1, state["photo"] + delta))
        draw_photo()
        page.update()

    def hide_photo():
        viewer.visible = False
        photo_box.content = None

    def close_photo():
        hide_photo()
        page.update()
        go(R_DETAIL)

    # ------------------------------------------------------------ ficha del artículo
    def status_button(label, icon, icon_on, color, status):
        ic = ft.Icon(icon, size=20)
        tx = bold(label, 15)
        box = ft.Container(ft.Row([ic, tx], alignment=ft.MainAxisAlignment.CENTER, spacing=8),
                           height=48, border_radius=24, expand=True, ink=True,
                           on_click=lambda e: toggle_status(status))

        def paint(on):
            ic.icon = icon_on if on else icon
            ic.color = tx.color = "#FFFFFF" if on else color
            box.bgcolor = color if on else CARD
            box.border = ft.Border.all(1.5, color if on else LINE)
        return box, paint

    want_box, paint_want = status_button("Quiero", ft.Icons.FAVORITE_BORDER_ROUNDED,
                                         ft.Icons.FAVORITE_ROUNDED, CORAL, "want")
    have_box, paint_have = status_button("Tengo", ft.Icons.CHECK_CIRCLE_OUTLINE_ROUNDED,
                                         ft.Icons.CHECK_CIRCLE_ROUNDED, GREEN, "have")

    def refresh_status():
        st = db.get_status(conn, state["current"])
        paint_want(st == "want")
        paint_have(st == "have")

    def toggle_status(status):
        new = None if db.get_status(conn, state["current"]) == status else status
        db.set_status(conn, state["current"], new)
        page.run_task(storage.save, conn)
        refresh_status()
        load_page()

    def tag(text):
        return ft.Container(ft.Text(text, size=12, color=GREEN), bgcolor=GREEN_SOFT, border_radius=12,
                            padding=ft.Padding.symmetric(horizontal=10, vertical=4))

    def photo_tile(i, url, **kw):
        return ft.Container(
            ft.Image(src=db.thumb_url(url, 700 if i == 0 else 300), fit=ft.BoxFit.CONTAIN, expand=True,
                     error_content=ft.Icon(ft.Icons.IMAGE_NOT_SUPPORTED_OUTLINED, color=MUTED)),
            bgcolor=CARD, border_radius=18, border=ft.Border.all(1, LINE), padding=8, ink=True,
            clip_behavior=ft.ClipBehavior.ANTI_ALIAS, alignment=ft.Alignment.CENTER,
            tooltip=None if narrow() else "Ampliar", on_click=lambda e: open_photo(i), **kw)

    back_btn = ft.IconButton(ft.Icons.ARROW_BACK_ROUNDED, tooltip="Volver a la lista", icon_color=INK,
                             on_click=lambda e: close_detail())
    detail_title = bold("", 22, expand=True, selectable=True)
    detail_body = ft.Column(spacing=14)
    detail_scroll = ft.Column([detail_body], expand=True, scroll=ft.ScrollMode.AUTO)
    detail_head = ft.Row([back_btn, detail_title], spacing=4)
    detail_filled = ft.Column([detail_head, detail_scroll], expand=True, spacing=8, visible=False)
    detail_empty = ft.Column(
        [ft.Image(src="logo.png", width=96, height=96), bold("Elige un artículo", 18),
         ft.Text("Aquí verás sus fotos y su descripción.", color=MUTED)],
        expand=True, alignment=ft.MainAxisAlignment.CENTER,
        horizontal_alignment=ft.CrossAxisAlignment.CENTER)
    detail_pane = ft.Container(
        ft.Stack([ft.Container(detail_empty, left=0, top=0, right=0, bottom=0),
                  ft.Container(detail_filled, left=0, top=0, right=0, bottom=0)], expand=True),
        bgcolor=BG, top=0, bottom=0, right=0, padding=ft.Padding.only(left=16, right=16, top=8))

    def show(title: str):
        a = db.get_article(conn, title)
        if not a:
            return
        state["current"] = title
        refresh_status()
        photos = [r["url"] for r in db.get_images(conn, title)]
        state["photos"] = photos
        detail_title.value = title
        items = []
        if photos:
            items.append(photo_tile(0, photos[0], height=280))
        if len(photos) > 1:
            items.append(ft.Row([photo_tile(i, u, width=92, height=92)
                                 for i, u in enumerate(photos) if i], scroll=ft.ScrollMode.AUTO, spacing=8))
        items.append(ft.Row([want_box, have_box], spacing=10))
        cats = [c for c in (a["categories"] or "").split("|") if c]
        if cats:
            items.append(ft.Row([tag(c) for c in cats], wrap=True, spacing=6, run_spacing=6))
        for head, text in db.text_sections(a["text"]) or [("", "(sin texto)")]:
            body = ft.Text(text, size=15, color=INK, selectable=True)
            if not head:
                items.append(body)
                continue
            items.append(ft.Container(
                ft.Column([bold(head, 16, GREEN), body], spacing=6,
                          horizontal_alignment=ft.CrossAxisAlignment.STRETCH),
                bgcolor=CARD, border_radius=18, border=ft.Border.all(1, LINE), padding=16))
        paths = [" › ".join(x for x in p if x) for p in db.get_menu_paths(conn, title)]
        info = "\n".join(paths + ([f"Última edición: {a['last_edit'][:10]}"] if a["last_edit"] else []))
        items.append(ft.Text(info, size=12, color=MUTED))
        items.append(ft.Row([ft.TextButton("Ver original en Fandom (CC-BY-SA)", icon=ft.Icons.OPEN_IN_NEW_ROUNDED,
                                           url=WIKI_URL + title.replace(" ", "_"))]))
        items.append(ft.Container(height=16))
        detail_body.controls = items
        detail_filled.visible = True
        detail_empty.visible = False
        detail_pane.visible = True
        page.update()
        page.run_task(detail_scroll.scroll_to, offset=0, duration=0)
        go(R_DETAIL)

    def close_detail():
        detail_pane.visible = not narrow()
        page.update()
        go(R_LIST)

    # ------------------------------------------------------------ filtros del Wiki Menu
    menu_opts = db.menu_options(conn)
    top_filters = [None] + [f for _, f, _ in menu_opts]
    subs = []

    def make_dropdown(label, labels, on_pick):
        dd = ft.Dropdown(label=label, value="0", expand=True, filled=True, fill_color=CARD, border_radius=16,
                         border_color=LINE, text_size=14,
                         options=[ft.DropdownOption(key=str(i), text=t) for i, t in enumerate(labels)])
        dd.on_select = lambda e: on_pick(int(dd.value))
        return dd

    def pick_top(i):
        state["flt"] = top_filters[i]
        flt = state["flt"]
        subs[:] = db.subgroup_options(conn, *flt) if flt and len(flt) == 2 else []
        sub_dd.options = [ft.DropdownOption(key="0", text="Todos los subgrupos")] + [
            ft.DropdownOption(key=str(j + 1), text=f"{n}  ({c})") for j, (n, c) in enumerate(subs)]
        sub_dd.value = "0"
        sub_row.visible = bool(subs)
        first_page()

    def pick_sub(j):
        base = top_filters[int(top_dd.value)]
        state["flt"] = base if j == 0 else (*base, subs[j - 1][0])
        first_page()

    top_dd = make_dropdown("Grupo", ["Todos los artículos"] + [f"{l}  ({n})" for l, _, n in menu_opts], pick_top)
    sub_dd = make_dropdown("Subgrupo", ["Todos los subgrupos"], pick_sub)
    sub_row = ft.Row([sub_dd], visible=False)
    filters_box = ft.Column([ft.Row([top_dd]), sub_row], spacing=10)

    def toggle_filters(e=None):
        state["filters_open"] = not state["filters_open"]
        apply_layout()

    # ------------------------------------------------------------ lista y búsqueda
    grid = ft.GridView(expand=True, max_extent=210, child_aspect_ratio=0.8, spacing=12, run_spacing=12,
                       padding=ft.Padding.only(left=16, right=16, top=4, bottom=16))
    empty_msg = ft.Column(
        [ft.Icon(ft.Icons.SEARCH_OFF_ROUNDED, size=48, color=MUTED), ft.Text("", color=MUTED, size=15)],
        alignment=ft.MainAxisAlignment.CENTER, horizontal_alignment=ft.CrossAxisAlignment.CENTER,
        expand=True, visible=False)
    count = ft.Text("", size=13, color=MUTED)
    prev_btn = ft.IconButton(ft.Icons.CHEVRON_LEFT_ROUNDED, tooltip="Página anterior",
                             on_click=lambda e: change_page(-1))
    next_btn = ft.IconButton(ft.Icons.CHEVRON_RIGHT_ROUNDED, tooltip="Página siguiente",
                             on_click=lambda e: change_page(1))

    def card(title, url, status):
        photo = [ft.Container(
            ft.Image(src=db.thumb_url(url, 300), fit=ft.BoxFit.CONTAIN, expand=True,
                     error_content=ft.Icon(ft.Icons.IMAGE_NOT_SUPPORTED_OUTLINED, color=LINE))
            if url else ft.Icon(ft.Icons.IMAGE_OUTLINED, color=LINE, size=40),
            left=0, top=0, right=0, bottom=0, alignment=ft.Alignment.CENTER)]
        if status:
            want = status == "want"
            photo.append(ft.Container(
                ft.Icon(ft.Icons.FAVORITE_ROUNDED if want else ft.Icons.CHECK_ROUNDED, size=16, color="#FFFFFF"),
                bgcolor=CORAL if want else GREEN, width=28, height=28, border_radius=14,
                alignment=ft.Alignment.CENTER, right=0, top=0))
        return ft.Container(
            ft.Column([ft.Stack(photo, expand=True),
                       ft.Container(bold(title, 13, max_lines=2, overflow=ft.TextOverflow.ELLIPSIS), height=38)],
                      spacing=8, horizontal_alignment=ft.CrossAxisAlignment.STRETCH),
            bgcolor=CARD, border_radius=20, padding=12, border=ft.Border.all(1, LINE), ink=True,
            clip_behavior=ft.ClipBehavior.ANTI_ALIAS, on_click=lambda e: show(title))

    def first_page():
        state["offset"] = 0
        load_page(to_top=True)

    def change_page(delta):
        state["offset"] = max(0, state["offset"] + delta * PAGE_SIZE)
        load_page(to_top=True)

    def load_page(to_top=False):
        def query():
            return db.search(conn, search.value or "", PAGE_SIZE, state["offset"], state["flt"], state["coll"])
        rows, total = query()
        if total and state["offset"] >= total:
            state["offset"] = (total - 1) // PAGE_SIZE * PAGE_SIZE
            rows, total = query()
        titles = [r["title"] for r in rows]
        st = db.statuses(conn, titles)
        covers = db.cover_images(conn, titles)
        grid.controls = [card(t, covers.get(t), st.get(t)) for t in titles]
        grid.visible = bool(total)
        empty_msg.visible = not total
        empty_msg.controls[1].value = (
            "Aún no has marcado ningún artículo." if state["coll"] and not search.value and not state["flt"]
            else "No hay artículos que coincidan.")
        first = state["offset"] + 1 if total else 0
        count.value = f"{first}–{state['offset'] + len(rows)} de {total}"
        prev_btn.disabled = state["offset"] == 0
        next_btn.disabled = state["offset"] + PAGE_SIZE >= total
        clear_btn.visible = bool(search.value)
        paint_tabs()
        page.update()
        if to_top and total:
            page.run_task(grid.scroll_to, offset=0, duration=0)

    async def on_typing(e):
        state["typing"] += 1
        mine = state["typing"]
        await asyncio.sleep(0.35)  # espera a que se deje de escribir
        if mine == state["typing"]:
            first_page()

    def clear_search(e):
        search.value = ""
        first_page()

    clear_btn = ft.IconButton(ft.Icons.CLOSE_ROUNDED, icon_size=18, tooltip="Borrar", visible=False,
                              on_click=clear_search)
    search = ft.TextField(hint_text="Buscar por título o texto", expand=True, on_change=on_typing,
                          on_submit=lambda e: first_page(), filled=True, fill_color=CARD, border_radius=26,
                          border_color=LINE, focused_border_color=GREEN, height=52, text_size=15,
                          prefix_icon=ft.Icons.SEARCH_ROUNDED, suffix_icon=clear_btn,
                          content_padding=ft.Padding.symmetric(horizontal=16, vertical=0))

    tabs = {}

    def make_tab(key, label):
        tx = bold(label, 14, no_wrap=True)
        box = ft.Container(tx, expand=True, height=40, border_radius=20, alignment=ft.Alignment.CENTER,
                           ink=True, on_click=lambda e: pick_list(key))
        tabs[key] = (label, box, tx)
        return box

    def pick_list(key):
        state["coll"] = key
        first_page()

    def paint_tabs():
        n = db.collection_counts(conn)
        for key, (label, box, tx) in tabs.items():
            on = state["coll"] == key
            tx.value = f"{label} · {n[key]}" if key else label
            tx.color = "#FFFFFF" if on else MUTED
            box.bgcolor = GREEN if on else None

    tab_bar = ft.Container(
        ft.Row([make_tab(None, "Todos"), make_tab("want", "Quiero"), make_tab("have", "Tengo")], spacing=2),
        bgcolor=CARD, border_radius=24, border=ft.Border.all(1, LINE), padding=3)

    # ------------------------------------------------------------ copia de seguridad
    def backup_dialog(e=None):
        box = ft.TextField(value=db.export_collection(conn), multiline=True, min_lines=6, max_lines=10,
                           border_color=LINE, border_radius=14, text_size=13)
        msg = ft.Text("", size=13, color=GREEN)

        def do_import(ev):
            try:
                n = db.import_collection(conn, box.value)
            except Exception as ex:
                msg.value = f"No se pudo importar: {ex}"
            else:
                page.run_task(storage.save, conn)
                msg.value = f"Importadas {n} entradas."
                if state["current"]:
                    refresh_status()
                load_page()
            page.update()

        page.show_dialog(ft.AlertDialog(
            title=bold("Copia de seguridad", 20), bgcolor=BG,
            content=ft.Column(
                [ft.Text("Copia este texto para guardar tus listas Quiero y Tengo. Para recuperarlas, "
                         "pega aquí la copia y pulsa Importar.", size=14), box, msg], tight=True, width=420,
                horizontal_alignment=ft.CrossAxisAlignment.STRETCH),
            actions=[ft.TextButton("Cerrar", on_click=lambda ev: page.pop_dialog()),
                     ft.FilledButton("Importar", on_click=do_import)]))

    # ------------------------------------------------------------ composición
    filter_btn = ft.IconButton(ft.Icons.TUNE_ROUNDED, tooltip="Filtros", icon_color=INK, on_click=toggle_filters)
    head = ft.Row(
        [ft.Image(src="logo.png", width=44, height=44),
         ft.Column([bold("Sylvanian Wiki", 20), ft.Text(f"{db.stats(conn)['done']} artículos", size=12, color=MUTED)],
                   spacing=0, expand=True),
         filter_btn,
         ft.IconButton(ft.Icons.SAVE_ALT_ROUNDED, tooltip="Copia de seguridad", icon_color=INK,
                       on_click=backup_dialog)],
        spacing=12, vertical_alignment=ft.CrossAxisAlignment.CENTER)
    list_pane = ft.Container(
        ft.Column(
            [ft.Container(ft.Column([head, ft.Row([search]), tab_bar, filters_box], spacing=12),
                          padding=ft.Padding.only(left=16, right=16, top=10)),
             ft.Container(ft.Row([count, ft.Row([prev_btn, next_btn], spacing=0)],
                                 alignment=ft.MainAxisAlignment.SPACE_BETWEEN),
                          padding=ft.Padding.only(left=20, right=8)),
             grid, empty_msg],
            spacing=2, expand=True),
        left=0, top=0, bottom=0)

    def apply_layout(e=None):
        n = narrow()
        list_pane.right = 0 if n else None
        list_pane.width = None if n else LIST_PX
        detail_pane.left = 0 if n else LIST_PX
        # En el móvil la ficha tapa la lista, que sigue debajo y no pierde su posición.
        detail_pane.visible = not n or page.route != R_LIST and bool(state["current"])
        back_btn.visible = n
        filter_btn.visible = n
        filters_box.visible = state["filters_open"] if n else True
        filter_btn.bgcolor = GREEN_SOFT if state["filters_open"] else None
        page.update()

    def on_route(e=None):
        """Atrás/Adelante del móvil o del navegador."""
        if page.route != R_PHOTO and viewer.visible:
            hide_photo()
        elif page.route == R_PHOTO and not viewer.visible and state["photos"]:
            draw_photo()
            viewer.visible = True
        apply_layout()

    page.on_resize = apply_layout
    page.on_route_change = on_route
    page.add(ft.Stack([ft.SafeArea(expand=True, content=ft.Stack([list_pane, detail_pane], expand=True)), viewer],
                      expand=True))
    apply_layout()
    load_page()


if __name__ == "__main__":
    ft.run(main, assets_dir="assets")
