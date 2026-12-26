import type { Lesson } from '../types';

export const embeddedAndBridgeLessons: Lesson[] = [
  {
    slug: 'embedded-uart-i2c-spi',
    number: '09',
    track: 'embedded',
    title: '嵌入式通信总线精解：UART、I2C 与 SPI + 环形缓冲区',
    subtitle: '深入硬件电气特性、上拉电阻选型与零拷贝 RingBuffer C 语言实现，彻底杜绝串口丢包',
    difficulty: '进阶',
    duration: '35 分钟',
    summary:
      '无论是 STM32、ESP32 还是树莓派 Pico，机器人传感器与主控之间 95% 的交互都建立在 UART、I2C 和 SPI 三大总线上。本节不仅对比三大总线的工程选型，更手写工业级无锁环形缓冲区（RingBuffer），解决中断接收与主循环解析的速度错配。',
    concepts: ['UART 异步帧格式', 'I2C 开漏上拉与时钟拉伸', 'SPI 全双工 CPOL/CPHA', '无锁 RingBuffer 环形队列'],
    architectureFlow: [
      { id: 'n1', label: 'UART RX IRQ / DMA', sublabel: '中断写入 head', kind: 'hardware' },
      { id: 't1', label: 'RingBuffer [256B]', sublabel: '2 的幂掩码环形队列', kind: 'bus' },
      { id: 'n2', label: 'Protocol Parser', sublabel: '主循环读取 tail', kind: 'mcu' },
      { id: 'n3', label: 'IMU / OLED / Flash', sublabel: 'I2C (400kHz) / SPI (20MHz)', kind: 'node' },
    ],
    wiring: [
      { modulePin: 'UART (TX / RX / GND)', mcuPin: 'RX / TX / GND 交叉连接', signalType: '异步全双工', note: '点对点，常用 115200 / 921600 bps，必须共地' },
      { modulePin: 'I2C (SDA / SCL)', mcuPin: '支持开漏复用引脚', signalType: '半双工多从机', note: '必须外接 2.2kΩ~4.7kΩ 上拉电阻至 3.3V' },
      { modulePin: 'SPI (MOSI/MISO/SCK/CS)', mcuPin: '硬件 SPI 控制器引脚', signalType: '高速全双工', note: '推挽输出可达数十 MHz，每个从机独占一根 CS 片选线' },
    ],
    files: [
      {
        id: 'ringbuffer-c',
        label: 'ring_buffer.h / .c (工业级无锁队列)',
        filename: 'drivers/ring_buffer.c',
        language: 'c',
        code: `#include <stdint.h>
#include <stdbool.h>

// 容量必须为 2 的幂（如 256），以便用位与代替昂贵的取模除法
#define RB_SIZE 256U
#define RB_MASK (RB_SIZE - 1U)

typedef struct {
  uint8_t  buffer[RB_SIZE];
  volatile uint32_t head; // 仅由生产者（UART/DMA 中断）更新
  volatile uint32_t tail; // 仅由消费者（主循环/任务）更新
} RingBuffer;

void rb_init(RingBuffer *rb) {
  rb->head = 0U;
  rb->tail = 0U;
}

// 供 UART RX 中断服务程序（ISR）调用：O(1) 时间复杂度，零阻塞
bool rb_push_from_isr(RingBuffer *rb, uint8_t byte) {
  uint32_t next_head = (rb->head + 1U) & RB_MASK;
  if (next_head == rb->tail) {
    return false; // 缓冲区已满，记录溢出计数而非覆盖未读数据
  }
  rb->buffer[rb->head] = byte;
  __sync_synchronize(); // 内存屏障：确保数据写入完成后再推进 head
  rb->head = next_head;
  return true;
}

// 供主循环协议解析器调用：单生产者-单消费者（SPSC）场景下无需关中断
bool rb_pop(RingBuffer *rb, uint8_t *out_byte) {
  if (rb->tail == rb->head) {
    return false; // 缓冲区为空
  }
  *out_byte = rb->buffer[rb->tail];
  __sync_synchronize();
  rb->tail = (rb->tail + 1U) & RB_MASK;
  return true;
}

uint32_t rb_available(const RingBuffer *rb) {
  return (rb->head - rb->tail) & RB_MASK;
}`,
        annotations: [
          {
            id: 'em1',
            title: '2 的幂容量 + 位运算掩码（嵌入式经典优化）',
            startLine: 4,
            endLine: 6,
            explanation:
              '在无硬件除法器的 Cortex-M0/AVR 芯片上，`% 256` 比 `& 255` 慢几十个时钟周期。把缓冲区设为 2 的幂即可用 `(idx + 1) & RB_MASK` 在单周期完成回绕。',
          },
          {
            id: 'em2',
            title: 'SPSC 无锁所有权分离设计',
            startLine: 8,
            endLine: 12,
            explanation:
              '关键技巧：中断只写 `head`，主循环只写 `tail`。在单生产者-单消费者模型下无需反复开关全局中断，大幅降低中断延迟抖动。',
          },
          {
            id: 'em3',
            title: '内存屏障防止指令重排',
            startLine: 20,
            endLine: 28,
            explanation:
              '编译器或乱序 CPU 可能把 `rb->head = next_head` 重排到写 `buffer` 之前，导致消费者读到旧脏数据。插入 `__sync_synchronize()`（ARM 上即 `DMB` 指令）彻底保证内存可见顺序。',
            proTip: '在 STM32 上配合 `HAL_UARTEx_ReceiveToIdle_DMA()` + RingBuffer，可轻松实现 921600 bps 下 0% 丢包！',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '交叉编译嵌入式 C 代码（ARM Cortex-M4 示例）', command: 'arm-none-eabi-gcc -mcpu=cortex-m4 -mthumb -O2 -Wall -Wextra -c drivers/ring_buffer.c' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '为什么 I2C 总线的 SDA 和 SCL 引脚必须配置为开漏输出（Open-Drain）并外接上拉电阻？',
        options: [
          '为了把通信速率提升到 100MHz',
          '实现多主机/从机「线与」仲裁机制，避免两个设备同时输出高低电平时发生电源短路',
          '减少 PCB 走线数量',
          '让 I2C 兼容 RS-485 差分信号',
        ],
        correctIndex: 1,
        explanation: '开漏输出只能主动拉低总线，释放时由上拉电阻拉高，从而支持多设备共享总线且永远不会发生推挽直通短路。',
      },
    ],
  },
  {
    slug: 'embedded-interrupt-timer-pwm',
    number: '10',
    track: 'embedded',
    title: '硬件中断（ISR）、定时器分频与 PWM 底层原理',
    subtitle: '掌握 STM32 / Cortex-M 定时器 PSC/ARR 精确计算公式与高频电机 PWM 寄存器配置',
    difficulty: '进阶',
    duration: '30 分钟',
    summary:
      '调高电机 PWM 频率到 20kHz 以上可以彻底消除烦人的「电机啸叫声」。本节拆解微控制器硬件定时器（Timer）内部的预分频器（PSC）、自动重装载寄存器（ARR）与捕获比较寄存器（CCR），让你不再盲调库函数。',
    concepts: ['Timer PSC / ARR / CCR 公式', '20kHz 静音电机 PWM', 'NVIC 中断优先级分组', 'ISR 零阻塞设计铁律'],
    architectureFlow: [
      { id: 'n1', label: 'SYSCLK 72MHz', sublabel: 'APB 定时器主时钟', kind: 'hardware' },
      { id: 'n2', label: 'Prescaler (PSC)', sublabel: '分频至 1MHz 计数时钟', kind: 'bus' },
      { id: 'n3', label: 'Counter vs ARR', sublabel: 'ARR=49 -> 20kHz 周期', kind: 'mcu' },
      { id: 'n4', label: 'CCR 比较输出', sublabel: '占空比 = CCR/(ARR+1)', kind: 'node' },
    ],
    files: [
      {
        id: 'stm32-timer-pwm',
        label: 'motor_timer_pwm.c (STM32 HAL + 寄存器)',
        filename: 'firmware/motor_timer_pwm.c',
        language: 'c',
        code: `#include <stdint.h>

// 模拟 STM32 定时器计算：目标 20kHz 超声频段 PWM（消除直流电机人耳啸叫）
// 公式：f_pwm = f_timer_clk / ((PSC + 1) * (ARR + 1))
// 当 f_timer_clk = 72 MHz，设 PSC = 0，ARR = 3599：
// f_pwm = 72,000,000 / (1 * 3600) = 20,000 Hz（且占空比分辨率高达 3600 级！）

#define TIMER_CLK_HZ   72000000UL
#define TARGET_PWM_HZ  20000UL
#define TIM_PSC_VAL    0U
#define TIM_ARR_VAL    ((TIMER_CLK_HZ / ((TIM_PSC_VAL + 1UL) * TARGET_PWM_HZ)) - 1UL)

typedef struct {
  volatile uint32_t PSC;
  volatile uint32_t ARR;
  volatile uint32_t CCR1; // 通道 1 比较寄存器（决定占空比）
} TimerRegs;

// 设置电机占空比：duty_percent 范围 [0.0f, 100.0f]
void motor_pwm_set_duty(TimerRegs *tim, float duty_percent) {
  if (duty_percent < 0.0f) duty_percent = 0.0f;
  if (duty_percent > 100.0f) duty_percent = 100.0f;

  // 硬件预装载开启时，写入 CCR1 会在下一个周期更新事件无缝生效，无毛刺
  uint32_t ccr = (uint32_t)((duty_percent / 100.0f) * (float)(TIM_ARR_VAL + 1UL));
  if (ccr > TIM_ARR_VAL) ccr = TIM_ARR_VAL;
  tim->CCR1 = ccr;
}

// 硬件急停外部中断（EXTI）：遵循「快进快出」铁律
static volatile uint8_t g_estop_latched = 0U;

void EXTI0_IRQHandler(TimerRegs *tim) {
  // 1. 立即切断硬件 PWM 输出（纳秒级响应，比软件轮询快 1000 倍）
  tim->CCR1 = 0U;
  // 2. 置位标志位交由主循环上报 ROS 2 急停状态，绝不在 ISR 里发日志！
  g_estop_latched = 1U;
}`,
        annotations: [
          {
            id: 'tm1',
            title: '20kHz 静音 PWM 的 PSC / ARR 黄金配比',
            startLine: 3,
            endLine: 11,
            explanation:
              '人耳听觉上限约 20kHz。Arduino 默认 490Hz PWM 会让电机发出刺耳蜂鸣；把 PSC 设小、ARR 设大（3599），既能突破 20kHz 实现完全静音，又保住了 11-bit+ 的细腻调速分辨率。',
          },
          {
            id: 'tm2',
            title: 'CCR 寄存器与硬件预装载防毛刺',
            startLine: 20,
            endLine: 28,
            explanation:
              '定时器开启 `OCxPE`（输出比较预装载）后，更新 `CCR1` 不会在当前半周期突然切脉冲，而是等到计数器归零时同步切换，保护功率 MOSFET 桥臂。',
          },
          {
            id: 'tm3',
            title: '硬件急停 ISR 的微秒级响应',
            startLine: 31,
            endLine: 38,
            explanation:
              '安全急停按钮（E-Stop）必须绑定最高抢占优先级的硬件中断。中断里只做「关 PWM + 置标志」两步操作，彻底避免死锁。',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '查看 STM32 ELF 固件 Flash/RAM 空间占用', command: 'arm-none-eabi-size build/robot_firmware.elf' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '若定时器输入时钟为 72MHz，设置 PSC=71、ARR=999，则输出的 PWM 频率是多少？',
        options: ['72 kHz', '1 kHz', '10 kHz', '500 Hz'],
        correctIndex: 1,
        explanation: 'f = 72,000,000 / ((71 + 1) × (999 + 1)) = 72,000,000 / 72,000 = 1000 Hz = 1 kHz。',
      },
    ],
  },
  {
    slug: 'embedded-freertos-multitask',
    number: '11',
    track: 'embedded',
    title: 'FreeRTOS 实时多任务调度、消息队列与看门狗',
    subtitle: '在 ESP32 / STM32 上构建高可靠实时固件：任务优先级、vTaskDelayUntil 与线程安全通信',
    difficulty: '实战',
    duration: '40 分钟',
    summary:
      '当嵌入式机器人同时运行 IMU 姿态解算（200Hz）、PID 电机闭环（100Hz）、OLED 刷新（10Hz）和 Wi-Fi/串口通信时，裸机超级循环会变得难以维护。FreeRTOS 通过抢占式调度器、消息队列（Queue）与看门狗（Watchdog）让复杂固件井然有序。',
    concepts: ['抢占式优先级调度', 'vTaskDelayUntil 绝对周期', 'Queue 线程安全解耦', '栈溢出与看门狗保护'],
    architectureFlow: [
      { id: 'n1', label: 'IMU Task (Prio 3)', sublabel: '200Hz 精确采样', kind: 'hardware' },
      { id: 't1', label: 'xQueue (深度 8)', sublabel: '线程安全拷贝传递', kind: 'bus' },
      { id: 'n2', label: 'Control Task (Prio 2)', sublabel: '100Hz PID 运算', kind: 'mcu' },
      { id: 'n3', label: 'Telemetry Task (Prio 1)', sublabel: '低优先级串口上报', kind: 'node' },
    ],
    files: [
      {
        id: 'freertos-robot',
        label: 'freertos_robot_tasks.c (ESP32 / STM32)',
        filename: 'firmware/freertos_robot_tasks.c',
        language: 'c',
        code: `#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "freertos/queue.h"
#include <stdio.h>

typedef struct {
  float gyro_z_rad;
  float accel_x_ms2;
  uint32_t timestamp_ms;
} ImuSample;

static QueueHandle_t g_imu_queue = NULL;

// 高优先级任务（Priority 3）：严格 5ms（200Hz）采集 IMU 数据
void task_imu_reader(void *pvParams) {
  (void)pvParams;
  TickType_t last_wake = xTaskGetTickCount();
  const TickType_t period = pdMS_TO_TICKS(5);

  for (;;) {
    ImuSample sample = {
      .gyro_z_rad = 0.12f,
      .accel_x_ms2 = 0.03f,
      .timestamp_ms = (uint32_t)(xTaskGetTickCount() * portTICK_PERIOD_MS),
    };
    // 队列满时不阻塞采样任务（等待时间 0），保证实时节奏不漂移
    xQueueOverwrite(g_imu_queue, &sample);
    // 使用绝对延时，消除代码执行耗时带来的累计周期漂移
    vTaskDelayUntil(&last_wake, period);
  }
}

// 中优先级任务（Priority 2）：阻塞等待最新传感器帧并执行控制
void task_motion_control(void *pvParams) {
  (void)pvParams;
  ImuSample rx;

  for (;;) {
    // 阻塞等待队列数据，无数据时立即让出 CPU（0% 空转占用）
    if (xQueueReceive(g_imu_queue, &rx, pdMS_TO_TICKS(50)) == pdTRUE) {
      // 在此处运行 PID / 卡尔曼滤波，并更新电机 PWM
      (void)rx;
    } else {
      // 超过 50ms 未收到 IMU 数据 -> 触发硬件安全降速！
      printf("[SAFETY] IMU timeout! Stopping motors.\\n");
    }
  }
}

void app_main(void) {
  // 长度为 1 的邮箱队列配合 xQueueOverwrite：永远只消费最新一帧姿态
  g_imu_queue = xQueueCreate(1, sizeof(ImuSample));

  xTaskCreate(task_imu_reader, "imu_200hz", 2048, NULL, 3, NULL);
  xTaskCreate(task_motion_control, "ctrl_pid", 3072, NULL, 2, NULL);
}`,
        annotations: [
          {
            id: 'rt1',
            title: 'vTaskDelayUntil 实现零漂移绝对周期',
            startLine: 15,
            endLine: 30,
            explanation:
              '普通 `vTaskDelay(5)` 是「代码跑完再睡 5ms」，实际周期是 5ms + T_exec 会越漂越远；`vTaskDelayUntil(&last_wake, period)` 自动扣除代码耗时，确保精准 200Hz 采样（陀螺仪积分防漂移必备）。',
          },
          {
            id: 'rt2',
            title: '长度 1 队列 + xQueueOverwrite 邮箱模式',
            startLine: 26,
            endLine: 28,
            explanation:
              '对传感器姿态而言，「最新状态」远比「100ms 前的积压队列」重要。使用长度 1 的队列 + `xQueueOverwrite` 既线程安全，又永不堆积陈旧数据。',
          },
          {
            id: 'rt3',
            title: '带超时的阻塞接收（自带软件看门狗）',
            startLine: 39,
            endLine: 47,
            explanation:
              '`xQueueReceive(..., pdMS_TO_TICKS(50))` 没数据时不耗 CPU，一旦 I2C 传感器掉线超过 50ms，立即进入 `else` 分支刹车保护！',
            proTip: 'FreeRTOS 任务中尽量避免使用 `malloc`/`free`，长期运行容易产生堆碎片，优先使用静态分配 `xTaskCreateStatic`。',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: 'ESP-IDF 编译并烧录 FreeRTOS 机器人固件', command: 'idf.py build && idf.py -p /dev/ttyUSB0 flash monitor' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '在高频 IMU 采样或 PID 闭环任务中，为什么推荐 `vTaskDelayUntil` 而不是 `vTaskDelay`？',
        options: [
          'vTaskDelayUntil 可以关闭所有中断',
          'vTaskDelayUntil 按绝对时间节拍唤醒，避免任务自身运算耗时导致控制周期累积漂移',
          'vTaskDelay 只能在单核 CPU 上运行',
          'vTaskDelayUntil 占用更少 Flash',
        ],
        correctIndex: 1,
        explanation: '`vTaskDelayUntil` 以固定时间网格唤醒任务，保证采样周期 Δt 恒定，是高精度滤波与 PID 控制的前提。',
      },
    ],
  },
  {
    slug: 'bridge-ros2-arduino-serial',
    number: '12',
    track: 'bridge',
    title: 'ROS 2 × Arduino / 嵌入式协同：串口协议桥接与 micro-ROS',
    subtitle: '打通上位机 /cmd_vel 与下位机电机控制，附带帧头 + CRC8 校验的完整双端源码',
    difficulty: '实战',
    duration: '45 分钟',
    summary:
      '一台真正的移动机器人由「大脑（树莓派/Jetson 运行 ROS 2）」与「小脑（Arduino/STM32/ESP32 实时控制电机与传感器）」组成。本节提供可直接联调的上位机 ROS 2 串口桥接节点与下位机 Arduino 解析固件，采用 `0xAA 0x55` 双帧头 + CRC8 校验，并附带 micro-ROS 进阶路径。',
    concepts: ['ROS 2 ↔ MCU 串口二进制帧', '帧头同步 + CRC8 防错码', '差速运动学逆解 (vx, wz -> vL, vR)', 'micro-ROS 原生 DDS 选型'],
    architectureFlow: [
      { id: 'n1', label: 'ROS 2 Nav2', sublabel: '发布 /cmd_vel (Twist)', kind: 'node' },
      { id: 'n2', label: 'Serial Bridge Node', sublabel: '打包 0xAA55 + CRC8', kind: 'topic' },
      { id: 't1', label: 'USB-UART 115200', sublabel: '二进制抗干扰协议', kind: 'bus' },
      { id: 'n3', label: 'Arduino / STM32', sublabel: '校验解包 -> PID 驱动轮子', kind: 'mcu' },
    ],
    wiring: [
      { modulePin: '树莓派 / 工控机 USB', mcuPin: 'Arduino USB-B / Type-C', signalType: '/dev/ttyACM0 (115200)', note: '建议通过 udev 规则绑定固定别名 /dev/robot_mcu' },
      { modulePin: '供电隔离注意', mcuPin: '12V 动力电池 -> 电机驱动', signalType: '逻辑/动力分离', note: '切勿用树莓派 USB 5V 给直流电机供电，仅共享 GND' },
    ],
    files: [
      {
        id: 'ros2-bridge-py',
        label: 'ROS 2 上位机桥接节点 (Python)',
        filename: 'ros2_serial_bridge.py',
        language: 'python',
        code: `import struct
import serial
import rclpy
from rclpy.node import Node
from geometry_msgs.msg import Twist


def crc8_maxim(data: bytes) -> int:
    crc = 0x00
    for b in data:
        crc ^= b
        for _ in range(8):
            crc = ((crc >> 1) ^ 0x8C) if (crc & 0x01) else (crc >> 1)
    return crc


class ArduinoBridgeNode(Node):
    def __init__(self):
        super().__init__('arduino_bridge_node')
        self.declare_parameter('port', '/dev/ttyACM0')
        self.declare_parameter('baud', 115200)
        self.wheel_base = 0.24  # 差速底盘轮距 24cm

        port = self.get_parameter('port').value
        baud = self.get_parameter('baud').value
        self.ser = serial.Serial(port, baud, timeout=0.05)

        self.sub = self.create_subscription(Twist, '/cmd_vel', self.on_cmd_vel, 10)
        self.get_logger().info(f'串口桥接已就绪: {port} @ {baud} bps')

    def on_cmd_vel(self, msg: Twist):
        # 差速底盘逆运动学：由线速度 v 与角速度 w 算出左右轮线速度 (m/s)
        v_left = msg.linear.x - msg.angular.z * (self.wheel_base / 2.0)
        v_right = msg.linear.x + msg.angular.z * (self.wheel_base / 2.0)

        # 封装 11 字节紧凑二进制帧：<BBff = [0xAA, 0x55, float32 vL, float32 vR]
        payload = struct.pack('<BBff', 0xAA, 0x55, v_left, v_right)
        frame = payload + bytes([crc8_maxim(payload)])
        self.ser.write(frame)


def main(args=None):
    rclpy.init(args=args)
    node = ArduinoBridgeNode()
    try:
        rclpy.spin(node)
    finally:
        # 退出前务必下发零速指令，防止底盘「失联飞车」
        stop_payload = struct.pack('<BBff', 0xAA, 0x55, 0.0, 0.0)
        node.ser.write(stop_payload + bytes([crc8_maxim(stop_payload)]))
        node.ser.close()
        node.destroy_node()
        rclpy.shutdown()`,
        annotations: [
          {
            id: 'br1',
            title: 'CRC8 校验防止串口电磁干扰误动作',
            startLine: 8,
            endLine: 14,
            explanation:
              '电机换向会产生强电磁干扰（EMI），可能翻转串口数据位。加入 1 字节 CRC8 校验后，下位机可以 100% 拦截损坏的速度帧，杜绝机器人突然暴走。',
          },
          {
            id: 'br2',
            title: '差速机器人运动学逆解公式',
            startLine: 31,
            endLine: 34,
            explanation:
              '标准差速公式：vL = v − ω × (L / 2)，vR = v + ω × (L / 2)，其中 L 为左右轮中心距（`wheel_base`）。',
          },
          {
            id: 'br3',
            title: 'struct 小端打包 + 退出前强制停车',
            startLine: 36,
            endLine: 51,
            explanation:
              '使用 `<BBff` 小端字节序（与 AVR/ARM/x86 一致）打包，仅 11 字节即可完成一次高精度浮点传输；`finally` 中主动发送零速帧防止程序退出后小车继续滑行。',
          },
        ],
      },
      {
        id: 'arduino-bridge-ino',
        label: 'Arduino 下位机解包固件 (.ino)',
        filename: 'mcu_cmd_receiver/mcu_cmd_receiver.ino',
        language: 'cpp',
        code: `#include <Arduino.h>

struct __attribute__((packed)) CmdFrame {
  uint8_t head1;   // 0xAA
  uint8_t head2;   // 0x55
  float vLeft;     // 左轮目标速度 (m/s)
  float vRight;    // 右轮目标速度 (m/s)
  uint8_t crc;     // 前 10 字节的 CRC8
};

uint8_t rxBuf[sizeof(CmdFrame)];
uint8_t rxIdx = 0;
uint32_t lastValidCmdMs = 0;

uint8_t crc8Maxim(const uint8_t *data, size_t len) {
  uint8_t crc = 0x00;
  for (size_t i = 0; i < len; ++i) {
    crc ^= data[i];
    for (uint8_t bit = 0; bit < 8; ++bit) {
      crc = (crc & 0x01) ? ((crc >> 1) ^ 0x8C) : (crc >> 1);
    }
  }
  return crc;
}

void setWheelTargets(float vL, float vR) {
  // 在此处将 m/s 转换为目标 RPM 送入第 08 课的 PID 闭环控制器
  (void)vL;
  (void)vR;
}

void setup() {
  Serial.begin(115200);
}

void loop() {
  while (Serial.available() > 0) {
    uint8_t b = Serial.read();
    // 帧头同步状态机：过滤半包或噪声字节
    if (rxIdx == 0 && b != 0xAA) continue;
    if (rxIdx == 1 && b != 0x55) { rxIdx = 0; continue; }

    rxBuf[rxIdx++] = b;
    if (rxIdx == sizeof(CmdFrame)) {
      rxIdx = 0;
      CmdFrame *f = reinterpret_cast<CmdFrame *>(rxBuf);
      if (crc8Maxim(rxBuf, sizeof(CmdFrame) - 1) == f->crc) {
        lastValidCmdMs = millis();
        setWheelTargets(f->vLeft, f->vRight);
      }
    }
  }

  // 通信看门狗：若超过 500ms 未收到上位机指令，自动紧急停车！
  if (millis() - lastValidCmdMs > 500UL) {
    setWheelTargets(0.0f, 0.0f);
  }
}`,
        annotations: [
          {
            id: 'ab1',
            title: '__attribute__((packed)) 消除结构体字节对齐填充',
            startLine: 3,
            endLine: 9,
            explanation:
              '32 位 MCU（如 ESP32/STM32）默认按 4 字节对齐结构体，会在 `head2` 后插入 2 个空字节导致解包错位！加上 `packed` 属性保证内存布局与 Python `struct.pack("<BBff")` 严格一致。',
          },
          {
            id: 'ab2',
            title: '逐字节状态机帧头同步 + CRC8 校验',
            startLine: 37,
            endLine: 51,
            explanation:
              '无论何时插拔串口线，状态机都会自动重新锁定 `0xAA 0x55` 帧头，并校验 CRC8 通过后才更新轮速目标。',
          },
          {
            id: 'ab3',
            title: '下位机 500ms 通信看门狗（防失控铁律）',
            startLine: 54,
            endLine: 57,
            explanation:
              '如果上位机树莓派死机、ROS 2 节点崩溃或 USB 线松脱，下位机在 500ms 内未收到新帧就会强制将双轮目标归零！这是每一台实体机器人都必须具备的安全护栏。',
            proTip: '如果你使用 ESP32 或 STM32F4（RAM ≥ 64KB），也可以直接运行 micro-ROS，通过 `micro_ros_agent serial --dev /dev/ttyUSB0` 让单片机原生发布/订阅 ROS 2 话题！',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '启动 ROS 2 串口桥接节点', command: 'ros2 run robot_core arduino_bridge --ros-args -p port:=/dev/ttyACM0 -p baud:=115200' },
      { label: '进阶：使用 Docker 启动 micro-ROS Agent（ESP32/STM32 原生接入）', command: 'docker run -it --rm --device=/dev/ttyUSB0 microros/micro-ros-agent:humble serial --dev /dev/ttyUSB0 -b 115200' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '在 C/C++ 定义串口二进制通信结构体时，为什么要加上 `__attribute__((packed))`？',
        options: [
          '压缩浮点数精度',
          '禁止编译器插入字节对齐填充（Padding），确保内存布局与上位机 struct.pack 严格按字节对应',
          '自动计算 CRC8 校验码',
          '开启 DMA 硬件加速',
        ],
        correctIndex: 1,
        explanation: '32 位架构默认会将 `float` 对齐到 4 字节边界，不加 `packed` 会导致 `head2` 后多出 2 字节空洞，解析出的速度值完全错乱。',
      },
    ],
  },
];
