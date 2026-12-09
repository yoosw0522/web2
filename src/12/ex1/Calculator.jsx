import React, {useState} from "react";
import BoilingVerdict from "./BoilingVerdict";
import "./Calculator.css"

function Calculator() {
    const [temperature, setTemperature] = useState('');

    const hadleChange = (event) => {
      setTemperature(event.target.value);
    }
    return(
        <fieldset>
            <legend>섭씨 온도를 입력하세요:</legend>
            <input type="text" value={temperature} onChange={hadleChange}/>
            <BoilingVerdict celsius={parseFloat(temperature)}/>
        </fieldset>
    );
}

export default Calculator;