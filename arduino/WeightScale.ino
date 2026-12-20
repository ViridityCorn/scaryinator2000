#include <Adafruit_NAU7802.h>
#include <EEPROM.h>
#include <Preferences.h>
#include <CircularBuffer.hpp>

#include <WiFi.h>
#include <Adafruit_MQTT.h>
#include <Adafruit_MQTT_Client.h>

#include <ArduinoJson.h>

const char* ssid = "x";
const char* password = "x";
const char* broker = "x";
const char* broker_id = "x";
const char* broker_pass = "x";

WiFiClient wifi;
Adafruit_MQTT_Client mqtt(&wifi, broker, 1883, "xiao", broker_id, broker_pass);
Adafruit_MQTT_Publish weightPub(&mqtt, "events/bowl/weight_change");
Adafruit_MQTT_Subscribe actionSub(&mqtt, "events/bowl/actuation");
Adafruit_MQTT_Subscribe tareSub(&mqtt, "events/bowl/tare");

Preferences preferences;

Adafruit_NAU7802 nau;

float tareOffset = 0;

float slope = 0.0;
float slopeOffset = 0.0;
bool calibrated = false;

const int LED_PIN = LED_BUILTIN;

const int BUZZER_PIN = 19;

long lastBuzzMillis = 0;

bool actuation = false;

int currFrequency = 0;

int weightCount = 0;

float lastWeight = 0;

CircularBuffer<int, 10> buffer;

long msgID = 0;

void connectMQTT() {
  if (mqtt.connected()) return;

  Serial.print("Connecting MQTT...");

  while (mqtt.connect() != 0) {
    Serial.print(".");
    mqtt.disconnect();
    delay(500);
  }

  Serial.println("Connected");
}

void setup() {
  Serial.begin(115200);

  pinMode(LED_PIN, OUTPUT);
  digitalWrite(LED_PIN, HIGH);

  pinMode(BUZZER_PIN, OUTPUT);

  //Initializing preferences
  preferences.begin("Calibration", false);

  weightCount = preferences.getInt("count", 0);

  //Initializing ADC
  Serial.println("Initializing NAU7802");
  while (!nau.begin()) {
    Serial.println("Searching for NAU");
    delay(500);
  }

  Serial.println("Found NAU7802");

  //Set LDO V
  nau.setLDO(NAU7802_3V0);

  //Set Gain
  nau.setGain(NAU7802_GAIN_128);

  //Set sampling rate
  nau.setRate(NAU7802_RATE_10SPS);

  //Set PGA true
  nau.setPGACap(true);

  // Take 10 readings to flush out readings
  for (uint8_t i = 0; i < 10; i++) {
    while (!nau.available()) delay(1);
    nau.read();
  }

  while (!nau.calibrate(NAU7802_CALMOD_INTERNAL)) {
    Serial.println("Failed to calibrate internal offset, retrying!");
    delay(1000);
  }
  Serial.println("Calibrated internal offset");

  while (!nau.calibrate(NAU7802_CALMOD_OFFSET)) {
    Serial.println("Failed to calibrate system offset, retrying!");
    delay(1000);
  }
  Serial.println("Calibrated system offset");

  calibrated = calculateCalibration();

  tareScale();

  WiFi.begin(ssid, password);
  Serial.print("Connecting WIFI...");
  while (WiFi.status() != WL_CONNECTED) {
    tone(BUZZER_PIN, 250, 100);
    Serial.print(".");
    delay(500);
  }
  Serial.println("Connected");

  mqtt.subscribe(&actionSub);
  mqtt.subscribe(&tareSub);

  tone(BUZZER_PIN, 500, 500);
}

void tareScale() {
  if (!calibrated) {
    Serial.println("Calibration needed, before valid taring can be succeeded");
    return;
  }

  Serial.print("Taring scale");

  float sum = 0;
  int readings = 25;

  for (int i = 0; i < readings; i++) {
    while (!nau.available()) {
      delay(1);
    }

    int32_t raw = nau.read();
    sum += slope * raw + slopeOffset;
    Serial.print(".");

    if (i % 2 == 0) {
      tone(BUZZER_PIN, 1500);
    } else {
      tone(BUZZER_PIN, 1000);
    }
  }

  noTone(BUZZER_PIN);

  tareOffset = sum / readings;

  Serial.println("taring complete");

  publishWeight(0.0f);
}

float getWeight() {

  if (!calibrated) {
    Serial.println("Calibration needed. Please log known items with known weight");
    return 0.0;
  }

  if (!nau.available()) return 0;

  buffer.push(nau.read());

  if (buffer.isFull()) {
    int sumRaw = 0;

    for (int i = 0; i < buffer.size(); i++) {
      sumRaw += buffer[i];
    }
    int raw = sumRaw / buffer.size();

    float weight = slope * raw + slopeOffset - tareOffset;

    return weight;
  }

  return 0;
}

void clearCalibration() {
  preferences.clear();
  weightCount = 0;

  Serial.println("Calibration Cleared");
}

void readCalibration() {
  Serial.println("All currently stored calibration values...");

  for (int i = 1; i <= weightCount; i++) {
    String rawKey = "raw" + String(i);
    String weightKey = "weight" + String(i);

    int32_t raw = preferences.getLong(rawKey.c_str(), 0);
    float weight = preferences.getFloat(weightKey.c_str(), 0);

    Serial.print("Raw value: ");
    Serial.print(raw);
    Serial.print(" || ");
    Serial.print("Weight: ");
    Serial.println(weight);
  }
}

bool calculateCalibration() {

  if (weightCount < 2) {
    Serial.println("Not enough calibration points");
    return false;
  }

  double sumRaw = 0;
  double sumRawSquared = 0;
  double sumWeight = 0;
  double sumRawWeight = 0;

  for (int i = 1; i <= weightCount; i++) {
    String rawKey = "raw" + String(i);
    String weightKey = "weight" + String(i);

    double raw = preferences.getLong(rawKey.c_str(), 0);
    double weight = preferences.getFloat(weightKey.c_str(), 0);

    sumRaw += raw;
    sumRawSquared += raw * raw;
    sumWeight += weight;
    sumRawWeight += raw * weight;
  }

  double denominator = weightCount * sumRawSquared - sumRaw * sumRaw;

  if (denominator == 0) {
    Serial.println("Invalid calibration data");
    return false;
  }

  slope = (weightCount * sumRawWeight - sumRaw * sumWeight) / denominator;

  slopeOffset = (sumWeight - slope * sumRaw) / weightCount;

  return true;
}

void logWeight() {

  Serial.println("Place item with known weight on scale");

  while (!nau.available()) {
    delay(1);
  }

  int32_t initialRaw = nau.read();

  while (nau.read() < initialRaw + 200) {
    delay(1);
  }

  Serial.println("Log known weight of placed item");

  float weight = 0.0;

  while (weight <= 0) {

    while (Serial.available() == 0) {
      delay(10);
    }

    String serial = Serial.readStringUntil('\n');
    serial.trim();

    if (serial.length() == 0) {
      continue;
    }

    weight = serial.toFloat();

    if (weight <= 0) {
      Serial.println("Weight not recognized");
    }
  }

  Serial.print("Weight: ");
  Serial.println(weight);
  delay(1000);

  Serial.print("Logging calibration weight");

  int64_t sum = 0;
  int32_t readings = 25;
  for (int i = 0; i < readings; i++) {
    while (!nau.available()) {
      delay(1);
    }
    int32_t raw = nau.read();
    sum += raw;
    Serial.print(".");

    if (i % 2 == 0) {
      tone(BUZZER_PIN, 1750);
    } else {
      tone(BUZZER_PIN, 1250);
    }
  }

  int32_t avgRaw = sum / readings;

  weightCount++;
  String weightKey = "weight" + String(weightCount);

  preferences.putFloat(weightKey.c_str(), weight);

  while (!nau.available()) {
    delay(1);
  }

  String rawKey = "raw" + String(weightCount);
  preferences.putLong((rawKey.c_str()), avgRaw);

  preferences.putInt("count", weightCount);

  Serial.println("Weight logged");

  calibrated = calculateCalibration();

  tone(BUZZER_PIN, 500, 500);
}

void actuate() {
  if (!actuation) {
    noTone(BUZZER_PIN);
    return;
  }

  if (millis() - lastBuzzMillis < 250) return;

  int frequency = (currFrequency + 250) % 500;

  if (frequency == 0) {
    noTone(BUZZER_PIN);
  } else {
    tone(BUZZER_PIN, frequency);
  }
  currFrequency = frequency;
  lastBuzzMillis = millis();
}

void readSerial() {
  char command = Serial.read();

  if (command == 'C') {
    clearCalibration();
  } else if (command == 'W') {
    logWeight();
  } else if (command == 'R') {
    readCalibration();
  } else if (command == '\n' || command == '\r') {
    return;
  } else {
    Serial.println("Command not recognized");
  }
}

void publishWeight(float currentWeight) {

  if (abs(currentWeight - lastWeight) > 0.05f) {
    JsonDocument doc;
    doc["msg_id"] = msgID++;
    doc["data"]["weight_g"] = serialized(String(currentWeight, 2));
    String payload;
    serializeJson(doc, payload);
    weightPub.publish(payload.c_str());
  }

  lastWeight = currentWeight;
}


void loop() {

  connectMQTT();

  Adafruit_MQTT_Subscribe* sub;

  while ((sub = mqtt.readSubscription(50))) {
    if (sub == &actionSub) {
      const char* payload = (char*)actionSub.lastread;
      Serial.print("Payload: ");
      Serial.println(payload);

      if (strcmp(payload, "ACTUATE") == 0) {
        actuation = true;
      } else if (strcmp(payload, "DEACTUATE") == 0) {
        actuation = false;
      } else {
        Serial.print(payload);
        Serial.println("Payload not recognized");
      }
    } else if (sub == &tareSub) {
      tareScale();
    }
  }

  actuate();

  //Reading commands
  if (Serial.available() > 0) readSerial();  //If anything has been written in serial

  if (nau.available()) publishWeight(getWeight());  //If new weight measurement available, publish new weight
}
