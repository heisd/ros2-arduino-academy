import { ros2Lessons } from './lessonsRos2';
import { arduinoLessons } from './lessonsArduino';
import { embeddedAndBridgeLessons } from './lessonsEmbedded';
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
    tagline: 'Humble / Jazzy · Python & C++ 双语源码',
    description:
      '从 DDS 去中心化架构、Topic/Service/Action 通信机制，到 TF2 坐标树、Launch 编排与 Nav2 自主避障。',
    badgeColor: '#0071E3',
    image: '/images/ros2-architecture.jpg',
  },
  {
    id: 'arduino',
    name: 'Arduino 硬件实战',
    shortName: 'Arduino',
    tagline: 'C++ 固件 · 传感器滤波与闭环调速',
    description:
      '摆脱阻塞式 delay()，掌握 millis() 有限状态机、超声波中值滤波、舵机插值与编码器 PID 电机调速。',
    badgeColor: '#00878F',
    image: '/images/arduino-hardware.jpg',
  },
  {
    id: 'embedded',
    name: '嵌入式系统底层',
    shortName: '嵌入式底层',
    tagline: 'STM32 / ESP32 · 总线、中断与 FreeRTOS',
    description:
      '深入 UART/I2C/SPI 电气协议、无锁环形缓冲区、20kHz 静音 PWM 定时器寄存器配置与 FreeRTOS 实时多任务调度。',
    badgeColor: '#1D1D1F',
  },
  {
    id: 'bridge',
    name: 'ROS 2 × 嵌入式协同',
    shortName: '软硬协同',
    tagline: '串口二进制协议 · CRC8 校验与 micro-ROS',
    description:
      '完整打通上位机 ROS 2 与下位机 MCU 的双向通信，掌握差速逆运动学、通信看门狗及 micro-ROS 进阶路线。',
    badgeColor: '#2563EB',
  },
];

export const ALL_LESSONS: Lesson[] = [
  ...ros2Lessons,
  ...arduinoLessons,
  ...embeddedAndBridgeLessons,
];

export function getTrackMeta(id: TrackId): TrackMeta {
  return TRACKS.find((t) => t.id === id) || TRACKS[0];
}
