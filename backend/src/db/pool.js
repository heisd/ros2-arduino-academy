import pg from 'pg';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { Pool } = pg;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

let pool = null;
let storageMode = 'local-memory';

const fallbackStore = {
  progress: new Map(), // `${learnerId}:${slug}` -> { learner_id, lesson_slug, completed, quiz_score, updated_at }
  notes: new Map(),    // `${learnerId}:${slug}` -> { learner_id, lesson_slug, content, updated_at }
  bookmarks: new Set(),// `${learnerId}:${slug}`
  practice: new Map(), // `${learnerId}:${questionId}` -> { question_id, selected_index, is_correct, updated_at }
  discussions: [
    {
      id: 1,
      lesson_slug: 'ros2-topic-pubsub',
      author_name: '陈工 · 机器人算法',
      question: '在激光雷达点云传输中，为什么推荐把 QoS Reliability 设为 BEST_EFFORT？',
      code_snippet: 'qos_profile_sensor_data = QoSProfile(depth=5, reliability=ReliabilityPolicy.BEST_EFFORT)',
      created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
    },
    {
      id: 2,
      lesson_slug: 'embedded-uart-i2c-spi',
      author_name: '林同学 · 嵌入式方向',
      question: 'I2C 挂载多个 IMU 和 OLED 时出现波形上升沿过缓，上拉电阻选 4.7kΩ 还是 2.2kΩ 更好？',
      code_snippet: '// 400kHz Fast Mode 建议 2.2kΩ ~ 3.3kΩ，确保总线上拉时间 tr < 300ns',
      created_at: new Date(Date.now() - 86400000).toISOString(),
    },
    {
      id: 3,
      lesson_slug: 'bridge-ros2-arduino-serial',
      author_name: 'Alex · ROS2 开发者',
      question: '串口发送差速底盘速度指令时，加上 CRC8 校验后丢包率几乎降为 0，非常实用！',
      code_snippet: 'frame = struct.pack("<BBffB", 0xAA, 0x55, linear_x, angular_z, crc)',
      created_at: new Date(Date.now() - 3600000 * 5).toISOString(),
    },
    {
      id: 4,
      lesson_slug: 'embedded-can-bus-motor',
      author_name: '周工 · 运动控制',
      question: '调试 4 路无刷关节电机时，建议先断电用万用表确认 CAN_H/CAN_L 阻值是 60Ω，能少走很多弯路。',
      code_snippet: 'sudo ip link set can0 up type can bitrate 1000000 && candump can0',
      created_at: new Date(Date.now() - 3600000 * 3).toISOString(),
    },
    {
      id: 5,
      lesson_slug: 'bridge-esp32-microros-wifi',
      author_name: 'Kira · 创客',
      question: 'ESP32 用 Wi-Fi UDP 跑 micro-ROS 时，千万注意路由器 AP 隔离要关闭，且 Executor 句柄数要算够！',
      code_snippet: 'rclc_executor_init(&executor, &support.context, 2, &allocator);',
      created_at: new Date(Date.now() - 3600000).toISOString(),
    },
    {
      id: 6,
      lesson_slug: 'ros2-moveit2-arm',
      author_name: '陆工 · 机械臂算法',
      question: '实车调试 MoveIt 2 强烈建议把速度缩放系数先设到 0.25，并用 PlanningScene 把桌面建成碰撞盒！',
      code_snippet: 'move_group.setMaxVelocityScalingFactor(0.25);',
      created_at: new Date(Date.now() - 1800000).toISOString(),
    },
    {
      id: 7,
      lesson_slug: 'ros2-slam-tuning-costmap',
      author_name: '苏同学 · 自主导航',
      question: '把 cost_scaling_factor 从默认的 3.0 调到 4.5 并换成精确 footprint 后，小车过 75cm 办公室门丝滑多了！',
      code_snippet: 'inflation_radius: 0.42\ncost_scaling_factor: 4.5',
      created_at: new Date(Date.now() - 900000).toISOString(),
    },
    {
      id: 8,
      lesson_slug: 'ros2-behavior-trees-nav2',
      author_name: '高工 · 商用服务机器人',
      question: '用 ReactiveFallback 把电量检测挂在最外层后，巡检途中低电会自动 halt 导航无缝返航充电，再也不怕半路趴窝！',
      code_snippet: '<ReactiveFallback name="BatterySafetyGuard">',
      created_at: new Date(Date.now() - 600000).toISOString(),
    },
    {
      id: 9,
      lesson_slug: 'bridge-ros2-control-hardware',
      author_name: '韩工 · 系统架构',
      question: '把底盘封装成 ros2_control SystemInterface 后，同一套 Nav2 配置在 Gazebo 仿真和实车 CAN 底盘之间切换只改一行 URDF！',
      code_snippet: 'PLUGINLIB_EXPORT_CLASS(robot_hardware::DiffBotHardware, hardware_interface::SystemInterface)',
      created_at: new Date(Date.now() - 300000).toISOString(),
    },
  ],
  nextDiscussionId: 10,
};

export async function initDatabase() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    storageMode = 'local-memory';
    console.log('[DB] DATABASE_URL not set — running in local-memory fallback mode (set Neon DATABASE_URL on Render for persistent PostgreSQL).');
    return { mode: storageMode };
  }

  try {
    pool = new Pool({
      connectionString,
      ssl: connectionString.includes('localhost') || connectionString.includes('127.0.0.1')
        ? false
        : { rejectUnauthorized: false },
      max: 10,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    });

    await pool.query('SELECT 1');
    const schemaPath = path.join(__dirname, 'schema.sql');
    const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
    await pool.query(schemaSql);

    // Seed initial helpful discussions if table is empty
    const { rows } = await pool.query('SELECT COUNT(*)::int AS count FROM lesson_discussions');
    if (rows[0].count === 0) {
      for (const item of fallbackStore.discussions) {
        await pool.query(
          `INSERT INTO lesson_discussions (lesson_slug, author_name, question, code_snippet)
           VALUES ($1, $2, $3, $4)`,
          [item.lesson_slug, item.author_name, item.question, item.code_snippet]
        );
      }
    }

    storageMode = 'neon-postgres';
    console.log('[DB] Connected to Neon PostgreSQL and verified schema.');
    return { mode: storageMode };
  } catch (err) {
    console.error('[DB] Failed to connect to PostgreSQL, falling back to local-memory:', err.message);
    pool = null;
    storageMode = 'local-memory';
    return { mode: storageMode, error: err.message };
  }
}

export function getStorageMode() {
  return storageMode;
}

export function getPool() {
  return pool;
}

export function getFallbackStore() {
  return fallbackStore;
}
