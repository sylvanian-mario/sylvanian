"""Persistencia de las listas Quiero/Tengo.

* Escritorio: ya viven en la propia base SQLite (tabla `collection`), no hace nada.
* Web (PWA con Pyodide): el sistema de archivos del navegador se pierde al cerrar la app,
  así que se guardan con SharedPreferences de Flet (localStorage del navegador) y se vuelcan
  a la tabla al arrancar. Python corre en un worker, donde `js.localStorage` no existe:
  por eso hay que pasar por Flet.
"""
import json
import sys

import flet as ft

WEB = sys.platform == "emscripten"
KEY = "sylvanian.collection.v1"


async def load(conn) -> int:
    if not WEB:
        return 0
    raw = await ft.SharedPreferences().get(KEY)
    data = json.loads(raw) if raw else {}
    rows = [(t, s) for t, s in data.items() if s in ("want", "have")]
    conn.executemany("INSERT OR REPLACE INTO collection(article, status) VALUES (?,?)", rows)
    conn.commit()
    return len(rows)


async def save(conn) -> None:
    if not WEB:
        return
    data = {r[0]: r[1] for r in conn.execute("SELECT article, status FROM collection")}
    await ft.SharedPreferences().set(KEY, json.dumps(data, ensure_ascii=False))
