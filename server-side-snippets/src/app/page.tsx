import { UserList } from '@/components/UserList'
import { Counter } from '@/components/Counter'

const Page = async () => {
  return (
    <main className="p-8 max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">React Server Components</h1>

      <section className="mb-8">
        <h2 className="text-lg font-semibold mb-2">Server Component (async data fetch)</h2>
        <UserList />
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-2">Client Component (interactivity)</h2>
        <Counter />
      </section>
    </main>
  )
}

export default Page
