import React from 'react'
import Lesson from './src/lesson.jsx'
const lesson=JSON.parse(document.getElementById('tutor-data').textContent)
export const post=lesson.post
export default function Body(){return <Lesson {...lesson.data} presentation={lesson.presentation}/>}
