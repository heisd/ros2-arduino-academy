import { ros2Lessons } from './lessonsRos2';
import { ros2ExtraLessons } from './lessonsRos2Extra';
import { arduinoLessons } from './lessonsArduino';
import { arduinoExtraLessons } from './lessonsArduinoExtra';
import { embeddedAndBridgeLessons } from './lessonsEmbedded';
import { embeddedExtraLessons } from './lessonsEmbeddedExtra';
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

export const TRACKS: TrackMeta[] = [
  {
    id: 'ros2',
    name: 'ROS 2 核心编程',
    shortName: 'ROS 2',
    tagline: 'Humble / Jazzy · 8 节 Python & C++ 源码课',
    description:
      '覆盖 DDS 架构、Topic/Service/Action、TF2、Nav2 避障、自定义接口包、URDF/Xacro Gazebo 仿真与 OpenCV 视觉追踪。',
    badgeColor: '#0071E3',
    image: '/images/ros2-architecture.jpg',
  },
  {
    id: 'arduino',
    name: 'Arduino 硬件实战',
    shortName: 'Arduino',
    tagline: 'C++ 固件 · 5 节传感器融合与运动控制课',
    description:
      '涵盖 millis() 非阻塞状态机、超声波中值滤波、编码器 PID 调速、MPU6050 互补滤波 + OLED 与步进电机梯形加减速归零。',
    badgeColor: '#00878F',
    image: '/images/arduino-hardware.jpg',
  },
  {
    id: 'embedded',
    name: '嵌入式系统底层',
    shortName: '嵌入式底层',
    tagline: 'STM32 / ESP32 · 5 节总线、DMA 与 RTOS 课',
    description:
      '深入 UART/I2C/SPI 无锁队列、20kHz 定时器 PWM、FreeRTOS 多任务调度、工业 CAN 总线电机协议与 DMA 多通道电源监控。',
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

// Organize logically by track and auto-assign clean sequential 01..20 numbering
const grouped: Lesson[] = [
  ...ros2Lessons,
  ...ros2ExtraLessons,
  ...arduinoLessons,
  ...arduinoExtraLessons,
  ...embeddedAndBridgeLessons.filter((l) => l.track === 'embedded'),
  ...embeddedExtraLessons.filter((l) => l.track === 'embedded'),
  ...embeddedAndBridgeLessons.filter((l) => l.track === 'bridge'),
  ...embeddedExtraLessons.filter((l) => l.track === 'bridge'),
];

export const ALL_LESSONS: Lesson[] = grouped.map((lesson, idx) => ({
  ...lesson,
  number: String(idx + 1).padStart(2, '0'),
}));

export function getTrackMeta(id: TrackId): TrackMeta {
  return TRACKS.find((t) => t.id === id) || TRACKS[0];
}
