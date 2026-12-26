import { ros2Lessons } from './lessonsRos2';
import { ros2ExtraLessons } from './lessonsRos2Extra';
import { ros2AdvancedLessons } from './lessonsRos2Advanced';
import { arduinoLessons } from './lessonsArduino';
import { arduinoExtraLessons } from './lessonsArduinoExtra';
import { embeddedAndBridgeLessons } from './lessonsEmbedded';
import { embeddedExtraLessons } from './lessonsEmbeddedExtra';
import { wirelessAndFocLessons } from './lessonsWirelessAndFoc';
import type { Lesson, TrackId } from '../types';

export interface TrackMeta {
  id: TrackId;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  badgeColor: string;
  image?: string;
}

export interface RoadmapStage {
  stage: string;
  title: string;
  subtitle: string;
  lessonSlugs: string[];
}

export const TRACKS: TrackMeta[] = [
  {
    id: 'ros2',
    name: 'ROS 2 核心编程',
    shortName: 'ROS 2',
    tagline: 'Humble / Jazzy · 10 节完整源码工程课',
    description:
      '覆盖 DDS/QoS、Topic/Service/Action、TF2/Launch、自定义接口、Gazebo 仿真、OpenCV 视觉、SLAM 调参、Nav2 与 MoveIt 2 机械臂。',
    badgeColor: '#0071E3',
    image: '/images/ros2-architecture.jpg',
  },
  {
    id: 'arduino',
    name: 'Arduino 硬件实战',
    shortName: 'Arduino',
    tagline: 'C++ 固件 · 6 节传感融合、运动控制与无线遥控课',
    description:
      '涵盖 millis() 非阻塞状态机、超声滤波、编码器 PID、MPU6050 互补滤波、步进电机梯形加减速与 LoRa/BLE 失控保护遥控。',
    badgeColor: '#00878F',
    image: '/images/arduino-hardware.jpg',
  },
  {
    id: 'embedded',
    name: '嵌入式系统底层',
    shortName: '嵌入式底层',
    tagline: 'STM32 / ESP32 · 6 节总线、DMA、RTOS 与 FOC 课',
    description:
      '深入 UART/I2C/SPI 无锁队列、20kHz 定时器 PWM、FreeRTOS 多任务、工业 CAN 电机协议、DMA 电源监控与无刷 FOC 磁场定向控制。',
    badgeColor: '#1D1D1F',
  },
  {
    id: 'bridge',
    name: 'ROS 2 × 嵌入式协同',
    shortName: '软硬协同',
    tagline: '2 节端到端联调 · USB 串口桥接与 Wi-Fi micro-ROS',
    description:
      '打通上位机 ROS 2 与下位机 MCU 的有线/无线双向通信，掌握 CRC8 校验、差速逆运动学及 ESP32 Wi-Fi 原生 micro-ROS。',
    badgeColor: '#2563EB',
  },
];

// Organize logically by track and auto-assign clean sequential 01..24 numbering
const grouped: Lesson[] = [
  ...ros2Lessons,
  ...ros2ExtraLessons,
  ...ros2AdvancedLessons,
  ...arduinoLessons,
  ...arduinoExtraLessons,
  ...wirelessAndFocLessons.filter((l) => l.track === 'arduino'),
  ...embeddedAndBridgeLessons.filter((l) => l.track === 'embedded'),
  ...embeddedExtraLessons.filter((l) => l.track === 'embedded'),
  ...wirelessAndFocLessons.filter((l) => l.track === 'embedded'),
  ...embeddedAndBridgeLessons.filter((l) => l.track === 'bridge'),
  ...embeddedExtraLessons.filter((l) => l.track === 'bridge'),
];

export const ALL_LESSONS: Lesson[] = grouped.map((lesson, idx) => ({
  ...lesson,
  number: String(idx + 1).padStart(2, '0'),
}));

export const ROADMAP_STAGES: RoadmapStage[] = [
  {
    stage: 'STAGE 01',
    title: '基础启航：节点架构与非阻塞思维',
    subtitle: '建立 ROS 2 DDS 通信直觉，并在 Arduino 端彻底摆脱 delay() 阻塞写法。',
    lessonSlugs: [
      'ros2-architecture-workspace',
      'ros2-topic-pubsub',
      'ros2-service-action',
      'arduino-nonblocking-fsm',
      'arduino-sensor-servo-filter',
      'ros2-custom-interfaces',
    ],
  },
  {
    stage: 'STAGE 02',
    title: '感知融合与闭环运动控制',
    subtitle: '打通坐标系、物理仿真、IMU 姿态滤波、步进加减速与电机 PID 闭环。',
    lessonSlugs: [
      'ros2-tf2-urdf-launch',
      'ros2-urdf-xacro-gazebo',
      'arduino-encoder-pid',
      'arduino-mpu6050-oled',
      'arduino-stepper-homing',
      'arduino-ble-lora-rc',
    ],
  },
  {
    stage: 'STAGE 03',
    title: '嵌入式实时底层与工业总线',
    subtitle: '深入无锁环形队列、20kHz 硬件定时器、FreeRTOS、CAN 电机协议、DMA 与 FOC。',
    lessonSlugs: [
      'embedded-uart-i2c-spi',
      'embedded-interrupt-timer-pwm',
      'embedded-freertos-multitask',
      'embedded-can-bus-motor',
      'embedded-dma-adc-power',
      'embedded-foc-bldc',
    ],
  },
  {
    stage: 'STAGE 04',
    title: '自主导航、视觉、机械臂与软硬协同',
    subtitle: '完成激光 SLAM 调参、OpenCV 视觉伺服、MoveIt 2 抓取及有线/无线接入下位机。',
    lessonSlugs: [
      'ros2-nav2-slam',
      'ros2-slam-tuning-costmap',
      'ros2-opencv-cvbridge',
      'ros2-moveit2-arm',
      'bridge-ros2-arduino-serial',
      'bridge-esp32-microros-wifi',
    ],
  },
];

export function getTrackMeta(id: TrackId): TrackMeta {
  return TRACKS.find((t) => t.id === id) || TRACKS[0];
}
