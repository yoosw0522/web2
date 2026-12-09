import React from "react";

function WarningBanner(props) {
    if (!props.warning){
        return null;
    }else {
        return <div className="warning-box">경고!</div>
    }
}

export default WarningBanner;