"""
Physics-Informed Multi-Expert Bayesian Consensus Engine
Backend de Telemetría y Modelado Físico
"""

import numpy as np
from collections import deque
from dataclasses import dataclass
from typing import Optional
import cv2
from app.auth.schemas import Sensores

# =====================================================================
# CALIBRACIÓN DE HOMOGRAFÍA (Plano de Suelo 3.5m x 4.0m)
# =====================================================================
puntos_imagen = np.array([
    [320, 240],   # Esquina superior izquierda en píxeles
    [960, 240],   # Esquina superior derecha en píxeles
    [1280, 720],  # Esquina inferior derecha en píxeles
    [0, 720]      # Esquina inferior izquierda en píxeles
], dtype=np.float32)

puntos_reales_m = np.array([
    [0.0, 0.0],
    [3.5, 0.0],
    [3.5, 4.0],
    [0.0, 4.0]
], dtype=np.float32)

PESOS_EXPERTOS = {
    "Vision": 0.20,
    "Sensors": 0.20,
    "Temporal": 0.10,
    "Area": 0.10,
    "HRR": 0.15,
    "Phase": 0.10,
    "Correlation": 0.15
}

MATRIZ_H, _ = cv2.findHomography(puntos_imagen, puntos_reales_m)

BASELINE = {
    "humo":        150,
    "gas":         100,
    "aire":        250,
    "temperatura": 24.0,
    "humedad":     55.0,
}

THRESHOLDS = {
    "humo":        {"vela": 250, "medio": 400, "alto": 700, "critico": 900},
    "gas":         {"medio": 200, "alto": 400, "critico": 700},
    "aire":        {"medio": 500, "alto": 800, "critico": 1200},
    "temperatura": {"medio": 40.0, "alto": 50.0, "critico": 70.0},
    "humedad":     {"riesgo": 30.0},
}

# FIX: "aire" ahora sí se usa en expert_sensors (antes 0.20 de peso muerto).
PESOS_SENSORES = {
    "humo": 0.30,
    "gas": 0.25,
    "aire": 0.15,
    "temperatura": 0.30,
}

# Umbral único de "voto alto" — antes convivían dos criterios distintos
# (_nivel_desde_p usaba 0.50 para HIGH, votos_altos usaba 0.55).
UMBRAL_HIGH = 0.50

VENTANA_HISTORIAL = 30
_historiales: dict[str, deque] = {}

# Historial de Q_kW por locación, para poder derivar t_flashover_min de una
# tendencia real en vez de una constante fija.
_historiales_hrr: dict[str, deque] = {}

Q_FLASHOVER_KW = 500.0

# ---------------------------------------------------------------------
# ARQUITECTURA DEL RISK SCORE (revisión: aditiva, no multiplicativa)
#
#        7 EXPERTOS → CONSENSO BAYESIANO → P(fire)  [score_base]
#                              │
#          ┌───────────────────┼───────────────────┐
#          ↓                   ↓                   ↓
#     Probabilidad         Severidad            Dinámica
#        (50%)                (30%)                (20%)
#          └───────────────────┼───────────────────┘
#                              ↓
#                       RISK SCORE (0–100)
#
# Nota metodológica: esta es una combinación lineal ponderada de
# sub-índices normalizados (0-100), NO la definición clásica de riesgo
# como Probabilidad × Consecuencia. Se elige así deliberadamente para
# que la severidad (que depende de una estimación geométrica del HRR
# con validez condicionada — ver docstring de expert_hrr_homografia)
# tenga un techo de influencia acotado (30%) en vez de poder amplificar
# multiplicativamente el score completo.
# ---------------------------------------------------------------------
PESOS_RISK_SCORE = {
    "probabilidad": 0.50,
    "severidad": 0.30,
    "dinamica": 0.20,
}

# Escalas de referencia para normalizar variables auxiliares crudas a un
# sub-índice 0-100. Son supuestos declarados, no medidos; documentar en
# el paper y recalibrar si se dispone de datos empíricos propios.
REF_AREA_RELATIVA_MAX = 0.30      # área de bbox de fuego que se considera "máxima" (30% del frame)
REF_DELTA_TENDENCIA_MAX = 50.0    # delta_5 de score que se considera "máximo" crecimiento de tendencia
REF_TASA_HRR_MAX_KW = 20.0        # kW/muestra de crecimiento de HRR que se considera "máxima" velocidad


def _normalizar(valor: float, referencia_max: float) -> float:
    """Escala linealmente [0, referencia_max] -> [0, 100], con clip a los bordes."""
    if referencia_max <= 0:
        return 0.0
    return float(np.clip((valor / referencia_max) * 100.0, 0.0, 100.0))


def _get_historial(location_id: str) -> deque:
    if location_id not in _historiales:
        _historiales[location_id] = deque(maxlen=VENTANA_HISTORIAL)
    return _historiales[location_id]


def _get_historial_hrr(location_id: str) -> deque:
    if location_id not in _historiales_hrr:
        _historiales_hrr[location_id] = deque(maxlen=VENTANA_HISTORIAL)
    return _historiales_hrr[location_id]


@dataclass
class ExpertResult:
    name: str
    p_fire: float
    confidence: float
    level: str
    reason: str
    ancho_real_m: Optional[float] = None
    Q_kW: Optional[float] = None
    # NUEVO: campo dedicado para la fase, separado del texto libre de "reason".
    # Antes expert_phase solo dejaba la fase enterrada dentro de un string
    # (f"Fase: {fase}, Δ={delta:.1f}") y calcular_risk_score nunca la leía,
    # así que "fase" jamás llegaba al dict de salida ni al router.
    fase: Optional[str] = None
    # NUEVO: área relativa numérica real del bounding box de fuego más
    # grande, para poder exponerla en modelo_fisico en vez del 0.02 fijo.
    area_relativa: Optional[float] = None
    # NUEVO: delta de score en los últimos 5 frames, expuesto por
    # expert_temporal para poder derivar factor_tendencia real.
    delta_5: Optional[float] = None
    # NUEVO: True si el geometry-check de expert_hrr_homografia detecta que
    # el bbox probablemente no cumple las condiciones de validez de la
    # correlación Q=1.9*D^2.5 (ver docstring). Se usa para descontar el
    # peso de la severidad basada en HRR, no para ocultar el estimado.
    baja_confianza_geometrica: bool = False


def _nivel_desde_p(p: float) -> str:
    if p >= 0.75: return "CRITICAL"
    if p >= UMBRAL_HIGH: return "HIGH"
    if p >= 0.25: return "MEDIUM"
    return "LOW"


def pixel_a_metros(u: float, v: float) -> tuple[float, float]:
    punto_pixel = np.array([[[u, v]]], dtype=np.float32)
    punto_metro = cv2.perspectiveTransform(punto_pixel, MATRIZ_H)
    return float(punto_metro[0][0][0]), float(punto_metro[0][0][1])


def _box_a_relativo(box, frame_w: int, frame_h: int):
    """
    Normaliza una bbox a formato relativo [0,1], sin importar si llegó en
    píxeles absolutos o ya normalizada. construir_raw_detections() ya hacía
    esta detección; se centraliza aquí para que expert_area y
    expert_hrr_homografia dejen de asumir ciegamente que siempre es [0,1].
    """
    x_min, y_min, x_max, y_max = box
    if x_max <= 1.0 and y_max <= 1.0:
        return x_min, y_min, x_max, y_max
    return x_min / frame_w, y_min / frame_h, x_max / frame_w, y_max / frame_h


def construir_raw_detections(fused: list, frame_w: int = 1280, frame_h: int = 720) -> list:
    resultado = []
    for d in fused:
        box = d.get("box", [0, 0, 0, 0])
        x_min, y_min, x_max, y_max = _box_a_relativo(box, frame_w, frame_h)

        u_pixel = ((x_min + x_max) / 2.0) * frame_w
        v_pixel = y_max * frame_h

        x_m, y_m = pixel_a_metros(u_pixel, v_pixel)

        x_m_clamped = max(0.1, min(3.4, x_m))
        y_m_clamped = max(0.1, min(3.9, y_m))

        resultado.append({
            "class_id": d.get("class_id", 0),
            "confidence": float(d.get("confidence", 0)),
            "box": [x_min, y_min, x_max, y_max],
            "x_m": round(x_m_clamped, 2),
            "y_m": round(y_m_clamped, 2),
            "distancia_m": round(y_m_clamped, 2),
        })
    return resultado


def expert_vision(fused: list, tipo_camara: str = "rgb") -> ExpertResult:
    if not fused:
        return ExpertResult("Vision", 0.02, 0.95, "LOW", "Sin detecciones visuales")

    fuego_dets = [d for d in fused if d.get("class_id") == 0]
    humo_dets  = [d for d in fused if d.get("class_id") == 1]

    if not fuego_dets and not humo_dets:
        return ExpertResult("Vision", 0.02, 0.90, "LOW", "Detecciones sin clasificar")

    conf_max = max((d["confidence"] for d in fused), default=0)
    n_fuego  = len(fuego_dets)
    n_humo   = len(humo_dets)

    p_base = conf_max * 0.7
    confidence = 0.75
    reason = f"Detección simple: {n_fuego} fuego, {n_humo} humo (conf={conf_max:.2f})"

    if tipo_camara == "thermal":
        confidence = min(confidence + 0.10, 0.95)

    return ExpertResult("Vision", round(min(p_base, 0.95), 3), confidence, _nivel_desde_p(p_base), reason)


def expert_sensors(sensores: Sensores) -> ExpertResult:
    # FIX: se incorpora "aire" al cálculo real (antes tenía peso presupuestado
    # pero nunca entraba en p_parciales).
    # NOTA: asumo Sensores.aire existe; si tu schema aún no lo tiene, agrégalo
    # allá y pásalo al construir Sensores(...) en el router.
    valor_aire = getattr(sensores, "aire", BASELINE["aire"])

    p_parciales = {
        "humo": 0.90 if sensores.humo >= 900 else 0.40 if sensores.humo >= 400 else 0.02,
        "gas": 0.85 if sensores.gas >= 700 else 0.30 if sensores.gas >= 200 else 0.02,
        "temperatura": 0.90 if sensores.temperatura >= 70.0 else 0.35 if sensores.temperatura >= 40.0 else 0.02,
        "aire": 0.75 if valor_aire >= THRESHOLDS["aire"]["critico"]
                else 0.30 if valor_aire >= THRESHOLDS["aire"]["alto"]
                else 0.02,
    }
    p_sensor = sum(p_parciales[k] * PESOS_SENSORES[k] for k in p_parciales) / sum(PESOS_SENSORES[k] for k in p_parciales)
    return ExpertResult("Sensors", round(p_sensor, 3), 0.90, _nivel_desde_p(p_sensor), "Lecturas de sensores IoT")


def expert_temporal(historial: deque) -> ExpertResult:
    if len(historial) < 5:
        return ExpertResult("Temporal", 0.05, 0.30, "LOW", "Historial insuficiente", delta_5=0.0)
    scores = list(historial)
    delta_5 = scores[-1] - scores[-5]
    p_fire = 0.80 if delta_5 > 20 else 0.05
    # FIX: delta_5 ahora se expone en el resultado (antes vivía solo dentro
    # de esta función, así que "factores.tendencia" en la salida final nunca
    # podía calcularse a partir de él y quedaba hardcodeado en 1.0).
    return ExpertResult("Temporal", round(p_fire, 3), 0.80, _nivel_desde_p(p_fire),
                         f"Delta: {delta_5:.1f}", delta_5=round(float(delta_5), 2))


def expert_area(fused: list, frame_w: int, frame_h: int) -> ExpertResult:
    fuego_dets = [d for d in fused if d.get("class_id") == 0]
    if not fuego_dets:
        return ExpertResult("Area", 0.02, 0.90, "LOW", "Sin fuego", area_relativa=0.0)

    # FIX: usar boxes normalizadas de forma consistente, sin asumir [0,1].
    areas = []
    for d in fuego_dets:
        x1, y1, x2, y2 = _box_a_relativo(d["box"], frame_w, frame_h)
        areas.append((x2 - x1) * (y2 - y1))
    area_max = max(areas)

    p_fire = 0.90 if area_max > 0.05 else 0.20
    return ExpertResult("Area", round(p_fire, 3), 0.80, _nivel_desde_p(p_fire),
                         f"Área max: {area_max:.3f}", area_relativa=round(float(area_max), 4))


def expert_hrr_homografia(fused: list, frame_w: int = 1280, frame_h: int = 720) -> ExpertResult:
    """
    Estima el Heat Release Rate (Q_kW) a partir del ancho aparente del fuego
    detectado, proyectado a metros vía homografía de plano de suelo.

    ADVERTENCIA DE VALIDEZ (documentar en el paper, no tratar como medición
    absoluta):

    La forma Q = 1.9 * D^2.5 es algebraicamente equivalente a invertir la
    correlación de altura de llama de Heskestad (L = 0.235*Q^(2/5) - 1.02*D)
    asumiendo una relación fija llama/diámetro. Es válida, en el mejor caso,
    para:
      - Llamas de difusión turbulentas controladas por flotabilidad
        (buoyancy-driven), no fuegos incipientes ni brasas en decaimiento.
      - Base de fuego aproximadamente circular/axisimétrica.
      - Régimen fuel-controlled (bien ventilado), no ventilation-limited.
      - D_m = diámetro real de base del fuego — NO el ancho de un bounding
        box 2D, que mezcla base + altura de llama + resplandor detectado,
        y que además solo es geométricamente correcto si el objeto detectado
        está sobre el plano z=0 de la homografía (fuego a nivel de suelo,
        cámara no muy oblicua).

    Fuera de estas condiciones, Q_kW debe tratarse como un ESTIMADO DE ORDEN
    DE MAGNITUD / indicador relativo de severidad, no como una potencia
    térmica medida. No se ha validado la constante 1.9 contra ensayos
    propios con geometría y combustible conocidos para este setup de cámara.
    """
    fuego_dets = [d for d in fused if d.get("class_id") == 0]

    if not fuego_dets:
        return ExpertResult("HRR", 0.02, 0.85, "LOW", "Sin fuego, HRR=0 kW", 0.0, 0.0)

    # FIX: usar frame_w/frame_h reales en vez de 1280/720 hardcodeados.
    def area_rel(d):
        x1, y1, x2, y2 = _box_a_relativo(d["box"], frame_w, frame_h)
        return (x2 - x1) * (y2 - y1)

    box = max(fuego_dets, key=area_rel)["box"]
    x1, y1, x2, y2 = _box_a_relativo(box, frame_w, frame_h)

    x1_m, y1_m = pixel_a_metros(x1 * frame_w, y2 * frame_h)
    x2_m, y2_m = pixel_a_metros(x2 * frame_w, y2 * frame_h)

    ancho_real_m = np.sqrt((x2_m - x1_m) ** 2 + (y2_m - y1_m) ** 2)
    D_m = ancho_real_m
    Q_kW = round(float(1.9 * (D_m ** 2.5)), 2) if D_m > 0 else 0.0

    # FIX: flag de confiabilidad geométrica. Señales de que las asunciones
    # de la homografía / relación bbox-diámetro probablemente NO se cumplen:
    # bbox muy alargado (aspect ratio extremo -> probablemente no es una
    # base circular sino llama+humo vertical), o bbox muy cerca del borde
    # del frame (ángulo oblicuo, mayor error de proyección de perspectiva).
    ancho_px = x2 - x1
    alto_px = y2 - y1
    aspect_ratio = (ancho_px / alto_px) if alto_px > 0 else 0.0
    cerca_del_borde = (x1 < 0.05 or x2 > 0.95 or y2 > 0.95)
    baja_confianza_geometrica = (aspect_ratio < 0.3 or aspect_ratio > 3.0 or cerca_del_borde)

    if Q_kW >= 100:
        p_fire = 0.95
    elif Q_kW >= 50:
        p_fire = 0.75
    elif Q_kW >= 10:
        p_fire = 0.50
    else:
        p_fire = 0.25

    reason = f"HRR estimado: {Q_kW} kW"
    if baja_confianza_geometrica:
        reason += " (⚠ baja confianza geométrica: bbox no compatible con base circular a nivel de suelo)"

    return ExpertResult(
        "HRR", round(p_fire, 3), 0.88, _nivel_desde_p(p_fire),
        reason,
        round(float(ancho_real_m), 3), Q_kW,
        baja_confianza_geometrica=baja_confianza_geometrica,
    )


# FIX: vocabulario de fase unificado con el resto del sistema
# (SIN_FUEGO / IGNICION / CRECIMIENTO / ESTABLE / DECAY / FLASHOVER), que es
# lo que ya esperan /historial/analisis y /historial/analisis/stats.
# Se agrega ESTABLE: un score >=30 sin caída significativa (|delta|<=5) no
# implica necesariamente decaimiento — puede ser un incendio meseta que ni
# crece ni se apaga. Antes cualquier delta<=0 en ese rango se etiquetaba
# como DECAY, lo cual sobre-interpretaba ruido de medición como tendencia.
def expert_phase(historial: deque, sensores: Sensores, pct_proximidad_flashover: float) -> ExpertResult:
    if len(historial) < 5:
        return ExpertResult("Phase", 0.05, 0.30, "LOW", "Historial insuficiente", fase="SIN_FUEGO")

    scores = list(historial)
    actual = scores[-1]
    anterior = scores[-5]
    delta = actual - anterior

    if pct_proximidad_flashover >= 80:
        p_phase, fase = 0.90, "FLASHOVER"
    elif actual >= 55 and delta > 10:
        p_phase, fase = 0.75, "CRECIMIENTO"
    elif actual >= 30 and abs(delta) <= 5:
        p_phase, fase = 0.40, "ESTABLE"
    elif actual >= 30 and delta < -5:
        p_phase, fase = 0.40, "DECAY"
    elif actual >= 30:
        p_phase, fase = 0.50, "CRECIMIENTO"
    elif delta > 5:
        p_phase, fase = 0.30, "IGNICION"
    else:
        p_phase, fase = 0.02, "SIN_FUEGO"

    return ExpertResult("Phase", p_phase, 0.80, _nivel_desde_p(p_phase),
                         f"Fase: {fase}, Δ={delta:.1f}", fase=fase)


def expert_correlation(sensores: Sensores, fused: list) -> ExpertResult:
    tiene_vision = len([d for d in fused if d.get("class_id") == 0]) > 0
    tiene_humo = sensores.humo >= 400
    p_fire = 0.90 if (tiene_vision and tiene_humo) else 0.10
    return ExpertResult("Correlation", round(p_fire, 3), 0.85, _nivel_desde_p(p_fire), "Correlación multimodal")


def calcular_evacuacion(nivel: str, Q_kW: float, t_flashover_min: Optional[float], pct_proximidad_flashover: float) -> dict:
    if nivel == "LOW" or Q_kW <= 0:
        return {"urgencia": "NINGUNA", "ASET_min": None, "evacuacion_segura": True}
    return {
        "urgencia": "CRÍTICA — EVACUAR" if pct_proximidad_flashover >= 80 else "URGENTE",
        "ASET_min": round(t_flashover_min, 1) if t_flashover_min is not None else None,
        "evacuacion_segura": (t_flashover_min or 0) > 2.0
    }


def consensus_engine(expert_results: list[ExpertResult]) -> dict:
    numerador = 0.0
    denominador = 0.0
    for expert in expert_results:
        peso = PESOS_EXPERTOS.get(expert.name, 0.0)
        numerador += expert.p_fire * peso * expert.confidence
        denominador += peso * expert.confidence

    p_post = numerador / denominador if denominador > 0 else 0.05
    p_post = float(np.clip(p_post, 0.0, 1.0))

    if p_post >= 0.80: level = "CRITICAL"
    elif p_post >= 0.55: level = "HIGH"
    elif p_post >= 0.30: level = "MEDIUM"
    else: level = "LOW"

    return {
        "level": level,
        "p_fire": round(p_post, 4),
        "consensus": round(p_post * 100, 1),
        "votes": {e.name: e.level for e in expert_results},
        # FIX: mismo umbral (UMBRAL_HIGH) que usa _nivel_desde_p para "HIGH",
        # antes eran 0.50 vs 0.55 en dos sitios distintos.
        "votos_altos": sum(e.p_fire >= UMBRAL_HIGH for e in expert_results),
    }


def calcular_risk_score(fused: list, sensores: Sensores, location_id: str = "default", frame_w: int = 1280, frame_h: int = 720, tipo_camara: str = "rgb", area_cuarto_m2: float = 12.0, intervalo_muestreo_s: float = 1.0) -> dict:
    """
    intervalo_muestreo_s: segundos reales entre llamadas consecutivas a esta
    función para la misma location_id (cadencia real de tu pipeline de
    captura — /detect/stream, websocket, etc). Se usa para convertir
    "muestras restantes hasta flashover" en minutos reales. Antes se
    asumía implícitamente 1 muestra/segundo, lo cual es una suposición
    arbitraria si tu pipeline real captura a otra frecuencia.
    """
    historial = _get_historial(location_id)
    historial_hrr = _get_historial_hrr(location_id)
    raw_dets = construir_raw_detections(fused, frame_w, frame_h)

    exp_vision = expert_vision(fused, tipo_camara)
    exp_sensors = expert_sensors(sensores)
    exp_temporal = expert_temporal(historial)
    exp_area = expert_area(fused, frame_w, frame_h)
    exp_hrr = expert_hrr_homografia(fused, frame_w, frame_h)

    Q_kW = exp_hrr.Q_kW or 0.0
    pct_flashover = round(float(min((Q_kW / Q_FLASHOVER_KW) * 100, 100)), 1)

    exp_phase = expert_phase(historial, sensores, pct_flashover)
    exp_correlation = expert_correlation(sensores, fused)

    experts = [exp_vision, exp_sensors, exp_temporal, exp_area, exp_hrr, exp_phase, exp_correlation]

    consensus = consensus_engine(experts)
    historial.append(consensus["p_fire"] * 100)
    historial_hrr.append(Q_kW)
    score_base = round(consensus["p_fire"] * 100, 2)

    # t_flashover_min derivado de la pendiente reciente de Q_kW, escalado
    # por la cadencia REAL de muestreo (intervalo_muestreo_s), no una
    # suposición implícita de 1 muestra/segundo.
    t_flashover_min = None
    tasa_kw_por_muestra = 0.0
    if len(historial_hrr) >= 2 and Q_kW > 0:
        serie = list(historial_hrr)
        delta_q = serie[-1] - serie[0]
        if delta_q > 0:
            tasa_kw_por_muestra = delta_q / (len(serie) - 1)
            faltante_kw = Q_FLASHOVER_KW - Q_kW
            if faltante_kw <= 0:
                t_flashover_min = 0.0
            else:
                muestras_restantes = faltante_kw / tasa_kw_por_muestra
                t_flashover_min = round(
                    (muestras_restantes * intervalo_muestreo_s) / 60.0, 2
                )

    # ------------------------------------------------------------------
    # REVISIÓN: arquitectura aditiva (Probabilidad 50% / Severidad 30% /
    # Dinámica 20%), reemplazando el esquema multiplicativo anterior.
    # Los 4 factores (tendencia, area, velocidad, fisico) se conservan pero
    # ahora como VARIABLES AUXILIARES EXPLICATIVAS con sus valores crudos
    # (no como multiplicadores ~1.0) — se exponen en "factores" para
    # trazabilidad/explicabilidad, y se agregan en sub-índices normalizados
    # (severidad, dinamica) que sí entran en la fórmula ponderada.
    # ------------------------------------------------------------------

    delta_5 = exp_temporal.delta_5 or 0.0
    area_rel = exp_area.area_relativa or 0.0

    # --- Severidad (30%): "qué tan grave sería si el consenso está en lo
    # correcto" — combina extensión visual del fuego (area) y proximidad al
    # umbral térmico crítico (pct_flashover, derivado del HRR estimado).
    # Si la geometría del HRR es de baja confianza (ver expert_hrr_homografia),
    # se reduce a la mitad su contribución a la severidad en vez de
    # descartarla, dejando trazabilidad de que el número es menos confiable.
    sev_area = _normalizar(area_rel, REF_AREA_RELATIVA_MAX)
    sev_fisico = pct_flashover  # ya está en escala 0-100
    if exp_hrr.baja_confianza_geometrica:
        sev_fisico *= 0.5
    severidad = float(np.clip((sev_area + sev_fisico) / 2.0, 0.0, 100.0))

    # --- Dinámica (20%): "qué tan rápido está evolucionando" — combina
    # tendencia del score de consenso (delta_5) y velocidad de crecimiento
    # del HRR estimado (tasa_kw_por_muestra).
    din_tendencia = _normalizar(max(delta_5, 0.0), REF_DELTA_TENDENCIA_MAX)
    din_velocidad = _normalizar(max(tasa_kw_por_muestra, 0.0), REF_TASA_HRR_MAX_KW)
    dinamica = float(np.clip((din_tendencia + din_velocidad) / 2.0, 0.0, 100.0))

    # --- Risk Score final: combinación lineal ponderada, no producto.
    score = round(float(np.clip(
        PESOS_RISK_SCORE["probabilidad"] * score_base +
        PESOS_RISK_SCORE["severidad"] * severidad +
        PESOS_RISK_SCORE["dinamica"] * dinamica,
        0.0, 100.0
    )), 2)

    # "nivel" se deriva del score final (ya incorpora severidad y dinámica),
    # no del score_base solo — si no, un score elevado por severidad podía
    # quedar reportado con un nivel más bajo del que le correspondía.
    nivel_final = _nivel_desde_p(score / 100.0)

    return {
        "score": score,
        "score_base": score_base,
        "nivel": nivel_final,
        "fase": exp_phase.fase or "SIN_FUEGO",
        "detecciones": len(fused),
        "raw_detections": raw_dets,
        "experts": [{"name": e.name, "level": e.level, "confidence": e.confidence, "reason": e.reason} for e in experts],
        "modelo_fisico": {
            "Q_kW": Q_kW,
            # Deja explícito en el propio payload (no solo en docstring) que
            # Q_kW no es una medición directa de potencia térmica, sino una
            # estimación derivada de geometría bajo supuestos condicionados
            # (ver docstring de expert_hrr_homografia). Esto protege
            # metodológicamente la interpretación de este campo en el paper
            # y en cualquier consumidor downstream (frontend, alertas, etc).
            "Q_interpretacion": "estimado_relativo",
            "area_relativa": area_rel,
            "H_llama_m": round(0.166 * (Q_kW ** 0.4), 2) if Q_kW > 0 else 0,
            "pct_flashover": pct_flashover,
            "t_flashover_min": t_flashover_min,
            "Q_flashover_kW": Q_FLASHOVER_KW,
            # NUEVO: trazabilidad explícita de la limitación discutida sobre
            # la validez geométrica del estimado de HRR.
            "hrr_baja_confianza_geometrica": exp_hrr.baja_confianza_geometrica,
        },
        "evacuacion": calcular_evacuacion(nivel_final, Q_kW, t_flashover_min, pct_flashover),
        # Variables auxiliares/explicativas crudas (NO multiplicadores).
        # Sirven para que un humano (o el paper) entienda por qué severidad
        # y dinámica dieron el valor que dieron.
        "factores": {
            "tendencia": round(delta_5, 2),               # delta de score, últimos 5 frames
            "area": round(area_rel, 4),                    # área relativa del bbox de fuego
            "velocidad": round(tasa_kw_por_muestra, 2),     # kW de crecimiento por muestra
            "fisico": round(pct_flashover, 1),              # % hacia flashover (desde Q_kW)
        },
        # Sub-índices normalizados (0-100) que sí alimentan la fórmula ponderada.
        "risk_breakdown": {
            "probabilidad": score_base,
            "severidad": round(severidad, 2),
            "dinamica": round(dinamica, 2),
            "pesos": PESOS_RISK_SCORE,
        },
        "votos_altos": consensus["votos_altos"],
    }