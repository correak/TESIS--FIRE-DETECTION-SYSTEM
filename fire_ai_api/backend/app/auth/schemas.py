from pydantic import BaseModel, EmailStr
from typing import Optional
from enum import Enum
from typing import List
from pydantic import BaseModel, EmailStr, Field, field_validator
from bson import ObjectId
from bson.errors import InvalidId
import re


class UserLogin(BaseModel):
    email: EmailStr
    password: str

class RoleEnum(str, Enum):
    SUPERADMIN = "superadmin"
    ANALISTA = "analista"
    ADMINLOCAL = "adminlocal"
    USER = "user"

class LocationTypeEnum(str, Enum):
    CASA = "casa"
    COMPLEJO = "complejo"

class LocationData(BaseModel):
    location_id: Optional[str] = None
    tipo: Optional[LocationTypeEnum] = None
    nombre_lugar: Optional[str] = None
    direccion: Optional[str] = None
    numero_residencia: Optional[str] = None
    referencia: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None

class UserRegister(BaseModel):
    email: EmailStr
    password: str
    nombre: str
    apellido: str
    dni: str
    telefono: str
    role: Optional[RoleEnum] = RoleEnum.USER
    vivienda: LocationData

class UserUpdate(BaseModel):
    nombre: Optional[str] = None
    apellido: Optional[str] = None
    role: Optional[RoleEnum] = None
    dni: Optional[str] = None
    telefono: Optional[str] = None
    email: Optional[EmailStr] = None
    password: Optional[str] = None
    vivienda: Optional[LocationData] = None
    perfil_completo: Optional[bool] = None

    @field_validator("dni")
    @classmethod
    def validar_dni(cls, v):
        if v and not re.match(r"^\d{8}$", v):
            raise ValueError("El DNI debe tener exactamente 8 dígitos")
        return v

    @field_validator("telefono", mode="before")
    @classmethod
    def validar_telefono(cls, v):
        if v is None or v == "":
            return v
        v = re.sub(r"[\s\-+()]", "", str(v))
        if not re.match(r"^\d{9,15}$", v):
            raise ValueError("El teléfono debe tener entre 9 y 15 dígitos")
        return v

    @field_validator("nombre", "apellido")
    @classmethod
    def validar_texto(cls, v):
        if v and not re.match(r"^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$", v):
            raise ValueError("Solo se permiten letras")
        return v

class CameraTypeEnum(str, Enum):
    RGB = "rgb"
    THERMAL = "thermal"

class CameraCreate(BaseModel):
    nombre:      str
    tipo:        CameraTypeEnum
    location_id: str
    ubicacion:   str
    url_stream:  Optional[str] = None
    activa:      Optional[bool] = True
    user_id:     Optional[str] = None
    filtro_termico: bool = False

class CameraUpdate(BaseModel):
    nombre: Optional[str] = None
    ubicacion: Optional[str] = None
    url_stream: Optional[str] = None
    tipo: Optional[str] = None
    filtro_termico: Optional[bool] = None
    password: Optional[str] = None

class Sensores(BaseModel):
    humo: float           
    gas: float            
    temperatura: float   
    aire: float = 0      
    humedad: float = 0    
    co: float = 0        
    nivel_esp32: str = "NORMAL"

class SensorTipo(str, Enum):
    MQ2 = "MQ-2"
    MQ7 = "MQ-7"
    MQ135 = "MQ-135"
    DS18B20 = "DS18B20"
    DHT22 = "DHT22"
    DHT11 = "DHT11"

class SensorRegistro(BaseModel):
    nombre: str | None = None
    tipo: str = Field(min_length=1, max_length=40)
    parametro: str | None = None
    location_id: str | None = None
    dispositivo_id: str | None = None 

class SensorActualizar(BaseModel):
    nombre: str | None = None
    tipo: str | None = Field(default=None, min_length=1, max_length=40)
    parametro: str | None = None
    activo: bool | None = None

class TipoDispositivo(str, Enum):
    ESP32 = "esp32"
    RASPBERRY = "raspberry"
    ARDUINO = "arduino"

class DispositivoIoT(BaseModel):   
    nombre:           str
    tipo:             TipoDispositivo
    location_id:      str
    ubicacion_fisica: str
    lat:              Optional[float] = None
    lng:              Optional[float] = None
    mac_address:      Optional[str] = None
    sensores:         Optional[List[SensorTipo]] = []

class HistorialItem(BaseModel):
    fecha: str
    humo: float
    gas: float
    temperatura: float
    co: Optional[float] = None
    humedad: Optional[float] = None

class DashboardStats(BaseModel):
    sensores: Sensores
    historial: List[HistorialItem]
    probabilidad_ia: float
    estado_sistema: str
    telefono_notificacion: Optional[str] = None
    total_residencias: Optional[int] = None
    total_camaras: Optional[int] = None
    total_sensores: Optional[int] = None
    alertas_activas: Optional[int] = None
    fuente_estado: Optional[str] = None
    fase: Optional[str] = None
    tendencia: Optional[float | str] = None
    t_flashover_min: Optional[float] = None
    recomendacion: Optional[str] = None
    racha_semanas: Optional[int] = None
    mejor_racha: Optional[int] = None
    esp32_activo: Optional[bool] = None
    camaras_activas: Optional[int] = None
    segundos_desde_ultimo_envio: Optional[float] = None
