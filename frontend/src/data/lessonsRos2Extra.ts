import type { Lesson } from '../types';

export const ros2ExtraLessons: Lesson[] = [
  {
    slug: 'ros2-custom-interfaces',
    number: '06',
    track: 'ros2',
    title: '自定义消息接口（.msg / .srv）与 ament_cmake 构建',
    subtitle: '告别标准消息的字段局限，打造面向真实机器人底盘的强类型通信协议包',
    difficulty: '进阶',
    duration: '30 分钟',
    summary:
      '标准包 `geometry_msgs` 与 `std_msgs` 无法直接表达「电池电量 + 温度 + 急停状态 + 故障码」这类复合业务数据。在规范的 ROS 2 工程中，必须将所有自定义 `.msg` / `.srv` / `.action` 抽离为独立的 `ament_cmake` 接口功能包，供 Python 与 C++ 节点共同引用。',
    concepts: ['rosidl_generate_interfaces', '独立接口包解耦', 'Header 时间戳规范', '跨语言自动代码生成'],
    architectureFlow: [
      { id: 'n1', label: 'RobotStatus.msg', sublabel: 'IDL 接口定义文件', kind: 'bus' },
      { id: 'n2', label: 'rosidl 代码生成器', sublabel: 'CMake 编译期生成', kind: 'mcu' },
      { id: 'n3', label: 'C++ Header (.hpp)', sublabel: 'rclcpp 零开销引用', kind: 'node' },
      { id: 'n4', label: 'Python Module (.py)', sublabel: 'rclpy 直接 import', kind: 'node' },
    ],
    files: [
      {
        id: 'robot-status-msg',
        label: 'RobotStatus.msg (接口定义)',
        filename: 'robot_interfaces/msg/RobotStatus.msg',
        language: 'yaml',
        code: `# 机器人底盘综合状态自定义消息
std_msgs/Header header

# 电源与热管理遥测
float32 battery_voltage     # 电池总电压 (V)，例如 24.6
float32 battery_percentage  # 剩余电量百分比 [0.0 ~ 100.0]
float32 mcu_temp_celsius    # 主控芯片温度 (°C)

# 运行状态机常量定义
uint8 MODE_IDLE=0
uint8 MODE_AUTO=1
uint8 MODE_ESTOP=2
uint8 current_mode

# 硬件急停与故障位掩码
bool estop_triggered
uint16 fault_flags          # Bit0: 欠压, Bit1: 电机过流, Bit2: IMU 离线`,
        annotations: [
          {
            id: 'ci1',
            title: '始终优先携带 std_msgs/Header',
            startLine: 1,
            endLine: 3,
            explanation:
              '包含 `Header` 后消息自动具备 `stamp`（纳秒时间戳）与 `frame_id`（坐标系），便于 `ros2 bag` 回放同步与多传感器时间对齐。',
          },
          {
            id: 'ci2',
            title: '在 .msg 中声明强类型枚举常量',
            startLine: 9,
            endLine: 14,
            explanation:
              '不要在代码里到处写魔法数字 `0/1/2`！直接在 `.msg` 定义 `MODE_IDLE=0` 等常量后，Python 与 C++ 会自动生成 `RobotStatus.MODE_ESTOP` 符号。',
          },
          {
            id: 'ci3',
            title: '使用位掩码（Bitmask）紧凑表达多路并发故障',
            startLine: 16,
            endLine: 17,
            explanation:
              '相比传一堆 `bool` 字段，用单个 `uint16 fault_flags` 可同时表示 16 种并发硬件故障，且与下位机 STM32/Arduino 的故障寄存器天然对齐。',
          },
        ],
      },
      {
        id: 'interfaces-cmake',
        label: 'CMakeLists.txt (生成配置)',
        filename: 'robot_interfaces/CMakeLists.txt',
        language: 'bash',
        code: `cmake_minimum_required(VERSION 3.8)
project(robot_interfaces)

find_package(ament_cmake REQUIRED)
find_package(std_msgs REQUIRED)
find_package(rosidl_default_generators REQUIRED)

# 声明所有需要自动生成多语言代码的 .msg / .srv 文件
rosidl_generate_interfaces(\${PROJECT_NAME}
  "msg/RobotStatus.msg"
  "srv/SetMaxSpeed.srv"
  DEPENDENCIES std_msgs
)

# 导出运行期依赖，确保下游功能包能够找到生成的消息头文件
ament_export_dependencies(rosidl_default_runtime)
ament_package()`,
        annotations: [
          {
            id: 'cm1',
            title: '引入 rosidl_default_generators',
            startLine: 4,
            endLine: 6,
            explanation:
              '即使是纯 Python 项目，自定义消息包也必须使用 `ament_cmake` + `rosidl_default_generators` 进行编译生成。',
          },
          {
            id: 'cm2',
            title: '声明 DEPENDENCIES 避免链接失败',
            startLine: 9,
            endLine: 13,
            explanation:
              '因为 `RobotStatus.msg` 引用了 `std_msgs/Header`，必须把 `std_msgs` 写入 `DEPENDENCIES`，并在 `package.xml` 中添加 `<member_of_group>rosidl_interface_packages</member_of_group>`。',
            proTip: '编译完成后用 `ros2 interface show robot_interfaces/msg/RobotStatus` 即可验证消息是否成功注册。',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '仅编译接口包并验证消息结构', command: 'colcon build --packages-select robot_interfaces && source install/setup.bash && ros2 interface show robot_interfaces/msg/RobotStatus' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '在 ROS 2 工程中，自定义 `.msg` / `.srv` 接口包必须采用哪种构建类型？',
        options: [
          'ament_python',
          'ament_cmake（搭配 rosidl_default_generators）',
          '仅需放进任意 Python 文件夹无需构建',
          '只能用 Makefile 手动编译',
        ],
        correctIndex: 1,
        explanation: 'ROS 2 接口生成器依赖 CMake 宏 `rosidl_generate_interfaces` 同时生成 C++、Python 与 DDS 序列化代码，因此必须使用 `ament_cmake`。',
      },
    ],
  },
  {
    slug: 'ros2-urdf-xacro-gazebo',
    number: '07',
    track: 'ros2',
    title: 'URDF / Xacro 机器人建模与 Gazebo 物理仿真',
    subtitle: '用参数化 Xacro 宏组装差速机器人模型、惯性张量与差速驱动仿真插件',
    difficulty: '进阶',
    duration: '40 分钟',
    summary:
      '在没有实体硬件或算法尚未成熟时，在 Gazebo 中搭建数字孪生机器人是最安全的验证方式。本节带你使用 Xacro 宏消除重复 XML 代码，正确配置碰撞体（Collision）、惯性矩（Inertial）以及差速驱动插件，让你直接在仿真里用 `/cmd_vel` 遥控小车。',
    concepts: ['Xacro 属性与宏复用', 'Visual / Collision / Inertial 三要素', 'robot_state_publisher', 'Gazebo DiffDrive 插件'],
    architectureFlow: [
      { id: 'n1', label: 'robot.urdf.xacro', sublabel: '参数化模型源码', kind: 'bus' },
      { id: 'n2', label: 'robot_state_publisher', sublabel: '发布 /robot_description & TF', kind: 'node' },
      { id: 'n3', label: 'Gazebo Physics', sublabel: '刚体动力学与激光仿真', kind: 'hardware' },
      { id: 'n4', label: 'RViz2', sublabel: '3D 实时可视化监控', kind: 'node' },
    ],
    files: [
      {
        id: 'diffbot-xacro',
        label: 'diffbot.urdf.xacro (完整参数化模型)',
        filename: 'robot_description/urdf/diffbot.urdf.xacro',
        language: 'xml',
        code: `<?xml version="1.0"?>
<robot xmlns:xacro="http://www.ros.org/wiki/xacro" name="robostudio_bot">

  <!-- 1. 集中定义机器人几何尺寸常量（单位：米 / 千克） -->
  <xacro:property name="chassis_len" value="0.34"/>
  <xacro:property name="chassis_wid" value="0.24"/>
  <xacro:property name="chassis_hgt" value="0.10"/>
  <xacro:property name="wheel_radius" value="0.055"/>
  <xacro:property name="wheel_width" value="0.032"/>

  <!-- 2. 复用宏：自动生成左右驱动轮 Link 与 continuous Joint -->
  <xacro:macro name="drive_wheel" params="prefix y_offset">
    <link name="\${prefix}_wheel_link">
      <visual>
        <origin rpy="\${pi/2} 0 0"/>
        <geometry>
          <cylinder radius="\${wheel_radius}" length="\${wheel_width}"/>
        </geometry>
      </visual>
      <collision>
        <origin rpy="\${pi/2} 0 0"/>
        <geometry>
          <cylinder radius="\${wheel_radius}" length="\${wheel_width}"/>
        </geometry>
      </collision>
      <inertial>
        <mass value="0.35"/>
        <inertia ixx="0.0003" ixy="0" ixz="0" iyy="0.0003" iyz="0" izz="0.0005"/>
      </inertial>
    </link>

    <joint name="\${prefix}_wheel_joint" type="continuous">
      <parent link="base_link"/>
      <child link="\${prefix}_wheel_link"/>
      <origin xyz="0 \${y_offset} 0" rpy="0 0 0"/>
      <axis xyz="0 1 0"/>
    </joint>
  </xacro:macro>

  <!-- 3. 底盘主体与调用宏实例化左右轮 -->
  <link name="base_link">
    <visual>
      <geometry>
        <box size="\${chassis_len} \${chassis_wid} \${chassis_hgt}"/>
      </geometry>
    </visual>
    <inertial>
      <mass value="3.2"/>
      <inertia ixx="0.018" ixy="0" ixz="0" iyy="0.033" iyz="0" izz="0.046"/>
    </inertial>
  </link>

  <xacro:drive_wheel prefix="left"  y_offset="\${chassis_wid/2 + 0.02}"/>
  <xacro:drive_wheel prefix="right" y_offset="\${-(chassis_wid/2 + 0.02)}"/>

  <!-- 4. 挂载 Gazebo 差速驱动插件，直接订阅 /cmd_vel 并输出 /odom -->
  <gazebo>
    <plugin filename="gz-sim-diff-drive-system" name="gz::sim::systems::DiffDrive">
      <left_joint>left_wheel_joint</left_joint>
      <right_joint>right_wheel_joint</right_joint>
      <wheel_separation>\${chassis_wid + 0.04}</wheel_separation>
      <wheel_radius>\${wheel_radius}</wheel_radius>
      <topic>/cmd_vel</topic>
      <odom_topic>/odom</odom_topic>
    </plugin>
  </gazebo>
</robot>`,
        annotations: [
          {
            id: 'xr1',
            title: '集中参数化尺寸常量',
            startLine: 4,
            endLine: 9,
            explanation:
              '修改轮子半径或底盘宽度时只需改顶部的 `<xacro:property>`，关节坐标与 Gazebo 差速插件的 `wheel_separation` 会同步自动更新，彻底杜绝参数不一致导致的里程计漂移。',
          },
          {
            id: 'xr2',
            title: 'xacro:macro 复用左右驱动轮结构',
            startLine: 11,
            endLine: 38,
            explanation:
              '用宏封装轮子的视觉（visual）、物理碰撞（collision）和惯性（inertial）。注意 Gazebo 必须有合理的 `<inertial>` 质量与惯性张量，否则小车加载后会瞬间飞出地图！',
            proTip: '圆柱体默认沿 Z 轴竖放，作为车轮时必须绕 X 轴旋转 `rpy="${pi/2} 0 0"`，关节旋转轴设为 `axis="0 1 0"`（Y 轴）。',
          },
          {
            id: 'xr3',
            title: '挂载 Gazebo DiffDrive 差速驱动插件',
            startLine: 56,
            endLine: 66,
            explanation:
              '加载 `gz-sim-diff-drive-system` 插件后，无需改动任何上层算法，你的 `/cmd_vel` 速度发布节点就能直接在 3D 物理引擎中驱动虚拟机器人行驶并产生 `/odom`。',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '将 Xacro 展开为标准 URDF 并检查语法树', command: 'xacro robot_description/urdf/diffbot.urdf.xacro > /tmp/diffbot.urdf && check_urdf /tmp/diffbot.urdf' },
      { label: '键盘遥控仿真机器人测试 /cmd_vel', command: 'ros2 run teleop_twist_keyboard teleop_twist_keyboard' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '在 Gazebo 物理仿真中，为什么一个 Link 即使只用于测试也绝不能省略 `<inertial>` 标签？',
        options: [
          '没有 inertial 标签会导致 RViz2 颜色变黑',
          '物理引擎需要质量与惯性张量计算动力学受力，缺失会导致该连杆被忽略或物理发散飞出',
          'Xacro 编译器不允许省略',
          'inertial 用于设置激光雷达最大量程',
        ],
        correctIndex: 1,
        explanation: 'Gazebo 动力学求解器依据 `<inertial>` 计算重力、摩擦与扭矩响应，缺少它会导致连杆无法参与正常物理仿真。',
      },
    ],
  },
  {
    slug: 'ros2-opencv-cvbridge',
    number: '08',
    track: 'ros2',
    title: 'ROS 2 视觉感知：OpenCV (cv_bridge) 目标识别与追踪',
    subtitle: '实时订阅摄像头图像流，完成 HSV 色彩分割、质心提取与比例转向伺服控制',
    difficulty: '实战',
    duration: '35 分钟',
    summary:
      '机器视觉赋予机器人识别目标、巡线与追踪的能力。本节演示如何通过 `cv_bridge` 将 ROS 2 `sensor_msgs/Image` 零拷贝风格转为 OpenCV NumPy 矩阵，提取目标质心水平偏差，并通过比例控制器（P-Control）输出 `/cmd_vel` 让机器人自动对准并追踪目标。',
    concepts: ['cv_bridge 图像转换', 'HSV 色彩空间抗光照', '轮廓质心 Moments', '视觉伺服比例控制'],
    architectureFlow: [
      { id: 'n1', label: 'USB / CSI Camera', sublabel: '/camera/image_raw', kind: 'hardware' },
      { id: 'n2', label: 'cv_bridge + OpenCV', sublabel: 'HSV 掩码 + 质心提取', kind: 'node' },
      { id: 't1', label: 'P-Controller', sublabel: '水平像素偏差 -> ω', kind: 'bus' },
      { id: 'n3', label: '/cmd_vel & Debug', sublabel: '底盘追踪 + 调试图', kind: 'mcu' },
    ],
    files: [
      {
        id: 'vision-tracker-py',
        label: 'color_tracker_node.py (Python + OpenCV)',
        filename: 'robot_vision/color_tracker_node.py',
        language: 'python',
        code: `import cv2
import numpy as np
import rclpy
from rclpy.node import Node
from rclpy.qos import qos_profile_sensor_data
from sensor_msgs.msg import Image
from geometry_msgs.msg import Twist
from cv_bridge import CvBridge


class VisionTrackerNode(Node):
    def __init__(self):
        super().__init__('vision_tracker_node')
        self.bridge = CvBridge()
        self.kp_yaw = 0.0045  # 像素偏差到角速度的比例增益

        self.img_sub = self.create_subscription(
            Image, '/camera/image_raw', self.on_image, qos_profile_sensor_data
        )
        self.cmd_pub = self.create_publisher(Twist, '/cmd_vel', 10)
        self.debug_pub = self.create_publisher(Image, '/vision/debug_image', 5)
        self.get_logger().info('OpenCV 视觉目标追踪节点已启动')

    def on_image(self, msg: Image):
        # 1. ROS Image 消息转为 OpenCV BGR 矩阵
        frame = self.bridge.imgmsg_to_cv2(msg, desired_encoding='bgr8')
        height, width = frame.shape[:2]

        # 2. 转换到 HSV 色彩空间（相比 RGB 对光照强弱变化更稳健）
        hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
        lower_orange = np.array([8, 120, 100])
        upper_orange = np.array([22, 255, 255])
        mask = cv2.inRange(hsv, lower_orange, upper_orange)

        # 3. 形态学开运算去除背景噪点
        mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
        contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)

        cmd = Twist()
        if contours:
            largest = max(contours, key=cv2.contourArea)
            area = cv2.contourArea(largest)
            if area > 600:
                M = cv2.moments(largest)
                cx = int(M['m10'] / M['m00'])
                cy = int(M['m01'] / M['m00'])

                # 图像中心水平偏差：目标在左则正角速度左转，在右则负角速度右转
                error_x = (width / 2.0) - cx
                cmd.angular.z = float(np.clip(self.kp_yaw * error_x, -0.8, 0.8))
                cmd.linear.x = 0.18 if area < 25000 else 0.0

                cv2.circle(frame, (cx, cy), 10, (0, 255, 0), 2)

        self.cmd_pub.publish(cmd)
        self.debug_pub.publish(self.bridge.cv2_to_imgmsg(frame, encoding='bgr8'))


def main(args=None):
    rclpy.init(args=args)
    node = VisionTrackerNode()
    rclpy.spin(node)
    node.destroy_node()
    rclpy.shutdown()`,
        annotations: [
          {
            id: 'cv1',
            title: 'CvBridge 转换与传感器 QoS',
            startLine: 14,
            endLine: 26,
            explanation:
              '相机驱动同样倾向使用 `BEST_EFFORT` 发布高频图像。通过 `bridge.imgmsg_to_cv2(msg, "bgr8")` 直接获得 OpenCV 原生 BGR 数组。',
          },
          {
            id: 'cv2',
            title: 'HSV 色彩分割 + 形态学去噪',
            startLine: 29,
            endLine: 37,
            explanation:
              '在 RGB 空间里阴影会导致三通道剧烈跳变；转到 HSV 空间后色相（H）相对稳定，配合 `MORPH_OPEN` 开运算可迅速擦除零星杂色噪点。',
          },
          {
            id: 'cv3',
            title: '视觉伺服比例转向 + 防撞面积限速',
            startLine: 40,
            endLine: 56,
            explanation:
              '取最大轮廓质心 `cx`，计算与画面中心 `width/2` 的偏差并乘以 `kp_yaw` 输出角速度；当目标面积 `area >= 25000`（说明已经贴近目标）时自动停步，同时发布 `/vision/debug_image` 供 `rqt_image_view` 远程调试。',
            proTip: '在无显示器的树莓派/Jetson 上，千万别调用 `cv2.imshow()`（会崩溃）！把标注后的图像发回 `/vision/debug_image` 在开发机用 RViz2 查看才是标准做法。',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '启动 USB 摄像头与视觉追踪节点', command: 'ros2 run v4l2_camera v4l2_camera_node & ros2 run robot_vision color_tracker' },
      { label: '在远程开发机实时查看带质心标注的调试图像', command: 'ros2 run rqt_image_view rqt_image_view /vision/debug_image' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '在无桌面环境的机器人机载计算板（如树莓派/Jetson）上调试 OpenCV 节点时，推荐如何查看处理结果？',
        options: [
          '直接调用 cv2.imshow() 弹窗',
          '通过 cv_bridge 将标注帧发布为 /vision/debug_image 话题，在远程电脑用 RViz2 或 rqt_image_view 查看',
          '把每帧像素打印到终端日志',
          '将图像保存成每秒 30 张 BMP 写满 SD 卡',
        ],
        correctIndex: 1,
        explanation: '无显示器环境调用 `cv2.imshow()` 会触发 GUI 异常；发布 ROS 2 调试图像话题既安全又支持压缩传输（image_transport）。',
      },
    ],
  },
];
