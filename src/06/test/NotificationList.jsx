import React from "react";
import Notification from "./Notification";

const reservedNotifications = [
    {
        id: 1,
        message: "Hello! Here is today's schedule.",
    },
    {
        id: 2,
        message: "Please pay close attention to the current Web Programming Application class.",
    },
    {
        id: 3,
        message: "Listen carefully, commit to Git, and then you may go home.",
    },
];

var timer;

class NotificationList extends  React.Component{
    constructor(props) {
        super(props);

        this.state = {
          notifications: [],
        };
    }

    componentDidMount() {
        const {notifications} = this.state;

        timer = setInterval(() => {
            if(notifications.length < reservedNotifications.length){
                const index = notifications.length;
                notifications.push(reservedNotifications[index]);
                this.setState({
                   notifications: notifications,
                });
            }else{
                // 화면에 출력된 내용을 제거하고 싶으면 notifications를 초기화한다.
                // this.setState({
                //    notifications: [],
                // });
                clearInterval(timer);

            }
        } , 3000);
    }

    componentWillUnmount() {
        if(timer){
            clearInterval(timer);
        }
    }

    render() {
        return(
            <div>
                {
                    this.state.notifications.map((notification) => {
                        return <Notification
                            key={notification.id}
                            id={notification.id}
                            message={notification.message}/>
                    })
                }
            </div>
        );
    }
}

export default NotificationList;