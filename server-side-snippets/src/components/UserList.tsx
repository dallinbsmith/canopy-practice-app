type User = {
  id: number
  name: string
  email: string
}

const fetchUsers = async (): Promise<User[]> => {
  const res = await fetch('https://jsonplaceholder.typicode.com/users', {
    cache: 'no-store'
  })
  return res.json()
}

export const UserList = async () => {
  const users = await fetchUsers()

  return (
    <ul className="space-y-2">
      {users.slice(0, 5).map((user) => (
        <li key={user.id} className="p-3 bg-gray-100 rounded">
          <p className="font-medium">{user.name}</p>
          <p className="text-sm text-gray-600">{user.email}</p>
        </li>
      ))}
    </ul>
  )
}
