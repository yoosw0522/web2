import React from "react";
import ConfirmDialog from "./ConfirmDialog";
import Clock from "../Clock";

function ConfirmDialogs(props) {
    return(
        <div>
            <Clock/><br/>
            <ConfirmDialog>내용</ConfirmDialog><br/><br/>
            <ConfirmDialog>설명</ConfirmDialog><br/><br/>
            <ConfirmDialog>전공</ConfirmDialog>
        </div>
    )
}

export default ConfirmDialogs;



