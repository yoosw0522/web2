import React from "react";
import "./Welcome.css";

function Welcome(props) {
    return(
        <div className={`welcome-card ${props.colorClass}`}>
            <h1>안녕하세요~ {props.name}님</h1>
        </div>
    );
}

export default Welcome;