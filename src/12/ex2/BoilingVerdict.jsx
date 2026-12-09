import React from "react";

function BoilingVerdict(props) {
    // 100도 이상이면 true, 아니면 false (NaN 방지 포함)
    const isBoiling = !isNaN(props.celsius) && props.celsius >= 100;

    return (
        <div className={`kettle-status ${isBoiling ? "boiling" : "calm"}`}>
            {/* 주전자 그래픽 영역 */}
            <div className="kettle-wrapper">
                {/* 끓을 때 올라오는 수증기 */}
                <div className="steam-container">
                    <span className="steam s1"></span>
                    <span className="steam s2"></span>
                    <span className="steam s3"></span>
                </div>

                {/* 주전자 본체 및 부속 */}
                <div className="kettle-lid"></div>
                <div className="kettle-handle"></div>
                <div className="kettle-spout"></div>
                <div className="kettle-body">
                    {/* 내부 물과 기포 */}
                    <div className="water">
                        <span className="bubble b1"></span>
                        <span className="bubble b2"></span>
                        <span className="bubble b3"></span>
                        <span className="bubble b4"></span>
                        <span className="bubble b5"></span>
                    </div>
                </div>
            </div>

            {/* 상태 안내 문구 */}
            <p className="verdict-text">
                {isBoiling ? "🔥 보글보글! 물이 끓고 있습니다." : "💧 물이 잔잔합니다. (끓지 않음)"}
            </p>
        </div>
    );
}

export default BoilingVerdict;
