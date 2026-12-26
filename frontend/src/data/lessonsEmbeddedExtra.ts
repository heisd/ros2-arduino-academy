import type { Lesson } from '../types';

export const embeddedExtraLessons: Lesson[] = [
  {
    slug: 'embedded-can-bus-motor',
    number: '17',
    track: 'embedded',
    title: 'STM32 / 工业机器人 CAN 总线与无刷电机帧解析',
    subtitle: '掌握差分抗干扰通信、120Ω 终端电阻规范及 DJI M3508 / 关节电机 CAN 协议编解码',
    difficulty: '实战',
    duration: '40 分钟',
    summary:
      '当机器人底盘升级到 24V/48V 大功率无刷轮毂电机或六轴机械臂时，普通 UART/I2C 在强电磁干扰下极易乱码。CAN 总线凭借差分双绞线（CAN_H / CAN_L）、硬件 CRC 校验与非破坏性 ID 仲裁，成为工业机器人与自动驾驶车辆的绝对标准。',
    concepts: ['CAN_H / CAN_L 差分信号', '两端 120Ω 终端电阻', '标准帧 11-bit ID 仲裁', '大端序力矩下发与编码器回传解析'],
    architectureFlow: [
      { id: 'n1', label: 'STM32 CAN1', sublabel: '1Mbps 500Hz 控制帧', kind: 'mcu' },
      { id: 't1', label: 'TJA1050 收发器', sublabel: 'TTL <-> 差分电平', kind: 'hardware' },
      { id: 't2', label: 'CAN Bus (120Ω×2)', sublabel: '双绞线多节点菊花链', kind: 'bus' },
      { id: 'n2', label: 'Motor ESC #1~#4', sublabel: 'ID 0x201~0x204 反馈', kind: 'node' },
    ],
    wiring: [
      { modulePin: 'CAN_H (黄/白双绞)', mcuPin: '收发器 CANH -> 电机 CANH', signalType: '差分正极', note: '总线最远两端各并联一颗 120Ω 电阻（总阻值测得 60Ω）' },
      { modulePin: 'CAN_L (绿/蓝双绞)', mcuPin: '收发器 CANL -> 电机 CANL', signalType: '差分负极', note: '采用手拉手菊花链拓扑，严禁星型长分支' },
      { modulePin: 'STM32 PA11 / PA12', mcuPin: 'TJA1050 RXD / TXD', signalType: '3.3V/5V 逻辑', note: '注意确认收发器型号支持 3.3V 电平（如 SN65HVD230）' },
    ],
    files: [
      {
        id: 'can-motor-c',
        label: 'can_motor_protocol.c (STM32 / 通用 C)',
        filename: 'drivers/can_motor_protocol.c',
        language: 'c',
        code: `#include <stdint.h>

// 工业/RoboMaster 常见标准 CAN 帧协议（1Mbps，8 字节有效载荷）
// 下发帧 ID 0x200：一次同时控制 1~4 号电机电流 [-16384 ~ +16384]
// 反馈帧 ID 0x201~0x204：每 1ms 回传转子角度、转速、实测电流与温度

#define CAN_CMD_ID_1_4    0x200U
#define CAN_FEEDBACK_BASE 0x201U
#define MAX_CURRENT_RAW   10000

typedef struct {
  uint16_t rotor_angle;   // 机械角度 [0 ~ 8191] 对应 0° ~ 360°
  int16_t  speed_rpm;     // 转子转速 (RPM)
  int16_t  torque_curr;   // 实测转矩电流
  uint8_t  temp_celsius;  // 电机绕组温度 (°C)
} MotorFeedback;

static int16_t clamp_i16(int16_t val, int16_t limit) {
  if (val > limit) return limit;
  if (val < -limit) return -limit;
  return val;
}

// 1. 打包 4 路电机控制电流帧（大端序 Big-Endian：高字节在前）
void can_pack_motor_currents(uint8_t tx_data[8],
                             int16_t iq1, int16_t iq2,
                             int16_t iq3, int16_t iq4) {
  int16_t cmds[4] = {
    clamp_i16(iq1, MAX_CURRENT_RAW),
    clamp_i16(iq2, MAX_CURRENT_RAW),
    clamp_i16(iq3, MAX_CURRENT_RAW),
    clamp_i16(iq4, MAX_CURRENT_RAW),
  };

  for (int i = 0; i < 4; ++i) {
    tx_data[i * 2]     = (uint8_t)((uint16_t)cmds[i] >> 8);
    tx_data[i * 2 + 1] = (uint8_t)((uint16_t)cmds[i] & 0xFFU);
  }
}

// 2. 在 CAN RX FIFO0 中断中解包单路电机反馈帧（零浮点运算）
void can_unpack_motor_feedback(const uint8_t rx_data[8], MotorFeedback *fb) {
  fb->rotor_angle  = (uint16_t)(((uint16_t)rx_data[0] << 8) | rx_data[1]);
  fb->speed_rpm    = (int16_t) (((uint16_t)rx_data[2] << 8) | rx_data[3]);
  fb->torque_curr  = (int16_t) (((uint16_t)rx_data[4] << 8) | rx_data[5]);
  fb->temp_celsius = rx_data[6];
}`,
        annotations: [
          {
            id: 'cn1',
            title: '单帧 8 字节并发驱动 4 路关节电机',
            startLine: 24,
            endLine: 39,
            explanation:
              'CAN 2.0B 单帧最多携带 8 字节。将 4 个 16 位有符号电流指令按大端序（高字节 `>> 8` 在前）紧密拼接进同一帧 `0x200`，大幅节省总线带宽并保证四轮同步响应。',
          },
          {
            id: 'cn2',
            title: '先转 uint16_t 再移位（规避 C 未定义行为）',
            startLine: 36,
            endLine: 38,
            explanation:
              '嵌入式 C 细节：对负数 `int16_t` 直接做右移属于实现定义行为！先强转 `(uint16_t)` 再移位和掩码，跨 GCC/Clang/ARMCC 编译器 100% 一致。',
          },
          {
            id: 'cn3',
            title: '在 RX 中断中零浮点解包电调反馈',
            startLine: 41,
            endLine: 47,
            explanation:
              '电调以 1kHz 频率回传转子机械角度（13-bit 编码器 `0~8191`）、转速和绕组温度。解包只用纯位运算，耗时不到 1 微秒，且当 `temp_celsius > 75` 时可立即触发热保护降流。',
            proTip: '排查 CAN 通信不通的第一铁律：断电后用万用表量 `CAN_H` 与 `CAN_L` 之间的电阻，正常值必须是 60Ω（两颗 120Ω 并联）！',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '在 Linux / 树莓派上使用 SocketCAN 监听实时 CAN 报文', command: 'sudo ip link set can0 up type can bitrate 1000000 && candump can0' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '一条首尾规范端接了两个 120Ω 终端电阻的 CAN 总线，在系统断电时用万用表测量 CAN_H 与 CAN_L 之间的阻值约为多少？',
        options: ['240Ω', '120Ω', '60Ω', '0Ω（短路）'],
        correctIndex: 2,
        explanation: '总线两端的两颗 120Ω 电阻处于并联状态，等效阻值 R = (120 × 120) / (120 + 120) = 60Ω。',
      },
    ],
  },
  {
    slug: 'embedded-dma-adc-power',
    number: '18',
    track: 'embedded',
    title: 'DMA 零拷贝传输与 ADC 多通道电池电源监控',
    subtitle: '释放 CPU 算力！用循环 DMA 持续采样锂电池电压、电机电流与欠压自动保护',
    difficulty: '进阶',
    duration: '30 分钟',
    summary:
      '锂电池过放（如 3S 锂电单节低于 3.5V / 总压低于 10.5V）会导致电芯永久鼓包报废。如果在主循环里频繁阻塞等待 `analogRead()`，会严重拖慢控制周期。借助 DMA（直接存储器访问）循环模式，外设可绕过 CPU 自动将多通道 ADC 采样源源不断搬运到内存数组中。',
    concepts: ['DMA Circular 循环模式', '电阻分压比与参考电压标定', '多通道交错数组解算', '欠压迟滞防抖动关断'],
    architectureFlow: [
      { id: 'n1', label: 'ADC 3-Channel Scan', sublabel: '电压 / 电流 / NTC 温度', kind: 'hardware' },
      { id: 't1', label: 'DMA Circular Bus', sublabel: '0% CPU 占用自动搬运', kind: 'bus' },
      { id: 'n2', label: 'SRAM Buffer[3×16]', sublabel: '16 点滑动均值消噪', kind: 'mcu' },
      { id: 'n3', label: 'Power Guard', sublabel: '欠压迟滞保护 + 上报 ROS 2', kind: 'node' },
    ],
    wiring: [
      { modulePin: '电池正极 (12.6V) 分压网络', mcuPin: 'ADC_CH0 (PA0)', signalType: '模拟输入 0~3.3V', note: '使用 30kΩ + 7.5kΩ 精密电阻实现 5:1 分压，并加 0.1μF 滤波电容' },
      { modulePin: 'ACS712 / INA240 电流输出', mcuPin: 'ADC_CH1 (PA1)', signalType: '模拟输入 0~3.3V', note: '串联在总母线监测电机堵转过流' },
    ],
    files: [
      {
        id: 'dma-adc-power-c',
        label: 'power_monitor_dma.c (STM32 DMA 风格 C)',
        filename: 'firmware/power_monitor_dma.c',
        language: 'c',
        code: `#include <stdint.h>
#include <stdbool.h>

#define ADC_CHANNELS       2U    // CH0: 电池分压电压, CH1: 总线电流
#define SAMPLES_PER_CH     16U   // 每通道 16 点均值滤波（右移 4 位免除法）
#define ADC_MAX_COUNT      4095.0f
#define ADC_VREF_V         3.30f
#define VOLTAGE_DIV_RATIO  5.0f  // (R1=30k + R2=7.5k) / R2 = 5.0

// 由硬件 DMA 循环模式自动刷新，声明 volatile 防止编译器缓存旧值
static volatile uint16_t g_adc_dma_buf[SAMPLES_PER_CH][ADC_CHANNELS];

typedef struct {
  float battery_v;
  float current_a;
  bool  low_battery_alarm;
} PowerTelemetry;

void power_monitor_update(PowerTelemetry *out) {
  uint32_t sum_v = 0U;
  uint32_t sum_i = 0U;

  // CPU 无需等待 ADC 转换，直接对 DMA 搬运好的 16 帧做快速整型累加
  for (uint32_t i = 0; i < SAMPLES_PER_CH; ++i) {
    sum_v += g_adc_dma_buf[i][0];
    sum_i += g_adc_dma_buf[i][1];
  }

  float avg_v_raw = (float)(sum_v >> 4); // 除以 16
  float avg_i_raw = (float)(sum_i >> 4);

  out->battery_v = (avg_v_raw / ADC_MAX_COUNT) * ADC_VREF_V * VOLTAGE_DIV_RATIO;
  // 示例：电流传感器 1.65V 对应 0A，灵敏度 0.066V/A
  float v_curr = (avg_i_raw / ADC_MAX_COUNT) * ADC_VREF_V;
  out->current_a = (v_curr - 1.65f) / 0.066f;

  // 施密特迟滞防抖：低于 10.6V 触发欠压告警，充电恢复至 11.2V 以上才解除
  if (!out->low_battery_alarm && out->battery_v < 10.6f) {
    out->low_battery_alarm = true;
  } else if (out->low_battery_alarm && out->battery_v > 11.2f) {
    out->low_battery_alarm = false;
  }
}`,
        annotations: [
          {
            id: 'dm1',
            title: '16 点 DMA 循环缓冲 + 位移均值',
            startLine: 5,
            endLine: 11,
            explanation:
              '硬件 ADC 扫描完 CH0 与 CH1 后由 DMA 自动按行写入 `g_adc_dma_buf`，写满 16 行自动回绕到第 0 行。采样数选 2 的幂（16）可直接用 `>> 4` 完成均值。',
          },
          {
            id: 'dm2',
            title: '分压网络换算真实母线电压',
            startLine: 32,
            endLine: 36,
            explanation:
              '单片机 ADC 引脚最高耐压通常为 3.3V，直接接 12.6V 电池会瞬间击穿 IO！必须经 5:1 分压网络降到 2.52V 再乘回 `VOLTAGE_DIV_RATIO`。',
          },
          {
            id: 'dm3',
            title: '迟滞比较器（Hysteresis）防止告警疯狂闪烁',
            startLine: 38,
            endLine: 43,
            explanation:
              '电机一加速压降跌破 10.6V 触发保护断电，断电后电池空载回弹到 10.8V 又立刻上电重启——如果不加迟滞区间（10.6V 触发 / 11.2V 恢复），机器人会陷入死循环抽搐！',
            proTip: '在 Cortex-M7（如 STM32H7）带 D-Cache 的芯片上，DMA 缓冲区必须放置在非缓存段或调用 `SCB_InvalidateDCache_by_Addr()`，否则 CPU 会读到陈旧缓存。',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '使用 OpenOCD / ST-Link 烧录并实时观测电源遥测变量', command: 'openocd -f interface/stlink.cfg -f target/stm32f4x.cfg -c "program build/firmware.elf verify reset exit"' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '在电池欠压保护逻辑中，为什么需要设置「低于 10.6V 触发、高于 11.2V 才解除」的迟滞窗口（Hysteresis）？',
        options: [
          '为了降低 ADC 采样位数',
          '防止负载断开后电池电压瞬间回弹导致系统在临界点反复开关震荡',
          '为了节省 Flash 空间',
          'DMA 只能工作在 11.2V 以上',
        ],
        correctIndex: 1,
        explanation: '电池存在内阻，大电流卸载后端电压会立即回升；加入迟滞回差能彻底避免在单一阈值附近高频抖动。',
      },
    ],
  },
  {
    slug: 'bridge-esp32-microros-wifi',
    number: '20',
    track: 'bridge',
    title: 'ESP32 Wi-Fi + micro-ROS：零串口线原生接入 ROS 2 DDS',
    subtitle: '摆脱 USB 数据线束缚！让 20 元的 ESP32 通过 Wi-Fi UDP 直接发布与订阅标准 ROS 2 话题',
    difficulty: '实战',
    duration: '45 分钟',
    summary:
      '分布式传感器节点、多机协同小车或无线手持遥控器往往不便拖拽 USB 线。借助 micro-ROS 的 XRCE-DDS 轻量协议，ESP32 可以通过 Wi-Fi UDP 直接与局域网内的 ROS 2 Agent 握手，像普通 Linux 节点一样原生订阅 `/cmd_vel` 并发布 `/battery_state`！',
    concepts: ['micro-ROS XRCE-DDS 架构', 'Wi-Fi UDP 无线传输', 'rclc Executor 轻量执行器', '静态内存分配零堆碎片'],
    architectureFlow: [
      { id: 'n1', label: 'ESP32 (micro-ROS)', sublabel: 'rclc 轻量 C 客户端', kind: 'mcu' },
      { id: 't1', label: 'Wi-Fi UDP :8888', sublabel: 'XRCE-DDS 二进制帧', kind: 'bus' },
      { id: 'n2', label: 'micro-ROS Agent', sublabel: '桥接至 ROS 2 DDS 域', kind: 'node' },
      { id: 'n3', label: 'ROS 2 /cmd_vel', sublabel: 'Nav2 / RViz2 无缝互联', kind: 'topic' },
    ],
    wiring: [
      { modulePin: 'ESP32-WROOM / S3', mcuPin: '5V USB 或锂电稳压供电', signalType: '2.4GHz Wi-Fi', note: 'ESP32 与运行 micro-ROS Agent 的主机需处于同一局域网网段' },
    ],
    files: [
      {
        id: 'esp32-microros-ino',
        label: 'esp32_wifi_microros.ino (Arduino / PlatformIO)',
        filename: 'esp32_microros/src/main.cpp',
        language: 'cpp',
        code: `#include <Arduino.h>
#include <micro_ros_platformio.h>
#include <rcl/rcl.h>
#include <rclc/rclc.h>
#include <rclc/executor.h>
#include <geometry_msgs/msg/twist.h>
#include <std_msgs/msg/float32.h>

char WIFI_SSID[] = "RoboLab_5G_2.4G";
char WIFI_PASS[] = "your_wifi_password";
IPAddress AGENT_IP(192, 168, 1, 100); // 运行 micro-ROS Agent 的上位机 IP
constexpr size_t AGENT_PORT = 8888;

rcl_publisher_t batt_pub;
rcl_subscription_t cmd_sub;
std_msgs__msg__Float32 batt_msg;
geometry_msgs__msg__Twist cmd_msg;

rclc_executor_t executor;
rclc_support_t support;
rcl_allocator_t allocator;
rcl_node_t node;
rcl_timer_t timer;

void cmd_vel_callback(const void *msgin) {
  const auto *msg = static_cast<const geometry_msgs__msg__Twist *>(msgin);
  // 直接收到标准 ROS 2 /cmd_vel 消息，驱动本地电机 PID
  Serial.printf("[micro-ROS] vx=%.2f, wz=%.2f\\n", msg->linear.x, msg->angular.z);
}

void timer_callback(rcl_timer_t *t, int64_t last_call_time) {
  (void)last_call_time;
  if (t == NULL) return;
  batt_msg.data = 12.35f; // 填入 ADC 实测电池电压
  rcl_publish(&batt_pub, &batt_msg, NULL);
}

void setup() {
  Serial.begin(115200);
  // 1. 建立 Wi-Fi UDP 传输通道连接 micro-ROS Agent
  set_microros_wifi_transports(WIFI_SSID, WIFI_PASS, AGENT_IP, AGENT_PORT);
  delay(1500);

  allocator = rcl_get_default_allocator();
  rclc_support_init(&support, 0, NULL, &allocator);
  rclc_node_init_default(&node, "esp32_wireless_base", "", &support);

  // 2. 创建原生 ROS 2 发布者 (/esp32/battery_v) 与订阅者 (/cmd_vel)
  rclc_publisher_init_default(
    &batt_pub, &node,
    ROSIDL_GET_MSG_TYPE_SUPPORT(std_msgs, msg, Float32),
    "/esp32/battery_v"
  );
  rclc_subscription_init_default(
    &cmd_sub, &node,
    ROSIDL_GET_MSG_TYPE_SUPPORT(geometry_msgs, msg, Twist),
    "/cmd_vel"
  );

  // 3. 创建 1Hz 定时上报与执行器（句柄数 = 1 定时器 + 1 订阅者 = 2）
  rclc_timer_init_default(&timer, &support, RCL_MS_TO_NS(1000), timer_callback);
  rclc_executor_init(&executor, &support.context, 2, &allocator);
  rclc_executor_add_timer(&executor, &timer);
  rclc_executor_add_subscription(&executor, &cmd_sub, &cmd_msg, &cmd_vel_callback, ON_NEW_DATA);
}

void loop() {
  // 非阻塞调度微 ROS 回调事件（每次最多等待 20ms）
  rclc_executor_spin_some(&executor, RCL_MS_TO_NS(20));
}`,
        annotations: [
          {
            id: 'mr1',
            title: '一行切换 Wi-Fi UDP 无线接入',
            startLine: 39,
            endLine: 43,
            explanation:
              '借助 `micro_ros_platformio`，调用 `set_microros_wifi_transports` 即可把通信层从串口无缝替换为 Wi-Fi UDP，无需手写任何 Socket 粘包代码。',
          },
          {
            id: 'mr2',
            title: '纯 C 语言 rclc 静态消息对象',
            startLine: 14,
            endLine: 23,
            explanation:
              '受限于 MCU 的几十 KB SRAM，micro-ROS 使用 `rclc` 并在全局区预先分配好 `batt_msg` 和 `cmd_msg`，运行期不频繁 `new/malloc`，极大提升连续运行稳定性。',
          },
          {
            id: 'mr3',
            title: '核对 Executor 句柄数量（极易踩坑！）',
            startLine: 61,
            endLine: 65,
            explanation:
              '`rclc_executor_init(..., 2, ...)` 中的 `2` 必须大于等于已添加的「定时器 + 订阅者 + 服务」总数！如果只填了 1 却注册了 2 个回调，第二个回调会被静默忽略。',
            proTip: '生产部署建议在 `loop()` 里定期调用 `rmw_uros_ping_agent(100, 1)`：如果 Wi-Fi 断线重连，自动重建 micro-ROS 实体并刹车停机。',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '在上位机启动 UDP 8888 端口 micro-ROS Agent', command: 'docker run -it --rm --net=host microros/micro-ros-agent:humble udp4 --port 8888 -v6' },
      { label: '验证 ESP32 节点已无线出现在 ROS 2 网络中', command: 'ros2 node list && ros2 topic echo /esp32/battery_v' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '在 micro-ROS 中调用 `rclc_executor_init(&executor, &support.context, num_handles, &allocator)` 时，`num_handles` 参数填小了会发生什么？',
        options: [
          '自动动态扩容',
          '超出的订阅者或定时器无法被注册进执行器，导致回调永远不触发',
          'Wi-Fi 会自动切换到蓝牙',
          '编译阶段直接报错',
        ],
        correctIndex: 1,
        explanation: 'micro-ROS 执行器按 `num_handles` 静态分配槽位，槽位不足时后续 `add_subscription` / `add_timer` 会静默失败。',
      },
    ],
  },
];
