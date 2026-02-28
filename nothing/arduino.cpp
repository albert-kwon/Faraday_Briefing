#include <Wire.h>
#include <Servo.h>

#define AOpin A0
#define SIpin 11
#define CLKpin 12

Servo myServo;
int servoPin = 8;
int servoAngle = 50;

#define NPIXELS 128
byte Pixel[NPIXELS];

#define ENA 2
#define IN1 3
#define IN2 4
#define IN3 5
#define IN4 6
#define ENB 7
 
const int LINE_THRESHOLD = 200;
const float Kp = 0.8;
const int CENTER_ANGLE = 50;
const float SENSOR_CENTER = (NPIXELS - 1) / 2.0;
const int SERVO_MIN_ANGLE = 20;
const int SERVO_MAX_ANGLE = 70;

#define RIGHT_TRIG 33
#define RIGHT_ECHO 31
#define LEFT_TRIG 39
#define LEFT_ECHO 37
#define FRONT_TRIG 25
#define FRONT_ECHO 23

float readDistanceCM(int trigPin, int echoPin) {
   pinMode(trigPin, OUTPUT);
   pinMode(echoPin, INPUT);
   digitalWrite(trigPin, LOW);
   delayMicroseconds(2);
   digitalWrite(trigPin, HIGH);
   delayMicroseconds(10);
   digitalWrite(trigPin, LOW);
 
  long duration = pulseIn(echoPin, HIGH, 30000UL);
  if (duration == 0) return -1.0;
  return (duration * 0.0343f) / 2.0f;
}

void read_line_sensor(void) {
   int i;
   delayMicroseconds(1);
   delay(1);
   digitalWrite(CLKpin, LOW);
   digitalWrite(SIpin, HIGH);
   digitalWrite(CLKpin, HIGH);
   digitalWrite(SIpin, LOW);
   delayMicroseconds(1);
 
  for (i = 0; i < NPIXELS; i++) {
    Pixel[i] = analogRead(AOpin) / 4;
    digitalWrite(CLKpin, LOW);
     delayMicroseconds(1);
     digitalWrite(CLKpin, HIGH);
   }
 }
 
void setup() {
  Serial.begin(115200);
  Wire.begin();

  myServo.attach(servoPin);
  myServo.write(servoAngle);
 
   pinMode(SIpin, OUTPUT);
   pinMode(CLKpin, OUTPUT);
   pinMode(AOpin, INPUT);
   digitalWrite(SIpin, LOW);
  digitalWrite(CLKpin, LOW);

  pinMode(ENA, OUTPUT);
   pinMode(IN1, OUTPUT);
   pinMode(IN2, OUTPUT);
   pinMode(IN3, OUTPUT);
   pinMode(IN4, OUTPUT);
  pinMode(ENB, OUTPUT);

  digitalWrite(IN1, HIGH);
   digitalWrite(IN2, LOW);
   digitalWrite(IN3, HIGH);
   digitalWrite(IN4, LOW);
   analogWrite(ENA, 40);
  analogWrite(ENB, 40);

  pinMode(RIGHT_TRIG, OUTPUT); pinMode(RIGHT_ECHO, INPUT);
   pinMode(LEFT_TRIG,  OUTPUT); pinMode(LEFT_ECHO,  INPUT);
   pinMode(FRONT_TRIG, OUTPUT); pinMode(FRONT_ECHO, INPUT);
 
   Serial.println("=== ESW Line Tracer Start ===");
   Serial.println("Algorithm: Weighted Average + P-Control");
   Serial.println("Ultrasonic: Monitor only (no control)");
  Serial.println("[F]=front, [R]=right, [L]=left (cm)");
}

void loop() {
  read_line_sensor();

  float front_cm = readDistanceCM(FRONT_TRIG, FRONT_ECHO);
   float right_cm = readDistanceCM(RIGHT_TRIG, RIGHT_ECHO);
   float left_cm  = readDistanceCM(LEFT_TRIG,  LEFT_ECHO);
 
   Serial.print("[F]="); 
   if (front_cm < 0) Serial.print("----"); else Serial.print(front_cm, 1);
   Serial.print(" cm | [R]="); 
   if (right_cm < 0) Serial.print("----"); else Serial.print(right_cm, 1);
   Serial.print(" cm | [L]="); 
   if (left_cm < 0)  Serial.print("----"); else Serial.print(left_cm, 1);
  Serial.println(" cm");

  const int num_sections = 15;
  const int pixels_per_section = NPIXELS / num_sections;
  int section_values[num_sections] = {0};

  for (int sec = 0; sec < num_sections; sec++) {
    int sum = 0;
    int start = sec * pixels_per_section;
    int end = (sec + 1) * pixels_per_section;
    
    for (int i = start; i < end && i < NPIXELS; i++) {
      sum += Pixel[i];
    }
    section_values[sec] = sum;
  }

  int max_section = 0;
  int max_value = 0;
  
  for (int sec = 0; sec < num_sections; sec++) {
    if (section_values[sec] > max_value) {
      max_value = section_values[sec];
      max_section = sec;
    }
  }

  int n = max_section - (num_sections / 2);
  
  int angle_range = SERVO_MAX_ANGLE - SERVO_MIN_ANGLE;
  int sections_range = num_sections / 2;
  servoAngle = CENTER_ANGLE + (angle_range / sections_range) * n;

  if (servoAngle < SERVO_MIN_ANGLE) {
    servoAngle = SERVO_MIN_ANGLE;
  } 
  else if (servoAngle > SERVO_MAX_ANGLE) {
    servoAngle = SERVO_MAX_ANGLE;
  }

  myServo.write(servoAngle);

  digitalWrite(IN1, HIGH);
   digitalWrite(IN2, LOW);
   digitalWrite(IN3, HIGH);
   digitalWrite(IN4, LOW);
   analogWrite(ENA, 40);
   analogWrite(ENB, 40);
 }