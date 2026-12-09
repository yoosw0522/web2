import React from "react";
import Welcome from "./Welcome";

function WelcomeList() {
    return(
        <div>
            <Welcome name="김인공" colorClass="bg-1" />
            <Welcome name="박폴리" colorClass="bg-2" />
            <Welcome name="이정수" colorClass="bg-3" />
        </div>
    );
}

export default WelcomeList;