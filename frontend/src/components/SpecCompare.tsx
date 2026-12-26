import React from 'react';

export const SpecCompare: React.FC = () => {
  return (
    <section className="section section-dark" id="specs-section">
      <div className="container">
        <div className="section-header">
          <p className="eyebrow">Engineering Reference</p>
          <h2 className="section-title">上位机通信与嵌入式总线速查表</h2>
          <p className="section-subtitle">
            在机器人系统架构设计阶段，选对 ROS 2 通信原语与下位机硬件总线，能直接决定系统的实时性与抗干扰上限。
          </p>
        </div>

        <div className="spec-grid">
          <div className="spec-panel">
            <h3 className="spec-panel-title">ROS 2 通信机制选型</h3>
            <p className="spec-panel-sub">基于 DDS 中间件的三种核心交互模式</p>
            <table className="spec-table">
              <thead>
                <tr>
                  <th>机制</th>
                  <th>通信模型</th>
                  <th>典型场景</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><span className="spec-mono">Topic</span></td>
                  <td>多对多 · 异步流式</td>
                  <td>/scan 激光雷达、/imu 姿态、/cmd_vel 速度控制流</td>
                </tr>
                <tr>
                  <td><span className="spec-mono">Service</span></td>
                  <td>一对一 · 同步请求/响应</td>
                  <td>重置里程计、开关传感器、参数瞬间触发</td>
                </tr>
                <tr>
                  <td><span className="spec-mono">Action</span></td>
                  <td>目标 + 反馈 + 可取消</td>
                  <td>Nav2 自主导航、机械臂轨迹规划、长时间抓取</td>
                </tr>
                <tr>
                  <td><span className="spec-mono">TF2</span></td>
                  <td>广播刚体变换树</td>
                  <td>map → odom → base_link → laser_frame 坐标换算</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="spec-panel">
            <h3 className="spec-panel-title">嵌入式端硬件总线对比</h3>
            <p className="spec-panel-sub">Arduino / STM32 / ESP32 常用外设连接规范</p>
            <table className="spec-table">
              <thead>
                <tr>
                  <th>总线</th>
                  <th>线数与速率</th>
                  <th>工程实战要点</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><span className="spec-mono">UART</span></td>
                  <td>2 线 (TX/RX) · 115K–3Mbps</td>
                  <td>点对点串口桥接 ROS 2，务必搭配帧头 + CRC8 与 RingBuffer</td>
                </tr>
                <tr>
                  <td><span className="spec-mono">I2C</span></td>
                  <td>2 线 (SDA/SCL) · 100K–400kHz</td>
                  <td>开漏输出需接 2.2kΩ–4.7kΩ 上拉电阻，适合挂载 IMU/OLED</td>
                </tr>
                <tr>
                  <td><span className="spec-mono">SPI</span></td>
                  <td>4 线 · 10–40MHz 全双工</td>
                  <td>推挽高速，核对 CPOL/CPHA 模式，适合屏幕、编码器芯片、Flash</td>
                </tr>
                <tr>
                  <td><span className="spec-mono">CAN</span></td>
                  <td>2 线差分 · 1Mbps 强抗扰</td>
                  <td>工业机械臂与无刷轮毂电机首选，抗电机强电磁干扰</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
};
