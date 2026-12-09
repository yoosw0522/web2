import React, {useState} from "react";
import Toolbar from "./Toolbar";
import dog2Img from "./dog2.jpg";
import "./LandingPage.css"

function LandingPage() {
    const [isLoggedIn, setIsLoggedIn] = useState(false);

    const loginClick = ()=>{
        setIsLoggedIn(true);
    }

    const logoutClick = ()=>{
        setIsLoggedIn(false);
    }


    return(
        <div className="page-container">
            <Toolbar isLoggedIn={isLoggedIn} loginClick={loginClick} logoutClick={logoutClick} />
            <hr className="divider" />
            <div className="main-content">
                <div className="title-text">
                    9장 조건부 렌더링<br/>실습 화면입니다.
                </div>
                <img src={dog2Img} className="dog-image" width={200} alt="귀여운 강아지" />
            </div>
        </div>
    );
}

export default LandingPage;