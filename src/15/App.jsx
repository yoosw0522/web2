import React, { useEffect, useState } from 'react';
import axios from 'axios';

function App() {
    const [data, setData] = useState('');

    useEffect(() => {
        axios.get('http://localhost:8080/api/hello')
            .then(response => {
                setData(response.data);
            })
            .catch(error => {
                console.error("API 호출 중 오류 발생:", error);
            });
    }, []);

    return (
        <div className="App">
            <header className="App-header">
                <h1>스프링부트와 리액트 연동 예제</h1>
                <p>백엔드에서 받은 데이터: {data}</p>
            </header>
        </div>
    );
}

export default App;