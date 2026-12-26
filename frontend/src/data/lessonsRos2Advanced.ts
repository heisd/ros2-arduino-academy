import type { Lesson } from '../types';

export const ros2AdvancedLessons: Lesson[] = [
  {
    slug: 'ros2-slam-tuning-costmap',
    number: '09',
    track: 'ros2',
    title: 'SLAM Toolbox 建图参数调优与 Nav2 Costmap 工程实战',
    subtitle: '告别地图重影、建图歪斜与狭窄通道卡死，逐行掌握回环检测与代价地图核心 YAML 参数',
    difficulty: '实战',
    duration: '40 分钟',
    summary:
      '很多开发者跑通了 SLAM，却发现建出的走廊地图出现「重影」或转弯后地图漂移，导航时明明有 80cm 宽的门却死活不敢进。90% 的问题都出在 `mapper_params_online_async.yaml` 与 `nav2_params.yaml` 的工程参数调校。本节逐行拆解可直接用于实车部署的生产级 YAML 配置。',
    concepts: ['回环检测 Loop Closure', '扫描匹配权重 Scan Matcher', '足迹轮廓 Footprint', '障碍物膨胀半径 Inflation Radius'],
    architectureFlow: [
      { id: 'n1', label: '/scan & /odom', sublabel: '激光雷达 + 轮式里程计', kind: 'hardware' },
      { id: 'n2', label: 'SLAM Toolbox', sublabel: '位姿图优化 + 回环闭合', kind: 'node' },
      { id: 't1', label: 'Global / Local Costmap', sublabel: '障碍层 + 膨胀代价梯度', kind: 'bus' },
      { id: 'n3', label: 'Nav2 Controller', sublabel: '平滑贴墙避障通行', kind: 'mcu' },
    ],
    files: [
      {
        id: 'slam-toolbox-yaml',
        label: 'mapper_params_online_async.yaml',
        filename: 'robot_nav/config/mapper_params_online_async.yaml',
        language: 'yaml',
        code: `slam_toolbox:
  ros__parameters:
    # 1. 求解器配置：Ceres 非线性最小二乘优化（工业首选）
    solver_plugin: solver_plugins::CeresSolver
    ceres_linear_solver: SPARSE_NORMAL_CHOLESKY
    ceres_loss_function: HuberLoss

    # 2. 坐标系与话题对齐（必须与 TF2 树严格一致）
    odom_frame: odom
    map_frame: map
    base_frame: base_footprint
    scan_topic: /scan
    mode: mapping

    # 3. 关键帧触发阈值：避免静止时塞入冗余扫描拖垮 CPU
    minimum_travel_distance: 0.25    # 移动超过 25cm 才插入新节点
    minimum_travel_heading: 0.20     # 旋转超过 ~11.5° 才插入新节点
    resolution: 0.05                 # 栅格地图分辨率 5cm/像素
    max_laser_range: 12.0            # 截断雷达远距噪点

    # 4. 回环检测（Loop Closure）：消除大场景长走廊累积误差
    do_loop_closing: true
    loop_search_maximum_distance: 4.0
    loop_match_minimum_chain_size: 8
    loop_match_minimum_response_coarse: 0.38
    loop_match_minimum_response_fine: 0.48`,
        annotations: [
          {
            id: 'sl1',
            title: '开启 HuberLoss 鲁棒核抗里程计打滑',
            startLine: 3,
            endLine: 6,
            explanation:
              '默认 `None` 损失函数在遇到单次轮子打滑误匹配时会把整张地图拉歪；改为 `HuberLoss` 能自动抑制异常外点权重，大幅提升建图稳健性。',
          },
          {
            id: 'sl2',
            title: '关键帧步进阈值与雷达有效量程截断',
            startLine: 15,
            endLine: 19,
            explanation:
              '静止不动时没必要狂插关键帧：`minimum_travel_distance: 0.25` 与 `heading: 0.20` 让图优化始终保持轻盈；`max_laser_range` 应设为雷达真实高精度量程（如 8–12m），剔除远处发散点。',
          },
          {
            id: 'sl3',
            title: '调紧回环置信度防止「错误拉扯」',
            startLine: 21,
            endLine: 26,
            explanation:
              '在对称长走廊里，回环阈值过低会把两段相似走廊误认成同一处导致地图瞬间坍缩！适当提高 `loop_match_minimum_response_fine` 至 `0.45–0.55` 可杜绝假回环。',
            proTip: '实车建图时保持低速匀速（vx ≤ 0.25 m/s、wz ≤ 0.4 rad/s）并让机器人绕回起点形成闭环，地图精度可提升一个数量级。',
          },
        ],
      },
      {
        id: 'nav2-costmap-yaml',
        label: 'nav2_costmap_params.yaml (避障核心)',
        filename: 'robot_nav/config/nav2_costmap_params.yaml',
        language: 'yaml',
        code: `local_costmap:
  local_costmap:
    ros__parameters:
      update_frequency: 10.0
      publish_frequency: 5.0
      global_frame: odom
      robot_base_frame: base_link
      rolling_window: true
      width: 4
      height: 4
      resolution: 0.05

      # 1. 精确多边形轮廓（比圆形 robot_radius 更适合过窄门）
      footprint: "[ [0.22, 0.16], [0.22, -0.16], [-0.22, -0.16], [-0.22, 0.16] ]"
      plugins: ["voxel_layer", "inflation_layer"]

      voxel_layer:
        plugin: "nav2_costmap_2d::VoxelLayer"
        observation_sources: scan
        scan:
          topic: /scan
          max_obstacle_height: 2.0
          clearing: true             # 障碍物移走后自动清除旧残影
          marking: true
          data_type: "LaserScan"
          raytrace_max_range: 4.0    # 射线清除距离应略大于标记距离
          obstacle_max_range: 3.5

      inflation_layer:
        plugin: "nav2_costmap_2d::InflationLayer"
        cost_scaling_factor: 3.5     # 越大代价衰减越陡峭，敢贴近通道中心通过
        inflation_radius: 0.42       # 必须略大于机器人外接圆半径（约 0.27m）`,
        annotations: [
          {
            id: 'cm1',
            title: '矩形机器人优先使用 footprint 代替 robot_radius',
            startLine: 13,
            endLine: 14,
            explanation:
              '若长方体底盘粗暴套用外接圆半径，过窄门时会误判为碰撞卡死；填入真实四角坐标 `footprint` 后，Nav2 可精准规划侧身或直行穿过狭窄通道。',
          },
          {
            id: 'cm2',
            title: '动态障碍物清除（raytrace > obstacle）',
            startLine: 23,
            endLine: 27,
            explanation:
              '行人走过机器人前方后如果地图残留「幽灵墙」，往往是 `clearing: true` 未开启或 `raytrace_max_range` 小于 `obstacle_max_range` 导致的。',
          },
          {
            id: 'cm3',
            title: '膨胀半径与代价衰减因子黄金法则',
            startLine: 29,
            endLine: 32,
            explanation:
              '`inflation_radius` 决定障碍物向外扩散的安全缓冲带宽度；调大 `cost_scaling_factor`（如 `3.0~5.0`）会让代价在远离障碍物后迅速下降，机器人在窄道里会自然沿着正中线丝滑穿行。',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '加载自定义调优参数启动 SLAM Toolbox', command: 'ros2 launch slam_toolbox online_async_launch.py slam_params_file:=./robot_nav/config/mapper_params_online_async.yaml' },
      { label: '动态在线微调膨胀半径无需重启 Nav2', command: 'ros2 param set /local_costmap/local_costmap inflation_layer.inflation_radius 0.38' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '当机器人过 80cm 窄门时频繁原地打转不敢通过，最先应检查并调优哪组 Nav2 参数？',
        options: [
          '调大激光雷达波特率',
          '检查 footprint 尺寸、inflation_radius 膨胀半径与 cost_scaling_factor 代价衰减因子',
          '关闭 TF2 静态广播',
          '将 resolution 改为 1.0 米',
        ],
        correctIndex: 1,
        explanation: '膨胀半径过大或衰减过缓会导致门框两侧的高代价区在门中央重叠，规划器认为无路可走；合理设置 footprint 并增大 cost_scaling_factor 可立即解决。',
      },
    ],
  },
  {
    slug: 'ros2-moveit2-arm',
    number: '10',
    track: 'ros2',
    title: 'MoveIt 2 机械臂运动规划：逆运动学（IK）与笛卡尔路径抓取',
    subtitle: '掌握六轴机械臂 MoveGroupInterface、碰撞场景建模与直线末端轨迹规划',
    difficulty: '实战',
    duration: '45 分钟',
    summary:
      '移动机器人靠 Nav2 行走，机械臂靠 **MoveIt 2** 抓取。给定空间目标位姿 `(x, y, z, quaternion)`，MoveIt 2 会自动求解逆运动学（IK），利用 OMPL（RRTConnect / Pilz）规划无碰撞关节轨迹，并支持末端沿严格直线（Cartesian Path）下降抓取物体。',
    concepts: ['MoveGroupInterface C++ API', 'OMPL 运动规划与碰撞检测', '笛卡尔直线插补 Path', 'PlanningScene 障碍桌建模'],
    architectureFlow: [
      { id: 'n1', label: 'Target Pose (6-DoF)', sublabel: '相机识别物体抓取点', kind: 'node' },
      { id: 'n2', label: 'MoveIt 2 IK + OMPL', sublabel: '逆解 + RRTConnect 避障', kind: 'bus' },
      { id: 't1', label: 'JointTrajectory', sublabel: '时间参数化平滑速度曲线', kind: 'topic' },
      { id: 'n3', label: 'ros2_control', sublabel: 'CAN/步进驱动六轴关节', kind: 'mcu' },
    ],
    files: [
      {
        id: 'moveit2-pick-cpp',
        label: 'arm_cartesian_pick.cpp (C++ MoveIt 2)',
        filename: 'arm_control/src/arm_cartesian_pick.cpp',
        language: 'cpp',
        code: `#include <memory>
#include <vector>
#include <rclcpp/rclcpp.hpp>
#include <moveit/move_group_interface/move_group_interface.h>
#include <moveit/planning_scene_interface/planning_scene_interface.h>

int main(int argc, char * argv[]) {
  rclcpp::init(argc, argv);
  auto node = std::make_shared<rclcpp::Node>(
    "arm_cartesian_pick",
    rclcpp::NodeOptions().automatically_declare_parameters_from_overrides(true)
  );
  auto logger = node->get_logger();

  // 1. 启动后台线程自旋，确保 MoveGroup 能持续接收 /joint_states 反馈
  rclcpp::executors::SingleThreadedExecutor executor;
  executor.add_node(node);
  std::thread spinner([&executor]() { executor.spin(); });

  using moveit::planning_interface::MoveGroupInterface;
  MoveGroupInterface move_group(node, "manipulator");
  move_group.setMaxVelocityScalingFactor(0.35);     // 实车调试限速 35%
  move_group.setMaxAccelerationScalingFactor(0.25);

  // 2. 第一阶段：点对点规划移动至目标物体正上方 12cm 预抓取点
  geometry_msgs::msg::Pose pre_grasp;
  pre_grasp.position.x = 0.36;
  pre_grasp.position.y = 0.08;
  pre_grasp.position.z = 0.28;
  pre_grasp.orientation.x = 1.0; // 末端夹爪垂直朝下
  pre_grasp.orientation.w = 0.0;

  move_group.setPoseTarget(pre_grasp);
  MoveGroupInterface::Plan plan;
  if (move_group.plan(plan) == moveit::core::MoveItErrorCode::SUCCESS) {
    RCLCPP_INFO(logger, "预抓取路径规划成功，开始执行...");
    move_group.execute(plan);
  }

  // 3. 第二阶段：笛卡尔直线插补垂直下降 10cm 精准套住目标物体
  std::vector<geometry_msgs::msg::Pose> waypoints;
  geometry_msgs::msg::Pose grasp_pose = pre_grasp;
  grasp_pose.position.z -= 0.10;
  waypoints.push_back(grasp_pose);

  moveit_msgs::msg::RobotTrajectory trajectory;
  const double eef_step = 0.005; // 每 5mm 插值一个高精度位姿点
  double fraction = move_group.computeCartesianPath(waypoints, eef_step, 0.0, trajectory);

  if (fraction > 0.95) {
    RCLCPP_INFO(logger, "笛卡尔直线完成度 %.1f%%，执行下降抓取", fraction * 100.0);
    move_group.execute(trajectory);
  } else {
    RCLCPP_WARN(logger, "笛卡尔规划不完整 (%.1f%%)，可能遇到奇异点或碰撞！", fraction * 100.0);
  }

  rclcpp::shutdown();
  spinner.join();
  return 0;
}`,
        annotations: [
          {
            id: 'mv1',
            title: '独立线程自旋是 MoveGroupInterface 的铁律',
            startLine: 15,
            endLine: 23,
            explanation:
              '`MoveGroupInterface` 内部会同步等待当前关节角度 `/joint_states`。如果在主线程不开启后台 `spinner` 线程，`plan()` 会直接因收不到当前状态而超时报错！同时实车务必设置速度和加速度缩放因子（`0.2~0.35`）。',
          },
          {
            id: 'mv2',
            title: '两段式抓取：先到预抓取点（Pre-Grasp）',
            startLine: 25,
            endLine: 38,
            explanation:
              '工业抓取绝不直接从远端弧线扫向物体（容易撞翻物体），而是先用关节空间 OMPL 规划到正上方安全悬停点。',
          },
          {
            id: 'mv3',
            title: '笛卡尔直线下降 + 路径完成率校验',
            startLine: 40,
            endLine: 55,
            explanation:
              '`computeCartesianPath` 返回值 `fraction` 表示成功规划的路径比例（0.0–1.0）。必须判断 `fraction > 0.95` 再执行，防止机械臂走到一半卡在奇异点或桌面碰撞边界。',
            proTip: '配合 `PlanningSceneInterface::applyCollisionObjects()` 把工作台和墙面注册为碰撞盒，MoveIt 2 会自动绕开桌面绝不砸台！',
          },
        ],
      },
    ],
    terminalCommands: [
      { label: '启动 MoveIt 2 演示环境（含 RViz2 交互规划插件）', command: 'ros2 launch moveit2_tutorials demo.launch.py' },
      { label: '运行 C++ 笛卡尔直线抓取节点', command: 'ros2 run arm_control arm_cartesian_pick' },
    ],
    quiz: [
      {
        id: 'q1',
        question: '在调用 MoveIt 2 的 `computeCartesianPath()` 执行末端直线下降抓取前，为什么要检查返回值 `fraction`？',
        options: [
          'fraction 代表电池剩余电量',
          'fraction 表示成功无碰撞求解的直线路径比例，若远小于 1.0 说明遇到奇异点或障碍阻挡，直接执行会导致抓取偏位',
          'fraction 代表夹爪开合角度',
          'fraction 是 C++ 编译器版本号',
        ],
        correctIndex: 1,
        explanation: '只有当 `fraction` 接近 `1.0`（例如 `> 0.95`）时，才说明整条直线轨迹都合法无碰撞，可以安全下发给关节控制器。',
      },
    ],
  },
];
