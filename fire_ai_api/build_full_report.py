import pandas as pd
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

SRC = "/mnt/user-data/uploads/mongo_export_20260704_150841.xlsx"

FONT_NAME = "Arial"
header_font = Font(name=FONT_NAME, bold=True, color="FFFFFF", size=10)
header_fill = PatternFill("solid", fgColor="1F4E78")
title_font = Font(name=FONT_NAME, bold=True, size=13, color="1F4E78")
subtitle_font = Font(name=FONT_NAME, italic=True, size=9, color="595959")
base_font = Font(name=FONT_NAME, size=10)
bold_font = Font(name=FONT_NAME, bold=True, size=10)
ok_fill = PatternFill("solid", fgColor="C6EFCE")
ok_font = Font(name=FONT_NAME, color="006100", size=10)
bad_fill = PatternFill("solid", fgColor="FFC7CE")
bad_font = Font(name=FONT_NAME, color="9C0006", size=10)
note_fill = PatternFill("solid", fgColor="FFF2CC")
thin = Side(style="thin", color="BFBFBF")
border = Border(left=thin, right=thin, top=thin, bottom=thin)

def style_header_row(ws, row, ncols, start_col=1):
    for c in range(start_col, start_col + ncols):
        cell = ws.cell(row=row, column=c)
        cell.font = header_font
        cell.fill = header_fill
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = border

def style_data_row(ws, row, ncols, fill=None, font=None, start_col=1):
    for c in range(start_col, start_col + ncols):
        cell = ws.cell(row=row, column=c)
        cell.font = font or base_font
        cell.border = border
        cell.alignment = Alignment(vertical="center", wrap_text=True)
        if fill:
            cell.fill = fill

# ============================================================
# 1. Cargar y clasificar lecturas de sensores
# ============================================================
sen = pd.read_excel(SRC, sheet_name="sensores")
sen["timestamp"] = pd.to_datetime(sen["timestamp"], format="mixed")
sen = sen.sort_values("timestamp").reset_index(drop=True)

def clasificar_perfil(row):
    humo, temp = row["humo"], row["temperatura"]
    if humo < 20 and temp < 30:
        return "normal"
    if 20 <= humo < 150 and temp < 30:
        return "vela"
    if humo >= 450 or temp >= 50:
        return "incendio"
    return "humo"

sen["perfil"] = sen.apply(clasificar_perfil, axis=1)

NIVEL_ORDEN = {"LOW": 0, "MEDIUM": 1, "HIGH": 2, "CRITICAL": 3}
sen["nivel_ord"] = sen["nivel"].map(NIVEL_ORDEN)

# Segmentar en episodios: nuevo episodio si hay un salto > 120s
gap = sen["timestamp"].diff().dt.total_seconds()
sen["nuevo_episodio"] = (gap > 120) | (gap.isna())
sen["episodio_id"] = sen["nuevo_episodio"].cumsum()

PERFIL_A_ESPERADO = {"normal": "LOW", "vela": "MEDIUM", "humo": "MEDIUM", "incendio": "HIGH"}

episodios = []
for eid, g in sen.groupby("episodio_id"):
    perfil_predominante = g["perfil"].mode().iloc[0]
    esperado = PERFIL_A_ESPERADO[perfil_predominante]
    duracion = (g["timestamp"].max() - g["timestamp"].min()).total_seconds()
    temp_max = g["temperatura"].max()
    humo_max = g["humo"].max()
    # Reclasificar a CRITICAL si el episodio de incendio fue sostenido y con temperatura muy alta
    # (evento real de combustión prolongada, no solo un poking corto del script)
    nota = ""
    if perfil_predominante == "incendio" and duracion >= 300 and temp_max >= 100:
        esperado = "CRITICAL"
        nota = "Fuego sostenido >5 min con temperatura >100°C: se trata como evento de escala CRITICAL real."

    nivel_max_idx = g["nivel_ord"].max()
    nivel_max = [k for k, v in NIVEL_ORDEN.items() if v == nivel_max_idx][0]
    match = (esperado == nivel_max)

    episodios.append({
        "episodio": eid,
        "fecha": g["timestamp"].min().strftime("%Y-%m-%d"),
        "hora_inicio": g["timestamp"].min().strftime("%H:%M:%S"),
        "hora_fin": g["timestamp"].max().strftime("%H:%M:%S"),
        "duracion_seg": round(duracion, 1),
        "n_lecturas": len(g),
        "perfil_estimado": perfil_predominante,
        "humo_max": humo_max,
        "temp_max": temp_max,
        "esperado_corregido": esperado,
        "detectado_max": nivel_max,
        "match": match,
        "nota": nota,
    })

df_epi = pd.DataFrame(episodios)

# ============================================================
# 2. Matriz de confusión y métricas
# ============================================================
clases = ["LOW", "MEDIUM", "HIGH", "CRITICAL"]
matriz = {r: {p: 0 for p in clases} for r in clases}
for _, row in df_epi.iterrows():
    matriz[row["esperado_corregido"]][row["detectado_max"]] += 1

metricas = []
total_correctos = 0
total_soporte = 0
for cl in clases:
    tp = matriz[cl][cl]
    fp = sum(matriz[otro][cl] for otro in clases if otro != cl)
    fn = sum(matriz[cl][otro] for otro in clases if otro != cl)
    soporte = sum(matriz[cl][otro] for otro in clases)
    precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    f1 = 2 * precision * recall / (precision + recall) if (precision + recall) > 0 else 0.0
    total_correctos += tp
    total_soporte += soporte
    metricas.append((cl, precision, recall, f1, soporte))
accuracy = total_correctos / total_soporte if total_soporte else 0.0

# ============================================================
# 3. Cruce de alertas enviadas (corrigiendo el desfase de 5h)
# ============================================================
alerts = pd.read_excel(SRC, sheet_name="alerts_send")
alerts["timestamp"] = pd.to_datetime(alerts["timestamp"], format="mixed")
alerts["timestamp_corregido_local"] = alerts["timestamp"] + pd.Timedelta(hours=5)

def episodio_de(ts):
    for _, ep in df_epi.iterrows():
        ini = pd.to_datetime(f"{ep['fecha']} {ep['hora_inicio']}")
        fin = pd.to_datetime(f"{ep['fecha']} {ep['hora_fin']}")
        if ini - pd.Timedelta(seconds=5) <= ts <= fin + pd.Timedelta(seconds=5):
            return ep["episodio"], ep["perfil_estimado"], ep["esperado_corregido"]
    return None, None, None

alerts[["episodio_asociado", "perfil_asociado", "esperado_asociado"]] = alerts["timestamp_corregido_local"].apply(
    lambda t: pd.Series(episodio_de(t))
)
alerts["es_prueba"] = alerts["perfil_asociado"].notna()

# ============================================================
# CONSTRUIR EXCEL
# ============================================================
wb = Workbook()

# ---------- Sheet 1: Escenarios reconstruidos ----------
ws1 = wb.active
ws1.title = "Escenarios reconstruidos"
ws1["A1"] = "Escenarios Reconstruidos desde Sensores (colección 'sensores')"
ws1["A1"].font = title_font
ws1["A2"] = ("Segmentados automáticamente por cortes de inactividad >120s. Perfil estimado por rangos de humo/temperatura. "
             "'esperado_corregido' refleja la escala real de la prueba, no la etiqueta original del script.")
ws1["A2"].font = subtitle_font
ws1.merge_cells("A1:M1")
ws1.merge_cells("A2:M2")

headers1 = ["episodio", "fecha", "hora_inicio", "hora_fin", "duracion_seg", "n_lecturas",
            "perfil_estimado", "humo_max", "temp_max", "esperado_corregido", "detectado_max", "match", "nota"]
row0 = 4
for i, h in enumerate(headers1, start=1):
    ws1.cell(row=row0, column=i, value=h)
style_header_row(ws1, row0, len(headers1))

r = row0 + 1
for _, ep in df_epi.iterrows():
    vals = [ep["episodio"], ep["fecha"], ep["hora_inicio"], ep["hora_fin"], ep["duracion_seg"],
            int(ep["n_lecturas"]), ep["perfil_estimado"], ep["humo_max"], ep["temp_max"],
            ep["esperado_corregido"], ep["detectado_max"], "VERDADERO" if ep["match"] else "FALSO", ep["nota"]]
    for i, v in enumerate(vals, start=1):
        ws1.cell(row=r, column=i, value=v)
    fill = ok_fill if ep["match"] else bad_fill
    fnt = ok_font if ep["match"] else bad_font
    ws1.cell(row=r, column=12).font = fnt
    ws1.cell(row=r, column=12).fill = fill
    for i in range(1, len(headers1) + 1):
        if i != 12:
            ws1.cell(row=r, column=i).font = base_font
        ws1.cell(row=r, column=i).border = border
        ws1.cell(row=r, column=i).alignment = Alignment(vertical="center", wrap_text=True)
    r += 1

widths1 = [10, 12, 11, 11, 12, 10, 14, 10, 10, 17, 14, 11, 55]
for i, w in enumerate(widths1, start=1):
    ws1.column_dimensions[get_column_letter(i)].width = w
ws1.freeze_panes = "A5"

# ---------- Sheet 2: Matriz de confusión ----------
ws2 = wb.create_sheet("Matriz de confusión")
ws2["A1"] = "Matriz de Confusión — Basada en Episodios de Sensores"
ws2["A1"].font = title_font
ws2["A2"] = "Filas = esperado (corregido) | Columnas = detectado (nivel máximo del episodio)"
ws2["A2"].font = subtitle_font
ws2.merge_cells("A1:F1")
ws2.merge_cells("A2:F2")

start_row = 4
ws2.cell(row=start_row, column=1, value="REAL \\ PRED")
for j, cl in enumerate(clases, start=2):
    ws2.cell(row=start_row, column=j, value=cl)
style_header_row(ws2, start_row, len(clases) + 1)

for i, real in enumerate(clases, start=start_row + 1):
    cell = ws2.cell(row=i, column=1, value=real)
    cell.font = bold_font
    cell.border = border
    for j, pred in enumerate(clases, start=2):
        val = matriz[real][pred]
        c = ws2.cell(row=i, column=j, value=val)
        c.font = base_font
        c.alignment = Alignment(horizontal="center")
        c.border = border
        if real == pred and val > 0:
            c.fill = ok_fill
        elif val > 0:
            c.fill = bad_fill

widths2 = [14, 10, 10, 10, 10]
for i, w in enumerate(widths2, start=1):
    ws2.column_dimensions[get_column_letter(i)].width = w

# ---------- Sheet 3: Métricas ----------
ws3 = wb.create_sheet("Métricas")
ws3["A1"] = "Métricas por Clase"
ws3["A1"].font = title_font
ws3.merge_cells("A1:E1")

start_row3 = 3
headers3 = ["Clase", "Precision", "Recall", "F1-score", "Soporte"]
for i, h in enumerate(headers3, start=1):
    ws3.cell(row=start_row3, column=i, value=h)
style_header_row(ws3, start_row3, len(headers3))

r3 = start_row3 + 1
for cl, prec, rec, f1, sup in metricas:
    ws3.cell(row=r3, column=1, value=cl).font = bold_font
    ws3.cell(row=r3, column=2, value=round(prec, 2))
    ws3.cell(row=r3, column=3, value=round(rec, 2))
    ws3.cell(row=r3, column=4, value=round(f1, 2))
    ws3.cell(row=r3, column=5, value=int(sup))
    for c in range(1, 6):
        ws3.cell(row=r3, column=c).border = border
        ws3.cell(row=r3, column=c).alignment = Alignment(horizontal="center")
        if c > 1:
            ws3.cell(row=r3, column=c).font = base_font
    r3 += 1

acc_row = r3 + 1
ws3.cell(row=acc_row, column=1, value="Accuracy global").font = bold_font
acc_cell = ws3.cell(row=acc_row, column=2, value=round(accuracy, 4))
acc_cell.number_format = "0.0%"
acc_cell.font = bold_font
acc_cell.fill = note_fill

widths3 = [14, 12, 12, 12, 10]
for i, w in enumerate(widths3, start=1):
    ws3.column_dimensions[get_column_letter(i)].width = w

# ---------- Sheet 4: Alertas enviadas (cruce) ----------
ws4 = wb.create_sheet("Alertas enviadas (cruce)")
ws4["A1"] = "Alertas Reales Enviadas — Cruce con Episodios de Prueba"
ws4["A1"].font = title_font
ws4["A2"] = ("timestamp_corregido_local = timestamp + 5h (corrige el desfase UTC/hora local detectado). "
             "es_prueba = TRUE si la alerta coincide con la ventana de un episodio reconstruido desde 'sensores'.")
ws4["A2"].font = subtitle_font
ws4.merge_cells("A1:K1")
ws4.merge_cells("A2:K2")

headers4 = ["timestamp_original(UTC)", "timestamp_corregido_local", "nivel", "score", "fuego", "humo",
            "residente", "canal", "enviado", "es_prueba", "episodio_asociado"]
row0_4 = 4
for i, h in enumerate(headers4, start=1):
    ws4.cell(row=row0_4, column=i, value=h)
style_header_row(ws4, row0_4, len(headers4))

r4 = row0_4 + 1
for _, a in alerts.iterrows():
    vals = [
        a["timestamp"].strftime("%Y-%m-%d %H:%M:%S"),
        a["timestamp_corregido_local"].strftime("%Y-%m-%d %H:%M:%S"),
        a["nivel"], a["score"], a["fuego"], a["humo"],
        a["residente"] if pd.notna(a["residente"]) else "",
        str(a["canal"]), a["enviado"],
        "SI" if a["es_prueba"] else "NO",
        a["episodio_asociado"] if pd.notna(a["episodio_asociado"]) else "",
    ]
    for i, v in enumerate(vals, start=1):
        ws4.cell(row=r4, column=i, value=v)
    fill = note_fill if a["es_prueba"] else None
    for i in range(1, len(headers4) + 1):
        ws4.cell(row=r4, column=i).font = base_font
        ws4.cell(row=r4, column=i).border = border
        ws4.cell(row=r4, column=i).alignment = Alignment(horizontal="center", wrap_text=True)
        if fill:
            ws4.cell(row=r4, column=i).fill = fill
    r4 += 1

n_prueba = int(alerts["es_prueba"].sum())
note_row4 = r4 + 1
ws4.cell(row=note_row4, column=1,
         value=f"⚠ {n_prueba} de {len(alerts)} alertas enviadas (resaltadas) coinciden con ventanas de prueba — "
               f"se enviaron notificaciones reales (Telegram) a la residente por eventos de validación, no por emergencias reales.")
ws4.cell(row=note_row4, column=1).font = Font(name=FONT_NAME, italic=True, bold=True, size=9, color="9C0006")
ws4.merge_cells(start_row=note_row4, start_column=1, end_row=note_row4, end_column=11)
ws4.cell(row=note_row4, column=1).alignment = Alignment(wrap_text=True)

widths4 = [20, 20, 10, 8, 7, 8, 16, 12, 9, 10, 12]
for i, w in enumerate(widths4, start=1):
    ws4.column_dimensions[get_column_letter(i)].width = w
ws4.freeze_panes = "A5"

# ---------- Sheet 5: Hallazgos ----------
ws5 = wb.create_sheet("Hallazgos")
ws5["A1"] = "Hallazgos Técnicos — Validación en Producción"
ws5["A1"].font = title_font
ws5.merge_cells("A1:B1")

hallazgos = [
    ("1. El sistema de detección responde correctamente",
     "El escalamiento LOW→MEDIUM→HIGH→CRITICAL es monótono y coherente con la intensidad física real "
     "(humo, gas, temperatura y CO suben juntos). La diferenciación entre perfiles (normal/vela/humo/incendio) "
     "es clara y sin solapamientos relevantes. El núcleo de decisión (sensor→score→nivel) funciona bien."),
    ("2. Bug: el location_id de prueba no aísla las lecturas",
     "El script de validación envía las lecturas a 'TORRES-LIMA-01-402-<escenario>', pero la colección "
     "'sensores' las registra bajo el location_id real ('TORRES-LIMA-01-402'), sin sufijo. Esto contaminó "
     "el historial real del residente y hace que el sistema no pueda distinguir una prueba de una emergencia real."),
    ("3. Consecuencia: se enviaron alertas reales durante las pruebas",
     f"Se identificaron {n_prueba} alertas en 'alerts_send' cuyo horario coincide con ventanas de prueba "
     "reconstruidas desde 'sensores' (ver hoja 'Alertas enviadas (cruce)'). Al menos 3 de ellas fueron "
     "enviadas explícitamente a la residente real (Lucía Fernández) por Telegram, marcadas como 'enviado=True'."),
    ("4. Desfase de 5 horas entre colecciones",
     "La colección 'sensores' guarda timestamps en hora local de Perú (UTC-5), mientras 'alerts_send' los "
     "guarda en UTC. Se confirmó comparando el mismo evento físico (mismo humo, mismo segundo) en ambas "
     "colecciones: la diferencia es de exactamente 5 horas en los 4 casos verificados. Se recomienda "
     "estandarizar todas las colecciones a un mismo formato (idealmente UTC + conversión en el frontend)."),
    ("5. Recomendación antes de seguir validando",
     "Corregir el endpoint de sensores para que respete el location_id recibido (o usar una base de datos/"
     "entorno de pruebas completamente separado), y estandarizar la zona horaria en todas las colecciones. "
     "Con eso, las próximas corridas de validación no arriesgarán notificar falsamente a residentes reales."),
]

r = 3
for titulo, texto in hallazgos:
    c1 = ws5.cell(row=r, column=1, value=titulo)
    c1.font = bold_font
    c1.alignment = Alignment(wrap_text=True, vertical="top")
    c2 = ws5.cell(row=r, column=2, value=texto)
    c2.font = base_font
    c2.alignment = Alignment(wrap_text=True, vertical="top")
    ws5.row_dimensions[r].height = 95
    r += 2

ws5.column_dimensions["A"].width = 32
ws5.column_dimensions["B"].width = 95

wb.save("/home/claude/validacion_completa_sensores.xlsx")
print("OK", len(df_epi), "episodios,", "accuracy:", round(accuracy, 3))