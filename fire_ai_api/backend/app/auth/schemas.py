from pydantic import BaseModel, EmailStr
from typing import Optional
from enum import Enum
from typing import List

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

class Sensores(BaseModel):
    humo: float
    gas: float
    temperatura: float

class HistorialItem(BaseModel):
    fecha: str
    humo: float
    gas: float
    temperatura: float

class DashboardStats(BaseModel):
    sensores: Sensores
    historial: List[HistorialItem]
    probabilidad_ia: float
    estado_sistema: str 
    telefono_notificacion: Optional[str] = None 