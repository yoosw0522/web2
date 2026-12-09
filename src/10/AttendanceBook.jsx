import React from "react";
const students = [
    {
        id: 1,
        name: "장원영"
    },
    {
        id: 2,
        name: "안유진"
    },
    {
        id: 3,
        name: "김리즈"
    },
    {
        id: 4,
        name: "박레이"
    },
    {
        id: 5,
        name: "이가을"
    },
    {
        id: 6,
        name: "최이서"
    }
];

function AttendanceBook() {

    return(
        <ul>
            {students.map((student, index) => {
                    return <li key={index}>{student.name}</li>
                }
            )}
        </ul>
    );
}

export default AttendanceBook;