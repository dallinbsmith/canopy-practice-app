import './App.css'
import { useState } from 'react'

const setZeroFunction = (matrix: number[][]) => {
  for (let i = 0; i < matrix.length; i++) {
    for (let j = 0; j < matrix[i].length; j++) {
      if (matrix[i][j] === 0) {
        matrix[i][j] = 0
      }
    }
  }
}

function App() {
  const matrix = [
    [1, 2, 3],
    [4, 5, 6],
    [7, 8, 9],
  ]
  setZeroFunction(matrix)
  console.log(matrix)
  return (
    <>
    </>
  )
}

export default App
