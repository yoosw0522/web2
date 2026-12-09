import React from "react";
import Book from "./Book";


function Library(props) {
    return(
        <div className="library-container">
            <Book name="처음 만난 파이썬" numOfPage={300} imgUrl="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTJxL38cEYOGmhazVaSCGUG2WTI0HqksfWiSxJXF-dslg&s"/>
            <Book name="처음 만난 AWS" numOfPage={400} imgUrl="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRiSLLxecjcdZPjhhyZeo_k0P90o-_u4SVdy7swx9UtSg&s=10"/>
            <Book name="처음 만난 리액트" numOfPage={500} imgUrl="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQdxmBDHLsQ6a3ccyqNgdNlSEelRYg_O0zV52ZZ-2CgHA&s=10"/>
            {/* 테스트를 위해 몇 개 더 추가해보세요 */}
            <Book name="처음 만난 자바스크립트" numOfPage={250} imgUrl="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcR-3EzXxtbQ_3gK9I-c8-21Kn1Yp-TSVBcXDsnueaxYJw&s"/>
            <Book name="처음 만난 HTML/CSS" numOfPage={180} imgUrl="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSas2XDz4QWBWbsd6zJa3iThqjocSEH1NzINIG6N_M57A&s=10"/>
        </div>
    )
}

export default Library;