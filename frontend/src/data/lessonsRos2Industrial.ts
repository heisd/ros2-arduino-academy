import type { Lesson } from '../types';

export const ros2IndustrialLessons: Lesson[] = [
  {
    slug: 'ros2-behavior-trees-nav2',
    number: '11',
    track: 'ros2',
    title: 'BehaviorTree 行为树编排：多点巡检、低电回充与异常恢复',
    subtitle: '告别层层嵌套的 if-else 状态机，用工业级行为树（BT.CPP）优雅编排复杂机器人任务',
    difficulty: '实战',
    duration: '40 分钟',
    summary:
      '当机器人需要同时应对「多点巡检、电量低于 20% 优先返航充电、路径被堵执行旋转脱困、急停立即中断」时，传统有限状态机的跳转连线会迅速爆炸。Nav2 底层采用 **BehaviorTree.CPP**，将业务流程（XML）与原子动作节点（C++）彻底解耦，实现极高可读性与可复用性。',
    concepts: ['Fallback / Sequence 控制节点', 'Blackboard 黑板共享数据', 'Condition 条件守卫节点', 'Nav2 Recovery 异常脱困'],
    architectureFlow: [
      { id: 'n1', label: 'ReactiveFallback', sublabel: '每周期优先检查电量', kind: 'bus' },
      { id: 'n2', label: 'BatteryOK ?', sublabel: '电量 > 20% 返回 SUCCESS', kind: 'node' },
      { id: 'n3', label: 'DockAndCharge', sublabel: '低电时打断巡检去充电', kind: 'mcu' },
      { id: 'n4', label: 'PatrolWaypoints', sublabel: '正常执行多点巡航任务', kind: 'node' },
    ],
    files: [
      {
        id: 'bt-patrol-xml',
        label: 'patrol_and_charge.xml (行为树编排)',
        filename: 'robot_bt/behavior_trees/patrol_and_charge.xml',
        language: 'xml',
        code: `<?xml version="1.0"?>
<root BTCPP_format="4" main_tree_to_execute="MainPatrolTree">
  <BehaviorTree ID="MainPatrolTree">
    <!-- 1. ReactiveFallback：每帧先检查电量，低电立刻抢占打断当前巡检 -->
    <ReactiveFallback name="BatterySafetyGuard">
      <Sequence name="NormalPatrolFlow">
        <CheckBatteryOK min_percentage="20.0" battery_topic="/esp32/battery_v"/>

        <!-- 2. 巡检异常恢复包装器：导航失败时自动清除代价地图并重试 -->
        <RecoveryNode number_of_retries="3" name="NavigateRecovery">
          <NavigateThroughPoses goals="{patrol_waypoints}"/>
          <Sequence name="ClearAndSpinRecovery">
            <ClearEntireCostmap service_name="local_costmap/clear_entirely_local_costmap"/>
            <Spin spin_dist="1.57"/>
          </Sequence>
        </RecoveryNode>
      </Sequence>

      <!-- 3. Fallback 兜底分支：电量不足时导航回充电桩并等待充满 -->
      <Sequence name="AutoRechargeFlow">
        <NavigateToPose goal="{dock_pose}"/>
        <Wait wait_duration="30"/>
      </Sequence>
    </ReactiveFallback>
  </BehaviorTree>
</root>`,
        annotations: [
          {
            id: 'bt1',
            title: 'ReactiveFallback 实现最高优先级安全抢占',
            startLine: 4,
            endLine: 7,
            explanation:
              '普通 `Fallback` 只在子节点完成时重评，而 `ReactiveFallback` 在每次 Tick 都会重新评估 `CheckBatteryOK`。只要电量跌破 `20%`，它会立刻向正在运行的导航发送 `halt()` 取消信号，无缝切入回充分支！',
          },
          {
            id: 'bt2',
            title: 'RecoveryNode 自动清图脱困机制',
            startLine: 10,
            endLine: 16,
            explanation:
              '巡航遇障碍失败后不直接报错退出：自动调用清理局部代价地图服务并原地旋转 `1.57 rad`（90°）重新扫描环境，最多重试 3 次。',
          },
          {
            id: 'bt3',
            title: 'Blackboard 黑板变量 `{patrol_waypoints}`',
            startLine: 11,
            endLine: 22,
            explanation:
              '花括号 `{...}` 表示从共享黑板读写变量，使同一份 XML 树可以灵活注入不同的巡检路线与充电桩坐标而无需重新编译 C++。',
          },
        ],
      },
      {
        id: 'bt-battery-cpp',
        label: 'check_battery_node.cpp (自定义 C++ 节点)',
        filename: 'robot_bt/src/check_battery_node.cpp',
        language: 'cpp',
        code: `#include <behaviortree_cpp/condition_node.h>
#include <rclcpp/rclcpp.hpp>
#include <std_msgs/msg/float32.hpp>

class CheckBatteryOK : public BT::ConditionNode {
public:
  CheckBatteryOK(const std::string & name, const BT::NodeConfig & config)
  : BT::ConditionNode(name, config), current_pct_(100.0f) {}

  static BT::PortsList providedPorts() {
    return {
      BT::InputPort<float>("min_percentage", 20.0f, "最低安全电量百分比"),
      BT::InputPort<std::string>("battery_topic", "/esp32/battery_v", "电量话题"),
    };
  }

  BT::NodeStatus tick() override {
    float threshold = 20.0f;
    getInput("min_percentage", threshold);

    // 电量充足返回 SUCCESS 继续巡检；电量过低返回 FAILURE 触发 Fallback 回充
    if (current_pct_ >= threshold) {
      return BT::NodeStatus::SUCCESS;
    }
    return BT::NodeStatus::FAILURE;
  }

  void updateBattery(float pct) { current_pct_ = pct; }

private:
  std::atomic<float> current_pct_;
};`,
        annotations: [
          {
            id: 'bc1',
            title: '声明强类型 XML 输入端口（providedPorts）',
            startLine: 10,
            endLine: 15,
            explanation:
              '通过 `BT::InputPort` 将 XML 属性 `min_percentage` 与 C++ 代码绑定，支持在 Groot2 图形化编辑器里直接拖拽调参。',
          },
          {
            id: 'bc2',
            title: '原子变量 + 非阻塞 tick() 回调',
            startLine: 17,
            endLine: 31,
            explanation:
              '条件节点的 `tick()` 必须瞬时返回 `SUCCESS` 或 `FAILURE`（绝不阻塞等待订阅消息），并用 `std::atomic<float>` 安全读取 ROS 2 回调线程更新的最新电量。',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '在 Nav2 中指定自定义行为树 XML 启动导航', command: 'ros2 launch nav2_bringup navigation_launch.py default_bt_xml_filename:=./robot_bt/behavior_trees/patrol_and_charge.xml' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '在电量保护回充场景中，为什么推荐使用 `ReactiveFallback` 而不是普通 `Fallback`？',
        options: [
          'ReactiveFallback 占用更少内存',
          'ReactiveFallback 每次 Tick 都会重新评估前置条件，电量一旦跌破阈值可立刻打断正在执行的巡检动作',
          '普通 Fallback 不能执行导航动作',
          'ReactiveFallback 支持自动充电',
        ],
        correctIndex: 1,
        explanation: '响应型控制节点（Reactive）会在子节点处于 `RUNNING` 状态时持续重检条件，实现毫秒级抢占式安全切换。',
      },
    ],
  },
  {
    slug: 'ros2-lifecycle-rosbag',
    number: '12',
    track: 'ros2',
    title: 'ROS 2 生命周期节点（Lifecycle）与 Rosbag2 数据回放分析',
    subtitle: '打造可确定性启停的工业级驱动节点，并用 MCAP 格式高效录制与复现现场 Bug',
    difficulty: '进阶',
    duration: '30 分钟',
    summary:
      '真实机器人开机时若电机驱动先启动而传感器还没就绪，极易产生危险误动作。**Lifecycle Node** 为节点引入标准状态机（`Unconfigured → Inactive → Active`），确保硬件完成自检后才统一激活；而 **Rosbag2（MCAP）** 则是复现偶发定位漂移与离线调参的终极利器。',
    concepts: ['Lifecycle 四态生命周期', 'on_configure / on_activate 回调', 'Rosbag2 MCAP 高性能录制', '离线仿真时钟 --clock 回放'],
    architectureFlow: [
      { id: 'n1', label: 'Unconfigured', sublabel: '刚启动，未占硬件资源', kind: 'node' },
      { id: 't1', label: 'on_configure()', sublabel: '打开串口/分配缓存', kind: 'bus' },
      { id: 'n2', label: 'Inactive', sublabel: '硬件就绪但静默待命', kind: 'mcu' },
      { id: 'n3', label: 'Active', sublabel: '正式发布 /scan 与控制', kind: 'hardware' },
    ],
    files: [
      {
        id: 'lifecycle-driver-py',
        label: 'lidar_lifecycle_node.py (Python)',
        filename: 'robot_core/lidar_lifecycle_node.py',
        language: 'python',
        code: `import rclpy
from rclpy.lifecycle import Node as LifecycleNode
from rclpy.lifecycle import State, TransitionCallbackReturn
from std_msgs.msg import String


class LidarLifecycleDriver(LifecycleNode):
    def __init__(self):
        super().__init__('lidar_lifecycle_driver')
        self.pub_ = None
        self.timer_ = None
        self.get_logger().info('节点已创建，当前处于 [Unconfigured] 状态')

    def on_configure(self, state: State) -> TransitionCallbackReturn:
        # 1. 初始化发布者与硬件句柄（但此时发布者处于静默未激活状态）
        self.pub_ = self.create_lifecycle_publisher(String, '/lidar/health', 10)
        self.timer_ = self.create_timer(1.0, self.publish_heartbeat)
        self.timer_.cancel()  # 未进入 Active 前先暂停定时器
        self.get_logger().info('硬件自检通过 -> 进入 [Inactive] 待命状态')
        return TransitionCallbackReturn.SUCCESS

    def on_activate(self, state: State) -> TransitionCallbackReturn:
        # 2. 统一激活发布者并启动数据流
        self.timer_.reset()
        self.get_logger().info('收到激活指令 -> 进入 [Active] 正常工作状态')
        return super().on_activate(state)

    def on_deactivate(self, state: State) -> TransitionCallbackReturn:
        # 3. 紧急维护或切换模式时暂停输出，但保留硬件连接
        self.timer_.cancel()
        self.get_logger().warn('已暂停输出 -> 退回 [Inactive] 状态')
        return super().on_deactivate(state)

    def on_cleanup(self, state: State) -> TransitionCallbackReturn:
        self.destroy_timer(self.timer_)
        self.destroy_publisher(self.pub_)
        self.get_logger().info('已释放全部资源 -> 回到 [Unconfigured]')
        return TransitionCallbackReturn.SUCCESS

    def publish_heartbeat(self):
        if self.pub_ is not None and self.pub_.is_activated:
            msg = String()
            msg.data = 'LIDAR_OK_10HZ'
            self.pub_.publish(msg)


def main(args=None):
    rclpy.init(args=args)
    node = LidarLifecycleDriver()
    rclpy.spin(node)
    node.destroy_node()
    rclpy.shutdown()`,
        annotations: [
          {
            id: 'lc1',
            title: 'create_lifecycle_publisher 静默隔离保护',
            startLine: 14,
            endLine: 20,
            explanation:
              'Lifecycle Publisher 在 `Inactive` 状态下即使被调用 `publish()` 也不会真正向外发包，彻底防止系统未就绪时泄露半初始化的脏数据。',
          },
          {
            id: 'lc2',
            title: 'super().on_activate() 激活通道',
            startLine: 22,
            endLine: 32,
            explanation:
              '覆写 `on_activate` 与 `on_deactivate` 时务必调用 `super()`，由基类负责切换所有 Lifecycle Publisher 的发布开关。',
            proTip: 'Nav2 的全部核心服务（planner/controller/bt_navigator）均由 `nav2_lifecycle_manager` 按严格拓扑顺序依次 Configure → Activate！',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '命令行逐步驱动 Lifecycle 状态机迁移', command: 'ros2 lifecycle set /lidar_lifecycle_driver configure && ros2 lifecycle set /lidar_lifecycle_driver activate' },
      { label: '使用高性能 MCAP 格式录制指定核心话题', command: 'ros2 bag record -s mcap -o field_test_01 /scan /odom /tf /tf_static /cmd_vel' },
      { label: '离线倍速回放数据包并发布仿真时钟', command: 'ros2 bag play field_test_01 --clock --rate 1.5' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '离线回放 Rosbag2 数据包测试 SLAM 建图算法时，为什么通常需要附加 `--clock` 参数？',
        options: [
          '为了加速硬盘读取',
          '向系统发布历史录制时刻的 /clock 仿真时间，确保 SLAM/TF2 时间戳与数据包完全同步',
          '为了清空所有旧话题',
          'MCAP 格式强制要求',
        ],
        correctIndex: 1,
        explanation: '不发布 `/clock` 时，算法节点会用当前系统实时时间去比对几小时前录制的数据包时间戳，导致 TF2 报超时错误。',
      },
    ],
  },
  {
    slug: 'ros2-docker-foxglove',
    number: '13',
    track: 'ros2',
    title: 'ROS 2 容器化部署（Docker Compose）与 Foxglove 远程可视化',
    subtitle: '彻底告别「在我电脑上能跑」的环境地狱，并用浏览器实时监控 3D 点云与曲线',
    difficulty: '实战',
    duration: '30 分钟',
    summary:
      '树莓派、Jetson 与开发机常常系统版本不一（Ubuntu 20.04 / 22.04 / 24.04）。将 ROS 2 工程封装进 **Docker Compose** 可实现一键复现与串口设备透传；再挂载 `foxglove_bridge`，无需在 Mac 或 Windows 上装 ROS 2，打开浏览器即可零延迟查看 3D 地图、摄像头与实时 PID 曲线！',
    concepts: ['ROS 2 官方基础镜像', 'network_mode: host 与 DDS 组播', '串口 /dev/ttyACM0 透传', 'Foxglove Bridge WebSocket :8765'],
    architectureFlow: [
      { id: 'n1', label: 'Docker Container', sublabel: 'ROS 2 Humble + 全部依赖', kind: 'node' },
      { id: 't1', label: 'Host Network + USB', sublabel: '透传雷达与 Arduino 串口', kind: 'hardware' },
      { id: 'n2', label: 'foxglove_bridge', sublabel: 'WebSocket 8765 压缩流', kind: 'bus' },
      { id: 'n3', label: 'Foxglove Web / App', sublabel: 'Mac / Windows 3D 监控', kind: 'node' },
    ],
    files: [
      {
        id: 'docker-compose-ros2',
        label: 'docker-compose.yml (实车部署模板)',
        filename: 'deploy/docker-compose.yml',
        language: 'yaml',
        code: `services:
  robot_runtime:
    build:
      context: ..
      dockerfile: deploy/Dockerfile
    container_name: robostudio_ros2
    # 1. 使用宿主机网络，确保 DDS UDP 组播发现与跨机通信零阻力
    network_mode: host
    ipc: host
    restart: unless-stopped
    environment:
      - ROS_DOMAIN_ID=42
      - RMW_IMPLEMENTATION=rmw_cyclonedds_cpp
    # 2. 透传固定 udev 别名的激光雷达与 Arduino 串口设备
    devices:
      - /dev/ttyACM0:/dev/ttyACM0
      - /dev/ttyUSB0:/dev/ttyUSB0
    volumes:
      - ../maps:/ros2_ws/maps
    command: >
      bash -c "source /opt/ros/humble/setup.bash &&
               source /ros2_ws/install/setup.bash &&
               ros2 launch robot_core robot_bringup.launch.py"

  foxglove_bridge:
    image: ros:humble-ros-base
    network_mode: host
    restart: unless-stopped
    environment:
      - ROS_DOMAIN_ID=42
      - RMW_IMPLEMENTATION=rmw_cyclonedds_cpp
    command: >
      bash -c "apt-get update && apt-get install -y ros-humble-foxglove-bridge &&
               source /opt/ros/humble/setup.bash &&
               ros2 launch foxglove_bridge foxglove_bridge_launch.xml port:=8765"`,
        annotations: [
          {
            id: 'dk1',
            title: 'network_mode: host + ipc: host 黄金组合',
            startLine: 7,
            endLine: 13,
            explanation:
              'DDS 自动发现依赖 UDP 多播与共享内存（SHM）。使用 `host` 网络与共享 `ipc` 命名空间，不仅避免了繁琐端口映射，同机多容器之间还能直接走共享内存实现零拷贝传输！',
          },
          {
            id: 'dk2',
            title: '统一 ROS_DOMAIN_ID 与 CycloneDDS 中间件',
            startLine: 11,
            endLine: 13,
            explanation:
              '多人共用同一实验室 Wi-Fi 时，务必设置专属 `ROS_DOMAIN_ID`（0–101）防止互相收到别人小车的 `/cmd_vel`！',
          },
          {
            id: 'dk3',
            title: 'Foxglove Bridge 8765 跨平台远程监控',
            startLine: 25,
            endLine: 35,
            explanation:
              '启动后在任意电脑打开 Foxglove Studio，连接 `ws://<树莓派IP>:8765`，即可像看 Tesla FSD 画面一样实时检视 URDF 模型、激光点云、IMU 波形与日志。',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '一键后台拉起机器人核心栈与 Foxglove 桥接服务', command: 'docker compose -f deploy/docker-compose.yml up -d --build' },
      { label: '实时跟踪容器内 ROS 2 启动日志', command: 'docker logs -f robostudio_ros2' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '在多台机器人共享同一局域网 Wi-Fi 调试时，防止彼此 `/cmd_vel` 话题互相串扰的最标准做法是什么？',
        options: [
          '拔掉网线',
          '为每台机器人配置独立的 ROS_DOMAIN_ID（例如 10、20、42）',
          '修改串口波特率',
          '重装 Ubuntu 系统',
        ],
        correctIndex: 1,
        explanation: 'DDS 按 `ROS_DOMAIN_ID` 在传输层严格隔离不同机器人域，彼此节点互不可见、互不干扰。',
      },
    ],
  },
];
