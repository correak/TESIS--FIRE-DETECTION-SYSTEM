"""
Physics-Informed Multi-Expert Bayesian Consensus Engine
Arquitectura de fusión multimodal para detección de incendios.

Hardware:
  - Cámara RGB (YOLO fire/smoke detector)
  - Cámara térmica (YOLO fire/smoke detector)
  - MQ-2  → humo + gas GLP/metano
  - MQ-135 → calidad de aire / gases tóxicos
  - DHT11  → temperatura + humedad

Referencia del método Bayesiano:
  Pearl, J. (1988). Probabilistic Reasoning in Intelligent Systems.
  Geweke, J. (1989). Bayesian Inference in Econometric Models.

CALIBRACIÓN PENDIENTE:
  Los umbrales marcados con [CALIBRAR] deben ajustarse
  con datos reales del ESP32 en tu entorno específico.
  Procedimiento:
    1. Registrar 5 min sin fuego → baseline
    2. Registrar vela encendida → falso positivo
    3. Registrar papel ardiendo → incendio real
    4. Ajustar BASELINE y THRESHOLDS según tus datos
"""

import numpy as np
from collections import deque
from dataclasses import dataclass
from typing import Optional
from app.auth.schemas import Sensores

# CONFIGURACIÓN Y CALIBRACIÓN

# [CALIBRAR] — Valores en reposo de tu ESP32 sin fuego
# Medir 5 minutos en ambiente normal y promediar
BASELINE = {
    "humo":        150,   # MQ-2 típico en reposo: 100-200
    "gas":         100,   # MQ-2 canal gas: 80-150
    "aire":        250,   # MQ-135 típico: 200-400
    "temperatura": 24.0,  # DHT11 ambiente: 20-28°C
    "humedad":     55.0,  # DHT11 relativo: 40-70%
}

# calibrar Umbrales por nivel para cada sensor
# Basado en datasheets MQ-2/MQ-135 y literatura NFPA

THRESHOLDS = {
    "humo": {
        # MQ-2 — humo de combustión
        # Datasheet: >300 indica presencia significativa de humo
        "vela":     250,   # vela encendida normal
        "medio":    400,   # humo visible, posible incendio
        "alto":     700,   # humo denso, incendio probable
        "critico":  900,   # emergencia
    },
    "gas": {
        # MQ-2 — gases combustibles (GLP, metano, propano)
        "medio":    200,
        "alto":     400,
        "critico":  700,
    },
    "aire": {
        # MQ-135 — gases tóxicos / calidad de aire
        # Valores altos = peor calidad de aire
        "medio":    500,
        "alto":     800,
        "critico":  1200,
    },
    "temperatura": {
        # DHT11 — temperatura ambiente
        # En incendio real sube rápido
        "medio":    40.0,  # inusualmente cálido
        "alto":     50.0,  # calor significativo
        "critico":  70.0,  # peligroso
    },
    "humedad": {
        # DHT11 — humedad baja = más riesgo de propagación
        "riesgo":   30.0,  # muy seco, riesgo de propagación
    },
}

# Ventana temporal de historial (frames)
VENTANA_HISTORIAL = 30

# Historial por location_id
_historiales: dict[str, deque] = {}
_timestamps:  dict[str, list]  = {}


def _get_historial(location_id: str) -> deque:
    if location_id not in _historiales:
        _historiales[location_id] = deque(maxlen=VENTANA_HISTORIAL)
    return _historiales[location_id]


@dataclass
class ExpertResult:
    name:       str
    p_fire:     float   # probabilidad de incendio [0.0 - 1.0]
    confidence: float   # confianza del experto   [0.0 - 1.0]
    level:      str     # LOW / MEDIUM / HIGH / CRITICAL
    reason:     str     # explicación legible


def _nivel_desde_p(p: float) -> str:
    if p >= 0.75: return "CRITICAL"
    if p >= 0.50: return "HIGH"
    if p >= 0.25: return "MEDIUM"
    return "LOW"

# EXPERTOS INDIVIDUALES

def expert_vision(fused: list, tipo_camara: str = "rgb") -> ExpertResult:
    """
    Experto de visión computacional (YOLO).
    
    La confianza del experto baja si solo hay una detección
    pequeña — evita que una vela dispare el sistema solo.
    
    [CALIBRAR] Los pesos de confianza según tipo de cámara
    pueden ajustarse con tus datos de validación.
    """
    if not fused:
        return ExpertResult(
            name="Vision", p_fire=0.02, confidence=0.95,
            level="LOW", reason="Sin detecciones visuales"
        )

    fuego_dets = [d for d in fused if d.get("class_id") == 0]
    humo_dets  = [d for d in fused if d.get("class_id") == 1]

    if not fuego_dets and not humo_dets:
        return ExpertResult(
            name="Vision", p_fire=0.02, confidence=0.90,
            level="LOW", reason="Detecciones sin clasificar"
        )

    conf_max   = max((d["confidence"] for d in fused), default=0)
    n_fuego    = len(fuego_dets)
    n_humo     = len(humo_dets)

    # Área relativa del bounding box más grande de fuego
    area_max = 0.0
    if fuego_dets:
        areas = [
            (d["box"][2] - d["box"][0]) * (d["box"][3] - d["box"][1])
            for d in fuego_dets
        ]
        area_max = max(areas, default=0)

    # Probabilidad base según confianza YOLO
    p_base = conf_max * 0.7

    # Penalizar si solo hay una detección muy pequeña (vela)
    # [CALIBRAR] 0.001 = aprox 3x3% del frame — ajustar según tus pruebas
    if n_fuego == 1 and area_max < 0.001 and n_humo == 0:
        p_base *= 0.3
        reason = f"Llama pequeña única (área={area_max:.4f}, conf={conf_max:.2f}) — posible vela"
        confidence = 0.60
    elif n_fuego >= 2 or (n_fuego >= 1 and n_humo >= 1):
        p_base = min(p_base * 1.4, 0.95)
        reason = f"Múltiples detecciones: {n_fuego} fuego, {n_humo} humo (conf_max={conf_max:.2f})"
        confidence = 0.85
    else:
        reason = f"Detección simple: {n_fuego} fuego, {n_humo} humo (conf={conf_max:.2f})"
        confidence = 0.75

    # Térmica tiene mayor confianza que RGB
    if tipo_camara == "thermal":
        confidence = min(confidence + 0.10, 0.95)
        reason += " [THERMAL]"

    return ExpertResult(
        name="Vision",
        p_fire=round(min(p_base, 0.95), 3),
        confidence=confidence,
        level=_nivel_desde_p(p_base),
        reason=reason,
    )


def expert_sensors(sensores: Sensores) -> ExpertResult:
    """
    Experto de sensores IoT (MQ-2, MQ-135, DHT11).
    
    Evalúa cada sensor independientemente y combina.
    Alta confianza porque los sensores son directos y confiables.
    
    [CALIBRAR] Los umbrales en THRESHOLDS arriba.
    """
    t_humo = THRESHOLDS["humo"]
    t_gas  = THRESHOLDS["gas"]
    t_aire = THRESHOLDS["aire"]
    t_temp = THRESHOLDS["temperatura"]

    evidencias = []
    p_parciales = []

    # ── MQ-2 Humo ──
    if sensores.humo >= t_humo["critico"]:
        p_parciales.append(0.90)
        evidencias.append(f"Humo crítico ({sensores.humo})")
    elif sensores.humo >= t_humo["alto"]:
        p_parciales.append(0.70)
        evidencias.append(f"Humo alto ({sensores.humo})")
    elif sensores.humo >= t_humo["medio"]:
        p_parciales.append(0.40)
        evidencias.append(f"Humo medio ({sensores.humo})")
    elif sensores.humo >= t_humo["vela"]:
        p_parciales.append(0.10)
        evidencias.append(f"Humo leve ({sensores.humo}) — posible vela")
    else:
        p_parciales.append(0.02)

    # ── MQ-2 Gas ──
    if sensores.gas >= t_gas["critico"]:
        p_parciales.append(0.85)
        evidencias.append(f"Gas crítico ({sensores.gas})")
    elif sensores.gas >= t_gas["alto"]:
        p_parciales.append(0.60)
        evidencias.append(f"Gas alto ({sensores.gas})")
    elif sensores.gas >= t_gas["medio"]:
        p_parciales.append(0.30)
        evidencias.append(f"Gas medio ({sensores.gas})")
    else:
        p_parciales.append(0.02)

    # ── MQ-135 Aire ──
    aire = getattr(sensores, "aire", 0)
    if aire > 0:
        if aire >= t_aire["critico"]:
            p_parciales.append(0.75)
            evidencias.append(f"Calidad aire crítica ({aire})")
        elif aire >= t_aire["alto"]:
            p_parciales.append(0.50)
            evidencias.append(f"Calidad aire baja ({aire})")
        elif aire >= t_aire["medio"]:
            p_parciales.append(0.25)
            evidencias.append(f"Calidad aire media ({aire})")
        else:
            p_parciales.append(0.02)

    # ── DHT11 Temperatura ──
    if sensores.temperatura >= t_temp["critico"]:
        p_parciales.append(0.90)
        evidencias.append(f"Temperatura crítica ({sensores.temperatura}°C)")
    elif sensores.temperatura >= t_temp["alto"]:
        p_parciales.append(0.65)
        evidencias.append(f"Temperatura alta ({sensores.temperatura}°C)")
    elif sensores.temperatura >= t_temp["medio"]:
        p_parciales.append(0.35)
        evidencias.append(f"Temperatura elevada ({sensores.temperatura}°C)")
    else:
        p_parciales.append(0.02)

    # ── DHT11 Humedad (factor de riesgo de propagación) ──
    humedad_factor = 1.0
    if sensores.humedad < THRESHOLDS["humedad"]["riesgo"]:
        humedad_factor = 1.2
        evidencias.append(f"Humedad baja ({sensores.humedad}%) — mayor riesgo")

    # Combinar: promedio ponderado (humo tiene más peso)
    pesos = [0.35, 0.25, 0.20, 0.20][:len(p_parciales)]
    if len(p_parciales) > len(pesos):
        pesos = pesos + [0.10] * (len(p_parciales) - len(pesos))
    
    suma_pesos = sum(pesos[:len(p_parciales)])
    p_sensor = sum(p * w for p, w in zip(p_parciales, pesos[:len(p_parciales)])) / suma_pesos
    p_sensor = min(p_sensor * humedad_factor, 0.95)

    reason = "; ".join(evidencias) if evidencias else "Sensores en rango normal"

    return ExpertResult(
        name="Sensors",
        p_fire=round(p_sensor, 3),
        confidence=0.90,  # alta confianza — sensores directos
        level=_nivel_desde_p(p_sensor),
        reason=reason,
    )


def expert_temporal(historial: deque) -> ExpertResult:
    """
    Experto de dinámica temporal.
    
    Detecta si el score está creciendo rápidamente en el tiempo.
    Una vela es estable. Un incendio real crece.
    
    Esta es la clave para distinguir vela de incendio real.
    """
    if len(historial) < 5:
        return ExpertResult(
            name="Temporal", p_fire=0.05, confidence=0.30,
            level="LOW", reason="Historial insuficiente"
        )

    scores = list(historial)

    # Tasa de crecimiento últimos 5 frames
    delta_5  = scores[-1] - scores[-5]
    # Tasa de crecimiento últimos 10 frames si disponible
    delta_10 = scores[-1] - scores[-10] if len(scores) >= 10 else delta_5

    # Aceleración (segunda derivada discreta)
    if len(scores) >= 6:
        vel_reciente = scores[-1] - scores[-3]
        vel_anterior = scores[-4] - scores[-6]
        aceleracion  = vel_reciente - vel_anterior
    else:
        aceleracion = 0

    if delta_5 > 20 and aceleracion > 5:
        p_fire     = 0.80
        confidence = 0.85
        reason     = f"Crecimiento rápido: +{delta_5:.1f} en 5 frames, aceleración={aceleracion:.1f}"
    elif delta_5 > 10:
        p_fire     = 0.55
        confidence = 0.75
        reason     = f"Crecimiento moderado: +{delta_5:.1f} en 5 frames"
    elif delta_10 > 15:
        p_fire     = 0.45
        confidence = 0.65
        reason     = f"Crecimiento sostenido: +{delta_10:.1f} en 10 frames"
    elif abs(delta_5) <= 5:
        # Estable — típico de vela
        p_fire     = 0.05
        confidence = 0.80
        reason     = f"Score estable (delta={delta_5:.1f}) — posible fuente controlada"
    elif delta_5 < -10:
        p_fire     = 0.02
        confidence = 0.85
        reason     = f"Score bajando: {delta_5:.1f}"
    else:
        p_fire     = 0.15
        confidence = 0.50
        reason     = f"Variación leve: delta={delta_5:.1f}"

    return ExpertResult(
        name="Temporal",
        p_fire=round(p_fire, 3),
        confidence=confidence,
        level=_nivel_desde_p(p_fire),
        reason=reason,
    )


def expert_area(fused: list, frame_w: int, frame_h: int) -> ExpertResult:
    """
    Experto de área relativa de la llama.
    
    Una vela ocupa < 0.1% del frame.
    Un incendio real ocupa > 1% y crece.
    
    [CALIBRAR] Los umbrales de área con tus pruebas reales.
    """
    fuego_dets = [d for d in fused if d.get("class_id") == 0]

    if not fuego_dets:
        return ExpertResult(
            name="Area", p_fire=0.02, confidence=0.90,
            level="LOW", reason="Sin detección de fuego"
        )

    frame_area = frame_w * frame_h
    areas_rel  = [
        (d["box"][2] - d["box"][0]) * (d["box"][3] - d["box"][1]) / frame_area
        for d in fuego_dets
    ]
    area_max  = max(areas_rel)
    area_total = sum(areas_rel)

    # [CALIBRAR] estos umbrales con tus pruebas
    # Vela típica: < 0.001 (0.1% del frame)
    # Papel ardiendo: 0.005 - 0.05
    # Incendio grande: > 0.05
    if area_max >= 0.05:
        p_fire     = 0.90
        confidence = 0.88
        reason     = f"Llama grande: {area_max*100:.2f}% del frame"
    elif area_max >= 0.01:
        p_fire     = 0.65
        confidence = 0.82
        reason     = f"Llama media: {area_max*100:.2f}% del frame"
    elif area_max >= 0.003:
        p_fire     = 0.35
        confidence = 0.75
        reason     = f"Llama pequeña: {area_max*100:.3f}% del frame"
    elif area_max >= 0.001:
        p_fire     = 0.12
        confidence = 0.70
        reason     = f"Llama muy pequeña: {area_max*100:.3f}% — posible vela"
    else:
        p_fire     = 0.04
        confidence = 0.65
        reason     = f"Llama mínima: {area_max*100:.4f}% — probablemente vela"

    return ExpertResult(
        name="Area",
        p_fire=round(p_fire, 3),
        confidence=confidence,
        level=_nivel_desde_p(p_fire),
        reason=reason,
    )


def expert_hrr(fused: list, frame_w: int, frame_h: int,
               area_cuarto_m2: float = 12.0) -> ExpertResult:
    """
    Experto de Heat Release Rate (HRR).
    Heskestad (1984) — Fire Safety Journal.
    
    Q ≈ 1.9 × D^2.5  [kW]
    """
    fuego_dets = [d for d in fused if d.get("class_id") == 0]

    if not fuego_dets:
        return ExpertResult(
            name="HRR", p_fire=0.02, confidence=0.85,
            level="LOW", reason="Sin fuego detectado, HRR=0 kW"
        )

    frame_area = frame_w * frame_h
    areas = [
        (d["box"][2] - d["box"][0]) * (d["box"][3] - d["box"][1]) / frame_area
        for d in fuego_dets
    ]
    area_rel   = max(areas)
    area_m2    = area_rel * area_cuarto_m2
    D          = np.sqrt(4 * area_m2 / np.pi)
    Q_kW       = round(1.9 * (D ** 2.5), 2) if D > 0 else 0.0

    # Vela típica: < 0.1 kW
    # Papel ardiendo: 1-10 kW
    # Incendio mueble: 100-1000 kW
    if Q_kW >= 500:
        p_fire, confidence = 0.95, 0.88
        reason = f"HRR muy alto: {Q_kW} kW — incendio severo"
    elif Q_kW >= 100:
        p_fire, confidence = 0.80, 0.85
        reason = f"HRR alto: {Q_kW} kW — incendio establecido"
    elif Q_kW >= 10:
        p_fire, confidence = 0.55, 0.78
        reason = f"HRR medio: {Q_kW} kW — incendio creciente"
    elif Q_kW >= 1:
        p_fire, confidence = 0.25, 0.70
        reason = f"HRR bajo: {Q_kW} kW — ignición pequeña"
    elif Q_kW >= 0.05:
        p_fire, confidence = 0.08, 0.65
        reason = f"HRR mínimo: {Q_kW} kW — vela/fuente controlada"
    else:
        p_fire, confidence = 0.02, 0.80
        reason = f"HRR negligible: {Q_kW} kW"

    return ExpertResult(
        name="HRR",
        p_fire=round(p_fire, 3),
        confidence=confidence,
        level=_nivel_desde_p(p_fire),
        reason=reason,
    )


def expert_phase(historial: deque, sensores: Sensores,
                 area_rel: float) -> ExpertResult:
    """
    Experto de fase del incendio.
    SFPE Handbook (2016) / Drysdale (2011).
    
    Fases: SIN_FUEGO → IGNICION → CRECIMIENTO → FLASHOVER → DECAY
    """
    humo = sensores.humo
    temp = sensores.temperatura

    # Sin señales → sin fuego
    if area_rel == 0 and humo < THRESHOLDS["humo"]["vela"] and temp < THRESHOLDS["temperatura"]["medio"]:
        return ExpertResult(
            name="Phase", p_fire=0.02, confidence=0.90,
            level="LOW", reason="Fase: SIN_FUEGO"
        )

    # Detectar tendencia decreciente (DECAY)
    if len(historial) >= 10:
        scores = list(historial)
        if scores[-1] - scores[-5] < -10 and scores[-1] > 20:
            return ExpertResult(
                name="Phase", p_fire=0.15, confidence=0.75,
                level="LOW", reason="Fase: DECAY — incendio disminuyendo"
            )

    # Clasificar fase según evidencia combinada
    if (humo >= THRESHOLDS["humo"]["alto"] and
            temp >= THRESHOLDS["temperatura"]["alto"] and
            area_rel > 0.01):
        return ExpertResult(
            name="Phase", p_fire=0.90, confidence=0.85,
            level="CRITICAL", reason="Fase: FLASHOVER inminente"
        )
    elif (humo >= THRESHOLDS["humo"]["medio"] or
          temp >= THRESHOLDS["temperatura"]["medio"] or
          area_rel > 0.003):
        return ExpertResult(
            name="Phase", p_fire=0.55, confidence=0.78,
            level="HIGH", reason="Fase: CRECIMIENTO"
        )
    elif area_rel > 0 or humo >= THRESHOLDS["humo"]["vela"]:
        return ExpertResult(
            name="Phase", p_fire=0.20, confidence=0.70,
            level="MEDIUM", reason="Fase: IGNICION — señales leves"
        )

    return ExpertResult(
        name="Phase", p_fire=0.05, confidence=0.65,
        level="LOW", reason="Fase: indeterminada"
    )


def expert_correlation(sensores: Sensores, fused: list) -> ExpertResult:
    """
    Experto de correlación multimodal.
    
    La clave para distinguir vela de incendio real:
    un incendio real activa SIMULTÁNEAMENTE visión Y sensores.
    Una vela activa solo visión, sensores quedan normales.
    """
    tiene_vision  = len([d for d in fused if d.get("class_id") == 0]) > 0
    tiene_humo    = sensores.humo >= THRESHOLDS["humo"]["medio"]
    tiene_gas     = sensores.gas  >= THRESHOLDS["gas"]["medio"]
    tiene_temp    = sensores.temperatura >= THRESHOLDS["temperatura"]["medio"]

    activos = sum([tiene_vision, tiene_humo, tiene_gas, tiene_temp])

    if activos >= 3:
        p_fire     = 0.90
        confidence = 0.92
        reason     = f"Alta correlación: {activos}/4 señales activas simultáneas"
    elif activos == 2:
        p_fire     = 0.55
        confidence = 0.82
        reason     = f"Correlación media: {activos}/4 señales activas"
    elif activos == 1 and tiene_vision:
        # Solo visión activa = posible vela
        p_fire     = 0.08
        confidence = 0.85
        reason     = "Solo visión activa, sensores normales — posible fuente controlada (vela)"
    elif activos == 1:
        p_fire     = 0.15
        confidence = 0.75
        reason     = f"Solo sensores activos, sin visión — humo sin llama visible"
    else:
        p_fire     = 0.02
        confidence = 0.90
        reason     = "Sin correlación entre señales"

    return ExpertResult(
        name="Correlation",
        p_fire=round(p_fire, 3),
        confidence=confidence,
        level=_nivel_desde_p(p_fire),
        reason=reason,
    )


def consensus_engine(expert_results: list[ExpertResult]) -> dict:
    """
    Fusión Bayesiana Naive de múltiples expertos.
    
    Cada experto aporta evidencia independiente.
    La confianza del experto pondera su contribución.
    
    P(fire | evidencia) = normalizar(Π likelihood_i)
    
    Referencia: Pearl (1988) Probabilistic Reasoning.
    """
    # Prior — sin evidencia, probabilidad base de incendio es baja
    # [CALIBRAR] con tasa real de incendios en tu dataset
    p_fire    = 0.05
    p_no_fire = 0.95

    for expert in expert_results:
        # Likelihood ponderada por confianza del experto
        # Si confianza = 1.0 → usa p_fire directo
        # Si confianza = 0.0 → no aporta información (0.5)
        c = expert.confidence
        lk_fire    = expert.p_fire * c + 0.5 * (1 - c)
        lk_no_fire = (1 - expert.p_fire) * c + 0.5 * (1 - c)

        p_fire    *= lk_fire
        p_no_fire *= lk_no_fire

    # Normalizar
    total       = p_fire + p_no_fire
    p_posterior = p_fire / total if total > 0 else 0.05
    p_posterior = round(float(p_posterior), 4)

    # Nivel final
    # [CALIBRAR] umbrales con datos de validación
    if p_posterior >= 0.80:   level = "CRITICAL"
    elif p_posterior >= 0.55: level = "HIGH"
    elif p_posterior >= 0.30: level = "MEDIUM"
    else:                     level = "LOW"

    # Quórum como validación adicional
    # Si Bayesiano dice HIGH/CRITICAL pero menos de 2 expertos
    # están de acuerdo → bajar un nivel (safety net)
    votos_altos = sum(
        1 for e in expert_results
        if e.level in ("HIGH", "CRITICAL")
    )
    if level in ("HIGH", "CRITICAL") and votos_altos < 2:
        level = "MEDIUM"
        p_posterior = min(p_posterior, 0.45)

    return {
        "level":      level,
        "p_fire":     p_posterior,
        "consensus":  round(p_posterior * 100, 1),
        "votes":      {e.name: e.level for e in expert_results},
        "votos_altos": votos_altos,
    }


# FUNCIÓN PRINCIPAL

def calcular_risk_score(
    fused:        list,
    sensores:     Sensores,
    location_id:  str   = "default",
    frame_w:      int   = 1920,
    frame_h:      int   = 1080,
    tipo_camara:  str   = "rgb",
    area_cuarto_m2: float = 12.0,
) -> dict:
    """
    Motor principal de riesgo.
    
    Combina 6 expertos independientes mediante fusión Bayesiana
    para producir un nivel de riesgo robusto a falsos positivos.
    """

    # Variables compartidas
    historial = _get_historial(location_id)

    fuego_dets = [d for d in fused if d.get("class_id") == 0]
    frame_area = frame_w * frame_h
    area_rel   = (
        max(
            (d["box"][2] - d["box"][0]) * (d["box"][3] - d["box"][1]) / frame_area
            for d in fuego_dets
        ) if fuego_dets else 0.0
    )

    # Ejecutar expertos 
    experts = [
        expert_vision(fused, tipo_camara),
        expert_sensors(sensores),
        expert_temporal(historial),
        expert_area(fused, frame_w, frame_h),
        expert_hrr(fused, frame_w, frame_h, area_cuarto_m2),
        expert_phase(historial, sensores, area_rel),
        expert_correlation(sensores, fused),
    ]

    # Consenso Bayesiano
    consensus = consensus_engine(experts)

    # Actualizar historial con score de consenso 
    historial.append(consensus["p_fire"] * 100)

    # Score numérico para compatibilidad con BD 
    score = round(consensus["p_fire"] * 100, 2)

   # HRR para modelo físico (display) 
    area_m2 = area_rel * area_cuarto_m2
    D       = np.sqrt(4 * area_m2 / np.pi) if area_m2 > 0 else 0
    Q_kW    = round(1.9 * (D ** 2.5), 2) if D > 0 else 0.0

    #  Modelo flashover — Thomas 1981 + NFPA 72 
    # Geometría típica habitación adulto mayor (4m x 3m x 2.5m)
    At = 67.0   # m² superficies totales
    Av = 1.8    # m² ventana estándar
    Hv = 1.2    # m altura ventana

    Q_flashover_kW  = round(7.8 * At + 378 * Av * (Hv ** 0.5), 2)
    pct_flashover   = round(min((Q_kW / Q_flashover_kW) * 100, 100), 1) if Q_flashover_kW > 0 else 0
    alpha           = 0.047  # fuego rápido (fast fire)
    t_flashover_seg = (Q_flashover_kW / alpha) ** 0.5 if Q_kW > 0 else 0
    t_flashover_min = round(t_flashover_seg / 60, 1)

    return {
        "score":        score,
        "score_base":   score,
        "nivel":        consensus["level"],
        "detecciones":  len(fused),

        "bayesian": {
            "p_fire":      consensus["p_fire"],
            "consensus":   consensus["consensus"],
            "nivel":       consensus["level"],
            "votos_altos": consensus["votos_altos"],
            "votes":       consensus["votes"],
        },

        "experts": [
            {
                "name":       e.name,
                "level":      e.level,
                "p_fire":     e.p_fire,
                "confidence": e.confidence,
                "reason":     e.reason,
            }
            for e in experts
        ],

        "modelo_fisico": {
            "Q_kW":            Q_kW,
            "area_relativa":   round(area_rel, 4),
            "H_llama_m":       round(0.166 * (Q_kW ** 0.4), 2) if Q_kW > 0 else 0,
            "pct_flashover":   pct_flashover,
            "t_flashover_min": t_flashover_min,
            "Q_flashover_kW":  Q_flashover_kW,
        },

        "fase":      experts[5].reason.split(":")[1].strip().split(" ")[0] if ":" in experts[5].reason else "SIN_FUEGO",
        "evacuacion": {"urgencia": "—", "ASET_min": 0, "evacuacion_segura": True},
        "factores":  {
            "tendencia": 1.0,
            "area":      1.0,
            "velocidad": 1.0,
            "fisico":    1.0,
        },
    }