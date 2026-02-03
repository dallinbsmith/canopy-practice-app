'use client'

import { useState } from 'react'

export const Counter = () => {
  const [count, setCount] = useState(0)

  return (
    <div className="flex items-center gap-4">
      <button
        onClick={() => setCount(count - 1)}
        className="px-4 py-2 bg-gray-200 rounded hover:bg-gray-300"
      >
        -
      </button>
      <span className="text-xl font-mono">{count}</span>
      <button
        onClick={() => setCount(count + 1)}
        className="px-4 py-2 bg-gray-200 rounded hover:bg-gray-300"
      >
        +
      </button>
    </div>
  )
}
