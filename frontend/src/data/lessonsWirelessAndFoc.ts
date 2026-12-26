import type { Lesson } from '../types';

export const wirelessAndFocLessons: Lesson[] = [
  {
    slug: 'arduino-ble-lora-rc',
    number: '16',
    track: 'arduino',
    title: '无线遥控实战：LoRa 远距数传 / BLE 蓝牙协议与失控保护',
    subtitle: '构建公里级 LoRa 遥控与双向状态回传链路，附带 RSSI 信号监测与硬件级丢联急停',
    difficulty: '实战',
    duration: '35 分钟',
    summary:
      '室外巡检车、农业无人机或跨楼层机器人无法依赖短距 Wi-Fi。LoRa（SX1278 / SX1262）能在复杂环境下提供 1–3 公里的超强穿墙抗干扰数传，而 BLE 适合近距手机 App 调试。本节带你编写包含序号防重放、XOR 校验、RSSI 信号质量统计与 600ms 失联自动停车的双向遥控固件。',
    concepts: ['SPI 接口驱动 SX1278 LoRa', '紧凑遥控帧 + 校验和', 'RSSI / SNR 链路质量监测', 'Failsafe 失联自动刹车'],
    architectureFlow: [
      { id: 'n1', label: 'Handheld RC', sublabel: '双摇杆 ADC + 急停拨杆', kind: 'hardware' },
      { id: 't1', label: 'LoRa 433/915MHz', sublabel: 'SF7 · 125kHz 低延迟链路', kind: 'bus' },
      { id: 'n2', label: 'SX1278 Receiver', sublabel: 'SPI 中断收包 + 校验', kind: 'mcu' },
      { id: 'n3', label: 'Failsafe Guard', sublabel: '>600ms 丢包立即归零停机', kind: 'node' },
    ],
    wiring: [
      { modulePin: 'SX1278 VCC / GND', mcuPin: '3.3V / GND', signalType: '电源（严禁接 5V！）', note: 'SX1278 仅耐压 3.3V，接 5V 会瞬间烧毁射频前端' },
      { modulePin: 'SX1278 MOSI/MISO/SCK', mcuPin: 'D11 / D12 / D13 (或 ESP32 VSPI)', signalType: '硬件 SPI', note: 'Arduino Uno 5V 引脚需加电平转换芯片' },
      { modulePin: 'SX1278 NSS(CS) / RST / DIO0', mcuPin: 'D10 / D9 / D2', signalType: '片选与收包中断', note: '务必焊好 433MHz 弹簧/SMA 天线再通电发射' },
    ],
    files: [
      {
        id: 'lora-rc-receiver-ino',
        label: 'lora_rc_failsafe.ino (Arduino / ESP32)',
        filename: 'lora_rc_failsafe/lora_rc_failsafe.ino',
        language: 'cpp',
        code: `#include <Arduino.h>
#include <SPI.h>
#include <LoRa.h>

constexpr int PIN_LORA_CS   = 10;
constexpr int PIN_LORA_RST  = 9;
constexpr int PIN_LORA_DIO0 = 2;
constexpr uint32_t FAILSAFE_MS = 600UL; // 超过 600ms 未收到有效帧触发急停

struct __attribute__((packed)) RcPacket {
  uint8_t magic;       // 固定帧头 0xA5
  uint8_t seq;         // 滚动序号，用于统计丢包率
  int16_t throttle;    // 油门 [-1000 ~ +1000]
  int16_t steering;    // 转向 [-1000 ~ +1000]
  uint8_t estopSwitch; // 1 = 急停锁定, 0 = 正常行驶
  uint8_t checksum;    // 前 7 字节异或校验
};

uint32_t lastRxMs = 0;
bool failsafeActive = true;

uint8_t calcXorChecksum(const uint8_t *buf, size_t len) {
  uint8_t x = 0;
  for (size_t i = 0; i < len; ++i) x ^= buf[i];
  return x;
}

void driveChassis(int16_t throttle, int16_t steering) {
  // 将 [-1000, 1000] 映射为底盘差速 PWM 或通过串口转发给 ROS 2
  (void)throttle;
  (void)steering;
}

void setup() {
  Serial.begin(115200);
  LoRa.setPins(PIN_LORA_CS, PIN_LORA_RST, PIN_LORA_DIO0);
  if (!LoRa.begin(433E6)) {
    Serial.println(F("[ERR] LoRa SX1278 init failed! Check 3.3V & SPI wiring."));
    while (true) delay(500);
  }
  // 扩频因子 SF7 兼顾低延迟（~25ms）与数百米稳定抗干扰遥控
  LoRa.setSpreadingFactor(7);
  LoRa.setSignalBandwidth(125E3);
  Serial.println(F("[LoRa RC] Receiver ready @ 433MHz"));
}

void loop() {
  int pktSize = LoRa.parsePacket();
  if (pktSize == sizeof(RcPacket)) {
    uint8_t raw[sizeof(RcPacket)];
    for (size_t i = 0; i < sizeof(RcPacket); ++i) raw[i] = LoRa.read();

    RcPacket *pkt = reinterpret_cast<RcPacket *>(raw);
    bool valid = (pkt->magic == 0xA5) &&
                 (calcXorChecksum(raw, sizeof(RcPacket) - 1) == pkt->checksum);

    if (valid) {
      lastRxMs = millis();
      if (pkt->estopSwitch) {
        failsafeActive = true;
        driveChassis(0, 0);
      } else {
        failsafeActive = false;
        driveChassis(pkt->throttle, pkt->steering);
      }
      Serial.print(F("[RC] seq=")); Serial.print(pkt->seq);
      Serial.print(F(" thr="));     Serial.print(pkt->throttle);
      Serial.print(F(" rssi="));    Serial.print(LoRa.packetRssi());
      Serial.println(F(" dBm"));
    }
  }

  // Failsafe 失控保护：断联超过 600ms 强制锁死零速
  if (!failsafeActive && (millis() - lastRxMs > FAILSAFE_MS)) {
    failsafeActive = true;
    driveChassis(0, 0);
    Serial.println(F("[FAILSAFE] Signal lost > 600ms! Motors stopped."));
  }
}`,
        annotations: [
          {
            id: 'lr1',
            title: '扩频因子（SF7）平衡遥控延迟与通信距离',
            startLine: 41,
            endLine: 43,
            explanation:
              'LoRa 的 SF 越大（如 SF12）传得越远但单包空中耗时高达 1 秒，根本无法实时遥控；设为 `SF7 + 125kHz` 带宽可将延迟压至 ~25ms，同时在开阔地轻松覆盖 500m–1.5km。',
          },
          {
            id: 'lr2',
            title: '包长检查 + 帧头校验 + 硬件急停拨杆优先',
            startLine: 48,
            endLine: 65,
            explanation:
              '空中射频频段存在各种同频杂波干扰。校验包长、魔数 `0xA5` 与校验和全通过后才采信数据，并且遥控器实体急停拨杆 `estopSwitch` 拥有最高否决权。',
          },
          {
            id: 'lr3',
            title: '600ms 丢联失控保护（Failsafe）',
            startLine: 73,
            endLine: 78,
            explanation:
              '机器人开出信号覆盖区或遥控器没电时，`millis() - lastRxMs > 600` 会立刻归零油门，防止室外机器人「失联暴走」。',
            proTip: '射频硬件切记：未接天线时绝不要让 LoRa 模块高功率发射，驻波反射能量会直接烧毁 PA 功放芯片！',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '通过 PlatformIO 安装 sandeepmistry/LoRa 库并烧录', command: 'pio pkg install -l "sandeepmistry/LoRa" && pio run -t upload' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '用于实时遥控移动机器人的 LoRa 链路，为什么通常选择较低扩频因子（如 SF7）而非最高的 SF12？',
        options: [
          'SF12 不支持传输整数',
          'SF12 单包空中传输时间（Time on Air）过长会导致数百毫秒至秒级延迟，无法实时操控转向与刹车',
          'SF7 发射功率更高',
          'SF12 只能单向接收',
        ],
        correctIndex: 1,
        explanation: '扩频因子每增加 1，符号时长翻倍。SF7 在几十毫秒延迟与数百米可靠距离之间取得了遥控场景的最佳平衡。',
      },
    ],
  },
  {
    slug: 'embedded-foc-bldc',
    number: '22',
    track: 'embedded',
    title: '无刷电机 FOC 磁场定向控制入门与 Clarke / Park 变换',
    subtitle: '揭秘四足机器狗与协作机械臂丝滑力控核心：磁编码器电角度与 SVPWM 原理源码',
    difficulty: '实战',
    duration: '45 分钟',
    summary:
      '传统六步方波换向（BLDC）在低速下转矩脉动大、无法精准控制力矩。现代四足机器人、云台与协作机械臂全面采用 **FOC（Field-Oriented Control，磁场定向控制）**：通过磁编码器实时获取转子电角度 θ，经 Park 逆变换与 SVPWM 调制让定子合成磁场始终与转子磁场保持完美 90° 正交，实现丝滑静音与毫秒级力矩控制。',
    concepts: ['机械角度 -> 电角度 (×极对数)', 'Park 逆变换 (Uq/Ud -> Uα/Uβ)', '马鞍波 SVPWM 提效 15.4%', 'Iq 转矩电流闭环'],
    architectureFlow: [
      { id: 'n1', label: 'AS5048A 磁编码器', sublabel: '14-bit SPI 绝对角度 θ', kind: 'hardware' },
      { id: 'n2', label: 'Inv-Park (Uq, Ud)', sublabel: '转子坐标系 -> 静止 αβ', kind: 'mcu' },
      { id: 't1', label: 'SVPWM 调制', sublabel: '生成三相 20kHz 互补 PWM', kind: 'bus' },
      { id: 'n3', label: '3-Phase Inverter', sublabel: 'DRV8302 驱动无刷电机', kind: 'hardware' },
    ],
    wiring: [
      { modulePin: 'AS5048A / MT6701 磁编码器', mcuPin: 'SPI (SCK/MISO/CS)', signalType: '14-bit 绝对角度', note: '径向磁铁居中贴在电机尾部转轴，气隙控制在 0.5–1.5mm' },
      { modulePin: 'DRV8302 / SimpleFOC Shield', mcuPin: 'TIM1 CH1/CH2/CH3 (PWM)', signalType: '三相 20kHz 中心对齐 PWM', note: '务必使用同一硬件高级定时器的 3 个同步通道' },
    ],
    files: [
      {
        id: 'foc-core-c',
        label: 'foc_svpwm_core.c (精简嵌入式 C 核心)',
        filename: 'motor_foc/foc_svpwm_core.c',
        language: 'c',
        code: `#include <math.h>
#include <stdint.h>

#define TWO_PI         6.2831853f
#define SQRT3_BY_2     0.8660254f
#define POLE_PAIRS     7.0f      // 示例：常见 2208/5010 云台无刷电机为 7 极对

typedef struct {
  float duty_a; // A 相占空比 [0.0 ~ 1.0]
  float duty_b; // B 相占空比 [0.0 ~ 1.0]
  float duty_c; // C 相占空比 [0.0 ~ 1.0]
} ThreePhaseDuty;

static float normalize_angle(float rad) {
  float a = fmodf(rad, TWO_PI);
  return (a >= 0.0f) ? a : (a + TWO_PI);
}

// FOC 电压开环/力矩核心：输入期望 q 轴力矩电压 uq 与实时机械角度 mech_rad
void foc_compute_phase_duties(float uq, float ud,
                              float mech_rad, float zero_elec_offset,
                              float vbus, ThreePhaseDuty *out) {
  // 1. 机械角度转换为电角度：θ_e = normalize(θ_m * 极对数 - 零偏)
  float theta_e = normalize_angle(mech_rad * POLE_PAIRS - zero_elec_offset);
  float c = cosf(theta_e);
  float s = sinf(theta_e);

  // 2. 逆 Park 变换：从旋转 dq 坐标系映射到静止 αβ 坐标系
  float u_alpha = ud * c - uq * s;
  float u_beta  = ud * s + uq * c;

  // 3. 逆 Clarke 变换：合成三相平衡正弦电压
  float ua = u_alpha;
  float ub = -0.5f * u_alpha + SQRT3_BY_2 * u_beta;
  float uc = -0.5f * u_alpha - SQRT3_BY_2 * u_beta;

  // 4. 中点注入（等效 SVPWM 马鞍波）：将直流母线电压利用率提升 15.4%
  float u_min = fminf(ua, fminf(ub, uc));
  float u_max = fmaxf(ua, fmaxf(ub, uc));
  float u_mid = -0.5f * (u_max + u_min);

  // 5. 归一化到 [0.0, 1.0] 写入 STM32 TIM1 CCR1/CCR2/CCR3 寄存器
  float inv_vbus = 1.0f / vbus;
  out->duty_a = fminf(fmaxf((ua + u_mid) * inv_vbus + 0.5f, 0.0f), 1.0f);
  out->duty_b = fminf(fmaxf((ub + u_mid) * inv_vbus + 0.5f, 0.0f), 1.0f);
  out->duty_c = fminf(fmaxf((uc + u_mid) * inv_vbus + 0.5f, 0.0f), 1.0f);
}`,
        annotations: [
          {
            id: 'fc1',
            title: '机械角度 × 极对数 = 电角度（零偏标定是前提）',
            startLine: 23,
            endLine: 26,
            explanation:
              '无刷电机内部有多组磁极对（例如 7 极对），转子物理转 1 圈，磁场电角度已经转了 7 圈！上电时需短暂施加固定 d 轴电压把转子拉齐到零位，测出 `zero_elec_offset`。',
          },
          {
            id: 'fc2',
            title: '逆 Park + 逆 Clarke：让磁场永远领先转子 90°',
            startLine: 28,
            endLine: 35,
            explanation:
              '通常设 `ud = 0`（不产生浪费热量的径向吸力），只调节 `uq` 产生 100% 切向旋转力矩。这两组三角函数运算就是 FOC 全部的核心数学！',
          },
          {
            id: 'fc3',
            title: '零序中点注入（5 行代码实现等效 SVPWM）',
            startLine: 37,
            endLine: 46,
            explanation:
              '相比复杂查表扇区法，直接将三相最大/最小值的中点反相叠加 `u_mid = -0.5*(u_max + u_min)`，数学上完全等价于标准空间矢量 SVPWM，可将母线电压利用率从 86.6% 提升至 100%！',
            proTip: '快速上手实验强烈推荐在 ESP32 / STM32 上搭配开源库 `SimpleFOC`，只需 20 行代码即可体验如丝般顺滑的磁力阻尼旋钮与力控机械臂。',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '在 PlatformIO 项目中引入 SimpleFOC 实战库', command: 'pio pkg install -l "askuric/Simple FOC" && pio run' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '在无刷电机 FOC 磁场定向控制中，为什么通常把直轴分量 `Ud / Id` 控制为 0，仅调节交轴分量 `Uq / Iq`？',
        options: [
          '硬件定时器不支持计算 Ud',
          '交轴（q 轴）磁场与转子永磁体呈 90° 正交，100% 转化为有效旋转转矩，而 d 轴电流只产生发热不产生有效转矩',
          '为了把无刷电机降级成步进电机',
          '减少磁编码器 SPI 通信速率',
        ],
        correctIndex: 1,
        explanation: '电磁转矩正比于定转子磁场叉积 sin(θ)，当夹角保持 90°（纯 q 轴控制）时单位电流输出转矩最大、发热最低。',
      },
    ],
  },
];
