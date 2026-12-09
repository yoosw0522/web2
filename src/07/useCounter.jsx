import React, {useState} from "react";

//Custom Hook(사용자 정의 훅)
function useCounter(initialValue) {
    const [count, setCount] = useState(initialValue);

    const increaseCount = () => {
      setCount((count) => Math.min(count + 1, 10));
    };

    const decreaseCount = () => {
        setCount((count) => Math.max(count - 1, 0));
    };

    return [count, increaseCount, decreaseCount];
}

export default useCounter;