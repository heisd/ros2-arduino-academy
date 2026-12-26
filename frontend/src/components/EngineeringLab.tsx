import React, { useState } from 'react';
import { BatteryCharging, Compass, Sliders } from 'lucide-react';

type CalcTab = 'pwm' | 'diff' | 'adc';

export const EngineeringLab: React.FC = () => {
  const [tab, setTab] = useState<CalcTab>('pwm');

  // 1. Timer PWM Calculator state
  const [timerClkMhz, setTimerClkMhz] = useState(72);
  const [psc, setPsc] = useState(0);
  const [arr, setArr] = useState(3599);

  // 2. Differential-Drive Kinematics state
  const [vx, setVx] = useState(0.35);
  const [wz, setWz] = useState(0.6);
  const [wheelBase, setWheelBase] = useState(0.24);
  const [wheelRadius, setWheelRadius] = useState(0.055);

  // 3. LiPo ADC Voltage Divider state
  const [cells, setCells] = useState(3);
  const [r1Kohm, setR1Kohm] = useState(30);
  const [r2Kohm, setR2Kohm] = useState(7.5);
  const [vref, setVref] = useState(3.3);

  // PWM outputs
  const pwmHz = (timerClkMhz * 1_000_000) / ((Math.max(0, psc) + 1) * (Math.max(1, arr) + 1));
  const pwmKhz = pwmHz / 1000;
  const periodUs = pwmHz > 0 ? 1_000_000 / pwmHz : 0;
  const resBits = Math.log2(Math.max(1, arr) + 1);
  const isSilentMotorBand = pwmHz >= 20_000;

  // Diff-drive outputs
  const vLeft = vx - wz * (wheelBase / 2);
  const vRight = vx + wz * (wheelBase / 2);
  const rpmLeft = (vLeft / (2 * Math.PI * Math.max(0.01, wheelRadius))) * 60;
  const rpmRight = (vRight / (2 * Math.PI * Math.max(0.01, wheelRadius))) * 60;
  const turnRadius = Math.abs(wz) > 0.001 ? vx / wz : Infinity;

  // ADC Divider outputs
  const vFull = cells * 4.2;
  const vNominal = cells * 3.7;
  const vLowAlarm = cells * 3.55;
  const divRatio = (r1Kohm + r2Kohm) / Math.max(0.1, r2Kohm);
  const vPinMax = vFull / divRatio;
  const isPinSafe = vPinMax <= vref * 0.96;

  return (
    <section className="section section-subtle" id="lab-section">
      <div className="container">
        <div className="section-header centered">
          <p className="eyebrow">Interactive Engineering Lab</p>
          <h2 className="section-title">机器人与嵌入式在线工程计算器</h2>
          <p className="section-subtitle">
            写固件、调底盘、画分压电路时随时可用——实时验证参数安全边界，告别手算公式和烧引脚风险。
          </p>
        </div>

        <div className="lab-shell">
          <div className="lab-tabs" role="tablist" aria-label="工程计算工具切换">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'pwm'}
              className={`lab-tab ${tab === 'pwm' ? 'active' : ''}`}
              onClick={() => setTab('pwm')}
            >
              <Sliders size={15} />
              定时器 PWM / PSC / ARR 计算器
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'diff'}
              className={`lab-tab ${tab === 'diff' ? 'active' : ''}`}
              onClick={() => setTab('diff')}
            >
              <Compass size={15} />
              ROS 2 差速底盘运动学逆解
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'adc'}
              className={`lab-tab ${tab === 'adc' ? 'active' : ''}`}
              onClick={() => setTab('adc')}
            >
              <BatteryCharging size={15} />
              锂电池 ADC 分压安全校验
            </button>
          </div>

          {tab === 'pwm' && (
            <div className="lab-grid">
              <div className="lab-controls">
                <div className="lab-field">
                  <div className="lab-field-head">
                    <label htmlFor="pwm-clk">定时器主频 (MHz)</label>
                    <span className="lab-val">{timerClkMhz} MHz</span>
                  </div>
                  <div className="preset-row">
                    {[16, 72, 84, 168, 240].map((mhz) => (
                      <button
                        key={mhz}
                        type="button"
                        className={`filter-chip ${timerClkMhz === mhz ? 'active' : ''}`}
                        onClick={() => setTimerClkMhz(mhz)}
                      >
                        {mhz}MHz
                      </button>
                    ))}
                  </div>
                </div>

                <div className="lab-field">
                  <div className="lab-field-head">
                    <label htmlFor="pwm-psc">预分频器 PSC</label>
                    <span className="lab-val">{psc}</span>
                  </div>
                  <input
                    id="pwm-psc"
                    type="range"
                    min={0}
                    max={255}
                    value={psc}
                    onChange={(e) => setPsc(Number(e.target.value))}
                    className="apple-slider"
                  />
                </div>

                <div className="lab-field">
                  <div className="lab-field-head">
                    <label htmlFor="pwm-arr">自动重装载 ARR</label>
                    <span className="lab-val">{arr}</span>
                  </div>
                  <input
                    id="pwm-arr"
                    type="range"
                    min={99}
                    max={10000}
                    step={10}
                    value={arr}
                    onChange={(e) => setArr(Number(e.target.value))}
                    className="apple-slider"
                  />
                </div>
              </div>

              <div className="lab-results">
                <div className="lab-result-primary">
                  <span className="lab-result-label">输出 PWM 频率 f_pwm</span>
                  <div className="lab-result-big">
                    {pwmKhz >= 1 ? `${pwmKhz.toFixed(2)} kHz` : `${pwmHz.toFixed(1)} Hz`}
                  </div>
                  <span className={`lab-badge ${isSilentMotorBand ? 'ok' : 'warn'}`}>
                    {isSilentMotorBand
                      ? '≥ 20 kHz 超声静音频段，无电机啸叫'
                      : '低于 20 kHz，驱动直流电机可能出现人耳可闻啸叫'}
                  </span>
                </div>

                <div className="lab-submetrics">
                  <div className="lab-mini-box">
                    <span>单周期时长</span>
                    <strong>{periodUs.toFixed(1)} μs</strong>
                  </div>
                  <div className="lab-mini-box">
                    <span>占空比有效精度</span>
                    <strong>{resBits.toFixed(1)} bit ({arr + 1} 级)</strong>
                  </div>
                </div>

                <pre className="lab-code-snippet">
                  {`// STM32 HAL 寄存器推荐值 (f_clk = ${timerClkMhz}MHz)\nhtim1.Init.Prescaler = ${psc};\nhtim1.Init.Period    = ${arr}; // ${pwmKhz.toFixed(2)} kHz`}
                </pre>
              </div>
            </div>
          )}

          {tab === 'diff' && (
            <div className="lab-grid">
              <div className="lab-controls">
                <div className="lab-field">
                  <div className="lab-field-head">
                    <label htmlFor="diff-vx">/cmd_vel linear.x 线速度</label>
                    <span className="lab-val">{vx.toFixed(2)} m/s</span>
                  </div>
                  <input
                    id="diff-vx"
                    type="range"
                    min={-1.2}
                    max={1.2}
                    step={0.05}
                    value={vx}
                    onChange={(e) => setVx(Number(e.target.value))}
                    className="apple-slider"
                  />
                </div>

                <div className="lab-field">
                  <div className="lab-field-head">
                    <label htmlFor="diff-wz">/cmd_vel angular.z 角速度</label>
                    <span className="lab-val">{wz.toFixed(2)} rad/s</span>
                  </div>
                  <input
                    id="diff-wz"
                    type="range"
                    min={-2.5}
                    max={2.5}
                    step={0.05}
                    value={wz}
                    onChange={(e) => setWz(Number(e.target.value))}
                    className="apple-slider"
                  />
                </div>

                <div className="lab-two-inputs">
                  <div className="lab-field">
                    <div className="lab-field-head">
                      <label htmlFor="diff-base">轮距 L (m)</label>
                      <span className="lab-val">{wheelBase.toFixed(2)} m</span>
                    </div>
                    <input
                      id="diff-base"
                      type="range"
                      min={0.12}
                      max={0.6}
                      step={0.01}
                      value={wheelBase}
                      onChange={(e) => setWheelBase(Number(e.target.value))}
                      className="apple-slider"
                    />
                  </div>

                  <div className="lab-field">
                    <div className="lab-field-head">
                      <label htmlFor="diff-rad">轮半径 R (m)</label>
                      <span className="lab-val">{wheelRadius.toFixed(3)} m</span>
                    </div>
                    <input
                      id="diff-rad"
                      type="range"
                      min={0.025}
                      max={0.12}
                      step={0.005}
                      value={wheelRadius}
                      onChange={(e) => setWheelRadius(Number(e.target.value))}
                      className="apple-slider"
                    />
                  </div>
                </div>
              </div>

              <div className="lab-results">
                <div className="lab-submetrics">
                  <div className="lab-mini-box">
                    <span>左轮目标速度 / 转速</span>
                    <strong>{vLeft.toFixed(2)} m/s</strong>
                    <span className="lab-mono-sub">{rpmLeft.toFixed(1)} RPM</span>
                  </div>
                  <div className="lab-mini-box">
                    <span>右轮目标速度 / 转速</span>
                    <strong>{vRight.toFixed(2)} m/s</strong>
                    <span className="lab-mono-sub">{rpmRight.toFixed(1)} RPM</span>
                  </div>
                </div>

                <div className="lab-mini-box" style={{ marginTop: 12 }}>
                  <span>瞬时转弯半径 R_turn = vx / ωz</span>
                  <strong>
                    {Number.isFinite(turnRadius)
                      ? `${Math.abs(turnRadius).toFixed(2)} m (${turnRadius > 0 ? '向左弯' : '向右弯'})`
                      : '∞（直线行驶）'}
                  </strong>
                </div>

                <pre className="lab-code-snippet">
                  {`# Python struct 串口下发预览 (0xAA 0x55 + float32 vL, vR)\nv_left  = ${vLeft.toFixed(3)}  # ${rpmLeft.toFixed(1)} RPM\nv_right = ${vRight.toFixed(3)}  # ${rpmRight.toFixed(1)} RPM`}
                </pre>
              </div>
            </div>
          )}

          {tab === 'adc' && (
            <div className="lab-grid">
              <div className="lab-controls">
                <div className="lab-field">
                  <div className="lab-field-head">
                    <label>锂电池串数（满电 4.2V/节）</label>
                    <span className="lab-val">{cells}S · 满电 {vFull.toFixed(1)}V</span>
                  </div>
                  <div className="preset-row">
                    {[2, 3, 4, 6].map((s) => (
                      <button
                        key={s}
                        type="button"
                        className={`filter-chip ${cells === s ? 'active' : ''}`}
                        onClick={() => setCells(s)}
                      >
                        {s}S ({(s * 3.7).toFixed(1)}V)
                      </button>
                    ))}
                  </div>
                </div>

                <div className="lab-field">
                  <div className="lab-field-head">
                    <label htmlFor="adc-r1">上臂分压电阻 R1 (kΩ)</label>
                    <span className="lab-val">{r1Kohm} kΩ</span>
                  </div>
                  <input
                    id="adc-r1"
                    type="range"
                    min={5}
                    max={100}
                    step={1}
                    value={r1Kohm}
                    onChange={(e) => setR1Kohm(Number(e.target.value))}
                    className="apple-slider"
                  />
                </div>

                <div className="lab-field">
                  <div className="lab-field-head">
                    <label htmlFor="adc-r2">下臂采样电阻 R2 (kΩ)</label>
                    <span className="lab-val">{r2Kohm} kΩ</span>
                  </div>
                  <input
                    id="adc-r2"
                    type="range"
                    min={2}
                    max={30}
                    step={0.5}
                    value={r2Kohm}
                    onChange={(e) => setR2Kohm(Number(e.target.value))}
                    className="apple-slider"
                  />
                </div>

                <div className="lab-field">
                  <div className="lab-field-head">
                    <label>MCU ADC 参考耐压 Vref</label>
                    <span className="lab-val">{vref} V</span>
                  </div>
                  <div className="preset-row">
                    {[3.3, 5.0].map((v) => (
                      <button
                        key={v}
                        type="button"
                        className={`filter-chip ${vref === v ? 'active' : ''}`}
                        onClick={() => setVref(v)}
                      >
                        {v}V ({v === 3.3 ? 'STM32/ESP32' : 'Arduino Uno'})
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="lab-results">
                <div className="lab-result-primary">
                  <span className="lab-result-label">满电时 ADC 引脚最高电压</span>
                  <div className="lab-result-big">{vPinMax.toFixed(2)} V</div>
                  <span className={`lab-badge ${isPinSafe ? 'ok' : 'danger'}`}>
                    {isPinSafe
                      ? `安全裕量充足（< ${vref}V，分压比 ${divRatio.toFixed(2)}:1）`
                      : `危险！已接近或超过 ${vref}V 耐压上限，请增大 R1 或减小 R2！`}
                  </span>
                </div>

                <div className="lab-submetrics">
                  <div className="lab-mini-box">
                    <span>标称电压 / 推荐欠压阈值</span>
                    <strong>{vNominal.toFixed(1)}V / {vLowAlarm.toFixed(1)}V</strong>
                  </div>
                  <div className="lab-mini-box">
                    <span>固件分压还原系数</span>
                    <strong>× {divRatio.toFixed(3)}</strong>
                  </div>
                </div>

                <pre className="lab-code-snippet">
                  {`#define VOLTAGE_DIV_RATIO  ${divRatio.toFixed(3)}f // R1=${r1Kohm}k, R2=${r2Kohm}k\n#define LOW_BATT_ALARM_V   ${vLowAlarm.toFixed(2)}f // ${cells}S 过放保护`}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
