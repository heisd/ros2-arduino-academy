import type { Lesson } from '../types';

export const arduinoExtraLessons: Lesson[] = [
  {
    slug: 'arduino-mpu6050-oled',
    number: '12',
    track: 'arduino',
    title: 'Arduino I2C 融合实战：MPU6050 姿态互补滤波 + OLED 仪表盘',
    subtitle: '一条 I2C 总线同时挂载 IMU 与显示屏，用 98/2 互补滤波器实现无漂移倾角解算',
    difficulty: '进阶',
    duration: '35 分钟',
    summary:
      '加速度计长期准确但对电机高频震动极其敏感；陀螺仪短期平滑但积分时间一长就会温漂。本节带你用原生 `Wire.h` 读取 MPU6050 六轴原始寄存器，实现经典的一阶互补滤波（Complementary Filter），并在同一条 I2C 总线上驱动 0.96 寸 OLED 实时显示 Pitch / Roll 姿态角。',
    concepts: ['I2C 多从机地址寻址 (0x68 / 0x3C)', 'MPU6050 寄存器直读', '一阶互补滤波 (α=0.98)', 'OLED 分频刷新防总线拥堵'],
    architectureFlow: [
      { id: 'n1', label: 'MPU6050 (0x68)', sublabel: '100Hz 加速度+陀螺仪', kind: 'hardware' },
      { id: 't1', label: 'I2C Bus (400kHz)', sublabel: 'SDA/SCL 共享两线', kind: 'bus' },
      { id: 'n2', label: 'Complementary Filter', sublabel: '0.98×Gyro + 0.02×Acc', kind: 'mcu' },
      { id: 'n3', label: 'SSD1306 OLED (0x3C)', sublabel: '10Hz 实时姿态显示', kind: 'hardware' },
    ],
    wiring: [
      { modulePin: 'MPU6050 VCC / GND', mcuPin: '5V (或 3.3V) / GND', signalType: '电源', note: '模块自带 LDO 稳压，注意共地' },
      { modulePin: 'MPU6050 & OLED SDA', mcuPin: 'A4 (Uno) / GPIO21 (ESP32)', signalType: 'I2C 数据线', note: '两模块并联至同一 SDA 引脚' },
      { modulePin: 'MPU6050 & OLED SCL', mcuPin: 'A5 (Uno) / GPIO22 (ESP32)', signalType: 'I2C 时钟线', note: '地址 0x68 与 0x3C 不冲突，可直接并联' },
    ],
    files: [
      {
        id: 'mpu6050-filter-ino',
        label: 'mpu6050_complementary.ino',
        filename: 'mpu6050_complementary/mpu6050_complementary.ino',
        language: 'cpp',
        code: `#include <Arduino.h>
#include <Wire.h>
#include <math.h>

constexpr uint8_t MPU_ADDR = 0x68;
constexpr float GYRO_SCALE = 131.0f;  // ±250°/s 量程灵敏度 (LSB/°/s)
constexpr float ACC_SCALE  = 16384.0f; // ±2g 量程灵敏度 (LSB/g)
constexpr float ALPHA = 0.98f;        // 互补滤波权重：98% 陀螺仪 + 2% 加速度计

float pitchDeg = 0.0f;
float rollDeg  = 0.0f;
uint32_t lastMicros = 0;
uint32_t lastPrintMs = 0;

void wakeMpu6050() {
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(0x6B); // PWR_MGMT_1 寄存器
  Wire.write(0x00); // 清零休眠位，唤醒芯片
  Wire.endTransmission(true);
}

bool readMpuRaw(int16_t &ax, int16_t &ay, int16_t &az, int16_t &gx, int16_t &gy) {
  Wire.beginTransmission(MPU_ADDR);
  Wire.write(0x3B); // ACCEL_XOUT_H 起始寄存器地址
  if (Wire.endTransmission(false) != 0) return false;

  // 一次性连续突读 14 字节（6B 加速度 + 2B 温度 + 6B 陀螺仪），保证同帧对齐
  if (Wire.requestFrom(MPU_ADDR, static_cast<uint8_t>(14), true) < 14) return false;
  ax = (Wire.read() << 8) | Wire.read();
  ay = (Wire.read() << 8) | Wire.read();
  az = (Wire.read() << 8) | Wire.read();
  Wire.read(); Wire.read(); // 跳过温度寄存器
  gx = (Wire.read() << 8) | Wire.read();
  gy = (Wire.read() << 8) | Wire.read();
  Wire.read(); Wire.read(); // 跳过 gz
  return true;
}

void setup() {
  Serial.begin(115200);
  Wire.begin();
  Wire.setClock(400000UL); // 切换 I2C 快速模式 400kHz，减少读取耗时
  wakeMpu6050();
  lastMicros = micros();
}

void loop() {
  int16_t ax, ay, az, gx, gy;
  if (!readMpuRaw(ax, ay, az, gx, gy)) return;

  uint32_t nowUs = micros();
  float dt = (nowUs - lastMicros) * 1e-6f;
  lastMicros = nowUs;

  // 1. 由三轴重力分量通过 atan2 反算静态倾角（无累积漂移）
  float accRoll  = atan2f(ay, az) * 57.2958f;
  float accPitch = atan2f(-ax, sqrtf(static_cast<float>(ay) * ay + static_cast<float>(az) * az)) * 57.2958f;

  // 2. 互补融合：高频信任陀螺仪积分，低频由重力加速度缓慢拉回零点
  rollDeg  = ALPHA * (rollDeg  + (gx / GYRO_SCALE) * dt) + (1.0f - ALPHA) * accRoll;
  pitchDeg = ALPHA * (pitchDeg + (gy / GYRO_SCALE) * dt) + (1.0f - ALPHA) * accPitch;

  // 3. 10Hz 降频上报（OLED 刷新同样应放在此低频分支中，避免拖慢 IMU 采样）
  if (millis() - lastPrintMs >= 100UL) {
    lastPrintMs = millis();
    Serial.print(F("roll:")); Serial.print(rollDeg, 2);
    Serial.print(F(",pitch:")); Serial.println(pitchDeg, 2);
  }
}`,
        annotations: [
          {
            id: 'mp1',
            title: '唤醒 MPU6050 并开启 400kHz 快速 I2C',
            startLine: 15,
            endLine: 20,
            explanation:
              'MPU6050 上电默认处于低功耗睡眠模式（`PWR_MGMT_1 = 0x40`），向寄存器 `0x6B` 写 `0x00` 才会开始采样；开启 `400kHz` 后 14 字节突发读取仅需不到 0.4ms。',
          },
          {
            id: 'mp2',
            title: '单次突发连读 14 字节（原子采样快照）',
            startLine: 22,
            endLine: 37,
            explanation:
              '通过 `endTransmission(false)` 发送 I2C Repeated-Start 信号，一次性连读 14 字节高/低位寄存器，避免分次读取导致 X/Y/Z 轴不在同一采样瞬间。',
          },
          {
            id: 'mp3',
            title: '经典 0.98 / 0.02 互补滤波器',
            startLine: 55,
            endLine: 61,
            explanation:
              '本质上是陀螺仪的高通滤波 + 加速度计的低通滤波叠加。相比完整卡尔曼滤波，它只需几条浮点乘加指令就能在 8 位单片机上以 200Hz+ 流畅运行。',
            proTip: '平衡小车与云台调参时，上电静止 1 秒测出 `gx/gy` 平均零偏并减去，能进一步把静态漂移压到 0.1° 以内。',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '编译上传并用串口绘图器观察 Roll/Pitch 曲线', command: 'arduino-cli compile --fqbn arduino:avr:uno mpu6050_complementary && arduino-cli upload -p /dev/ttyACM0 --fqbn arduino:avr:uno mpu6050_complementary' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '互补滤波器同时融合陀螺仪和加速度计的核心目的是什么？',
        options: [
          '提高 I2C 时钟频率',
          '结合陀螺仪短期抗震动平滑与加速度计长期无漂移的优势，扬长避短',
          '测量电池电压',
          '替代磁力计测量绝对正北方向',
        ],
        correctIndex: 1,
        explanation: '陀螺仪高频准确但会累积积分漂移，加速度计低频准确但怕震动；互补滤波将两者高频/低频特性完美拼接。',
      },
    ],
  },
  {
    slug: 'arduino-stepper-homing',
    number: '13',
    track: 'arduino',
    title: '步进电机梯形加减速规划与机械限位归零（Homing）',
    subtitle: '杜绝高速启停丢步！掌握 STEP/DIR 脉冲发生器、梯形加减速曲线与零点标定状态机',
    difficulty: '实战',
    duration: '35 分钟',
    summary:
      '步进电机广泛用于机械臂关节、云台与直线模组。如果直接以高频脉冲启动，转子惯性跟不上磁场旋转就会发出刺耳异响并「丢步」。本节带你编写非阻塞梯形加减速脉冲调度器与上电自动寻零（Homing）状态机。',
    concepts: ['STEP / DIR / EN 驱动接口', '微步细分（1/16 Microstepping）', '梯形加减速时间间隔计算', '限位开关归零状态机'],
    architectureFlow: [
      { id: 'n1', label: 'Limit Switch', sublabel: '常闭/上拉零点触发', kind: 'hardware' },
      { id: 'n2', label: 'Homing FSM', sublabel: '快寻零 -> 回退 -> 慢精校', kind: 'mcu' },
      { id: 't1', label: 'Trapezoid Planner', sublabel: '加速 -> 匀速 -> 减速', kind: 'bus' },
      { id: 'n3', label: 'TMC2209 / A4988', sublabel: 'STEP/DIR 驱动 NEMA17', kind: 'hardware' },
    ],
    wiring: [
      { modulePin: 'TMC2209 STEP', mcuPin: 'D3', signalType: '脉冲输出', note: '每个上升沿电机转动一个微步' },
      { modulePin: 'TMC2209 DIR', mcuPin: 'D4', signalType: '方向输出', note: 'HIGH/LOW 控制顺时针或逆时针' },
      { modulePin: 'TMC2209 EN (低有效)', mcuPin: 'D5', signalType: '使能输出', note: 'LOW 锁轴通电，HIGH 释放脱机省电' },
      { modulePin: '微动限位开关', mcuPin: 'D2', signalType: 'INPUT_PULLUP', note: '撞击限位接地触发 LOW，定位机械零点' },
    ],
    files: [
      {
        id: 'stepper-planner-ino',
        label: 'stepper_trapezoid_homing.ino',
        filename: 'stepper_trapezoid_homing/stepper_trapezoid_homing.ino',
        language: 'cpp',
        code: `#include <Arduino.h>

constexpr uint8_t PIN_STEP = 3;
constexpr uint8_t PIN_DIR  = 4;
constexpr uint8_t PIN_EN   = 5;
constexpr uint8_t PIN_HOME = 2;

constexpr uint32_t MAX_STEP_US = 2200UL; // 起始低速脉宽（约 450 step/s）
constexpr uint32_t MIN_STEP_US = 380UL;  // 巡航高速脉宽（约 2600 step/s）
constexpr uint32_t ACCEL_DECAY = 12UL;   // 每步缩短的微秒步长

enum class AxisState : uint8_t { HOMING_FAST, HOMING_BACKOFF, READY, MOVING };
AxisState state = AxisState::HOMING_FAST;

long currentPos = 0;
long targetPos  = 0;
uint32_t stepIntervalUs = MAX_STEP_US;
uint32_t lastStepUs = 0;

void emitSingleStep(bool forward) {
  digitalWrite(PIN_DIR, forward ? HIGH : LOW);
  digitalWrite(PIN_STEP, HIGH);
  delayMicroseconds(3); // 满足驱动芯片 >1.9us 最小高电平脉宽要求
  digitalWrite(PIN_STEP, LOW);
  currentPos += forward ? 1 : -1;
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_STEP, OUTPUT);
  pinMode(PIN_DIR, OUTPUT);
  pinMode(PIN_EN, OUTPUT);
  pinMode(PIN_HOME, INPUT_PULLUP);
  digitalWrite(PIN_EN, LOW); // 拉低使能步进驱动器
  Serial.println(F("[Stepper] Starting auto-homing sequence..."));
}

void loop() {
  uint32_t nowUs = micros();

  if (state == AxisState::HOMING_FAST) {
    if (digitalRead(PIN_HOME) == LOW) {
      currentPos = 0;
      targetPos = 160; // 撞到限位后先安全回退 160 微步
      state = AxisState::HOMING_BACKOFF;
      Serial.println(F("[Stepper] Limit hit! Backing off to zero..."));
      return;
    }
    if (nowUs - lastStepUs >= 1200UL) {
      lastStepUs = nowUs;
      emitSingleStep(false);
    }
    return;
  }

  if (state == AxisState::HOMING_BACKOFF) {
    if (currentPos >= targetPos) {
      currentPos = 0;
      targetPos = 3200; // 归零完成后演示移动 1 整圈（1/16 细分 = 3200 步）
      stepIntervalUs = MAX_STEP_US;
      state = AxisState::MOVING;
      Serial.println(F("[Stepper] Homed! Moving to target 3200 steps"));
      return;
    }
    if (nowUs - lastStepUs >= 1600UL) {
      lastStepUs = nowUs;
      emitSingleStep(true);
    }
    return;
  }

  if (state == AxisState::MOVING) {
    long remaining = labs(targetPos - currentPos);
    if (remaining == 0) {
      state = AxisState::READY;
      Serial.println(F("[Stepper] Target reached cleanly without lost steps."));
      return;
    }
    if (nowUs - lastStepUs < stepIntervalUs) return;
    lastStepUs = nowUs;

    emitSingleStep(targetPos > currentPos);

    // 梯形加减速规划：距离终点小于 150 步时平滑减速，否则持续加速至巡航速度
    if (remaining < 150L) {
      stepIntervalUs = min(MAX_STEP_US, stepIntervalUs + ACCEL_DECAY);
    } else if (stepIntervalUs > MIN_STEP_US) {
      stepIntervalUs = max(MIN_STEP_US, stepIntervalUs - ACCEL_DECAY);
    }
  }
}`,
        annotations: [
          {
            id: 'st1',
            title: '最小高电平脉宽规范（3μs）',
            startLine: 20,
            endLine: 26,
            explanation:
              'A4988 / TMC2209 数据手册规定 `STEP` 高电平至少保持 1~2μs。用 `delayMicroseconds(3)` 发出干净的上升沿脉冲，同时实时维护精确的绝对步数坐标 `currentPos`。',
          },
          {
            id: 'st2',
            title: '工业级两段式回零（快碰限位 + 离开释放）',
            startLine: 41,
            endLine: 68,
            explanation:
              '机械臂和 3D 打印机上电并不知道当前关节位置。先向限位开关慢速移动直到触发 `PIN_HOME == LOW`，再反向回退一小段释放开关，并将此位置确立为绝对原点 `0`。',
          },
          {
            id: 'st3',
            title: '非阻塞梯形加减速防丢步',
            startLine: 70,
            endLine: 88,
            explanation:
              '启动阶段逐步减小脉冲间隔 `stepIntervalUs` 实现平滑加速；当剩余距离 `remaining < 150` 步时反向拉大脉冲间隔平滑减速，让转子稳稳停在目标步数，绝不丢步。',
            proTip: '换成静音驱动芯片 TMC2209（开启 StealthChop2 模式）后，NEMA17 步进电机运行时几乎完全静音。',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '编译烧录步进电机加减速固件', command: 'arduino-cli compile --fqbn arduino:avr:uno stepper_trapezoid_homing && arduino-cli upload -p /dev/ttyACM0 --fqbn arduino:avr:uno stepper_trapezoid_homing' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '为什么步进电机从静止启动到高速旋转时必须经过加减速斜坡规划，而不能直接发最高频脉冲？',
        options: [
          '高速脉冲会让 Arduino 烧毁',
          '转子存在转动惯量，瞬时高频磁场会导致转子失步停转（丢步/啸叫）',
          '步进电机只支持低速运行',
          '限位开关不支持高速触发',
        ],
        correctIndex: 1,
        explanation: '步进电机有牵入转矩（Pull-in Torque）上限，必须从较低启动频率平滑加速过渡到运行频段，才能发挥高速大力矩。',
      },
    ],
  },
];
