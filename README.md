# RoboStudio — ROS 2、Arduino 与嵌入式系统编程学习平台

以 Apple 极简工业设计美学打造的机器人与嵌入式全栈学习平台，涵盖 **ROS 2（Humble / Jazzy）**、**Arduino 硬件实战**、**嵌入式系统底层（UART/I2C/SPI、定时器 PWM/ISR、FreeRTOS）** 与 **ROS 2 × 单片机串口协同 / micro-ROS**。

## 核心特性

- **30 节源码驱动体系课**：覆盖 ROS 2（13 课：DDS/QoS、Topic/Service/Action、TF2/Launch、自定义接口、Gazebo 仿真、OpenCV 视觉追踪、Nav2 避障、SLAM & Costmap 深度调参、MoveIt 2 机械臂抓取、BehaviorTree 任务编排、Lifecycle & Rosbag2、Docker & Foxglove 远程监控）、Arduino（7 课：非阻塞状态机、超声滤波、PID、MPU6050 互补滤波、步进加减速归零、LoRa 失控保护遥控、ESP-NOW 毫秒级多机编队）、嵌入式底层（7 课：UART/I2C/SPI 无锁队列、20kHz PWM/ISR、FreeRTOS、工业 CAN 电机协议、DMA 电源监控、无刷 FOC/SVPWM、嵌入式 EKF 里程计融合）与软硬协同（3 课：USB 串口 CRC8 桥接、ESP32 Wi-Fi micro-ROS、`ros2_control` 硬件插件）。
- **五阶段交互式学习路线图**：按「基础启航 → 感知闭环 → 实时底层 → 导航与机械臂 → Capstone 商业级系统工程」五阶段呈现学习路径与实时掌握进度，点击任意课程直达源码精讲。
- **专属实战题库与模拟考页面（`/practice` · 61 道工程题）**：涵盖全部 30 课自测题 + 30 道新增场景排错题，支持按方向/难度/错题本筛选、键盘快捷键答题、答题卡跳题、15 题随机模拟综合考与成绩分析，并自动同步错题本至 Neon 数据库。
- **在线机器人工程计算器**：内置 STM32 定时器 PWM（PSC/ARR）、ROS 2 差速底盘逆运动学（vx/ωz → 左/右轮 RPM）及锂电池 ADC 分压耐压安全校验三合一实验台。
- **Xcode 风格逐行源码精讲 + `⌘K` Spotlight 快搜**：支持字号缩放（A-/A+）、点击联动高亮、`/lesson/:slug` URL 深度链接与浏览器前进/后退，并可一键导出 `.md` 学习笔记。
- **多维筛选与进度追踪**：支持按课程方向、难度（入门/进阶/实战）、收藏状态与关键词即时筛选，顶部与目录实时展示掌握进度条。
- **硬件接线规范 & 架构速查表**：提供传感器/电机引脚接线表、ROS 2 通信原语（Topic/Service/Action/TF2）与嵌入式硬件总线（UART/I2C/SPI/CAN）工程对照表。
- **全栈云端持久化（Vercel + Render + Neon）**：学习进度打卡、收藏、个人调试笔记与课程问答社区均持久化存储在 **Neon PostgreSQL** 数据库中。

---

## 目录结构

```text
ros2-arduino-academy/
├── frontend/              # React + TypeScript + Vite (部署至 Vercel)
│   ├── public/images/     # Apple 风格工业设计视觉资源
│   ├── src/
│   │   ├── data/          # ROS 2 / Arduino / 嵌入式底层 / 软硬协同 12 节完整源码课程
│   │   ├── components/    # CodeStudio 逐行精讲、LessonDetail、SpecCompare
│   │   └── lib/api.ts     # Render API 客户端 + 离线 localStorage 兜底
│   └── vercel.json
├── backend/               # Node.js + Express + pg (部署至 Render)
│   ├── src/
│   │   ├── db/schema.sql  # Neon PostgreSQL 建表脚本（启动自动初始化）
│   │   ├── db/pool.js     # Neon 连接池 + 无 DB 本地开发自动降级
│   │   └── routes/        # /api/learner 与 /api/discussions REST 接口
│   └── package.json
└── render.yaml            # Render 一键 Blueprint 配置
```

---

## 本地运行

```bash
# 1. 启动后端 API (默认端口 4000；不配置 DATABASE_URL 时自动启用内存开发模式)
cd backend
npm install
npm run dev

# 2. 新开终端启动前端 (默认端口 5173，已配置 /api 代理到 localhost:4000)
cd frontend
npm install
npm run dev
```

---

## 部署指南：Neon + Render + Vercel

### 第一步：在 Neon 创建 PostgreSQL 数据库
1. 登录 [Neon Console](https://console.neon.tech/) 新建项目（例如 `robostudio-db`）。
2. 在 **Connection Details** 中复制带连接池的 PostgreSQL 连接串（格式如 `postgresql://user:pass@ep-xxx-pooler.aws.neon.tech/neondb?sslmode=require`）。
3. 后端服务首次启动时会自动执行 `backend/src/db/schema.sql` 完成建表并写入初始问答数据，无需手动建表（也可在本地运行 `DATABASE_URL=... npm --prefix backend run db:init` 预初始化）。

### 第二步：在 Render 部署后端 API
1. 登录 [Render Dashboard](https://dashboard.render.com/)，点击 **New + → Blueprint**（或 **Web Service**），选择本 GitHub 仓库。
2. 如使用 Blueprint，Render 会自动读取根目录 `render.yaml`（`rootDir: backend`、`buildCommand: npm install`、`startCommand: npm start`）。
3. 在环境变量（Environment Variables）中填入：
   - `DATABASE_URL`：第一步从 Neon 复制的数据库连接串
   - `CORS_ORIGINS`：稍后在 Vercel 获得的生产域名（如 `https://ros2-arduino-academy.vercel.app`）
4. 部署完成后访问 `https://<你的render域名>/api/health`，看到 `"storage": "neon-postgres"` 即表示连接成功！

### 第三步：在 Vercel 部署前端网站
1. 登录 [Vercel Dashboard](https://vercel.com/new)，导入本 GitHub 仓库。
2. **Root Directory** 选择 `frontend`（框架自动识别为 Vite）。
3. 在 **Environment Variables** 中添加：
   - `VITE_API_BASE_URL` = `https://<你的render域名>`（末尾不要加斜杠 `/`）
4. 点击 **Deploy** 即可上线，别忘了把 Vercel 分配的域名填回 Render 的 `CORS_ORIGINS` 环境变量中。
