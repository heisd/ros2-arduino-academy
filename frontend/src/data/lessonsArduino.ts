import type { Lesson } from '../types';

export const arduinoLessons: Lesson[] = [
  {
    slug: 'arduino-nonblocking-fsm',
    number: '06',
    track: 'arduino',
    title: 'Arduino 非阻塞状态机与 millis() 多任务架构',
    subtitle: '彻底告别 delay() 阻塞卡顿，用有限状态机同时驱动呼吸灯、按键防抖与串口心跳',
    difficulty: '入门',
    duration: '25 分钟',
    summary:
      '很多 Arduino 初学者写完 `delay(1000)` 后就发现按键失灵、串口丢包。原因在于 `delay()` 会把单片机 CPU 完全锁死。本节通过无符号整数差值计时（天然抗 49 天溢出）与有限状态机（FSM），建立嵌入式工程级主循环框架。',
    concepts: ['millis() 差值防溢出', '按键软件消抖（Debounce）', '非阻塞 PWM 呼吸灯', '有限状态机 FSM'],
    architectureFlow: [
      { id: 'n1', label: 'Hardware Timer0', sublabel: '1ms 硬件滴答计数', kind: 'hardware' },
      { id: 'n2', label: 'loop() 调度器', sublabel: '零阻塞轮询', kind: 'mcu' },
      { id: 'n3', label: 'Task 1: PWM LED', sublabel: '每 20ms 更新亮度', kind: 'node' },
      { id: 'n4', label: 'Task 2: Button FSM', sublabel: '30ms 消抖状态切换', kind: 'node' },
    ],
    wiring: [
      { modulePin: 'LED 正极 (+)', mcuPin: 'D9 (PWM~)', signalType: 'PWM 输出', note: '串联 220Ω 限流电阻' },
      { modulePin: '轻触按键一端', mcuPin: 'D2', signalType: '数字输入 (INPUT_PULLUP)', note: '内部上拉，按下接地为 LOW' },
      { modulePin: '按键另一端 & LED 负极', mcuPin: 'GND', signalType: '公共地', note: '共地确保电平参考一致' },
    ],
    files: [
      {
        id: 'fsm-ino',
        label: 'nonblocking_fsm.ino',
        filename: 'nonblocking_fsm/nonblocking_fsm.ino',
        language: 'cpp',
        code: `#include <Arduino.h>

constexpr uint8_t PIN_LED = 9;       // 支持硬件 PWM 的引脚
constexpr uint8_t PIN_BTN = 2;       // 按键输入引脚（启用内部上拉）
constexpr uint32_t DEBOUNCE_MS = 30; // 机械按键消抖窗口

enum class Mode : uint8_t { BREATHE, FAST_BLINK, OFF };
Mode currentMode = Mode::BREATHE;

uint32_t lastLedMs = 0;
uint32_t lastBtnChangeMs = 0;
bool lastRawBtn = HIGH;
bool stableBtn = HIGH;
int16_t pwmVal = 0;
int8_t pwmStep = 5;

void setup() {
  Serial.begin(115200);
  pinMode(PIN_LED, OUTPUT);
  pinMode(PIN_BTN, INPUT_PULLUP);
  Serial.println(F("[RoboStudio] Non-blocking FSM Ready"));
}

void updateButton(uint32_t now) {
  bool raw = digitalRead(PIN_BTN);
  if (raw != lastRawBtn) {
    lastBtnChangeMs = now;
    lastRawBtn = raw;
  }
  // 电平持续稳定超过 30ms 才确认按键有效动作
  if ((now - lastBtnChangeMs) >= DEBOUNCE_MS && raw != stableBtn) {
    stableBtn = raw;
    if (stableBtn == LOW) {
      currentMode = static_cast<Mode>((static_cast<uint8_t>(currentMode) + 1) % 3);
      Serial.print(F("Mode switched -> "));
      Serial.println(static_cast<uint8_t>(currentMode));
    }
  }
}

void updateLed(uint32_t now) {
  if (currentMode == Mode::OFF) {
    analogWrite(PIN_LED, 0);
    return;
  }
  uint32_t interval = (currentMode == Mode::BREATHE) ? 20UL : 120UL;
  // 无符号减法天然免疫 millis() 49.7 天回绕溢出
  if (now - lastLedMs < interval) return;
  lastLedMs = now;

  if (currentMode == Mode::BREATHE) {
    pwmVal += pwmStep;
    if (pwmVal >= 255 || pwmVal <= 0) pwmStep = -pwmStep;
    analogWrite(PIN_LED, constrain(pwmVal, 0, 255));
  } else {
    digitalWrite(PIN_LED, !digitalRead(PIN_LED));
  }
}

void loop() {
  uint32_t now = millis();
  updateButton(now);
  updateLed(now);
}`,
        annotations: [
          {
            id: 'ar1',
            title: '强类型枚举定义系统状态（FSM）',
            startLine: 3,
            endLine: 8,
            explanation:
              '使用 `constexpr` 代替 `#define` 避免宏污染；使用 `enum class Mode : uint8_t` 仅占 1 字节 RAM（ATmega328P 仅有 2KB SRAM，嵌入式必须惜字如金）。',
          },
          {
            id: 'ar2',
            title: 'INPUT_PULLUP 与 F() Flash 宏',
            startLine: 18,
            endLine: 22,
            explanation:
              '`INPUT_PULLUP` 启用芯片内部 20kΩ–50kΩ 上拉电阻，省去外接电阻；`F("...")` 将常量字符串留在 Flash 程序存储器中，不占用宝贵的 SRAM。',
          },
          {
            id: 'ar3',
            title: '工业级非阻塞按键消抖逻辑',
            startLine: 24,
            endLine: 39,
            explanation:
              '机械开关按下瞬间触点会弹跳 5~20ms。通过记录电平变化时间戳，只有连续稳定 30ms 以上才认定为一次有效按下并切换状态。',
          },
          {
            id: 'ar4',
            title: '无符号减法防 49.7 天溢出回绕',
            startLine: 46,
            endLine: 50,
            explanation:
              '千万不要写 `if (now >= lastLedMs + interval)`！当 32 位 `millis()` 在第 49.7 天溢出归零时加法会失效；而无符号差值 `now - lastLedMs >= interval` 在二进制补码下永远正确。',
            proTip: '这是嵌入式 C/C++ 面试与车规固件审查中的高频必考点。',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '使用 arduino-cli 编译并烧录到 Arduino Uno', command: 'arduino-cli compile --fqbn arduino:avr:uno nonblocking_fsm && arduino-cli upload -p /dev/ttyACM0 --fqbn arduino:avr:uno nonblocking_fsm' },
      { label: '打开 115200 波特率串口监视器', command: 'arduino-cli monitor -p /dev/ttyACM0 -c baudrate=115200' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '为什么在长期运行的嵌入式设备中必须使用 `(now - lastMs) >= interval` 而不是 `now >= lastMs + interval`？',
        options: [
          '减法指令比加法更快',
          '当 uint32_t 计时器约 49.7 天溢出归零时，无符号减法仍能算出精确的时间差',
          'Arduino 编译器不允许时间相加',
          '可以减少串口打印频率',
        ],
        correctIndex: 1,
        explanation: '无符号整数模 2³² 减法在跨越 `0xFFFFFFFF -> 0x00000000` 边界时依然得到正确的真实时间间隔。',
      },
    ],
  },
  {
    slug: 'arduino-sensor-servo-filter',
    number: '07',
    track: 'arduino',
    title: '超声波避障滤波与舵机平滑插值控制',
    subtitle: '掌握 HC-SR04 测距、中值滑动滤波消噪与 SG90 舵机云台扫描',
    difficulty: '入门',
    duration: '30 分钟',
    summary:
      '真实世界的超声波传感器存在回波抖动与异常尖峰（Spikes）。如果直接将原始距离送入避障逻辑，小车会剧烈抽搐。本节结合 5 点中值滤波（Median Filter）与舵机缓动步进插值，让廉价传感器也能输出丝滑稳定的环境感知。',
    concepts: ['HC-SR04 声速回波测距', 'pulseIn 超时防卡死', '中值滤波去尖峰', 'Servo 平滑角度插值'],
    architectureFlow: [
      { id: 'n1', label: 'HC-SR04', sublabel: '10us 脉冲触发测距', kind: 'hardware' },
      { id: 'n2', label: 'Median Filter', sublabel: '5 点排序剔除噪点', kind: 'mcu' },
      { id: 'n3', label: 'SG90 Servo', sublabel: 'PWM 50Hz 云台扫描', kind: 'hardware' },
      { id: 'n4', label: 'Serial JSON', sublabel: '上报角度与距离', kind: 'bus' },
    ],
    wiring: [
      { modulePin: 'HC-SR04 TRIG', mcuPin: 'D7', signalType: '数字输出', note: '发送 10μs 高电平触发测距' },
      { modulePin: 'HC-SR04 ECHO', mcuPin: 'D8', signalType: '脉冲宽度输入', note: '高电平持续时间 = 往返声波时间' },
      { modulePin: 'SG90 信号线 (橙/黄)', mcuPin: 'D6', signalType: '50Hz PWM', note: '大扭力舵机建议外部独立 5V 供电并共地' },
    ],
    files: [
      {
        id: 'ultrasonic-servo',
        label: 'radar_scanner.ino',
        filename: 'radar_scanner/radar_scanner.ino',
        language: 'cpp',
        code: `#include <Arduino.h>
#include <Servo.h>

constexpr uint8_t PIN_TRIG = 7;
constexpr uint8_t PIN_ECHO = 8;
constexpr uint8_t PIN_SERVO = 6;
constexpr uint32_t ECHO_TIMEOUT_US = 25000UL; // 约 4.2m 超时保护

Servo radarServo;
float currentAngle = 90.0f;
float targetAngle = 150.0f;

float readRawDistanceCm() {
  digitalWrite(PIN_TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(PIN_TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(PIN_TRIG, LOW);

  // 必须设置超时上限，避免无回波时阻塞整整 1 秒
  unsigned long durationUs = pulseIn(PIN_ECHO, HIGH, ECHO_TIMEOUT_US);
  if (durationUs == 0) return 400.0f;
  // 声速 343 m/s = 0.0343 cm/us，往返距离除以 2
  return (durationUs * 0.0343f) * 0.5f;
}

float readFilteredDistanceCm() {
  float samples[5];
  for (int i = 0; i < 5; ++i) {
    samples[i] = readRawDistanceCm();
    delay(8);
  }
  // 简单插入排序取中值，完美滤除单次异常尖峰
  for (int i = 1; i < 5; ++i) {
    float key = samples[i];
    int j = i - 1;
    while (j >= 0 && samples[j] > key) {
      samples[j + 1] = samples[j];
      j--;
    }
    samples[j + 1] = key;
  }
  return samples[2];
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_TRIG, OUTPUT);
  pinMode(PIN_ECHO, INPUT);
  radarServo.attach(PIN_SERVO);
  radarServo.write(90);
}

void loop() {
  // 舵机每次仅平滑逼近 2°，减少机械冲击与电流浪涌
  if (fabs(targetAngle - currentAngle) < 2.0f) {
    targetAngle = (targetAngle > 90.0f) ? 30.0f : 150.0f;
  } else {
    currentAngle += (targetAngle > currentAngle) ? 2.0f : -2.0f;
  }
  radarServo.write(static_cast<int>(currentAngle));

  float distCm = readFilteredDistanceCm();
  Serial.print(F("{\"angle\":"));
  Serial.print(currentAngle, 1);
  Serial.print(F(",\"dist_cm\":"));
  Serial.print(distCm, 1);
  Serial.println(F("}"));
}`,
        annotations: [
          {
            id: 'us1',
            title: '为 pulseIn() 设置严格的超时保护',
            startLine: 19,
            endLine: 25,
            explanation:
              '默认 `pulseIn()` 超时高达 1,000,000μs（1 秒）！当超声波斜射光滑墙面丢回波时，未设超时会让整台小车卡顿 1 秒。设定 `25000μs` 对应约 4.2m 最大测距，超时即安全返回。',
          },
          {
            id: 'us2',
            title: '5 点中值滤波彻底消除跳变毛刺',
            startLine: 27,
            endLine: 44,
            explanation:
              '相比均值滤波会被一个 999cm 的坏点拉偏，中值滤波先排序再取正中间元素 `samples[2]`，对传感器偶发尖峰几乎免疫。',
          },
          {
            id: 'us3',
            title: '舵机缓动插值 + 结构化 JSON 上报',
            startLine: 55,
            endLine: 68,
            explanation:
              '避免舵机从 30° 直接跳变到 150° 引起供电电压骤降导致单片机复位；以 JSON 行输出便于上位机 Python/ROS 2 直接解析。',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '使用 PlatformIO 编译并查看串口 JSON 流', command: 'pio run -t upload && pio device monitor -b 115200' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '为什么在超声波测距中，中值滤波比算术平均滤波更适合剔除偶发异常尖峰？',
        options: [
          '中值滤波不需要采样多次',
          '极端异常值会被排到数组两端，不会影响中间位置的取值',
          '算术平均无法计算浮点数',
          '中值滤波会提高声速',
        ],
        correctIndex: 1,
        explanation: '如果 5 次采样为 [25, 26, 25, 25, 400]，均值会被拉偏到 100.2cm，而中值依然稳稳是 25cm。',
      },
    ],
  },
  {
    slug: 'arduino-encoder-pid',
    number: '08',
    track: 'arduino',
    title: '编码器中断测速与增量式 PID 闭环调速',
    subtitle: '用外部中断捕获霍尔编码器脉冲，实现机器人轮速的精准闭环恒速控制',
    difficulty: '进阶',
    duration: '40 分钟',
    summary:
      '开环给电机一个固定 PWM 值，电池电量下降或地面摩擦力变化时小车就会跑偏。机器人底盘精准导航的基石是「编码器测速 + PID 闭环控制」。本节给出可直接跑在 Arduino/STM32 上的外部中断计数与抗积分饱和 PID 完整实现。',
    concepts: ['正交编码器 A/B 相鉴向', 'volatile 原子读取', '位置式 vs 增量式 PID', '抗积分饱和 (Anti-Windup)'],
    architectureFlow: [
      { id: 'n1', label: 'Target RPM', sublabel: '目标轮速设定', kind: 'node' },
      { id: 'n2', label: 'PID Controller', sublabel: '20ms 固定周期运算', kind: 'mcu' },
      { id: 'n3', label: 'TB6612 Driver', sublabel: 'PWM + DIR 驱动电机', kind: 'hardware' },
      { id: 'n4', label: 'Hall Encoder', sublabel: 'INT0 硬件中断反馈', kind: 'bus' },
    ],
    wiring: [
      { modulePin: '编码器 A 相', mcuPin: 'D2 (INT0)', signalType: '外部中断输入', note: '上升沿触发 ISR 计数' },
      { modulePin: '编码器 B 相', mcuPin: 'D4', signalType: '数字输入', note: '根据 B 相电平判断正反转' },
      { modulePin: 'TB6612 PWMA', mcuPin: 'D5 (PWM~)', signalType: 'PWM 调速', note: '0~255 控制电机平均电压' },
      { modulePin: 'TB6612 AIN1 / AIN2', mcuPin: 'D7 / D8', signalType: '方向控制', note: 'HIGH/LOW 正转，LOW/HIGH 反转' },
    ],
    files: [
      {
        id: 'pid-motor',
        label: 'encoder_pid_motor.ino',
        filename: 'encoder_pid_motor/encoder_pid_motor.ino',
        language: 'cpp',
        code: `#include <Arduino.h>

constexpr uint8_t PIN_ENC_A = 2;   // 支持外部中断 INT0
constexpr uint8_t PIN_ENC_B = 4;
constexpr uint8_t PIN_PWM = 5;
constexpr uint8_t PIN_IN1 = 7;
constexpr uint8_t PIN_IN2 = 8;

constexpr float PULSES_PER_REV = 390.0f; // 减速箱输出轴每圈总脉冲数
constexpr uint32_t CONTROL_MS = 20;      // 50Hz 固定控制周期

volatile long encoderTicks = 0;          // 中断修改的变量必须声明 volatile

// 增量式 PID 参数（需按实际电机负载微调）
float Kp = 1.85f, Ki = 0.42f, Kd = 0.08f;
float targetRpm = 80.0f;
float prevErr = 0.0f, prevPrevErr = 0.0f;
float pwmOutput = 0.0f;
uint32_t lastCtrlMs = 0;

void encoderISR() {
  // A 相上升沿时读取 B 相电平即可判定旋转方向
  if (digitalRead(PIN_ENC_B) == HIGH) {
    encoderTicks++;
  } else {
    encoderTicks--;
  }
}

void applyMotorPwm(float cmd) {
  int pwm = constrain(static_cast<int>(fabs(cmd)), 0, 255);
  digitalWrite(PIN_IN1, cmd >= 0 ? HIGH : LOW);
  digitalWrite(PIN_IN2, cmd >= 0 ? LOW : HIGH);
  analogWrite(PIN_PWM, pwm);
}

void setup() {
  Serial.begin(115200);
  pinMode(PIN_ENC_A, INPUT_PULLUP);
  pinMode(PIN_ENC_B, INPUT_PULLUP);
  pinMode(PIN_PWM, OUTPUT);
  pinMode(PIN_IN1, OUTPUT);
  pinMode(PIN_IN2, OUTPUT);
  attachInterrupt(digitalPinToInterrupt(PIN_ENC_A), encoderISR, RISING);
}

void loop() {
  uint32_t now = millis();
  if (now - lastCtrlMs < CONTROL_MS) return;
  float dt = (now - lastCtrlMs) / 1000.0f;
  lastCtrlMs = now;

  // 临界区：短暂关中断实现 32 位变量的原子读取与清零
  noInterrupts();
  long ticks = encoderTicks;
  encoderTicks = 0;
  interrupts();

  float measuredRpm = (ticks / PULSES_PER_REV) / dt * 60.0f;
  float err = targetRpm - measuredRpm;

  // 增量式 PID 公式：Δu = Kp(e_k - e_{k-1}) + Ki*e_k + Kd(e_k - 2e_{k-1} + e_{k-2})
  float deltaU = Kp * (err - prevErr)
               + Ki * err
               + Kd * (err - 2.0f * prevErr + prevPrevErr);

  pwmOutput = constrain(pwmOutput + deltaU, -255.0f, 255.0f);
  prevPrevErr = prevErr;
  prevErr = err;

  applyMotorPwm(pwmOutput);
  Serial.print(F("target:")); Serial.print(targetRpm);
  Serial.print(F(",measured:")); Serial.print(measuredRpm);
  Serial.print(F(",pwm:")); Serial.println(pwmOutput);
}`,
        annotations: [
          {
            id: 'pd1',
            title: 'volatile 与正交编码器鉴向中断',
            startLine: 12,
            endLine: 28,
            explanation:
              '`volatile` 告诉编译器不要把 `encoderTicks` 缓存到 CPU 寄存器中，每次必须从内存读取最新值。中断函数（ISR）中只做极短的 ±1 运算，绝不调用 `Serial.print()`。',
          },
          {
            id: 'pd2',
            title: '临界区保护（8 位 MCU 原子读 32 位变量）',
            startLine: 53,
            endLine: 57,
            explanation:
              '在 8 位 AVR 单片机上，读取一个 4 字节 `long` 需要多条指令。如果不加 `noInterrupts()/interrupts()`，读到一半触发中断就会读出「撕裂的脏数据」！',
            proTip: '使用 Arduino IDE 的「串口绘图器 (Serial Plotter)」即可直接看到 target 与 measured 曲线的实时 PID 响应超调。',
          },
          {
            id: 'pd3',
            title: '增量式 PID 天然抗积分饱和',
            startLine: 62,
            endLine: 69,
            explanation:
              '相比位置式 PID 需要累加历史误差，增量式 PID 每次只算控制增量 Δu 并立刻对输出限幅 `[-255, 255]`，电机堵转解除后能瞬间恢复响应，不会「积重难返」。',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '烧录固件并打开串口观察 PID 阶跃响应曲线', command: 'arduino-cli upload -p /dev/ttyACM0 --fqbn arduino:avr:uno encoder_pid_motor' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '在 8 位 Arduino Uno 主循环中读取中断修改的 `volatile long` 变量时，为什么要包裹 `noInterrupts()` 和 `interrupts()`？',
        options: [
          '防止串口波特率漂移',
          '防止多字节读取中途被中断打断造成数据撕裂（Torn Read）',
          '提高编码器分辨率',
          '清空电机 PWM 寄存器',
        ],
        correctIndex: 1,
        explanation: '8 位 MCU 一次只能处理 1 字节，读取 4 字节 `long` 若未加临界区保护，高字节和低字节可能来自中断前后的不同时刻。',
      },
    ],
  },
];
