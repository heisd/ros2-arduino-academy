import type { Lesson } from '../types';

export const ros2Lessons: Lesson[] = [
  {
    slug: 'ros2-architecture-workspace',
    number: '01',
    track: 'ros2',
    title: 'ROS 2 核心架构与 Colcon 工作空间',
    subtitle: '告别 ROS 1 Master 单点故障，深入理解 DDS 去中心化通信与标准功能包结构',
    difficulty: '入门',
    duration: '20 分钟',
    summary:
      'ROS 2 基于工业级 DDS（Data Distribution Service）中间件构建，节点之间通过自动发现协议直接通信。本节从标准功能包配置（package.xml、setup.py）出发，带你建立规范的 ROS 2 Humble / Jazzy 工程结构。',
    concepts: ['DDS 去中心化发现', 'Colcon 构建系统', 'ament_python / ament_cmake', 'Overlay 环境变量'],
    architectureFlow: [
      { id: 'n1', label: 'Node A', sublabel: '激光雷达驱动', kind: 'node' },
      { id: 't1', label: 'DDS Domain 0', sublabel: '去中心化发现层', kind: 'bus' },
      { id: 'n2', label: 'Node B', sublabel: 'SLAM 建图', kind: 'node' },
      { id: 'n3', label: 'Node C', sublabel: 'Nav2 规划', kind: 'node' },
    ],
    files: [
      {
        id: 'setup-py',
        label: 'setup.py (Python 包入口)',
        filename: 'robot_core/setup.py',
        language: 'python',
        code: `from setuptools import find_packages, setup
import os
from glob import glob

package_name = 'robot_core'

setup(
    name=package_name,
    version='0.1.0',
    packages=find_packages(exclude=['test']),
    data_files=[
        ('share/ament_index/resource_index/packages',
            ['resource/' + package_name]),
        ('share/' + package_name, ['package.xml']),
        # 安装所有 launch 与 config YAML 文件到 install/share 目录
        (os.path.join('share', package_name, 'launch'), glob('launch/*.launch.py')),
        (os.path.join('share', package_name, 'config'), glob('config/*.yaml')),
    ],
    install_requires=['setuptools'],
    zip_safe=True,
    maintainer='RoboStudio',
    description='ROS 2 机器人核心控制功能包',
    license='Apache-2.0',
    entry_points={
        'console_scripts': [
            'velocity_pub = robot_core.velocity_publisher:main',
            'lidar_sub = robot_core.lidar_subscriber:main',
        ],
    },
)`,
        annotations: [
          {
            id: 'a1',
            title: '声明包名与文件搜索工具',
            startLine: 1,
            endLine: 5,
            explanation:
              '引入 `setuptools` 与 `glob`。在 ROS 2 的 `ament_python` 构建体系中，`package_name` 必须与 `package.xml` 中的 `<name>` 完全一致。',
          },
          {
            id: 'a2',
            title: '注册资源文件与 Launch/YAML 配置',
            startLine: 11,
            endLine: 18,
            explanation:
              'Colcon 构建时默认只拷贝 Python 模块，不会拷贝 `launch/` 和 `config/`。必须通过 `data_files` 显式安装到 `install/share/<pkg>`，否则 `ros2 launch` 会报找不到文件。',
            proTip: '使用 `colcon build --symlink-install` 可以用软链接代替拷贝，改完 Python 或 Launch 文件无需重新编译！',
          },
          {
            id: 'a3',
            title: '注册可执行节点入口（console_scripts）',
            startLine: 24,
            endLine: 29,
            explanation:
              '格式为 `可执行命令名 = 包名.文件名:入口函数`。注册后即可通过 `ros2 run robot_core velocity_pub` 直接启动该节点。',
          },
        ],
      },
      {
        id: 'package-xml',
        label: 'package.xml (依赖清单)',
        filename: 'robot_core/package.xml',
        language: 'xml',
        code: `<?xml version="1.0"?>
<?xml-model href="http://download.ros.org/schema/package_format3.xsd" schematypens="http://www.w3.org/2001/XMLSchema"?>
<package format="3">
  <name>robot_core</name>
  <version>0.1.0</version>
  <description>ROS 2 机器人核心控制功能包</description>
  <maintainer email="dev@robostudio.io">RoboStudio</maintainer>
  <license>Apache-2.0</license>

  <!-- 运行期核心依赖 -->
  <exec_depend>rclpy</exec_depend>
  <exec_depend>geometry_msgs</exec_depend>
  <exec_depend>sensor_msgs</exec_depend>
  <exec_depend>ros2launch</exec_depend>

  <export>
    <build_type>ament_python</build_type>
  </export>
</package>`,
        annotations: [
          {
            id: 'p1',
            title: 'Format 3 规范清单',
            startLine: 3,
            endLine: 8,
            explanation:
              'ROS 2 统一采用 Package Format 3 标准，定义包名称、版本和开源协议，`rosdep` 工具会解析此文件自动安装缺失的系统依赖。',
          },
          {
            id: 'p2',
            title: '声明标准消息与客户端库依赖',
            startLine: 11,
            endLine: 14,
            explanation:
              '`rclpy` 是 Python 客户端库，`geometry_msgs` 包含速度指令 `Twist`，`sensor_msgs` 包含激光雷达 `LaserScan` 和 IMU 数据结构。',
          },
          {
            id: 'p3',
            title: '指定构建类型为 ament_python',
            startLine: 16,
            endLine: 18,
            explanation:
              '告知 Colcon 这是纯 Python 功能包；若为 C++ 功能包，则应写 `ament_cmake` 并配套 `CMakeLists.txt`。',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '创建工作空间与功能包', command: 'mkdir -p ~/ros2_ws/src && cd ~/ros2_ws/src && ros2 pkg create --build-type ament_python robot_core --dependencies rclpy geometry_msgs' },
      { label: '使用软链接模式编译', command: 'cd ~/ros2_ws && colcon build --symlink-install' },
      { label: '激活工作空间环境变量', command: 'source ~/ros2_ws/install/setup.bash' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '为什么在开发 Python 节点时推荐使用 `colcon build --symlink-install`？',
        options: [
          '可以跳过语法检查加速运行',
          '将源文件通过符号链接映射到 install 目录，修改脚本后无需重新编译',
          '自动将 Python 代码编译为 C++ 二进制',
          '强制开启多线程 DDS 通信',
        ],
        correctIndex: 1,
        explanation: '软链接安装后，`install/` 指向 `src/` 里的源文件，修改 Python 或 Launch 文件保存后立即生效。',
      },
      {
        id: 'q2',
        question: 'ROS 2 相比 ROS 1 最核心的架构升级是什么？',
        options: [
          '不再支持 C++ 语言',
          '移除 roscore 单点 Master，底层引入去中心化的 DDS 通信中间件',
          '只能在 Windows 平台运行',
          '取消了 Topic 发布订阅机制',
        ],
        correctIndex: 1,
        explanation: 'ROS 2 基于 DDS 标准实现节点自动发现与灵活的 QoS 策略，彻底消除了 ROS 1 中 roscore 宕机导致全系统瘫痪的隐患。',
      },
    ],
  },
  {
    slug: 'ros2-topic-pubsub',
    number: '02',
    track: 'ros2',
    title: 'Topic 发布与订阅（Python & C++ 对照）',
    subtitle: '掌握高频传感器数据与速度指令的异步流式通信与 QoS 服务质量策略',
    difficulty: '入门',
    duration: '30 分钟',
    summary:
      'Topic 是 ROS 2 中最核心的多对多异步数据总线，常用于发布 `/cmd_vel` 速度指令、订阅 `/scan` 激光雷达扫描。本节同时提供 `rclpy`（Python）与 `rclcpp`（C++）完整源码，并重点解析工业机器人中极其关键的 QoS 配置。',
    concepts: ['Publisher / Subscriber', 'QoS Reliability & History', 'Timer 回调驱动', 'Twist 速度消息'],
    architectureFlow: [
      { id: 'n1', label: 'velocity_pub', sublabel: '10Hz 定时发布', kind: 'node' },
      { id: 't1', label: '/cmd_vel', sublabel: 'geometry_msgs/Twist', kind: 'topic' },
      { id: 'n2', label: 'chassis_driver', sublabel: '底盘执行订阅', kind: 'node' },
    ],
    files: [
      {
        id: 'py-pubsub',
        label: 'Python (rclpy)',
        filename: 'velocity_publisher.py',
        language: 'python',
        code: `import rclpy
from rclpy.node import Node
from rclpy.qos import QoSProfile, ReliabilityPolicy, HistoryPolicy
from geometry_msgs.msg import Twist


class VelocityPublisher(Node):
    def __init__(self):
        super().__init__('velocity_publisher')

        # 1. 配置 QoS：控制指令要求可靠送达，队列保留最新 10 帧
        cmd_qos = QoSProfile(
            reliability=ReliabilityPolicy.RELIABLE,
            history=HistoryPolicy.KEEP_LAST,
            depth=10,
        )

        # 2. 创建发布者：话题 /cmd_vel，消息类型 Twist
        self.publisher_ = self.create_publisher(Twist, '/cmd_vel', cmd_qos)

        # 3. 创建 10Hz 定时器（每 0.1 秒触发一次回调）
        self.timer_ = self.create_timer(0.1, self.publish_velocity)
        self.step_count = 0
        self.get_logger().info('速度控制节点已启动，准备发布 /cmd_vel')

    def publish_velocity(self):
        msg = Twist()
        # 线速度 0.25 m/s 前进，角速度 0.4 rad/s 逆时针画圆
        msg.linear.x = 0.25
        msg.angular.z = 0.40

        self.publisher_.publish(msg)
        self.step_count += 1
        if self.step_count % 10 == 0:
            self.get_logger().info(
                f'已发布 #{self.step_count}: vx={msg.linear.x:.2f} m/s, wz={msg.angular.z:.2f} rad/s'
            )


def main(args=None):
    rclpy.init(args=args)
    node = VelocityPublisher()
    try:
        rclpy.spin(node)
    except KeyboardInterrupt:
        pass
    finally:
        node.destroy_node()
        rclpy.shutdown()`,
        annotations: [
          {
            id: 'r1',
            title: '继承 rclpy.node.Node 基类',
            startLine: 7,
            endLine: 9,
            explanation:
              'ROS 2 强烈推荐面向对象写法：继承 `Node` 并在 `super().__init__("节点名")` 中注册全局唯一的节点标识。',
          },
          {
            id: 'r2',
            title: '定制 QoS 服务质量策略',
            startLine: 11,
            endLine: 16,
            explanation:
              '控制类指令（如 `/cmd_vel`）设为 `RELIABLE` 确保不丢包；而高频激光雷达或相机图像流通常设为 `BEST_EFFORT`，宁可丢弃旧帧也绝不阻塞实时性。',
            proTip: '发布者与订阅者的 QoS 必须兼容！如果发布者是 BEST_EFFORT 而订阅者要求 RELIABLE，两者将静默失联。',
          },
          {
            id: 'r3',
            title: '非阻塞定时器回调（替代 while + sleep）',
            startLine: 21,
            endLine: 35,
            explanation:
              '通过 `create_timer(0.1, callback)` 让执行器在主循环中精准调度，避免在回调里写死循环或 `time.sleep()` 堵塞其它订阅回调。',
          },
          {
            id: 'r4',
            title: '标准生命周期管理与优雅退出',
            startLine: 40,
            endLine: 49,
            explanation:
              '`rclpy.spin(node)` 持续阻塞并分发事件；捕获 `Ctrl+C`（KeyboardInterrupt）后调用 `destroy_node()` 和 `shutdown()` 释放 DDS 句柄。',
          },
        ],
      },
      {
        id: 'cpp-pubsub',
        label: 'C++ (rclcpp)',
        filename: 'velocity_publisher.cpp',
        language: 'cpp',
        code: `#include <chrono>
#include <memory>
#include "rclcpp/rclcpp.hpp"
#include "geometry_msgs/msg/twist.hpp"

using namespace std::chrono_literals;

class VelocityPublisher : public rclcpp::Node {
public:
  VelocityPublisher() : Node("velocity_publisher_cpp"), count_(0) {
    auto qos = rclcpp::QoS(rclcpp::KeepLast(10)).reliable();
    publisher_ = this->create_publisher<geometry_msgs::msg::Twist>("/cmd_vel", qos);

    // 使用 Lambda 绑定 100ms 定时器回调，零 std::bind 额外开销
    timer_ = this->create_wall_timer(100ms, [this]() {
      auto msg = geometry_msgs::msg::Twist();
      msg.linear.x = 0.25;
      msg.angular.z = 0.40;
      publisher_->publish(msg);

      if (++count_ % 10 == 0) {
        RCLCPP_INFO(this->get_logger(), "Publish #%zu: vx=%.2f, wz=%.2f",
                    count_, msg.linear.x, msg.angular.z);
      }
    });
  }

private:
  rclcpp::Publisher<geometry_msgs::msg::Twist>::SharedPtr publisher_;
  rclcpp::TimerBase::SharedPtr timer_;
  size_t count_;
};

int main(int argc, char * argv[]) {
  rclcpp::init(argc, argv);
  rclcpp::spin(std::make_shared<VelocityPublisher>());
  rclcpp::shutdown();
  return 0;
}`,
        annotations: [
          {
            id: 'c1',
            title: '现代 C++17 时间字面量与智能指针',
            startLine: 1,
            endLine: 6,
            explanation:
              '引入 `<chrono>` 与 `std::chrono_literals`，可以直接写 `100ms` 设定周期；所有 ROS 2 句柄均使用 `SharedPtr` 进行安全内存管理。',
          },
          {
            id: 'c2',
            title: '模板发布者与 Lambda 回调',
            startLine: 11,
            endLine: 25,
            explanation:
              '相比老旧的 `std::bind`，现代 `rclcpp` 推荐使用 `[this]()` Lambda 捕获，代码更紧凑且利于编译器内联优化。',
            proTip: '在高频（>100Hz）点云或运动控制循环中，C++ 节点搭配 Intra-Process 零拷贝通信可将延迟压低至微秒级。',
          },
          {
            id: 'c3',
            title: 'std::make_shared 启动节点自旋',
            startLine: 34,
            endLine: 39,
            explanation:
              '通过 `std::make_shared<VelocityPublisher>()` 在堆上创建节点并交由 `rclcpp::spin` 驱动事件循环。',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '运行发布节点', command: 'ros2 run robot_core velocity_pub' },
      { label: '实时监听 /cmd_vel 话题数据', command: 'ros2 topic echo /cmd_vel' },
      { label: '检查话题频率与 QoS 详情', command: 'ros2 topic info /cmd_vel --verbose && ros2 topic hz /cmd_vel' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '当发布者 QoS 为 BEST_EFFORT，而订阅者 QoS 为 RELIABLE 时会发生什么？',
        options: [
          '自动降级为 BEST_EFFORT 正常通信',
          'QoS 不兼容，两者无法建立匹配连接，订阅者收不到任何消息',
          'ROS 2 自动重启发布者节点',
          '延迟增加 10 倍但仍能收到数据',
        ],
        correctIndex: 1,
        explanation: 'DDS 遵循 RxO（Request vs Offered）原则：提供方（Publisher）的能力必须大于等于请求方（Subscriber）的要求。',
      },
    ],
  },
  {
    slug: 'ros2-service-action',
    number: '03',
    track: 'ros2',
    title: 'Service 同步服务与 Action 长任务反馈',
    subtitle: '区分瞬间请求（开关/标定）与耗时可取消任务（自主导航/机械臂抓取）',
    difficulty: '进阶',
    duration: '35 分钟',
    summary:
      'Topic 适合单向数据流，但当你希望「重置里程计并等待成功回执」时，应当使用 Service；而当任务耗时数秒甚至数分钟（例如移动 5 米并实时汇报进度、中途允许紧急取消）时，ROS 2 的 Action 机制则是最佳选择。',
    concepts: ['Service Request/Response', 'Action Goal/Feedback/Result', 'Async Future 非阻塞调用', 'Goal Cancellation 急停机制'],
    architectureFlow: [
      { id: 'n1', label: 'Action Client', sublabel: '发送目标距离 3.0m', kind: 'node' },
      { id: 't1', label: 'Goal & Cancel', sublabel: '双工 Service 通道', kind: 'bus' },
      { id: 't2', label: 'Feedback Stream', sublabel: '实时进度百分比', kind: 'topic' },
      { id: 'n2', label: 'Action Server', sublabel: '底盘运动控制器', kind: 'node' },
    ],
    files: [
      {
        id: 'action-server',
        label: 'Action Server (Python)',
        filename: 'move_action_server.py',
        language: 'python',
        code: `import time
import rclpy
from rclpy.node import Node
from rclpy.action import ActionServer, CancelResponse, GoalResponse
from rclpy.callback_groups import ReentrantCallbackGroup
from rclpy.executors import MultiThreadedExecutor
from example_interfaces.action import Fibonacci


class MoveActionServer(Node):
    def __init__(self):
        super().__init__('move_action_server')
        # 使用可重入回调组，允许执行任务的同时响应取消请求
        self.cb_group = ReentrantCallbackGroup()
        self._action_server = ActionServer(
            self,
            Fibonacci,
            'execute_trajectory',
            execute_callback=self.execute_callback,
            goal_callback=self.goal_callback,
            cancel_callback=self.cancel_callback,
            callback_group=self.cb_group,
        )
        self.get_logger().info('轨迹规划 Action Server 已就绪')

    def goal_callback(self, goal_request):
        if goal_request.order <= 0 or goal_request.order > 20:
            self.get_logger().warn('拒绝越界目标请求')
            return GoalResponse.REJECT
        return GoalResponse.ACCEPT

    def cancel_callback(self, goal_handle):
        self.get_logger().warn('收到急停取消指令，正在安全中止任务')
        return CancelResponse.ACCEPT

    def execute_callback(self, goal_handle):
        feedback_msg = Fibonacci.Feedback()
        feedback_msg.sequence = [0, 1]

        for i in range(1, goal_handle.request.order):
            # 关键：每一步轮询是否被客户端取消
            if goal_handle.is_cancel_requested:
                goal_handle.canceled()
                result = Fibonacci.Result()
                result.sequence = feedback_msg.sequence
                return result

            feedback_msg.sequence.append(
                feedback_msg.sequence[i] + feedback_msg.sequence[i - 1]
            )
            goal_handle.publish_feedback(feedback_msg)
            time.sleep(0.4)

        goal_handle.succeed()
        result = Fibonacci.Result()
        result.sequence = feedback_msg.sequence
        return result


def main(args=None):
    rclpy.init(args=args)
    node = MoveActionServer()
    executor = MultiThreadedExecutor()
    executor.add_node(node)
    try:
        executor.spin()
    finally:
        node.destroy_node()
        rclpy.shutdown()`,
        annotations: [
          {
            id: 'ac1',
            title: '可重入回调组 + 多线程执行器',
            startLine: 13,
            endLine: 23,
            explanation:
              '新手最常踩的坑：使用默认单线程执行器时，`execute_callback` 阻塞会导致 `cancel_callback` 永远无法触发！必须搭配 `ReentrantCallbackGroup` 与 `MultiThreadedExecutor`。',
            proTip: '在真实机器人开发中，任何涉及急停取消的 Action Server 都必须启用多线程执行器。',
          },
          {
            id: 'ac2',
            title: '目标合法性前置校验（goal_callback）',
            startLine: 26,
            endLine: 30,
            explanation:
              '在正式执行运动之前先校验参数边界（例如目标速度、坐标是否在安全范围内），非法目标直接返回 `GoalResponse.REJECT`。',
          },
          {
            id: 'ac3',
            title: '循环检测取消标志并发布实时进度',
            startLine: 40,
            endLine: 52,
            explanation:
              '每次控制周期检查 `goal_handle.is_cancel_requested`，若被取消则立即调用 `goal_handle.canceled()` 安全退出；否则通过 `publish_feedback` 持续推送进度。',
          },
        ],
      },
      {
        id: 'service-server',
        label: 'Service Server (Python)',
        filename: 'reset_odom_service.py',
        language: 'python',
        code: `import rclpy
from rclpy.node import Node
from std_srvs.srv import Trigger


class ResetOdomService(Node):
    def __init__(self):
        super().__init__('reset_odom_service')
        self.srv = self.create_service(
            Trigger, '/chassis/reset_odom', self.handle_reset
        )
        self.odom_x = 4.25
        self.get_logger().info('里程计重置服务 /chassis/reset_odom 已启动')

    def handle_reset(self, request, response):
        prev_x = self.odom_x
        self.odom_x = 0.0
        response.success = True
        response.message = f'里程计已清零（原坐标 x={prev_x:.2f}m）'
        self.get_logger().info(response.message)
        return response


def main(args=None):
    rclpy.init(args=args)
    node = ResetOdomService()
    rclpy.spin(node)
    node.destroy_node()
    rclpy.shutdown()`,
        annotations: [
          {
            id: 'sv1',
            title: '使用标准 Trigger 服务类型',
            startLine: 9,
            endLine: 11,
            explanation:
              '`std_srvs/srv/Trigger` 无需输入参数，返回 `bool success` 与 `string message`，非常适合传感器标定、里程计清零、急停复位等操作。',
          },
          {
            id: 'sv2',
            title: '填充响应对象并返回',
            startLine: 15,
            endLine: 21,
            explanation:
              'ROS 2 服务回调必须返回 `response` 对象，否则客户端会一直挂起等待超时。切勿在服务回调内执行超过数百毫秒的阻塞操作。',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '命令行触发 Service 测试', command: 'ros2 service call /chassis/reset_odom std_srvs/srv/Trigger "{}"' },
      { label: '命令行发送 Action 目标并实时查看 Feedback', command: 'ros2 action send_goal /execute_trajectory example_interfaces/action/Fibonacci "{order: 8}" --feedback' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '为什么 Action Server 通常需要搭配 `MultiThreadedExecutor` 和 `ReentrantCallbackGroup`？',
        options: [
          '为了减少内存占用',
          '避免执行耗时任务时阻塞取消（Cancel）回调的响应',
          'Python 不支持单线程运行 ROS 2',
          '为了提高终端日志打印速度',
        ],
        correctIndex: 1,
        explanation: '单线程执行器一次只能执行一个回调，若 execute_callback 正在循环中，cancel_callback 必须等待它结束才能运行，从而导致无法中途取消。',
      },
    ],
  },
  {
    slug: 'ros2-tf2-urdf-launch',
    number: '04',
    track: 'ros2',
    title: 'TF2 坐标变换、URDF 建模与 Launch 编排',
    subtitle: '构建激光雷达到底盘的刚体坐标树，并用一行命令拉起整套机器人系统',
    difficulty: '进阶',
    duration: '35 分钟',
    summary:
      '机器人上的激光雷达、相机、轮子各自拥有独立坐标系。TF2 负责实时维护整棵坐标变换树（如 `map → odom → base_link → laser_frame`），而 Python Launch 系统让你能够通过配置文件一键启动并注入所有节点参数。',
    concepts: ['TF2 静态/动态广播', 'URDF 关节与连杆', 'Python Launch 文件', 'YAML 参数注入'],
    architectureFlow: [
      { id: 'n1', label: 'map', sublabel: '世界地图原点', kind: 'node' },
      { id: 'n2', label: 'odom', sublabel: '轮式里程计', kind: 'node' },
      { id: 'n3', label: 'base_link', sublabel: '机器人几何中心', kind: 'hardware' },
      { id: 'n4', label: 'laser_frame', sublabel: '顶部 LiDAR (+0.18m)', kind: 'mcu' },
    ],
    files: [
      {
        id: 'tf2-static',
        label: 'TF2 静态坐标广播 (Python)',
        filename: 'static_lidar_tf.py',
        language: 'python',
        code: `import math
import rclpy
from rclpy.node import Node
from geometry_msgs.msg import TransformStamped
from tf2_ros.static_transform_broadcaster import StaticTransformBroadcaster


class LidarStaticTF(Node):
    def __init__(self):
        super().__init__('lidar_static_tf')
        self.broadcaster = StaticTransformBroadcaster(self)

        # 声明可从 YAML 动态覆盖的参数
        self.declare_parameter('lidar_x', 0.08)
        self.declare_parameter('lidar_z', 0.18)
        self.publish_static_tf()

    def publish_static_tf(self):
        t = TransformStamped()
        t.header.stamp = self.get_clock().now().to_msg()
        t.header.frame_id = 'base_link'
        t.child_frame_id = 'laser_frame'

        # 平移偏移（单位：米）
        t.transform.translation.x = self.get_parameter('lidar_x').value
        t.transform.translation.y = 0.0
        t.transform.translation.z = self.get_parameter('lidar_z').value

        # 绕 Z 轴旋转 180° 对应的四元数 (roll=0, pitch=0, yaw=pi)
        yaw = math.pi
        t.transform.rotation.x = 0.0
        t.transform.rotation.y = 0.0
        t.transform.rotation.z = math.sin(yaw / 2.0)
        t.transform.rotation.w = math.cos(yaw / 2.0)

        self.broadcaster.sendTransform(t)
        self.get_logger().info('已广播静态 TF: base_link -> laser_frame')


def main(args=None):
    rclpy.init(args=args)
    node = LidarStaticTF()
    rclpy.spin(node)
    node.destroy_node()
    rclpy.shutdown()`,
        annotations: [
          {
            id: 'tf1',
            title: 'StaticTransformBroadcaster 锁存机制',
            startLine: 11,
            endLine: 15,
            explanation:
              '静态广播器发布到 `/tf_static` 并自动采用 `TRANSIENT_LOCAL` QoS：只需发送一次，后续任何新加入的节点（如 RViz2）都会自动收到这份历史变换。',
          },
          {
            id: 'tf2',
            title: '父子坐标系层级与单位规范',
            startLine: 19,
            endLine: 27,
            explanation:
              'ROS 2 严格遵循 REP-103 国际标准：长度用米（m）、角度用弧度（rad）、右手坐标系（X 向前、Y 向左、Z 向上）。',
          },
          {
            id: 'tf3',
            title: '四元数姿态表示（避免万向节死锁）',
            startLine: 29,
            endLine: 35,
            explanation:
              'TF2 使用四元数 (x, y, z, w) 描述 3D 旋转。仅绕 Z 轴偏航 ψ 时，可简化为 z = sin(ψ/2), w = cos(ψ/2)。',
          },
        ],
      },
      {
        id: 'launch-py',
        label: 'robot_bringup.launch.py',
        filename: 'launch/robot_bringup.launch.py',
        language: 'python',
        code: `import os
from ament_index_python.packages import get_package_share_directory
from launch import LaunchDescription
from launch.actions import DeclareLaunchArgument
from launch.substitutions import LaunchConfiguration
from launch_ros.actions import Node


def generate_launch_description():
    pkg_share = get_package_share_directory('robot_core')
    params_file = os.path.join(pkg_share, 'config', 'robot_params.yaml')

    use_sim_time = LaunchConfiguration('use_sim_time', default='false')

    return LaunchDescription([
        DeclareLaunchArgument(
            'use_sim_time',
            default_value='false',
            description='在 Gazebo 仿真环境中使用 /clock 时钟',
        ),
        Node(
            package='robot_core',
            executable='lidar_static_tf',
            name='lidar_static_tf',
            output='screen',
            parameters=[params_file, {'use_sim_time': use_sim_time}],
        ),
        Node(
            package='robot_core',
            executable='chassis_bridge',
            name='chassis_bridge',
            output='screen',
            parameters=[{'serial_port': '/dev/ttyACM0', 'baud_rate': 115200}],
            respawn=True,
            respawn_delay=2.0,
        ),
    ])`,
        annotations: [
          {
            id: 'ln1',
            title: '动态定位功能包安装路径',
            startLine: 10,
            endLine: 13,
            explanation:
              '不要硬编码 `/home/user/...` 绝对路径！使用 `get_package_share_directory` 确保代码在任何开发机或树莓派上均可无缝运行。',
          },
          {
            id: 'ln2',
            title: '仿真时钟参数与 YAML 注入',
            startLine: 16,
            endLine: 27,
            explanation:
              '通过 `DeclareLaunchArgument` 暴露命令行开关，启动仿真时只需附加 `use_sim_time:=true` 即可同步 Gazebo 时间。',
          },
          {
            id: 'ln3',
            title: '工业级节点守护（respawn 自动拉起）',
            startLine: 28,
            endLine: 36,
            explanation:
              '当 USB 串口偶发抖动导致底盘驱动退出时，设置 `respawn=True` 可在 2 秒后自动重新拉起节点，大幅提升现场稳定性。',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '一键启动整套机器人系统', command: 'ros2 launch robot_core robot_bringup.launch.py use_sim_time:=false' },
      { label: '生成并查看 TF2 坐标树 PDF', command: 'ros2 run tf2_tools view_frames' },
    ],
    quiz: [
      {
        id: 'q1',
        question: 'ROS 2 REP-103 坐标系标准中，机器人正前方对应哪个坐标轴？',
        options: ['+Z 轴', '+Y 轴', '+X 轴', '-X 轴'],
        correctIndex: 2,
        explanation: '遵循右手定则：+X 指向机器人正前方，+Y 指向左侧，+Z 垂直向上。',
      },
    ],
  },
  {
    slug: 'ros2-nav2-slam',
    number: '05',
    track: 'ros2',
    title: 'Nav2 自主导航与 SLAM 建图避障',
    subtitle: '结合激光雷达安全护盾节点与 Nav2 Simple Commander 实现全自动巡航',
    difficulty: '实战',
    duration: '40 分钟',
    summary:
      '从扫描建图（SLAM Toolbox）到自主路径规划（Nav2），机器人不仅需要全局 A*/Smac 规划，还需要毫秒级响应的本地避障安全层。本节带你编写可直接部署在实车上的安全避障节点，并演示如何用 Python 代码向 Nav2 下发多点巡航航点。',
    concepts: ['LaserScan 扇区检测', 'Nav2 BasicNavigator', '全局/局部代价地图 Costmap', 'DWB / MPPI 局部控制器'],
    architectureFlow: [
      { id: 'n1', label: '2D LiDAR', sublabel: '/scan 360° 测距', kind: 'hardware' },
      { id: 't1', label: 'Costmap 2D', sublabel: '障碍物膨胀层', kind: 'bus' },
      { id: 'n2', label: 'Nav2 Planner', sublabel: '全局+局部规划', kind: 'node' },
      { id: 'n3', label: 'Safety Shield', sublabel: '急停保护输出 /cmd_vel', kind: 'mcu' },
    ],
    files: [
      {
        id: 'safety-shield',
        label: '激光雷达防碰撞安全节点 (Python)',
        filename: 'lidar_safety_node.py',
        language: 'python',
        code: `import math
import rclpy
from rclpy.node import Node
from rclpy.qos import qos_profile_sensor_data
from sensor_msgs.msg import LaserScan
from geometry_msgs.msg import Twist


class LidarSafetyNode(Node):
    def __init__(self):
        super().__init__('lidar_safety_node')
        self.stop_dist = 0.45  # 前方 45cm 内触发紧急制动

        # 激光雷达话题必须使用 SensorData QoS（Best Effort）
        self.scan_sub = self.create_subscription(
            LaserScan, '/scan', self.scan_callback, qos_profile_sensor_data
        )
        self.cmd_pub = self.create_publisher(Twist, '/cmd_vel', 10)
        self.get_logger().info(f'激光雷达安全避障节点已启动（制动阈值 {self.stop_dist}m）')

    def scan_callback(self, msg: LaserScan):
        # 筛选前方 ±30° 扇区内的有效激光点
        front_ranges = []
        for idx, dist in enumerate(msg.ranges):
            if not math.isfinite(dist) or dist < msg.range_min or dist > msg.range_max:
                continue
            angle_deg = math.degrees(msg.angle_min + idx * msg.angle_increment)
            if -30.0 <= angle_deg <= 30.0:
                front_ranges.append(dist)

        min_front = min(front_ranges) if front_ranges else float('inf')

        cmd = Twist()
        if min_front < self.stop_dist:
            # 前方存在障碍物：停止前进并原地左转避障
            cmd.linear.x = 0.0
            cmd.angular.z = 0.55
            self.get_logger().warn(f'前方障碍物仅 {min_front:.2f}m，执行原地避障！')
        else:
            # 通道畅通：安全巡航
            cmd.linear.x = 0.22
            cmd.angular.z = 0.0

        self.cmd_pub.publish(cmd)


def main(args=None):
    rclpy.init(args=args)
    node = LidarSafetyNode()
    rclpy.spin(node)
    node.destroy_node()
    rclpy.shutdown()`,
        annotations: [
          {
            id: 'nv1',
            title: '使用内置 qos_profile_sensor_data 订阅雷达',
            startLine: 14,
            endLine: 17,
            explanation:
              '大多数激光雷达（RPLiDAR、YDLIDAR、Livox）发布 `/scan` 时采用 `BEST_EFFORT`。直接使用 ROS 2 内置的 `qos_profile_sensor_data` 是最稳妥的做法。',
          },
          {
            id: 'nv2',
            title: '过滤 NaN / Inf 噪点并计算扇区角度',
            startLine: 23,
            endLine: 30,
            explanation:
              '激光雷达打到玻璃或超量程时会返回 `inf` 或 `nan`。务必通过 `math.isfinite()` 与量程范围双重清洗，再通过 `angle_min + idx * angle_increment` 精确换算角度。',
          },
          {
            id: 'nv3',
            title: '反应式安全决策输出',
            startLine: 33,
            endLine: 44,
            explanation:
              '当正前方 ±30° 内最近障碍物小于 0.45m 时立即将线速度清零并施加偏航角速度，防止碰撞。',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '启动 SLAM Toolbox 实时建图', command: 'ros2 launch slam_toolbox online_async_launch.py use_sim_time:=false' },
      { label: '保存建好的栅格地图（PGM + YAML）', command: 'ros2 run nav2_map_server map_saver_cli -f ~/maps/office_map' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '处理 `LaserScan.ranges` 数组前，为什么必须调用 `math.isfinite(dist)` 过滤？',
        options: [
          '激光雷达返回的是字符串类型',
          '无回波或超量程测量值常为 inf 或 nan，直接取最小值或参与运算会导致控制逻辑异常',
          '为了把米换算成毫米',
          '提高雷达扫描转速',
        ],
        correctIndex: 1,
        explanation: '激光打到吸光表面或超出最大量程时驱动会填充 `inf` 或 `nan`，未清洗直接运算会导致 NaN 传播到速度指令中。',
      },
    ],
  },
];
