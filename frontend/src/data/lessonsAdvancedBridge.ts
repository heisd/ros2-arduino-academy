import type { Lesson } from '../types';

export const advancedHardwareBridgeLessons: Lesson[] = [
  {
    slug: 'arduino-espnow-swarm',
    number: '20',
    track: 'arduino',
    title: 'ESP-NOW 毫秒级多机编队直连通信（零路由器低延迟）',
    subtitle: '2 毫秒以内端到端无线响应！打造双 ESP32 手柄遥控与多机领航-跟随编队网络',
    difficulty: '进阶',
    duration: '30 分钟',
    summary:
      '普通 Wi-Fi TCP/UDP 必须经过路由器中转且断线重连缓慢；而乐鑫原生的 **ESP-NOW** 工作在 2.4GHz 数据链路层，无需路由器即可实现设备间点对点/一对多广播，延迟低至 **1–2ms**，空旷距离可达 200 米，非常适合多机器人编队协同与超低延迟无线手柄。',
    concepts: ['ESP-NOW 无连接 MAC 直连', 'Wi-Fi Station 模式初始化', '发送/接收异步回调', '多机编队领航位姿广播'],
    architectureFlow: [
      { id: 'n1', label: 'Leader ESP32', sublabel: '50Hz 广播速度与姿态', kind: 'mcu' },
      { id: 't1', label: 'ESP-NOW 2.4GHz', sublabel: '<2ms 零路由器直连', kind: 'bus' },
      { id: 'n2', label: 'Follower #1', sublabel: '同步追踪队形偏移', kind: 'hardware' },
      { id: 'n3', label: 'Follower #2', sublabel: '同步追踪队形偏移', kind: 'hardware' },
    ],
    wiring: [
      { modulePin: 'ESP32 主控板 × 2', mcuPin: '独立 5V / 电池供电', signalType: '2.4GHz 射频直连', note: '无需任何外部无线模块，烧录前记录接收端 MAC 地址或使用 FF:FF 广播' },
    ],
    files: [
      {
        id: 'espnow-swarm-ino',
        label: 'espnow_swarm_leader.ino (ESP32 Arduino)',
        filename: 'espnow_swarm/espnow_swarm_leader.ino',
        language: 'cpp',
        code: `#include <Arduino.h>
#include <WiFi.h>
#include <esp_now.h>

// 广播 MAC 地址：一次发包同时送达编队内所有跟随小车
uint8_t BROADCAST_MAC[6] = {0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF};

struct __attribute__((packed)) SwarmCmd {
  uint8_t  leaderId;   // 领航车编号
  uint16_t seq;        // 包序号（接收端用于丢包率监测）
  float    linearX;    // 期望前进线速度 (m/s)
  float    angularZ;   // 期望角速度 (rad/s)
  uint8_t  formation;  // 0: 纵队跟随, 1: 三角编队, 2: 全队急停
};

SwarmCmd txPacket{1, 0, 0.25f, 0.0f, 1};
uint32_t lastSendMs = 0;

void onDataSent(const uint8_t *mac_addr, esp_now_send_status_t status) {
  (void)mac_addr;
  if (status != ESP_NOW_SEND_SUCCESS) {
    Serial.println(F("[ESP-NOW] Packet delivery warning"));
  }
}

void setup() {
  Serial.begin(115200);
  // 1. 必须先切到 WIFI_STA 模式并断开路由，才能初始化 ESP-NOW
  WiFi.mode(WIFI_STA);
  WiFi.disconnect();
  Serial.print(F("Leader MAC: "));
  Serial.println(WiFi.macAddress());

  if (esp_now_init() != ESP_OK) {
    Serial.println(F("ESP-NOW init failed!"));
    return;
  }
  esp_now_register_send_cb(onDataSent);

  // 2. 注册广播对端（Peer），固定通信信道 channel=1 降低扫描开销
  esp_now_peer_info_t peerInfo{};
  memcpy(peerInfo.peer_addr, BROADCAST_MAC, 6);
  peerInfo.channel = 1;
  peerInfo.encrypt = false;
  esp_now_add_peer(&peerInfo);
}

void loop() {
  uint32_t now = millis();
  if (now - lastSendMs < 20UL) return; // 50Hz 稳定编队同步节奏
  lastSendMs = now;

  txPacket.seq++;
  esp_now_send(BROADCAST_MAC, reinterpret_cast<uint8_t *>(&txPacket), sizeof(txPacket));
}`,
        annotations: [
          {
            id: 'en1',
            title: '全 FF 广播地址实现一对多同步编队',
            startLine: 5,
            endLine: 15,
            explanation:
              '单播需要逐个绑定每台从机的 MAC 地址；在多机编队同步指令场景中，把目标设为 `FF:FF:FF:FF:FF:FF` 广播地址，一帧就能在 1ms 内同时触达所有跟随小车（单帧上限 250 字节）。',
          },
          {
            id: 'en2',
            title: 'WIFI_STA 模式 + 固定信道（Channel 1）',
            startLine: 28,
            endLine: 45,
            explanation:
              '收发双方必须处于相同 Wi-Fi 信道，否则收不到任何数据！初始化前切到 `WIFI_STA` 并 `WiFi.disconnect()` 避免后台自动扫描跳频。',
          },
          {
            id: 'en3',
            title: '50Hz 节拍发送 + 序号监控丢包',
            startLine: 49,
            endLine: 55,
            explanation:
              '结合 `txPacket.seq++` 与接收端看门狗，既能实时算出无线丢包率，又能在编队某台小车越界失联时自动触发安全停机。',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '使用 PlatformIO 编译上传至 ESP32 开发板', command: 'pio run -e esp32dev -t upload && pio device monitor -b 115200' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '相比标准 Wi-Fi TCP 通信，ESP-NOW 在双 ESP32 无线遥控或多机编队中的核心优势是什么？',
        options: [
          '支持传输 4K 视频流',
          '无需 Wi-Fi 路由器中转，点对点/广播延迟低至 1–2ms 且上电即连',
          '可以穿越大西洋通信',
          '不需要设置通信信道',
        ],
        correctIndex: 1,
        explanation: 'ESP-NOW 省去了路由器握手与 TCP 三次握手开销，具备极低延迟与极快重连恢复能力，非常适合短帧实时控制指令。',
      },
    ],
  },
  {
    slug: 'embedded-kalman-ekf-odom',
    number: '27',
    track: 'embedded',
    title: '嵌入式扩展卡尔曼滤波（EKF）：轮式里程计与陀螺仪姿态融合',
    subtitle: '手写轻量级 2D 位姿融合算法，在单片机端消除车轮打滑导致的航向角漂移',
    difficulty: '实战',
    duration: '40 分钟',
    summary:
      '纯轮式编码器在光滑瓷砖或原地打转时极易打滑，导致推算出的偏航角 θ 误差迅速放大，最终让整个 SLAM 地图扭曲。在单片机端运行轻量级 **EKF（扩展卡尔曼滤波）** 融合编码器线速度与 IMU 陀螺仪角速度，只需极低算力就能输出高质量 `/odom` 里程计！',
    concepts: ['非线性状态预测模型', '雅可比矩阵线性化', '卡尔曼增益最优权重', '协方差矩阵在线更新'],
    architectureFlow: [
      { id: 'n1', label: 'Wheel Encoders', sublabel: '提供线速度 v 与 ω_enc', kind: 'hardware' },
      { id: 'n2', label: 'IMU Gyroscope', sublabel: '提供高精度偏航角速度 ω_z', kind: 'hardware' },
      { id: 't1', label: '2D Pose EKF', sublabel: 'Predict + Update 融合', kind: 'mcu' },
      { id: 'n3', label: 'Clean Odometry', sublabel: '(x, y, θ) 上报 ROS 2', kind: 'node' },
    ],
    files: [
      {
        id: 'ekf-odom-c',
        label: 'ekf_heading_fusion.c (轻量嵌入式 C)',
        filename: 'navigation/ekf_heading_fusion.c',
        language: 'c',
        code: `#include <math.h>
#include <stdint.h>

// 轻量 2D 移动机器人航向角 + 平面位姿融合滤波器（可直接运行于 STM32F4/ESP32）
typedef struct {
  float x;          // 世界坐标 X (m)
  float y;          // 世界坐标 Y (m)
  float theta;      // 融合后的最优偏航角 (rad)
  float P_theta;    // 偏航角估计方差（不确定度）
  float Q_gyro;     // 陀螺仪过程噪声方差
  float R_enc;      // 编码器航向观测噪声方差（打滑时动态调大）
} PoseEkf;

static float wrap_pi(float a) {
  while (a >  3.1415926f) a -= 6.2831853f;
  while (a < -3.1415926f) a += 6.2831853f;
  return a;
}

void ekf_init(PoseEkf *ekf) {
  ekf->x = 0.0f;
  ekf->y = 0.0f;
  ekf->theta = 0.0f;
  ekf->P_theta = 0.01f;
  ekf->Q_gyro = 0.0004f; // 陀螺仪短期置信度高（方差小）
  ekf->R_enc  = 0.025f;  // 编码器易打滑，方差设大以降低其权重
}

void ekf_step(PoseEkf *ekf, float v_enc, float w_enc, float w_gyro, float dt) {
  // 1. 预测步（Predict）：优先信任陀螺仪积分推进航向角
  float theta_pred = wrap_pi(ekf->theta + w_gyro * dt);
  float P_pred = ekf->P_theta + ekf->Q_gyro;

  // 2. 更新步（Update）：若编码器与陀螺仪角速度偏差过大，判定为车轮打滑！
  float slip_diff = fabsf(w_gyro - w_enc);
  float R_adaptive = (slip_diff > 0.25f) ? (ekf->R_enc * 20.0f) : ekf->R_enc;

  float theta_obs = wrap_pi(ekf->theta + w_enc * dt);
  float innovation = wrap_pi(theta_obs - theta_pred);

  // 计算最优卡尔曼增益 K ∈ (0, 1)
  float K = P_pred / (P_pred + R_adaptive);
  ekf->theta   = wrap_pi(theta_pred + K * innovation);
  ekf->P_theta = (1.0f - K) * P_pred;

  // 3. 使用融合后的高精度中点航向角积分平面坐标 (Runge-Kutta 2 阶中点法)
  float theta_mid = wrap_pi(ekf->theta - 0.5f * w_gyro * dt);
  ekf->x += v_enc * cosf(theta_mid) * dt;
  ekf->y += v_enc * sinf(theta_mid) * dt;
}`,
        annotations: [
          {
            id: 'ek1',
            title: 'wrap_pi 角度归一化防 ±π 跳变尖峰',
            startLine: 14,
            endLine: 18,
            explanation:
              '航向角从 `+179°` 跨过 `180°` 变成 `-179°` 时，直接相减会算出 `358°` 的恐怖假误差！新息 `innovation = wrap_pi(obs - pred)` 是所有机器人姿态滤波器的必写保护。',
          },
          {
            id: 'ek2',
            title: '自适应打滑检测（Adaptive R 噪声放大）',
            startLine: 34,
            endLine: 44,
            explanation:
              '核心工程技巧：当陀螺仪角速度 `w_gyro` 与编码器推算角速度 `w_enc` 相差超过 `0.25 rad/s` 时，说明轮胎正在打滑！立即将编码器观测噪声 `R` 放大 20 倍，卡尔曼增益 `K` 自动趋近于 0，完美忽略打滑脏数据。',
          },
          {
            id: 'ek3',
            title: '二阶中点积分（RK2）减小转弯里程计截断误差',
            startLine: 46,
            endLine: 49,
            explanation:
              '相比简单欧拉法直接用旧角度 `theta`，使用本步中点角度 `theta_mid` 积分 `(x, y)`，在曲线高速转弯时位置精度显著提升。',
            proTip: '上位机 ROS 2 侧还可以叠加 `robot_localization`（`ekf_node`）继续与轮速、IMU 和视觉里程计做多传感器全局融合！',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '在 ROS 2 上位机安装标准 robot_localization EKF 融合包', command: 'sudo apt install ros-humble-robot-localization && ros2 run robot_localization ekf_node' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '在融合编码器与陀螺仪航向角时，当检测到车轮发生严重打滑，应该如何动态调整卡尔曼滤波参数？',
        options: [
          '把编码器观测噪声方差 R 调大，让卡尔曼增益 K 自动减小从而更加信任陀螺仪',
          '把编码器噪声方差 R 设为 0',
          '直接将航向角清零',
          '停止更新采样时间 dt',
        ],
        correctIndex: 0,
        explanation: '观测噪声 `R` 越大代表该传感器此刻越不可信，增益 `K = P / (P + R)` 会随之趋近于 0，避免打滑误差污染姿态估计。',
      },
    ],
  },
  {
    slug: 'bridge-ros2-control-hardware',
    number: '30',
    track: 'bridge',
    title: 'ros2_control 工业硬件抽象接口（SystemInterface）实战',
    subtitle: '编写标准 C++ 硬件插件，让自研底盘/机械臂零改动接入 Nav2 与 MoveIt 2 生态',
    difficulty: '实战',
    duration: '45 分钟',
    summary:
      '自己手写 `/cmd_vel` 订阅节点适合小型原型，但在商用机器人和 MoveIt 2 机械臂项目中，官方统一标准是 **ros2_control**。你只需实现 `SystemInterface` 的 `read()`（从串口/CAN 读编码器）和 `write()`（下发轮速/关节指令）两个钩子，就能直接复用官方 `diff_drive_controller` 和 `joint_trajectory_controller`！',
    concepts: ['hardware_interface::SystemInterface', 'export_state / command_interfaces', 'read() / write() 实时控制周期', 'pluginlib 动态插件注册'],
    architectureFlow: [
      { id: 'n1', label: 'Nav2 / MoveIt 2', sublabel: '标准上层规划生态', kind: 'node' },
      { id: 'n2', label: 'Controller Manager', sublabel: 'diff_drive / joint_traj', kind: 'bus' },
      { id: 't1', label: 'SystemInterface', sublabel: 'read() / write() 硬件抽象', kind: 'mcu' },
      { id: 'n3', label: 'STM32 / CAN / Arduino', sublabel: '底层编码器与电机驱动', kind: 'hardware' },
    ],
    files: [
      {
        id: 'ros2-control-hw-cpp',
        label: 'diffbot_hardware.cpp (ros2_control 插件)',
        filename: 'robot_hardware/src/diffbot_hardware.cpp',
        language: 'cpp',
        code: `#include <vector>
#include "hardware_interface/system_interface.hpp"
#include "hardware_interface/types/hardware_interface_type_values.hpp"
#include "pluginlib/class_list_macros.hpp"

namespace robot_hardware {

class DiffBotHardware : public hardware_interface::SystemInterface {
public:
  hardware_interface::CallbackReturn on_init(
    const hardware_interface::HardwareInfo & info) override {
    if (SystemInterface::on_init(info) != CallbackReturn::SUCCESS) {
      return CallbackReturn::ERROR;
    }
    hw_positions_.assign(info_.joints.size(), 0.0);
    hw_velocities_.assign(info_.joints.size(), 0.0);
    hw_commands_.assign(info_.joints.size(), 0.0);
    return CallbackReturn::SUCCESS;
  }

  // 1. 向 Controller Manager 暴露「可读状态」：轮子角度与转速
  std::vector<hardware_interface::StateInterface> export_state_interfaces() override {
    std::vector<hardware_interface::StateInterface> states;
    for (size_t i = 0; i < info_.joints.size(); ++i) {
      states.emplace_back(info_.joints[i].name, hardware_interface::HW_IF_POSITION, &hw_positions_[i]);
      states.emplace_back(info_.joints[i].name, hardware_interface::HW_IF_VELOCITY, &hw_velocities_[i]);
    }
    return states;
  }

  // 2. 向 Controller Manager 暴露「可写指令」：目标轮速 (rad/s)
  std::vector<hardware_interface::CommandInterface> export_command_interfaces() override {
    std::vector<hardware_interface::CommandInterface> cmds;
    for (size_t i = 0; i < info_.joints.size(); ++i) {
      cmds.emplace_back(info_.joints[i].name, hardware_interface::HW_IF_VELOCITY, &hw_commands_[i]);
    }
    return cmds;
  }

  // 3. 每个控制周期（如 50Hz）先读下位机编码器反馈
  hardware_interface::return_type read(const rclcpp::Time &, const rclcpp::Duration & period) override {
    // 实车中替换为从串口/CAN 缓冲区读取真实编码器增量
    for (size_t i = 0; i < hw_positions_.size(); ++i) {
      hw_velocities_[i] = hw_commands_[i];
      hw_positions_[i] += hw_velocities_[i] * period.seconds();
    }
    return hardware_interface::return_type::OK;
  }

  // 4. 再将 diff_drive_controller 算好的左右轮速下发给 STM32 / Arduino
  hardware_interface::return_type write(const rclcpp::Time &, const rclcpp::Duration &) override {
    // 实车中调用串口 CRC8 帧或 CAN 0x200 电流帧下发 hw_commands_[0], hw_commands_[1]
    return hardware_interface::return_type::OK;
  }

private:
  std::vector<double> hw_positions_, hw_velocities_, hw_commands_;
};

}  // namespace robot_hardware

// 注册为 pluginlib 动态加载插件，由 URDF 中的 <ros2_control> 标签按类名实例化
PLUGINLIB_EXPORT_CLASS(robot_hardware::DiffBotHardware, hardware_interface::SystemInterface)`,
        annotations: [
          {
            id: 'rc1',
            title: '指针零拷贝暴露 State 与 Command 接口',
            startLine: 21,
            endLine: 38,
            explanation:
              '通过把 `&hw_positions_[i]` 与 `&hw_commands_[i]` 指针注册给 `Controller Manager`，上层 `diff_drive_controller` 与硬件插件之间在实时循环里直接共享内存读写，延迟低至微秒级！',
          },
          {
            id: 'rc2',
            title: '标准实时控制环：read() -> update() -> write()',
            startLine: 40,
            endLine: 55,
            explanation:
              '每个 50Hz/100Hz 周期，框架自动按「读硬件状态 → 控制器计算新指令 → 写硬件执行」严格顺序调度，切记在 `read()`/`write()` 中禁止阻塞 I/O 或动态 `malloc`。',
          },
          {
            id: 'rc3',
            title: 'pluginlib 导出插件与 URDF 无缝解耦',
            startLine: 61,
            endLine: 62,
            explanation:
              '注册后只需在 URDF 的 `<ros2_control>` 里改一行 `<plugin>` 名称，同一套上层导航和 MoveIt 2 代码即可在「Gazebo 仿真」与「真实硬件」之间一键切换！',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '检查当前加载的 ros2_control 控制器与硬件接口状态', command: 'ros2 control list_hardware_interfaces && ros2 control list_controllers' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '在大型机器人项目中使用 `ros2_control` 抽象层最大的工程收益是什么？',
        options: [
          '不再需要电机驱动板',
          '将硬件通讯细节隔离在 read()/write() 插件内，上层控制器、Nav2、MoveIt 2 与 Gazebo 仿真可无缝复用同一套配置',
          '自动生成 PCB 原理图',
          '取消所有 C++ 编译步骤',
        ],
        correctIndex: 1,
        explanation: '通过标准 State/Command 接口解耦，切换仿真插件与真实串口/CAN 硬件插件时，上层业务与控制代码无需改动一行。',
      },
    ],
  },
];
