#include <WiFi.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <DHT.h>

// ══════════════════════════════════════════════
// CONFIGURACIÓN — EDITAR ANTES DE CARGAR
// ══════════════════════════════════════════════

// WiFi
const char* WIFI_SSID     = "KTVTANAKA";        // nombre  WiFi
const char* WIFI_PASSWORD = "241267hbjo";    // contraseña WiFi

// Backend — IP de tu computadora donde corre FastAPI
// Para saber tu IP: abre cmd y escribe "ipconfig"
// Busca "IPv4 Address" — ejemplo: 192.168.1.100
const char* BACKEND_URL = "http://192.168.1.37:8000/sensores/datos";

// Location ID de la residencia
const char* LOCATION_ID = "TORRES-LIMA-01-402";  // ← cambia según tu BD

// ══════════════════════════════════════════════
// PINES — según tu conexión física
// ══════════════════════════════════════════════
#define PIN_MQ2    1    // GPIO 1 — MQ-2 (humo/gas)
#define PIN_MQ135  2    // GPIO 2 — MQ-135 (aire)
#define PIN_DHT11  4    // GPIO 4 — DHT11 (temp/humedad)
#define DHT_TYPE   DHT11

// ══════════════════════════════════════════════
// OBJETOS
// ══════════════════════════════════════════════
DHT dht(PIN_DHT11, DHT_TYPE);

// Intervalo de envío en ms (15 segundos)
const unsigned long INTERVALO = 15000;
unsigned long ultimoEnvio = 0;

// ══════════════════════════════════════════════
// SETUP
// ══════════════════════════════════════════════
void setup() {
    Serial.begin(115200);
    delay(1000);

    Serial.println("=== FireWatch IoT — ESP32 S3 ===");

    // Iniciar DHT11
    dht.begin();
    Serial.println("DHT11 inicializado");

    // Conectar WiFi
    Serial.print("Conectando a WiFi: ");
    Serial.println(WIFI_SSID);

    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);

    int intentos = 0;
    while (WiFi.status() != WL_CONNECTED && intentos < 30) {
        delay(500);
        Serial.print(".");
        intentos++;
    }

    if (WiFi.status() == WL_CONNECTED) {
        Serial.println("\nWiFi conectado!");
        Serial.print("IP del ESP32: ");
        Serial.println(WiFi.localIP());
    } else {
        Serial.println("\nError: No se pudo conectar al WiFi");
        Serial.println("Verifica SSID y PASSWORD");
    }
}

// ══════════════════════════════════════════════
// LEER SENSORES
// ══════════════════════════════════════════════
int leerMQ2Humo() {
    // MQ-2 en modo humo — lectura analógica 0-4095 (ESP32 S3 12-bit ADC)
    int raw = analogRead(PIN_MQ2);
    // Convertir a escala 0-1000 para compatibilidad con tu sistema
    return map(raw, 0, 4095, 0, 1000);
}

int leerMQ2Gas() {
    // El MQ-2 detecta también GLP/metano
    // Usamos la misma lectura con un offset para diferenciar
    int raw = analogRead(PIN_MQ2);
    return map(raw, 0, 4095, 0, 800);
}

int leerMQ135() {
    // MQ-135 — calidad de aire / gases tóxicos
    int raw = analogRead(PIN_MQ135);
    return map(raw, 0, 4095, 0, 1500);
}

float leerTemperatura() {
    float temp = dht.readTemperature();
    if (isnan(temp)) {
        Serial.println("Error leyendo temperatura DHT11");
        return -1.0;
    }
    return temp;
}

float leerHumedad() {
    float hum = dht.readHumidity();
    if (isnan(hum)) {
        Serial.println("Error leyendo humedad DHT11");
        return -1.0;
    }
    return hum;
}

// ══════════════════════════════════════════════
// ENVIAR AL BACKEND
// ══════════════════════════════════════════════
void enviarDatos(int humo, int gas, int aire, float temperatura, float humedad) {
    if (WiFi.status() != WL_CONNECTED) {
        Serial.println("WiFi desconectado, intentando reconectar...");
        WiFi.reconnect();
        delay(3000);
        return;
    }

    HTTPClient http;
    http.begin(BACKEND_URL);
    http.addHeader("Content-Type", "application/json");

    // Construir JSON
    StaticJsonDocument<256> doc;
    doc["location_id"]  = LOCATION_ID;
    doc["humo"]         = humo;
    doc["gas"]          = gas;
    doc["aire"]         = aire;
    doc["temperatura"]  = temperatura;
    doc["humedad"]      = humedad;
    doc["nivel_esp32"]  = determinarNivel(humo, gas, temperatura);

    String payload;
    serializeJson(doc, payload);

    Serial.println("Enviando: " + payload);

    int httpCode = http.POST(payload);

    if (httpCode == 200) {
        Serial.println("✓ Datos enviados correctamente");
    } else {
        Serial.print("✗ Error HTTP: ");
        Serial.println(httpCode);
    }

    http.end();
}

// ══════════════════════════════════════════════
// NIVEL SEGÚN ESP32
// ══════════════════════════════════════════════
String determinarNivel(int humo, int gas, float temperatura) {
    // Lógica simple en el ESP32 como validación local
    // [CALIBRAR] con tus valores reales
    if (humo > 700 || gas > 500 || temperatura > 60.0) {
        return "CRITICAL";
    } else if (humo > 400 || gas > 300 || temperatura > 45.0) {
        return "HIGH";
    } else if (humo > 250 || gas > 150 || temperatura > 35.0) {
        return "MEDIUM";
    }
    return "NORMAL";
}

// ══════════════════════════════════════════════
// LOOP PRINCIPAL
// ══════════════════════════════════════════════
void loop() {
    unsigned long ahora = millis();

    if (ahora - ultimoEnvio >= INTERVALO) {
        ultimoEnvio = ahora;

        // Leer sensores
        int   humo        = leerMQ2Humo();
        int   gas         = leerMQ2Gas();
        int   aire        = leerMQ135();
        float temperatura = leerTemperatura();
        float humedad     = leerHumedad();

        // Mostrar en monitor serial
        Serial.println("─────────────────────────────");
        Serial.print("Humo (MQ-2):    "); Serial.println(humo);
        Serial.print("Gas (MQ-2):     "); Serial.println(gas);
        Serial.print("Aire (MQ-135):  "); Serial.println(aire);
        Serial.print("Temperatura:    "); Serial.print(temperatura); Serial.println("°C");
        Serial.print("Humedad:        "); Serial.print(humedad); Serial.println("%");
        Serial.print("Nivel ESP32:    "); Serial.println(determinarNivel(humo, gas, temperatura));
        Serial.println("─────────────────────────────");

        // Enviar si los datos son válidos
        if (temperatura > 0 && humedad > 0) {
            enviarDatos(humo, gas, aire, temperatura, humedad);
        } else {
            Serial.println("Datos inválidos, no se envía");
        }
    }

    delay(100);
}