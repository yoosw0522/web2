import React, { useState } from 'react';
import Dialog from "./Dialog";
import "./SignUpDialog.css";

function SignUpDialog(props) {
    const [nickname, setNickname] = useState('');

    const handleChange = (event) => {
        setNickname(event.target.value);
    }

    const handleSignUp = () => {
        alert(`어서 오세요, ${nickname}님!`);
    }

    return (
        <Dialog
            title="화성 탐사 프로그램"
            message="닉네임을 입력해 주세요.">
            <div className="Signup-form">
                <input
                    className="Signup-input"
                    value={nickname}
                    onChange={handleChange}
                    placeholder="닉네임 입력"
                />
                <button className="Signup-button" onClick={handleSignUp}>
                    가입하기
                </button>
            </div>
        </Dialog>
    );
}

export default SignUpDialog;